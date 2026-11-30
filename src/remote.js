// @dsh-ssh/dsh-ssh — host-side Typert remote for SSH host CRUD, remote browsing,
// TOFU trust confirmation, placeholder creation, and direct (bare) SSH connections.
import { Service } from '@deepseek-ai/cordis';
import { bindTypertRemote } from '@deepseek-ai/dsh-typert-protocol';
import {
  SshError,
  HOST_KEY_UNKNOWN_STAGE,
  sshKeyFingerprint,
  sshKeyTypeFromBlob,
  appendKnownHost,
  defaultKnownHostsPath,
} from './ssh-core.js';
import {
  bareWorkspaceTitle,
  createBarePlaceholderDir,
  createPlaceholderDir,
  hostDisplayName,
  placeholderWorkspaceTitle,
} from './placeholder.js';
import { BARE_SEGMENT, encodeRemotePath } from './router.js';
import { HOST_TYPERT_CONTRIBUTION, REMOTE_SERVICE, assertContributionShape } from '../lib/typert-contribution.js';
import {
  formatHostErrors,
  hostsSecretsList,
  mergeHostPatch,
  mergeTestConfig,
  newHostId,
  normalizePort,
  redactHosts,
  validateHostConfig,
} from '../lib/hosts-model.js';
import { PLUGIN_ENTRY_ID, readHostsFromSettings } from './settings.js';
import { pickPrivateKeyFile as openNativeKeyFileDialog } from './file-picker.js';

function isHostKeyUnknown(err) {
  return err instanceof SshError && err.isHostKeyUnknown;
}

// Structured TOFU envelope returned as a value (dsh-api-gateway drops custom fields on thrown errors).
function hostKeyUnknownResult(err) {
  return {
    ok: false,
    stage: HOST_KEY_UNKNOWN_STAGE,
    hostId: err.hostId,
    host: err.host,
    port: err.port,
    fingerprint: err.fingerprint,
    rawKeyBase64: err.rawKeyBase64,
    keyType: err.keyType,
    message: err.message,
  };
}

async function acquireStoredOrHostKeyUnknown(acquireFn, id) {
  try {
    const conn = await acquireFn(id);
    return { result: 'conn', conn };
  } catch (err) {
    if (isHostKeyUnknown(err)) return { result: 'host-key-unknown', err };
    throw err;
  }
}

function quickHostId(host) {
  const slug = String(host || 'host')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
    .slice(0, 20) || 'host';
  const suffix = Math.random().toString(36).slice(2, 8);
  return 'quick-' + slug + '-' + suffix;
}

export class SshRemoteService extends Service {
  constructor(ctx, sshPool) {
    super(ctx, REMOTE_SERVICE);
    this.typertRemote = bindTypertRemote(this, REMOTE_SERVICE);
    this.sshPool = sshPool;
    this.entryId = ctx?.fiber?.entry?.options?.id || PLUGIN_ENTRY_ID;
    this.resolveStored = () => undefined;
    this.settingsApi = null;
    this.resolveWorkspaceRegistry = () => this.ctx?.get?.('workspaceRegistry');
    this.env = process.env;
  }

  /** Supply the plugin entry id used for settings describe/mutate. */
  setEntryId(id) {
    if (typeof id === 'string' && id.length > 0) this.entryId = id;
  }

  /** Supply the stored-host lookup function (resolved safely inside ctx.inject). */
  setStoredResolver(fn) {
    this.resolveStored = typeof fn === 'function' ? fn : () => undefined;
  }

  /** Supply the live settings provider for host CRUD. */
  setSettingsApi(api) {
    this.settingsApi = api && typeof api === 'object' ? api : null;
  }

  /** Supply the workspaceRegistry lookup (defaults to lazy ctx.get). */
  setWorkspaceRegistry(fn) {
    this.resolveWorkspaceRegistry = typeof fn === 'function' ? fn : () => undefined;
  }

  /** Read unredacted hosts, settings revision, mutation target namespace, and writability. */
  readState() {
    const api = this.settingsApi;
    const fromSettings = readHostsFromSettings(api, this.entryId);
    let hosts = fromSettings.hosts;
    // When settings has no hosts yet, also consult the live Cordis config ref on sshPool.
    if (Object.keys(hosts).length === 0 && typeof this.sshPool?.getHosts === 'function') {
      const fromPool = this.sshPool.getHosts();
      if (fromPool && Object.keys(fromPool).length > 0) hosts = fromPool;
    }
    let writable = true;
    try { writable = api ? api.writable !== false : true; } catch { writable = true; }
    return {
      hosts,
      revision: fromSettings.revision,
      targetNs: fromSettings.targetNs || this.entryId,
      writable,
    };
  }

  /** Look up a host config by id across persisted hosts and RAM-only ephemeral hosts. */
  _lookupHost(hostId) {
    const id = hostId != null ? String(hostId) : '';
    if (!id) return undefined;
    try {
      const resolved = this.resolveStored(id);
      if (resolved && typeof resolved === 'object') return resolved;
    } catch { /* fall through */ }
    const { hosts } = this.readState();
    if (hosts && Object.prototype.hasOwnProperty.call(hosts, id)) return hosts[id];
    if (typeof this.sshPool?.getEphemeralHost === 'function') {
      const eph = this.sshPool.getEphemeralHost(id);
      if (eph && typeof eph === 'object') return eph;
    }
    return undefined;
  }

  wrapWriteError(error, verb) {
    const raw = error instanceof Error ? error : error && typeof error === 'object' ? error : { message: String(error) };
    const text = String(raw.message ?? '');
    const conflict = raw.code === 'SETTINGS_CONFLICT' || raw.name === 'SettingsConflictError' || text.includes('SETTINGS_CONFLICT');
    if (conflict) {
      return new Error(verb + '失败: 配置已被其他会话修改 (SETTINGS_CONFLICT), 请刷新后重试');
    }
    return new Error(verb + '失败: ' + text);
  }

  testConnection(request) {
    const req = request && typeof request === 'object' ? request : {};
    const cfg = req.cfg && typeof req.cfg === 'object' ? req.cfg : {};
    const stored = cfg.id ? this._lookupHost(cfg.id) : undefined;
    return this.sshPool.testConnection(mergeTestConfig(cfg, stored));
  }

  listHosts() {
    const { hosts, revision, writable } = this.readState();
    return { hosts: redactHosts(hosts), secrets: hostsSecretsList(hosts), revision, writable };
  }

  async saveHost(id, patch, revision) {
    const hostId = id != null ? String(id) : '';
    if (!hostId) throw new Error('saveHost: host id is required');
    const api = this.settingsApi;
    if (!api) throw new Error('saveHost: settings service unavailable');
    const { hosts, targetNs } = this.readState();
    const next = mergeHostPatch(hosts[hostId], patch, hostId);
    const checked = validateHostConfig(next);
    if (!checked.ok) throw new Error('saveHost: 主机配置无效 (' + formatHostErrors(checked.errors) + ')');
    const nextHosts = { ...hosts, [hostId]: next };
    try {
      await api.mutate(targetNs, [{ op: 'set', path: ['hosts'], value: nextHosts }], revision);
    } catch (error) {
      throw this.wrapWriteError(error, '保存主机');
    }
    if (typeof this.sshPool?.invalidate === 'function') {
      await this.sshPool.invalidate(hostId).catch(() => {});
    }
    return { ok: true };
  }

  async deleteHost(id, revision) {
    const hostId = id != null ? String(id) : '';
    if (!hostId) throw new Error('deleteHost: host id is required');
    const api = this.settingsApi;
    if (!api) throw new Error('deleteHost: settings service unavailable');
    const { hosts, targetNs } = this.readState();
    if (!Object.prototype.hasOwnProperty.call(hosts, hostId)) {
      if (typeof this.sshPool?.deleteEphemeralHost === 'function') this.sshPool.deleteEphemeralHost(hostId);
      if (typeof this.sshPool?.invalidate === 'function') await this.sshPool.invalidate(hostId).catch(() => {});
      return { ok: true };
    }
    const nextHosts = { ...hosts };
    delete nextHosts[hostId];
    try {
      await api.mutate(targetNs, [{ op: 'set', path: ['hosts'], value: nextHosts }], revision);
    } catch (error) {
      throw this.wrapWriteError(error, '删除主机');
    }
    if (typeof this.sshPool?.invalidate === 'function') {
      await this.sshPool.invalidate(hostId).catch(() => {});
    }
    return { ok: true };
  }

  async _acquireStored(hostId) {
    const id = hostId != null ? String(hostId) : '';
    if (!id) throw new SshError({ hostId: id, stage: 'resolve-host', message: 'host id is required' });
    const cfg = this._lookupHost(id);
    if (!cfg || typeof cfg !== 'object') {
      throw new SshError({ hostId: id, stage: 'resolve-host', message: 'remote host "' + id + '" is not configured' });
    }
    if (cfg.enabled === false) {
      throw new SshError({ hostId: id, stage: 'host-disabled', message: 'remote host "' + (cfg.name || id) + '" is disabled' });
    }
    return this.sshPool.acquire({ ...cfg, id });
  }

  async listRemoteDir(hostId, targetPath) {
    const id = hostId != null ? String(hostId) : '';
    const target = typeof targetPath === 'string' ? targetPath : '';
    if (!target) throw new SshError({ hostId: id, stage: 'sftp-readdir', message: 'listRemoteDir: remote path is required' });
    const aq = await acquireStoredOrHostKeyUnknown((h) => this._acquireStored(h), id);
    if (aq.result === 'host-key-unknown') return hostKeyUnknownResult(aq.err);
    const fs = await aq.conn.fs();
    const entries = await fs.listDir(target);
    return entries
      .map((e) => ({
        name: e.name,
        type: e.type,
        size: e.size,
        mtime: e.mtime,
        permissions: e.permissions || '',
        owner: e.owner || '',
        group: e.group || '',
      }))
      .sort((a, b) => {
        const ad = a.type === 'dir' ? 0 : 1;
        const bd = b.type === 'dir' ? 0 : 1;
        if (ad !== bd) return ad - bd;
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      });
  }

  async statRemote(hostId, targetPath) {
    const id = hostId != null ? String(hostId) : '';
    const target = typeof targetPath === 'string' ? targetPath : '';
    if (!target) throw new SshError({ hostId: id, stage: 'sftp-stat', message: 'statRemote: remote path is required' });
    const aq = await acquireStoredOrHostKeyUnknown((h) => this._acquireStored(h), id);
    if (aq.result === 'host-key-unknown') return hostKeyUnknownResult(aq.err);
    const fs = await aq.conn.fs();
    const st = await fs.stat(target);
    return st === undefined ? null : st;
  }

  async resolveRemoteHome(hostId) {
    const id = hostId != null ? String(hostId) : '';
    const aq = await acquireStoredOrHostKeyUnknown((h) => this._acquireStored(h), id);
    if (aq.result === 'host-key-unknown') return hostKeyUnknownResult(aq.err);
    const r = await aq.conn.exec('printf \'%s\\n\' "${HOME:-$(pwd)}"', { timeoutMs: 15_000 });
    if (r.code !== 0) {
      throw new SshError({ hostId: id, stage: 'exec', message: 'resolveRemoteHome failed: exit ' + r.code + ': ' + r.stderr.trim() });
    }
    const home = r.stdout.trim().split(/\r?\n/)[0]?.trim() || '';
    if (!home || !home.startsWith('/')) {
      throw new SshError({ hostId: id, stage: 'exec', message: 'resolveRemoteHome: unexpected $HOME value ' + JSON.stringify(home) });
    }
    return home;
  }

  /**
   * Append a user-confirmed host public key to known_hosts (TOFU trust-save).
   * Supports both configured hosts (resolved by hostId) and unsaved/quick-connect
   * targets via the optional 4th `target` argument `{ host, port, knownHostsPath }`.
   */
  async trustHostKey(hostId, rawKeyBase64, fingerprint, target) {
    const id = hostId != null ? String(hostId) : '';
    let cfg = id ? this._lookupHost(id) : undefined;
    if ((!cfg || typeof cfg !== 'object') && target && typeof target === 'object') {
      const host = String(target.host ?? '').trim();
      if (host && !host.includes(' ')) {
        cfg = {
          host,
          port: normalizePort(target.port) ?? 22,
          knownHostsPath: typeof target.knownHostsPath === 'string' && target.knownHostsPath.trim()
            ? target.knownHostsPath.trim()
            : undefined,
        };
      }
    }
    if (!cfg || typeof cfg !== 'object') {
      throw new Error('trustHostKey: remote host "' + id + '" is not configured');
    }
    if (typeof rawKeyBase64 !== 'string' || rawKeyBase64 === '') {
      throw new Error('trustHostKey: raw host key is required');
    }
    let key;
    try { key = Buffer.from(rawKeyBase64, 'base64'); } catch { key = Buffer.alloc(0); }
    if (!key || key.length === 0) throw new Error('trustHostKey: invalid raw host key');
    const computed = sshKeyFingerprint(key);
    if (typeof fingerprint === 'string' && fingerprint !== '' && computed !== fingerprint) {
      throw new Error('trustHostKey: fingerprint does not match the confirmed key (refuse to write)');
    }
    const keyType = sshKeyTypeFromBlob(key) || 'ssh-unknown';
    const knownHostsPath = cfg.knownHostsPath || defaultKnownHostsPath();
    const res = await appendKnownHost(knownHostsPath, cfg.host, cfg.port ?? 22, keyType, rawKeyBase64, { hostId: id });
    return { ok: true, path: knownHostsPath, appended: res.appended, keyType };
  }

  async createPlaceholder(hostId, remotePath) {
    const id = hostId != null ? String(hostId) : '';
    const target = typeof remotePath === 'string' ? remotePath : '';
    const hostCfg = this._lookupHost(id);
    if (!hostCfg) {
      throw new SshError({ hostId: id, stage: 'placeholder', message: 'createPlaceholder: remote host "' + id + '" is not configured' });
    }
    if (hostCfg.enabled === false) {
      throw new SshError({ hostId: id, stage: 'host-disabled', message: 'createPlaceholder: remote host "' + (hostCfg.name || id) + '" is disabled' });
    }
    if (!target.startsWith('/')) {
      throw new SshError({ hostId: id, stage: 'placeholder', message: 'createPlaceholder: remote path must be absolute' });
    }
    try {
      const result = await createPlaceholderDir({ hostId: id, remotePath: target, env: this.env });
      const registry = this.resolveWorkspaceRegistry();
      if (registry && typeof registry.create === 'function') {
        const hostName = hostDisplayName({ [id]: hostCfg }, id);
        const title = placeholderWorkspaceTitle(target, hostName);
        const entity = await registry.create(result.localPath, title);
        if (entity && typeof entity.setTitle === 'function') {
          const legacy = typeof entity.title === 'string' ? entity.title : '';
          const wantsBase = target.split('/').filter(Boolean).pop();
          const oldDotTitle = wantsBase + ' · ' + hostName;
          const needsUpgrade = legacy === encodeRemotePath(target) || legacy === wantsBase || legacy === oldDotTitle;
          if (needsUpgrade && legacy !== title) await entity.setTitle(title);
        }
      }
      return result;
    } catch (err) {
      if (err instanceof SshError) throw err;
      throw new SshError({ hostId: id, stage: 'placeholder', message: 'createPlaceholder: ' + (err?.message ?? String(err)), cause: err });
    }
  }

  /**
   * Create the host-level bare SSH placeholder (`<remoteRoot>/<hostId>/_bare`)
   * and register its workspace record titled `<hostName> (SSH)`.
   */
  async createBarePlaceholder(hostId) {
    const id = hostId != null ? String(hostId) : '';
    const hostCfg = this._lookupHost(id);
    if (!hostCfg) {
      throw new SshError({ hostId: id, stage: 'placeholder', message: 'createBarePlaceholder: remote host "' + id + '" is not configured' });
    }
    if (hostCfg.enabled === false) {
      throw new SshError({ hostId: id, stage: 'host-disabled', message: 'createBarePlaceholder: remote host "' + (hostCfg.name || id) + '" is disabled' });
    }
    try {
      const result = await createBarePlaceholderDir({ hostId: id, env: this.env });
      const hostName = hostDisplayName({ [id]: hostCfg }, id);
      const title = bareWorkspaceTitle(hostName);
      const registry = this.resolveWorkspaceRegistry();
      if (registry && typeof registry.create === 'function') {
        const entity = await registry.create(result.localPath, title);
        if (entity && typeof entity.setTitle === 'function') {
          const current = typeof entity.title === 'string' ? entity.title : '';
          if (current === BARE_SEGMENT && current !== title) await entity.setTitle(title);
        }
      }
      return { ...result, title };
    } catch (err) {
      if (err instanceof SshError) throw err;
      throw new SshError({ hostId: id, stage: 'placeholder', message: 'createBarePlaceholder: ' + (err?.message ?? String(err)), cause: err });
    }
  }

  /**
   * Connect directly to an ad-hoc SSH target in bare mode (no workspace directory).
   * Verifies connectivity (returning structured TOFU host-key-unknown when needed),
   * either persists the host (`saveHost === true`) or registers it in RAM-only
   * ephemeral storage on sshPool, and creates the bare placeholder workspace.
   */
  async connectBareQuick(cfg, saveHost = false) {
    const raw = cfg && typeof cfg === 'object' ? cfg : {};
    const hostStr = String(raw.host ?? '').trim();
    const userStr = String(raw.user ?? '').trim();
    const portNum = normalizePort(raw.port) ?? 22;
    const defaultName = userStr && hostStr ? (userStr + '@' + hostStr + (portNum !== 22 ? ':' + portNum : '')) : hostStr;
    const id = saveHost ? newHostId() : quickHostId(hostStr);
    const effective = mergeHostPatch(undefined, {
      ...raw,
      name: String(raw.name ?? '').trim() || defaultName,
      host: hostStr,
      user: userStr,
      port: portNum,
    }, id);
    const checked = validateHostConfig(effective);
    if (!checked.ok) {
      return { ok: false, error: '连接配置无效 (' + formatHostErrors(checked.errors) + ')' };
    }
    const tested = await this.sshPool.testConnection(effective);
    if (!tested || !tested.ok) {
      return tested || { ok: false, error: 'SSH connection test failed' };
    }
    if (saveHost === true) {
      const { revision } = this.readState();
      await this.saveHost(id, effective, revision);
    } else if (typeof this.sshPool?.setEphemeralHost === 'function') {
      this.sshPool.setEphemeralHost(effective);
    } else {
      return { ok: false, error: 'ephemeral SSH hosts are not supported by this pool instance' };
    }
    const created = await this.createBarePlaceholder(id);
    return {
      ok: true,
      localPath: created.localPath,
      hostId: id,
      remotePath: null,
      mode: 'bare',
      title: created.title,
      saved: Boolean(saveHost),
    };
  }

  /** Open the local OS native file dialog to pick an SSH private key file. */
  pickPrivateKeyFile(options) {
    const picker = typeof this.filePicker === 'function' ? this.filePicker : openNativeKeyFileDialog;
    return picker(options && typeof options === 'object' ? options : {});
  }
}

/**
 * Register the remote service + Typert contribution on a host ctx that owns sshPool.
 */
export function registerRemote(ctx, sshPool) {
  const service = new SshRemoteService(ctx, sshPool);
  const entryId = ctx?.fiber?.entry?.options?.id || PLUGIN_ENTRY_ID;
  service.setEntryId(entryId);
  ctx.inject(['typert', 'settings'], (scope) => {
    service.setSettingsApi(scope.settings);
    service.setStoredResolver((id) => {
      if (!id) return undefined;
      try {
        const { hosts } = readHostsFromSettings(scope.settings, service.entryId);
        if (hosts && Object.prototype.hasOwnProperty.call(hosts, id)) return hosts[id];
      } catch { /* fall through */ }
      if (typeof sshPool?.getHosts === 'function') {
        const live = sshPool.getHosts();
        if (live && Object.prototype.hasOwnProperty.call(live, id)) return live[id];
      }
      if (typeof sshPool?.getEphemeralHost === 'function') {
        return sshPool.getEphemeralHost(id);
      }
      return undefined;
    });
    assertContributionShape(HOST_TYPERT_CONTRIBUTION);
    scope.typert.register(HOST_TYPERT_CONTRIBUTION);
    scope.logger?.info('[@dsh-ssh/dsh-ssh] typert remote ' + HOST_TYPERT_CONTRIBUTION.package
      + ' registered (' + HOST_TYPERT_CONTRIBUTION.invocations.length + ' ssh/* endpoints)');
  });
  return service;
}
