// @dsh-ssh/dsh-ssh — placeholder-directory <-> remote-path routing.
// Plain ESM, zero dependencies (node:path/node:os only). Encodes both remote modes:
//   placeholder root remoteRoot() = <DSH_SSH_REMOTE_ROOT | $DSH_HOME || ~/.dsh>/remote
//   workspace mode: <root>/<hostId>/<base64url(absolute remote path)>
//   bare SSH mode:  <root>/<hostId>/_bare
// Every valid absolute POSIX path starts with '/' (0x2f), whose base64url starts
// with 'L', so the '_bare' marker is mathematically disjoint from encoded paths.
import os from 'node:os';
import path from 'node:path';
import { posix } from 'node:path';

export const BARE_SEGMENT = '_bare';

// Environment override precedence: DSH_SSH_REMOTE_ROOT > $DSH_HOME/remote > ~/.dsh/remote
export function remoteRoot(env = process.env) {
  if (env && env.DSH_SSH_REMOTE_ROOT) return path.resolve(String(env.DSH_SSH_REMOTE_ROOT));
  const dshHome = env && env.DSH_HOME ? String(env.DSH_HOME) : path.join(os.homedir(), '.dsh');
  return path.join(dshHome, 'remote');
}

// A hostId must be a safe single-segment directory name: alphanumeric start,
// optionally followed by . _ -, and must not be . or ...
export function isValidHostId(hostId) {
  if (typeof hostId !== 'string' || hostId.length === 0) return false;
  if (hostId === '.' || hostId === '..') return false;
  return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(hostId);
}

// Absolute remote path -> base64url (no padding): single segment, no '/'.
export function encodeRemotePath(remotePath) {
  return Buffer.from(String(remotePath), 'utf8').toString('base64url');
}

// base64url -> original string; null for invalid / non-canonical input (reversibility guard).
export function decodeRemotePath(encoded) {
  if (typeof encoded !== 'string' || encoded.length === 0) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  let text;
  try {
    text = Buffer.from(encoded, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  // Guarantee decode -> re-encode round-trip to reject ambiguous or padded input.
  if (encodeRemotePath(text) !== encoded) return null;
  return text;
}

// Remote workspace -> local placeholder path. Returns null when hostId is invalid.
export function mapRemoteToLocal(hostId, remotePath, env) {
  if (!isValidHostId(hostId)) return null;
  const root = remoteRoot(env);
  return path.join(root, hostId, encodeRemotePath(remotePath));
}

// Bare SSH host -> local host-level placeholder path (<root>/<hostId>/_bare).
export function mapBareRemoteToLocal(hostId, env) {
  if (!isValidHostId(hostId)) return null;
  const root = remoteRoot(env);
  return path.join(root, hostId, BARE_SEGMENT);
}

// Local path -> { hostId, remotePath, mode } | null.
// Requires exactly two segments beneath remoteRoot:
//   - <root>/<hostId>/_bare     -> { hostId, remotePath: null, mode: 'bare' }
//   - <root>/<hostId>/<encoded> -> { hostId, remotePath, mode: 'workspace' }
export function mapLocalToRemote(localPath, env) {
  if (typeof localPath !== 'string' || localPath.length === 0) return null;
  const root = remoteRoot(env);
  const rel = path.relative(root, localPath);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const segments = rel.split(path.sep);
  if (segments.length !== 2) return null;
  const hostId = segments[0];
  const segment = segments[1];
  if (!isValidHostId(hostId)) return null;
  if (segment === BARE_SEGMENT) {
    return { hostId, remotePath: null, mode: 'bare' };
  }
  const remotePath = decodeRemotePath(segment);
  if (remotePath === null) return null;
  if (!path.isAbsolute(remotePath) || !remotePath.startsWith('/')) return null;
  return { hostId, remotePath, mode: 'workspace' };
}

// Routing entry: placeholder path -> remote (workspace or bare), otherwise local (never throws).
export function routeByCwd(cwd, env) {
  const mapped = mapLocalToRemote(cwd, env);
  if (mapped === null) return { kind: 'local' };
  if (mapped.mode === 'bare') {
    return { kind: 'remote', mode: 'bare', hostId: mapped.hostId, remoteCwd: null };
  }
  return { kind: 'remote', mode: 'workspace', hostId: mapped.hostId, remoteCwd: mapped.remotePath };
}

export function isBareRoute(route) {
  return Boolean(route && route.kind === 'remote' && route.mode === 'bare');
}

// Remote path resolution: relative paths resolve against remoteCwd; paths under
// placeholderCwd are re-anchored onto remoteCwd; other absolute POSIX paths pass
// through after lexical normalization.
export function resolveRemotePath(requestedPath, remoteCwd, placeholderCwd) {
  const baseCwd = typeof remoteCwd === 'string' && remoteCwd.startsWith('/') ? remoteCwd : '/';
  if (!posix.isAbsolute(requestedPath)) {
    if (placeholderCwd) {
      const rel = path.relative(placeholderCwd, requestedPath);
      if (rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)) {
        return posix.join(baseCwd, rel.split(path.sep).join('/'));
      }
    }
    return posix.resolve(baseCwd, requestedPath);
  }
  if (placeholderCwd) {
    const rel = posix.relative(placeholderCwd, requestedPath);
    if (rel !== '' && !rel.startsWith('..') && !posix.isAbsolute(rel)) {
      return posix.join(baseCwd, rel);
    }
  }
  return posix.normalize(requestedPath);
}
