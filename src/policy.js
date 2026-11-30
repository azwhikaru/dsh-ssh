// @dsh-ssh/dsh-ssh — remote sandbox permission semantics.
// Because the remote host has no sandbox runner, mutation tools filter at the
// tool layer with a coarse policy mirroring official dsh-fs-sandbox containment:
//   - danger-full-access: allow everything
//   - workspace-write: allow inside the session's remote root (plus /tmp in bare mode)
//   - read-only: reject all writes
import { posix } from 'node:path';
import { FsError } from '@deepseek-ai/dsh-fs';
import { escalationHintMarker, sandboxDenialMarker } from '@deepseek-ai/dsh-sandbox';

// Lexical containment test: target equals workspaceRoot or lies beneath it.
export function isPathInsideWorkspace(targetPath, workspaceRoot) {
  if (typeof targetPath !== 'string' || typeof workspaceRoot !== 'string') return false;
  const target = posix.normalize(targetPath);
  let root = posix.normalize(workspaceRoot);
  if (root === '/') return true;
  if (root.endsWith('/')) root = root.slice(0, -1);
  if (root === '' || !posix.isAbsolute(root)) return false;
  if (target === root) return true;
  return target.startsWith(root + '/');
}

// Decide whether a mutation is denied under a mode: returns null (allowed) or
// the denying mode string.
export function mutationDenialMode(mode, resolvedRemotePath, remoteCwd, opts = {}) {
  switch (mode) {
    case 'danger-full-access': return null;
    case 'read-only': return 'read-only';
    case 'workspace-write': {
      if (isPathInsideWorkspace(resolvedRemotePath, remoteCwd)) return null;
      if (opts && opts.bare && isPathInsideWorkspace(resolvedRemotePath, '/tmp')) return null;
      return 'workspace-write';
    }
    default:
      return typeof mode === 'string' && mode.length > 0 ? mode : 'unknown';
  }
}

// Build an official-shaped denial error (thrown by write/edit; bash uses sandbox.denied).
export function sandboxDenialError(mode, subject = 'operation') {
  return new FsError(
    `${sandboxDenialMarker(mode)}\n${escalationHintMarker(subject)}`,
    'FS_SANDBOX_DENIED',
  );
}
