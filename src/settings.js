// @dsh-ssh/dsh-ssh — plugin config schema and host settings helpers.
// Declares the plugin's Cordis Config schema with a volatile `hosts` dict
// (id -> HostConfig) so DSH settings persistence writes to the active profile
// patch (cordis.patch.yml) and hot-updates without restarting the plugin fiber.
// Dict shape ensures write-only passwords survive edits when left blank.
import z from '@deepseek-ai/schemastery';

export const PLUGIN_ENTRY_ID = '@dsh-ssh/dsh-ssh';
export const HOSTS_NAMESPACE = 'dsh-ssh-hosts';
export const LEGACY_HOSTS_NAMESPACE = 'dssh-hosts';

// Single SSH target definition mirroring ssh-core HostConfig.
export const HostConfigSchema = z.object({
  id: z.string().required().description('Stable host identifier used in placeholder paths'),
  name: z.string().description('Display name'),
  enabled: z.boolean().default(true).description('Whether this host profile is enabled'),
  host: z.string().required().description('Hostname or IP address'),
  port: z.number().min(1).max(65535).default(22).description('SSH port'),
  user: z.string().required().description('Login username'),
  auth: z
    .union([
      z.object({
        type: z.const('key'),
        privateKeyPath: z.string().description('Private key path; defaults to ssh-agent'),
        passphrase: z.string().role('secret').description('Passphrase for encrypted private key (write-only; leave blank to keep existing value)'),
      }),
      z.object({ type: z.const('password'), password: z.string().role('secret').description('Password (write-only; leave blank to keep existing value)') }),
    ])
    .default({ type: 'key' })
    .description('Authentication method'),
  knownHostsPath: z.string().description('known_hosts path; defaults to ~/.ssh/known_hosts'),
  connectTimeoutMs: z.number().min(500).default(10_000).description('Connection timeout in ms'),
  keepaliveIntervalMs: z.number().min(1_000).default(15_000).description('Keepalive interval in ms'),
});

// Host dict schema (id -> HostConfig).
export const HostsSettingsSchema = z.object({
  hosts: z.dict(HostConfigSchema).default({}).description('SSH host configurations keyed by id'),
});

// Plugin Cordis Config schema. `hosts` is volatile so `ctx.settings.mutate`
// edits it live in the profile patch without restarting the plugin fiber.
const rawHostsField = z.dict(HostConfigSchema).default({});
const volatileHosts = typeof rawHostsField.volatile === 'function'
  ? rawHostsField.volatile()
  : (rawHostsField.meta.volatile = true, rawHostsField);

export const PluginConfigSchema = z.object({
  maxConnections: z.number().min(1).default(4).description('Maximum concurrent pooled SSH connections'),
  hosts: volatileHosts.description('SSH host configurations keyed by id'),
});

/** Unwrap a Cordis Volatile config reference or pass through a plain value. */
export function unwrapVolatile(value) {
  if (value && typeof value === 'object' && typeof value.get === 'function') {
    try { return value.get(); } catch { return undefined; }
  }
  return value;
}

/** Extract the hosts dict from a settings/config document (tolerant of undefined or Volatile). */
export function hostsOf(doc) {
  if (!doc || typeof doc !== 'object') return {};
  const raw = unwrapVolatile(doc.hosts);
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

/** Extract the live hosts dict from a Cordis plugin config object. */
export function readHostsFromConfig(config) {
  return hostsOf(config);
}

function safeCall(fn, arg) {
  try { return fn?.(arg); } catch { return undefined; }
}

/**
 * Read hosts + revision from a DSH settings service.
 * Supports descriptor-based `settings.describe()` (keyed by plugin entry id,
 * unredacted when called without `{ redactSecrets: true }`) and falls back to
 * `settings.get(ns)` for legacy hosts and unit-test stubs.
 */
export function readHostsFromSettings(settingsApi, entryId = PLUGIN_ENTRY_ID) {
  if (!settingsApi || typeof settingsApi !== 'object') {
    return { doc: { hosts: {} }, hosts: {}, revision: 0, targetNs: entryId, legacy: false };
  }

  let descriptors = [];
  if (typeof settingsApi.describe === 'function') {
    try {
      const list = settingsApi.describe();
      if (Array.isArray(list)) descriptors = list;
    } catch {
      descriptors = [];
    }
  }

  const findDesc = (ns) => descriptors.find((d) => d && d.ns === ns);
  const entryDesc = findDesc(entryId) || (entryId !== PLUGIN_ENTRY_ID ? findDesc(PLUGIN_ENTRY_ID) : undefined);
  const newNsDesc = findDesc(HOSTS_NAMESPACE);
  const legacyNsDesc = findDesc(LEGACY_HOSTS_NAMESPACE);

  // Prefer the plugin entry descriptor (volatile plugin config).
  if (entryDesc) {
    const entryHosts = hostsOf(entryDesc.value);
    const rev = typeof entryDesc.revision === 'number' ? entryDesc.revision : 0;
    if (Object.keys(entryHosts).length > 0) {
      return { doc: { hosts: entryHosts }, hosts: entryHosts, revision: rev, targetNs: entryDesc.ns, legacy: false };
    }
    // Fall back to legacy namespace entries when the new plugin entry is still empty.
    const legacyFromDesc = hostsOf(newNsDesc?.value);
    if (Object.keys(legacyFromDesc).length > 0) {
      return { doc: { hosts: legacyFromDesc }, hosts: legacyFromDesc, revision: rev, targetNs: entryDesc.ns, legacy: true };
    }
    const olderFromDesc = hostsOf(legacyNsDesc?.value);
    if (Object.keys(olderFromDesc).length > 0) {
      return { doc: { hosts: olderFromDesc }, hosts: olderFromDesc, revision: rev, targetNs: entryDesc.ns, legacy: true };
    }
    if (typeof settingsApi.get === 'function') {
      const legacyGet = readHostsDoc((ns) => settingsApi.get(ns));
      if (Object.keys(legacyGet.hosts).length > 0) {
        return { doc: legacyGet.doc, hosts: legacyGet.hosts, revision: rev, targetNs: entryDesc.ns, legacy: true };
      }
    }
    return { doc: { hosts: entryHosts }, hosts: entryHosts, revision: rev, targetNs: entryDesc.ns, legacy: false };
  }

  // Legacy settings.get(ns) path (or stubbed settings service).
  if (typeof settingsApi.get === 'function') {
    const res = readHostsDoc((ns) => settingsApi.get(ns));
    const rev = typeof newNsDesc?.revision === 'number' ? newNsDesc.revision : 0;
    return { ...res, revision: rev, targetNs: HOSTS_NAMESPACE };
  }

  // Descriptor-only fallback keyed by legacy namespace names.
  if (newNsDesc) {
    const hosts = hostsOf(newNsDesc.value);
    const rev = typeof newNsDesc.revision === 'number' ? newNsDesc.revision : 0;
    if (Object.keys(hosts).length > 0) {
      return { doc: { hosts }, hosts, revision: rev, targetNs: HOSTS_NAMESPACE, legacy: false };
    }
  }
  if (legacyNsDesc) {
    const hosts = hostsOf(legacyNsDesc.value);
    const rev = typeof legacyNsDesc.revision === 'number' ? legacyNsDesc.revision : 0;
    if (Object.keys(hosts).length > 0) {
      return { doc: { hosts }, hosts, revision: rev, targetNs: HOSTS_NAMESPACE, legacy: true };
    }
  }

  return { doc: { hosts: {} }, hosts: {}, revision: 0, targetNs: entryId, legacy: false };
}

/**
 * Read the host config document from either a legacy `get(ns)` reader function,
 * a settings service object, or a live plugin config object.
 * Preserves dssh-hosts -> dsh-ssh-hosts fallback semantics.
 */
export function readHostsDoc(source, opts = {}) {
  if (typeof source === 'function') {
    const newDoc = safeCall(source, HOSTS_NAMESPACE);
    const newHosts = hostsOf(newDoc);
    if (Object.keys(newHosts).length > 0) return { doc: newDoc, hosts: newHosts, legacy: false };
    const legacyDoc = safeCall(source, LEGACY_HOSTS_NAMESPACE);
    const legacyHosts = hostsOf(legacyDoc);
    if (Object.keys(legacyHosts).length > 0) return { doc: legacyDoc, hosts: legacyHosts, legacy: true };
    return { doc: newDoc ?? { hosts: {} }, hosts: newHosts, legacy: false };
  }
  if (source && typeof source === 'object' && (typeof source.describe === 'function' || typeof source.get === 'function')) {
    const res = readHostsFromSettings(source, opts.entryId ?? PLUGIN_ENTRY_ID);
    return { doc: res.doc, hosts: res.hosts, legacy: res.legacy };
  }
  const hosts = readHostsFromConfig(source);
  return { doc: { hosts }, hosts, legacy: false };
}

/**
 * Suppress the auto-generated generic schema page in Settings because this
 * plugin provides its own dedicated SSH Connections management page.
 */
export function configureSettingsPresentation(ctx, ownerFiber) {
  const settings = ctx?.settings;
  if (!settings || typeof settings.configure !== 'function') return null;
  const targetFiber = ownerFiber ?? ctx.fiber;
  const dispose = settings.configure({ auto: false }, targetFiber);
  if (typeof ctx.effect === 'function' && typeof dispose === 'function') {
    ctx.effect(() => dispose, '@dsh-ssh/dsh-ssh: settings presentation');
  }
  return dispose;
}

/**
 * Configure settings integration using runtime feature detection: uses
 * `settings.configure({ auto: false })` when available, otherwise registers
 * host namespaces via `settings.register`.
 */
export function registerSettings(ctx, ownerFiber) {
  const settings = ctx?.settings;
  if (!settings) return null;
  if (typeof settings.configure === 'function') {
    const disposer = configureSettingsPresentation(ctx, ownerFiber);
    ctx.logger?.info('[@dsh-ssh/dsh-ssh] settings presentation configured (auto: false)');
    return disposer;
  }
  if (typeof settings.register === 'function') {
    const scope = settings.register(HOSTS_NAMESPACE, HostsSettingsSchema, {
      applies: 'live',
      base: { hosts: {} },
    });
    settings.register(LEGACY_HOSTS_NAMESPACE, HostsSettingsSchema, {
      applies: 'live',
      base: { hosts: {} },
    });
    ctx.logger?.info('[@dsh-ssh/dsh-ssh] legacy settings namespace ' + HOSTS_NAMESPACE + ' registered');
    return scope;
  }
  return null;
}
