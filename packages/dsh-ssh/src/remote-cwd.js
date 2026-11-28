// @dsh-ssh/dsh-ssh — per-session remote working directory tracker.
// Tracks dynamic remote cwd changes (via `working_directory` `cd`) and lazily
// resolves and caches the initial remote `$HOME` for bare SSH sessions.
import { posix } from 'node:path';

const cwdBySession = new WeakMap();
const cwdBySessionId = new Map();
const MAX_ID_CACHE = 512;

function sessionKey(agent) {
  const session = agent?.session;
  const id = typeof agent?.id === 'string' && agent.id.length > 0
    ? agent.id
    : (typeof session?.id === 'string' && session.id.length > 0 ? session.id : null);
  return { session: session && typeof session === 'object' ? session : null, id };
}

/** Normalize a remote POSIX absolute path; returns null for non-absolute values. */
export function normalizeRemotePosixDir(dir) {
  if (typeof dir !== 'string') return null;
  const trimmed = dir.trim();
  if (!trimmed.startsWith('/')) return null;
  const normalized = posix.normalize(trimmed);
  return normalized.length > 1 && normalized.endsWith('/') ? normalized.slice(0, -1) : normalized;
}

/** Parse a remote home directory from `printf '%s\n' "${HOME:-$(pwd)}"` stdout. */
export function parseRemoteHomeOutput(stdout) {
  const lines = String(stdout ?? '').split(/\r?\n/);
  for (const line of lines) {
    const normalized = normalizeRemotePosixDir(line);
    if (normalized !== null) return normalized;
  }
  return null;
}

/** Return the tracked remote working directory for an agent/session, if any. */
export function getTrackedRemoteCwd(agent) {
  const { session, id } = sessionKey(agent);
  if (session && cwdBySession.has(session)) return cwdBySession.get(session);
  if (id && cwdBySessionId.has(id)) return cwdBySessionId.get(id);
  return undefined;
}

/** Record the current remote working directory for an agent/session. */
export function setTrackedRemoteCwd(agent, remotePath) {
  const normalized = normalizeRemotePosixDir(remotePath);
  if (normalized === null) return null;
  const { session, id } = sessionKey(agent);
  if (session) cwdBySession.set(session, normalized);
  if (id) {
    if (!cwdBySessionId.has(id) && cwdBySessionId.size >= MAX_ID_CACHE) {
      const oldest = cwdBySessionId.keys().next().value;
      if (oldest !== undefined) cwdBySessionId.delete(oldest);
    }
    cwdBySessionId.set(id, normalized);
  }
  return normalized;
}

/** Clear the tracked remote working directory for an agent/session. */
export function clearTrackedRemoteCwd(agent) {
  const { session, id } = sessionKey(agent);
  if (session) cwdBySession.delete(session);
  if (id) cwdBySessionId.delete(id);
}

/**
 * Resolve the effective remote working directory for a tool invocation:
 *   1. Session-tracked cwd (from `working_directory` `cd` or cached bare `$HOME`)
 *   2. Workspace route's bound `route.remoteCwd`
 *   3. For bare SSH mode, probe remote `$HOME` (or `pwd`) once and cache it,
 *      falling back to `'/'` if the probe fails.
 */
export async function resolveSessionRemoteCwd(agent, route, conn) {
  const tracked = getTrackedRemoteCwd(agent);
  if (tracked) return tracked;
  if (route && typeof route.remoteCwd === 'string' && route.remoteCwd.startsWith('/')) {
    return route.remoteCwd;
  }
  if (conn && typeof conn.exec === 'function') {
    try {
      const res = await conn.exec('printf \'%s\\n\' "${HOME:-$(pwd)}"', { timeoutMs: 10_000 });
      if (res && res.code === 0) {
        const home = parseRemoteHomeOutput(res.stdout);
        if (home) {
          setTrackedRemoteCwd(agent, home);
          return home;
        }
      }
    } catch {
      // Fall back to root when home probing fails on restricted shells.
    }
  }
  setTrackedRemoteCwd(agent, '/');
  return '/';
}
