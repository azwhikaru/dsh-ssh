// @dsh-ssh/dsh-ssh — DeepSeek Harness SSH remote workspace & direct SSH plugin (host half).
// Provides the sshPool service (SshPool over ssh2), declares Cordis Config with volatile
// hosts persistence, exposes ssh/* Typert endpoints, cleans up placeholder directories
// when workspaces are deleted, shadows remote tools on agent/created, and rewrites
// working-directory / sandbox-policy system prompt contexts for remote sessions.
import { Service } from '@deepseek-ai/cordis';
import os from 'node:os';
import path from 'node:path';
import { rm } from 'node:fs/promises';
import { SshPool } from './src/ssh-core.js';
import { PluginConfigSchema, readHostsDoc, readHostsFromConfig, registerSettings } from './src/settings.js';
import { registerRemote } from './src/remote.js';
import { routeByCwd } from './src/router.js';
import { getTrackedRemoteCwd } from './src/remote-cwd.js';
import { registerRoutedTools, ROUTED_TOOL_NAMES } from './tools.js';

export const name = '@dsh-ssh/dsh-ssh';
export const Config = PluginConfigSchema;

export class SshPoolService extends Service {
  constructor(ctx, config = {}) {
    super(ctx, 'sshPool');
    this._config = config;
    this.pool = new SshPool(config);
    this.ephemeralHosts = new Map();
  }

  /** Live unredacted hosts dict from the plugin's volatile Cordis Config. */
  getHosts() {
    return readHostsFromConfig(this._config);
  }

  /** Store a RAM-only ephemeral host config for a quick bare SSH session. */
  setEphemeralHost(cfg) {
    if (!cfg || typeof cfg !== 'object' || !cfg.id) return;
    this.ephemeralHosts.set(String(cfg.id), { ...cfg, id: String(cfg.id) });
  }

  /** Look up a RAM-only ephemeral host config by id. */
  getEphemeralHost(hostId) {
    return this.ephemeralHosts.get(String(hostId));
  }

  /** Remove a RAM-only ephemeral host config and drop its pooled connection. */
  deleteEphemeralHost(hostId) {
    const id = String(hostId);
    this.ephemeralHosts.delete(id);
    return this.pool.invalidate(id);
  }

  acquire(cfg) { return this.pool.acquire(cfg); }
  release(conn) { return this.pool.release(conn); }
  invalidate(hostId) { return this.pool.invalidate(hostId); }
  testConnection(cfg) { return this.pool.testConnection(cfg); }
}

// Subscribe to workspace domain/changed so deleting a workspace record also cleans
// up its corresponding local placeholder directory.
export function installPlaceholderCleanup(ctx, opts = {}) {
  const placeholderRoot = opts.placeholderRoot
    ?? (process.env.DSH_HOME ? path.join(process.env.DSH_HOME, 'remote') : path.join(os.homedir(), '.dsh', 'remote'));
  const rmImpl = opts.rm ?? rm;
  const byWorkspace = new Map();
  const handler = (change) => {
    if (!change || change.domain !== 'workspace' || change.table !== 'workspaces') return;
    const op = change.operation;
    const key = String(change.key ?? change.id ?? '');
    if (op === 'put' || op === 'create') {
      const record = change.value ?? change.record;
      const localPath = record?.value?.path ?? record?.path;
      if (typeof localPath === 'string' && localPath.startsWith(placeholderRoot + path.sep) && key) {
        byWorkspace.set(key, localPath);
      }
    } else if (op === 'deleted' || op === 'delete') {
      const localPath = byWorkspace.get(key);
      if (localPath) {
        byWorkspace.delete(key);
        Promise.resolve(rmImpl(localPath, { recursive: true, force: true })).catch(() => {});
      }
    }
  };
  const dispose = ctx.on('domain/changed', handler);
  ctx.effect(() => dispose, '@dsh-ssh/dsh-ssh: placeholder cleanup');
  return { placeholderRoot, byWorkspace };
}

export function selectShadowNames(agent, names = ROUTED_TOOL_NAMES) {
  const result = [];
  for (const toolName of names) {
    let visible = false;
    try {
      visible = agent?.ctx?.tools?.get(toolName, agent) !== undefined;
    } catch { visible = false; }
    if (visible) result.push(toolName);
  }
  return result;
}

export function attachAgentJobsController(agent, controllerName = '@dsh-ssh/dsh-ssh') {
  const jobs = agent && agent.ctx && typeof agent.ctx.get === 'function' ? agent.ctx.get('jobs') : null;
  if (!jobs || typeof jobs.attachController !== 'function') return null;
  try {
    const disposer = jobs.attachController(controllerName);
    return { jobs, disposer };
  } catch {
    return null;
  }
}

export const CAPABILITY_SECTION_NAME = 'dsh-ssh:capability-surface';
export const CAPABILITY_SECTION_ORDER = 150;

export function buildCapabilitySection(route, opts = {}) {
  const hostLabel = opts.hostLabel || (route && route.hostId) || 'remote';
  const bare = Boolean(route && route.mode === 'bare');
  const zh = opts.zh !== false;
  let text;
  if (bare) {
    text = zh
      ? '当前会话处于完整 SSH 访问模式，直接连接到远程主机「' + hostLabel + '」（未绑定固定工作区目录）。bash / read / write / edit / read_image / glob / grep / working_directory 均在远端机器(SSH)上执行；相对路径默认基于远端登录用户的 $HOME，可使用 working_directory 切换远端当前目录。技能(skill)的脚本与资源、MCP 工具以及其它宿主工具在本机(运行 DSH 的机器)执行；若需在远端使用本地技能脚本，请先上传后再执行。后台任务(bash run_in_background 产生的 bash-N)用 job_list / job_output / job_kill 管理；子代理(subagent)不是后台任务，请用 list_agents 查询。'
      : 'This session is in full SSH access mode connected to remote host ' + hostLabel + ' with no bound workspace directory. bash / read / write / edit / read_image / glob / grep / working_directory execute on the remote machine (SSH); relative paths default to the remote login $HOME and can be changed via working_directory. Skill scripts, MCP tools, and other host tools execute locally on this machine (where DSH runs). Background jobs (bash-N from bash run_in_background) are managed with job_list / job_output / job_kill; subagents are NOT jobs — use list_agents.';
  } else {
    text = zh
      ? '当前工作区在远程主机「' + hostLabel + '」上执行。bash / read / write / edit / read_image / glob / grep / working_directory 在远端机器(SSH)上运行, 相对路径基于远端工作目录。技能(skill)的脚本与资源、MCP 工具以及其它宿主工具在本机(运行 DSH 的机器)执行, 与远端工作区无关; 若需在远端使用本地技能脚本, 请用绝对路径上传(git/sftp)后执行。要访问本机文件, 请使用本机绝对路径。后台任务(bash run_in_background 产生的 bash-N)用 job_list / job_output / job_kill 查询与管理; 子代理(subagent)不是后台任务, 查询其进度或状态请用 list_agents, 不要把 subagent id 当作 job_id 传给 job_output / job_kill。'
      : 'This workspace executes on the remote host ' + hostLabel + '. bash / read / write / edit / read_image / glob / grep / working_directory run on the remote machine (SSH); relative paths resolve against the remote working directory. Skill scripts and resources, MCP tools, and other host tools execute on this machine (where DSH runs), independent of the remote workspace. To use a local skill script on the remote, copy it with an absolute path (git/sftp) first. Use absolute paths to reach files on this machine. Background jobs (bash-N from bash run_in_background) are queried via job_list / job_output / job_kill; subagents are NOT jobs — check their progress with list_agents and never pass a subagent id as job_id to job_output / job_kill.';
  }
  return { name: CAPABILITY_SECTION_NAME, order: CAPABILITY_SECTION_ORDER, text };
}

export function injectCapabilitySurface(agent, route, opts = {}) {
  const sp = agent && agent.ctx && agent.ctx.systemPrompt;
  if (!sp || typeof sp.section !== 'function') return null;
  const section = opts.section || buildCapabilitySection(route, opts);
  try {
    return sp.section(section);
  } catch {
    return null;
  }
}

export function resolveHostLabel(ctx, hostId) {
  if (!hostId || !ctx) return null;
  try {
    const pool = typeof ctx.get === 'function' ? ctx.get('sshPool') : ctx.sshPool;
    const live = typeof pool?.getHosts === 'function' ? pool.getHosts() : null;
    if (live && live[hostId]?.name) return live[hostId].name + ' (' + hostId + ')';
    const eph = typeof pool?.getEphemeralHost === 'function' ? pool.getEphemeralHost(hostId) : null;
    if (eph && eph.name) return eph.name + ' (' + hostId + ')';
  } catch { /* fall through */ }
  try {
    const settings = ctx.settings || (typeof ctx.get === 'function' ? ctx.get('settings') : null);
    if (!settings) return null;
    const { hosts } = readHostsDoc(settings);
    const entry = hosts[hostId];
    return (entry && typeof entry.name === 'string' && entry.name) ? (entry.name + ' (' + hostId + ')') : null;
  } catch {
    return null;
  }
}

/**
 * Rewrite `working-directory:current` and `sandbox:policy` system-prompt contexts
 * for remote sessions so the model sees the real remote POSIX path instead of the
 * local placeholder directory path. Local sessions return `next()` untouched.
 */
export function installRemotePromptHook(ctx) {
  if (!ctx || typeof ctx.on !== 'function') return null;
  const handler = async (_assembly, context, next) => {
    const agent = context?.agent;
    const cwd = agent?.session?.header?.cwd;
    if (!cwd) return next();
    const route = routeByCwd(cwd);
    if (route.kind !== 'remote') return next();
    const assembly = await next();
    if (!assembly || !Array.isArray(assembly.contexts)) return assembly;
    const effectiveCwd = getTrackedRemoteCwd(agent) ?? route.remoteCwd;
    const hostLabel = resolveHostLabel(ctx, route.hostId) || route.hostId;
    const wdEntry = assembly.contexts.find((entry) => entry && entry.name === 'working-directory:current');
    if (wdEntry) {
      wdEntry.text = effectiveCwd
        ? `Current remote working directory: ${JSON.stringify(effectiveCwd)} (SSH host: ${hostLabel}).`
        : `Direct SSH connection to host ${JSON.stringify(hostLabel)} (no bound workspace directory; relative paths default to remote $HOME).`;
      wdEntry.interpolate = false;
    }
    const sandboxEntry = assembly.contexts.find((entry) => entry && entry.name === 'sandbox:policy');
    if (sandboxEntry && typeof sandboxEntry.text === 'string' && sandboxEntry.text.includes(cwd)) {
      const replacement = effectiveCwd ?? '<remote $HOME>';
      sandboxEntry.text = sandboxEntry.text
        .split(JSON.stringify(cwd)).join(JSON.stringify(replacement))
        .split(cwd).join(replacement);
    }
    return assembly;
  };
  const dispose = ctx.on('system-prompt/assemble', handler, { prepend: true });
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => dispose, '@dsh-ssh/dsh-ssh: remote system prompt context');
  }
  return { dispose, handler };
}

export function installToolRoutingHook(ctx, opts = {}) {
  const names = opts.names ?? ROUTED_TOOL_NAMES;
  const handler = ({ agent }) => {
    try {
      const cwd = agent?.session?.header?.cwd;
      if (!cwd) return;
      const route = routeByCwd(cwd);
      if (route.kind !== 'remote') return;
      let controllerAttached = false;
      try {
        controllerAttached = attachAgentJobsController(agent) !== null;
      } catch { controllerAttached = false; }
      let capabilityInjected = false;
      if (opts.capability !== false) {
        const hostLabel = resolveHostLabel(ctx, route.hostId) || route.hostId;
        const injectOpts = { hostLabel, zh: opts.zh, section: opts.section };
        if (injectCapabilitySurface(agent, route, injectOpts)) capabilityInjected = true;
      }
      const selected = selectShadowNames(agent, names);
      // Always mount routed bash in remote sessions (even on Windows hosts where local tool-bash is disabled).
      if (!selected.includes('bash')) selected.push('bash');
      registerRoutedTools(agent.ctx, selected, { ...opts.config, remoteRouting: true });
      ctx.logger?.info('[@dsh-ssh/dsh-ssh] agent/created: shadowed ' + selected.join(',')
        + ' for remote ' + route.mode + ' session (host ' + route.hostId + ')'
        + (capabilityInjected ? ' + capability surface' : '')
        + (controllerAttached ? ' + job controller' : ' (no job controller)'));
    } catch (err) {
      ctx.logger?.warn('[@dsh-ssh/dsh-ssh] agent/created tool routing failed: ' + (err?.message ?? String(err)));
    }
  };
  const dispose = ctx.on('agent/created', handler);
  ctx.effect(() => dispose, '@dsh-ssh/dsh-ssh: agent/created tool routing');
  return { dispose, handler };
}

export function apply(ctx, config = {}) {
  const svc = new SshPoolService(ctx, config);
  ctx.effect(() => () => svc.pool.dispose());
  ctx.inject(['settings'], (settingsCtx) => {
    registerSettings(settingsCtx, ctx.fiber);
  });
  registerRemote(ctx, svc);
  installPlaceholderCleanup(ctx);
  installToolRoutingHook(ctx);
  installRemotePromptHook(ctx);
  ctx.logger.info('[@dsh-ssh/dsh-ssh] loaded: sshPool (maxConnections=' + (config.maxConnections ?? 4) + ') + volatile host config + remote ssh/* + bare SSH + placeholder cleanup + agent/created tool routing');
}
