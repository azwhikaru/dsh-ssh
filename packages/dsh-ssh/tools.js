// @dsh-ssh/dsh-ssh — routed same-named tools for SSH remote sessions:
// bash / read / write / edit / read_image / glob / grep / working_directory.
// Local sessions delegate unchanged to the host's globally registered official tools;
// remote sessions (bound workspace or bare SSH) execute over the sshPool service.
import { ESCALATION_TARGETS, approveEscalation, validateEscalationArgs } from '@deepseek-ai/dsh-sandbox';
import { buildSearchCaps, createGlobTool, createGrepTool } from './tools/search.js';
import { buildFsCaps, createReadTool, createWriteTool, createEditTool, createReadImageTool } from './tools/fs.js';
import { createBashTool } from './tools/bash.js';
import { createWorkingDirectoryTool } from './tools/working-directory.js';
import { readHostsDoc } from './src/settings.js';

export const name = '@dsh-ssh/dsh-ssh-tools';
export const inject = ['tools', 'shell', 'fs'];

function getHostConfig(ctx, hostId) {
  const pool = ctx.get('sshPool');
  // 1. Live Cordis volatile plugin config.
  try {
    if (typeof pool?.getHosts === 'function') {
      const liveHosts = pool.getHosts();
      if (liveHosts && Object.prototype.hasOwnProperty.call(liveHosts, hostId) && typeof liveHosts[hostId] === 'object') {
        return { ...liveHosts[hostId], id: hostId };
      }
    }
  } catch { /* fall through */ }

  // 2. Settings service (describe() or get(ns)).
  try {
    const settings = ctx.get('settings');
    if (settings) {
      const { hosts } = readHostsDoc(settings);
      if (hosts && Object.prototype.hasOwnProperty.call(hosts, hostId) && typeof hosts[hostId] === 'object') {
        return { ...hosts[hostId], id: hostId };
      }
    }
  } catch { /* fall through */ }

  // 3. RAM-only ephemeral host registered by bare quick-connect.
  try {
    if (typeof pool?.getEphemeralHost === 'function') {
      const eph = pool.getEphemeralHost(hostId);
      if (eph && typeof eph === 'object') return { ...eph, id: hostId };
    }
  } catch { /* fall through */ }

  throw new Error(`remote host "${hostId}" is not configured — add it in SSH Connections`);
}

async function acquireRemote(ctx, hostId) {
  const pool = ctx.get('sshPool');
  if (!pool || typeof pool.acquire !== 'function') {
    throw new Error('sshPool service unavailable — is the @dsh-ssh/dsh-ssh host plugin bundle loaded?');
  }
  const cfg = getHostConfig(ctx, hostId);
  if (cfg.enabled === false) {
    throw new Error(`remote host "${cfg.name || hostId}" is disabled — enable it in SSH Connections`);
  }
  const conn = await pool.acquire(cfg);
  return { pool, conn, cfg };
}

function abortIfSignalled(exec) {
  if (exec && exec.signal && exec.signal.aborted) {
    const e = new Error('tool call aborted');
    e.name = 'AbortError';
    throw e;
  }
}

function resolveRemoteSandboxMode(ctx, exec) {
  const policy = ctx.get('sandboxPolicy');
  if (policy && typeof policy.resolve === 'function') {
    const resolved = policy.resolve(exec && exec.agent ? { session: exec.agent.session } : {});
    if (resolved && typeof resolved.mode === 'string') return resolved.mode;
  }
  const fsMode = ctx.get('fs')?.sandboxMode;
  if (fsMode !== undefined) return fsMode;
  const shellMode = ctx.get('shell')?.sandboxMode;
  if (shellMode !== undefined) return shellMode;
  return 'danger-full-access';
}

async function resolveRemoteEffectiveMode(ctx, exec, args, toolName, escalationModes, subject) {
  validateEscalationArgs(args.sandbox_permissions, args.justification);
  const standingMode = resolveRemoteSandboxMode(ctx, exec);
  if (args.sandbox_permissions === void 0 || args.justification === void 0) return standingMode;
  if (escalationModes.length === 0) {
    const capability = subject === 'command' ? 'executor' : 'filesystem';
    throw new Error(`sandbox_permissions is not available in this composition (no sandboxing ${capability} to escalate)`);
  }
  return approveEscalation(
    {
      requestedMode: args.sandbox_permissions,
      effectiveMode: standingMode,
      justification: args.justification,
      subject,
    },
    {
      approver: ctx.get('approval'),
      agent: exec.agent,
      callId: exec.callId,
      toolName,
      signal: exec.signal,
    },
  );
}

export const ROUTED_TOOL_NAMES = ['bash', 'read', 'write', 'edit', 'read_image', 'glob', 'grep', 'working_directory'];
export const ROUTED_TOOL_MARKER = Symbol('@dsh-ssh/dsh-ssh/routed-tool');

function buildRoutedToolDefinitions(ctx, config = {}) {
  const fsCaps = buildFsCaps(config);
  const backgroundEnabled = config.enableRunInBackground ?? true;
  const remoteRouting = config.remoteRouting === true;
  const bashEscalationModes = remoteRouting ? [] : (ctx.get('shell')?.sandboxMode === undefined ? [] : ESCALATION_TARGETS);
  const fsEscalationModes = remoteRouting ? [] : (ctx.get('fs')?.sandboxMode === undefined ? [] : ESCALATION_TARGETS);
  const searchCaps = buildSearchCaps(config);

  function delegateLocal(toolName, args, exec) {
    const official = ctx.tools.get(toolName);
    if (official === undefined) {
      throw new Error(`tool "${toolName}" is unavailable locally: the official implementation is not registered in this composition`);
    }
    return official.execute(args, exec);
  }

  return {
    bash: createBashTool({ ctx, backgroundEnabled, bashEscalationModes, delegateLocal, acquireRemote, abortIfSignalled, resolveRemoteEffectiveMode }),
    read: createReadTool({ ctx, fsCaps, delegateLocal, acquireRemote, abortIfSignalled }),
    write: createWriteTool({ ctx, fsCaps, fsEscalationModes, delegateLocal, acquireRemote, abortIfSignalled, resolveRemoteEffectiveMode }),
    edit: createEditTool({ ctx, fsCaps, fsEscalationModes, delegateLocal, acquireRemote, abortIfSignalled, resolveRemoteEffectiveMode }),
    read_image: createReadImageTool({ ctx, delegateLocal, acquireRemote, abortIfSignalled }),
    glob: createGlobTool({ ctx, searchCaps, delegateLocal, acquireRemote, abortIfSignalled }),
    grep: createGrepTool({ ctx, searchCaps, delegateLocal, acquireRemote, abortIfSignalled }),
    working_directory: createWorkingDirectoryTool({ ctx, delegateLocal, acquireRemote, abortIfSignalled }),
  };
}

export function registerRoutedTools(agentCtx, names, config = {}) {
  const defs = buildRoutedToolDefinitions(agentCtx, config);
  const registered = [];
  for (const toolName of names) {
    const def = defs[toolName];
    if (def === undefined) {
      throw new Error('[@dsh-ssh/dsh-ssh] unknown routed tool name "' + toolName + '" (expected one of: ' + ROUTED_TOOL_NAMES.join('/') + ')');
    }
    Object.defineProperty(def, ROUTED_TOOL_MARKER, { value: true });
    agentCtx.tools.register(def);
    registered.push(toolName);
  }
  return { names: registered };
}

export function apply(ctx, config = {}) {
  registerRoutedTools(ctx, ROUTED_TOOL_NAMES, config);
  ctx.logger?.info('[@dsh-ssh/dsh-ssh] tools registered: ' + ROUTED_TOOL_NAMES.join('/'));
}
