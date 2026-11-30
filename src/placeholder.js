// @dsh-ssh/dsh-ssh — placeholder directory creation for remote workspaces and bare SSH sessions.
// Pure with injectable fs/env so unit tests never touch the real disk.
import fs from 'node:fs';
import { mapBareRemoteToLocal, mapRemoteToLocal } from './router.js';

/** Minimum constraint for a valid remote path: non-empty absolute POSIX path. */
export function placeholderInvalidReason(hostId, remotePath) {
  if (typeof hostId !== 'string' || hostId.length === 0) return 'host id is required';
  if (typeof remotePath !== 'string' || remotePath.length === 0) return 'remote path is required';
  if (!remotePath.startsWith('/')) return 'remote path must be absolute';
  return null;
}

/** Basename of the remote POSIX path for workspace title display. */
export function placeholderDisplayName(remotePath) {
  const text = typeof remotePath === 'string' ? remotePath : '';
  const parts = text.split('/');
  while (parts.length > 1 && parts[parts.length - 1] === '') parts.pop();
  return parts.length > 1 ? parts[parts.length - 1] : 'root';
}

/**
 * Host display name: prefer configured name from host settings, else fall back to hostId.
 */
export function hostDisplayName(hosts, hostId) {
  const id = typeof hostId === 'string' ? hostId : '';
  const entry = hosts && typeof hosts === 'object' ? hosts[id] : undefined;
  const name = entry && typeof entry === 'object' ? entry.name : undefined;
  if (typeof name === 'string' && name.trim().length > 0) return name.trim();
  return id || '?';
}

/** Workspace title for a bound remote directory: `<hostName> / <basename>`. */
export function placeholderWorkspaceTitle(remotePath, hostName) {
  return hostName + ' / ' + placeholderDisplayName(remotePath);
}

/** Workspace title for a bare SSH session (no selected remote directory): `<hostName> (SSH)`. */
export function bareWorkspaceTitle(hostName) {
  return hostName + ' (SSH)';
}

/**
 * Create the local placeholder directory for a bound remote workspace.
 */
export async function createPlaceholderDir({ hostId, remotePath, env, fsImpl = fs }) {
  const reason = placeholderInvalidReason(hostId, remotePath);
  if (reason) throw new Error('createPlaceholder: ' + reason);
  const localPath = mapRemoteToLocal(hostId, remotePath, env);
  if (!localPath) {
    throw new Error('createPlaceholder: invalid host id ' + JSON.stringify(hostId) + ' (unsafe segment)');
  }
  const promises = fsImpl && typeof fsImpl === 'object' ? fsImpl.promises : undefined;
  if (!promises || typeof promises.mkdir !== 'function') {
    throw new Error('createPlaceholder: fs implementation has no promises.mkdir');
  }
  await promises.mkdir.call(promises, localPath, { recursive: true });
  return { localPath, hostId, remotePath };
}

/**
 * Create the local host-level placeholder directory for a bare SSH session
 * (`<remoteRoot>/<hostId>/_bare`), allowing a session to connect to a remote
 * host directly without picking a workspace directory.
 */
export async function createBarePlaceholderDir({ hostId, env, fsImpl = fs }) {
  if (typeof hostId !== 'string' || hostId.length === 0) {
    throw new Error('createBarePlaceholder: host id is required');
  }
  const localPath = mapBareRemoteToLocal(hostId, env);
  if (!localPath) {
    throw new Error('createBarePlaceholder: invalid host id ' + JSON.stringify(hostId) + ' (unsafe segment)');
  }
  const promises = fsImpl && typeof fsImpl === 'object' ? fsImpl.promises : undefined;
  if (!promises || typeof promises.mkdir !== 'function') {
    throw new Error('createBarePlaceholder: fs implementation has no promises.mkdir');
  }
  await promises.mkdir.call(promises, localPath, { recursive: true });
  return { localPath, hostId, remotePath: null, mode: 'bare' };
}
