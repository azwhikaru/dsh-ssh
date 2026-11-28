// @dsh-ssh/dsh-ssh — unit tests for directory metadata, connection latency,
// encrypted private key passphrases, native key file picker, and portable manifest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Context } from '@deepseek-ai/cordis';
import {
  formatPosixMode,
  parseSftpLongname,
  SftpWrapper,
  SshConn,
  SshPool,
} from '../src/ssh-core.js';
import { ExecFs } from '../src/exec-fs.js';
import { pickPrivateKeyFile } from '../src/file-picker.js';
import { SshRemoteService } from '../src/remote.js';
import {
  buildHostConfig,
  hostsSecretsList,
  isHostEnabled,
  isHostPassphraseSet,
  mergeHostPatch,
  mergeTestConfig,
  passphraseSecretPathFor,
  redactHosts,
} from '../lib/hosts-model.js';
import { ROUTED_TOOL_NAMES } from '../tools.js';

// ── Directory metadata: SFTP + ExecFs (GNU find & BusyBox ls fallback) ──────
test('formatPosixMode & parseSftpLongname extract symbolic permissions, owner, and group', () => {
  assert.equal(formatPosixMode(0o040755, 'dir'), 'drwxr-xr-x');
  assert.equal(formatPosixMode(0o100644, 'file'), '-rw-r--r--');
  assert.equal(formatPosixMode(0o104755, 'file'), '-rwsr-xr-x');
  assert.equal(formatPosixMode(0o041777, 'dir'), 'drwxrwxrwt');

  assert.deepEqual(
    parseSftpLongname('drwxr-x---    4 alice    deploy       4096 Nov 28 10:15 app'),
    { permissions: 'drwxr-x---', owner: 'alice', group: 'deploy' },
  );
  // Minimal SFTP servers (e.g. Dropbear) may emit '?' for link count.
  assert.deepEqual(
    parseSftpLongname('drwxr-xr-x    ? root     root         4096 Jan 10 14:36 .cache'),
    { permissions: 'drwxr-xr-x', owner: 'root', group: 'root' },
  );
  assert.deepEqual(parseSftpLongname(''), {});
});

test('SftpWrapper.listDir returns permissions, owner, group, and mtime with attrs fallback', async () => {
  const fakeSftp = {
    readdir(_p, cb) {
      cb(null, [
        {
          filename: 'srv',
          longname: 'drwxr-xr-x 2 root wheel 4096 Nov 28 10:00 srv',
          attrs: { isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false, size: 4096, mtime: 1732788000, mode: 0o040755, uid: 0, gid: 0 },
        },
        {
          filename: 'data.bin',
          longname: '',
          attrs: { isDirectory: () => false, isFile: () => true, isSymbolicLink: () => false, size: 128, mtime: 1732788100, mode: 0o100600, uid: 1000, gid: 1001 },
        },
      ]);
    },
  };
  const wrapper = new SftpWrapper({ hostId: 'h1' }, fakeSftp);
  const list = await wrapper.listDir('/');
  assert.equal(list.length, 2);
  assert.deepEqual(list[0], {
    name: 'srv', type: 'dir', size: 4096, mtime: 1732788000,
    permissions: 'drwxr-xr-x', owner: 'root', group: 'wheel',
  });
  assert.deepEqual(list[1], {
    name: 'data.bin', type: 'file', size: 128, mtime: 1732788100,
    permissions: '-rw-------', owner: '1000', group: '1001',
  });
});

test('ExecFs.listDir parses 7-column GNU find metadata and falls back to BusyBox/Alpine ls -la', async () => {
  // 1. GNU find -printf with permissions, owner, group
  const gnuConn = {
    hostId: 'h1',
    exec: async () => ({
      code: 0,
      signal: null,
      stdout: 'd\tdrwxr-xr-x\talice\tstaff\t4096\t1732788000.5\tworkspace\nf\t-rw-r--r--\talice\tstaff\t42\t1732788123.0\tnotes.txt\n',
      stderr: '',
    }),
  };
  const gnuEntries = await new ExecFs(gnuConn).listDir('/home/alice');
  assert.deepEqual(gnuEntries[0], {
    name: 'workspace', type: 'dir', size: 4096, mtime: 1732788000,
    permissions: 'drwxr-xr-x', owner: 'alice', group: 'staff',
  });
  assert.deepEqual(gnuEntries[1], {
    name: 'notes.txt', type: 'file', size: 42, mtime: 1732788123,
    permissions: '-rw-r--r--', owner: 'alice', group: 'staff',
  });

  // 2. BusyBox find lacks -printf -> falls back to ls -la --full-time
  const alpineConn = {
    hostId: 'h2',
    exec: async (cmd) => {
      if (cmd.startsWith('find ')) return { code: 1, signal: null, stdout: '', stderr: 'find: unrecognized: -printf' };
      return {
        code: 0,
        signal: null,
        stdout: [
          'total 12',
          'drwxr-xr-x    1 root     root          4096 2026-11-28 10:15:00 +0000 .',
          'drwxr-xr-x    1 root     root          4096 2026-11-28 10:15:00 +0000 ..',
          'drwxr-x---    2 alpine   users         4096 2026-11-28 10:20:00 +0000 projects',
          'lrwxrwxrwx    1 root     root             7 2026-11-28 10:21:00 +0000 current -> projects',
        ].join('\n'),
        stderr: '',
      };
    },
  };
  const alpineEntries = await new ExecFs(alpineConn).listDir('/home/alpine');
  assert.equal(alpineEntries.length, 2);
  assert.equal(alpineEntries[0].name, 'projects');
  assert.equal(alpineEntries[0].type, 'dir');
  assert.equal(alpineEntries[0].permissions, 'drwxr-x---');
  assert.equal(alpineEntries[0].owner, 'alpine');
  assert.equal(alpineEntries[0].group, 'users');
  assert.ok(Number.isFinite(alpineEntries[0].mtime));
  assert.equal(alpineEntries[1].name, 'current');
  assert.equal(alpineEntries[1].type, 'link');
});

// ── Encrypted private key passphrase semantics ──────────────────────────────
test('encrypted key passphrase: build, merge (preserve/overwrite/clear/switch), redact, secrets, and test merge', () => {
  const created = buildHostConfig({
    name: 'KeyBox', host: '203.0.113.10', port: '22', user: 'alice',
    authType: 'key', privateKeyPath: '~/.ssh/id_ed25519', newPassphrase: 'my pass phrase',
  }, 'k1');
  assert.deepEqual(created.auth, {
    type: 'key',
    privateKeyPath: '~/.ssh/id_ed25519',
    passphrase: 'my pass phrase',
  });

  // Blank edit preserves stored passphrase
  const preserved = mergeHostPatch(created, { name: 'KeyBox2', auth: { type: 'key', privateKeyPath: '~/.ssh/id_ed25519' } }, 'k1');
  assert.equal(preserved.auth.passphrase, 'my pass phrase');

  // Explicit clearPassphrase removes stored passphrase
  const clearedPatch = buildHostConfig({
    name: 'KeyBox2', host: '203.0.113.10', port: '22', user: 'alice',
    authType: 'key', privateKeyPath: '~/.ssh/id_ed25519', clearPassphrase: true,
  }, 'k1');
  const cleared = mergeHostPatch(created, clearedPatch, 'k1');
  assert.equal(Object.prototype.hasOwnProperty.call(cleared.auth, 'passphrase'), false);

  // Switching to password drops passphrase
  const switched = mergeHostPatch(created, { auth: { type: 'password', password: 'pw' } }, 'k1');
  assert.deepEqual(switched.auth, { type: 'password', password: 'pw' });

  // Redaction strips passphrase and emits secret slot
  const redacted = redactHosts({ k1: created });
  assert.equal(Object.prototype.hasOwnProperty.call(redacted.k1.auth, 'passphrase'), false);
  assert.equal(created.auth.passphrase, 'my pass phrase');

  const secrets = hostsSecretsList({ k1: created });
  assert.deepEqual(secrets, [{ path: passphraseSecretPathFor('k1'), set: true }]);
  assert.equal(isHostPassphraseSet(secrets, 'k1'), true);
  assert.equal(isHostPassphraseSet(secrets, 'other'), false);

  // mergeTestConfig fills stored passphrase unless clearPassphrase is true
  const testMerged = mergeTestConfig({ id: 'k1', host: '203.0.113.10', user: 'alice', auth: { type: 'key' } }, created);
  assert.equal(testMerged.auth.passphrase, 'my pass phrase');
  assert.equal(testMerged.auth.privateKeyPath, '~/.ssh/id_ed25519');

  const testCleared = mergeTestConfig({ id: 'k1', host: '203.0.113.10', user: 'alice', auth: { type: 'key', clearPassphrase: true } }, created);
  assert.equal(Object.prototype.hasOwnProperty.call(testCleared.auth, 'passphrase'), false);
});

// ── Connection latency measurement ──────────────────────────────────────────
test('SshPool.testConnection returns numeric latencyMs and connectMs', async () => {
  const origConnect = SshConn.prototype.connect;
  const origExec = SshConn.prototype.exec;
  const origDispose = SshConn.prototype.dispose;
  try {
    SshConn.prototype.connect = async function () {
      await new Promise((r) => setTimeout(r, 5));
      return this;
    };
    SshConn.prototype.exec = async function () {
      await new Promise((r) => setTimeout(r, 8));
      return { code: 0, signal: null, stdout: 'ok\n', stderr: '' };
    };
    SshConn.prototype.dispose = async function () {};

    const pool = new SshPool();
    const res = await pool.testConnection({ host: '203.0.113.10', port: 22, user: 'alice', auth: { type: 'key' } });
    assert.equal(res.ok, true);
    assert.equal(res.banner, 'ok');
    assert.equal(typeof res.latencyMs, 'number');
    assert.equal(typeof res.connectMs, 'number');
    assert.ok(res.latencyMs >= 0);
    assert.ok(res.connectMs >= 0);
  } finally {
    SshConn.prototype.connect = origConnect;
    SshConn.prototype.exec = origExec;
    SshConn.prototype.dispose = origDispose;
  }
});

// ── Native OS file picker ───────────────────────────────────────────────────
test('pickPrivateKeyFile invokes platform-native dialogs and handles selection/cancel/unsupported', async () => {
  // Windows selection
  const winCalls = [];
  const winRes = await pickPrivateKeyFile({ title: 'Pick Key' }, {
    platform: 'win32',
    homedir: () => 'C:\\Users\\alice',
    existsSync: () => true,
    execFileImpl: (file, args, _opts, cb) => {
      winCalls.push({ file, args });
      cb(null, 'C:\\Users\\alice\\.ssh\\id_ed25519\r\n', '');
    },
  });
  assert.equal(winCalls[0].file, 'powershell.exe');
  assert.ok(winCalls[0].args.includes('-STA'));
  assert.deepEqual(winRes, { ok: true, canceled: false, path: 'C:\\Users\\alice\\.ssh\\id_ed25519' });

  // macOS cancel (-128)
  const macCancel = await pickPrivateKeyFile({}, {
    platform: 'darwin',
    homedir: () => '/Users/alice',
    existsSync: () => true,
    execFileImpl: (_file, _args, _opts, cb) => {
      const err = new Error('User canceled (-128)');
      cb(err, '', 'execution error: User canceled. (-128)');
    },
  });
  assert.deepEqual(macCancel, { ok: true, canceled: true, path: null });

  // Linux unsupported (no zenity/kdialog)
  const linuxMissing = await pickPrivateKeyFile({}, {
    platform: 'linux',
    homedir: () => '/home/alice',
    existsSync: () => true,
    execFileImpl: (_file, _args, _opts, cb) => {
      const err = new Error('not found');
      err.code = 'ENOENT';
      cb(err, '', '');
    },
  });
  assert.equal(linuxMissing.ok, false);
  assert.equal(linuxMissing.unsupported, true);
});

// ── SshRemoteService metadata pass-through & key picker RPC ─────────────────
test('SshRemoteService.listRemoteDir preserves metadata fields and pickPrivateKeyFile delegates cleanly', async () => {
  const fakePool = {
    acquire: async () => ({
      fs: async () => ({
        listDir: async () => [
          { name: 'b.txt', type: 'file', size: 10, mtime: 1732788000, permissions: '-rw-r--r--', owner: 'alice', group: 'staff' },
          { name: 'a-dir', type: 'dir', size: 4096, mtime: 1732788100, permissions: 'drwxr-xr-x', owner: 'alice', group: 'staff' },
        ],
      }),
    }),
  };
  const svc = new SshRemoteService(new Context(), fakePool);
  svc.setStoredResolver(() => ({ id: 'h1', host: '203.0.113.10', port: 22, user: 'alice', auth: { type: 'key' } }));
  svc.filePicker = async (opts) => ({ ok: true, canceled: false, path: '/home/alice/.ssh/id_rsa', title: opts.title });

  const entries = await svc.listRemoteDir('h1', '/srv');
  assert.equal(entries[0].name, 'a-dir');
  assert.equal(entries[0].permissions, 'drwxr-xr-x');
  assert.equal(entries[0].owner, 'alice');
  assert.equal(entries[0].group, 'staff');
  assert.equal(entries[1].name, 'b.txt');
  assert.equal(entries[1].permissions, '-rw-r--r--');

  const picked = await svc.pickPrivateKeyFile({ title: 'Choose Key' });
  assert.equal(picked.ok, true);
  assert.equal(picked.path, '/home/alice/.ssh/id_rsa');
});

// ── Portability: no tight upper version ceilings in package.json ────────────
test('package.json peerDependencies avoid tight DSH upper version locks', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  for (const [dep, range] of Object.entries(pkg.peerDependencies || {})) {
    assert.ok(!String(range).includes('<0.3'), `peer ${dep} should not hard-cap at <0.3: ${range}`);
    assert.ok(!String(range).includes('-rc.'), `peer ${dep} should not pin prerelease range: ${range}`);
  }
  assert.equal(pkg.dsh?.client?.inject?.includes('@deepseek-ai/dsh-client-ui-sidebar'), true);
  assert.equal(pkg.dsh?.client?.inject?.includes('@deepseek-ai/dsh-client-ui-layout'), true);
  assert.equal(pkg.dsh?.client?.inject?.includes('@deepseek-ai/dsh-client-ui-settings'), false);
});

// ── BusyBox standard `ls -la` date parsing ──────────────────────────────────
test('ExecFs.listDir parses standard ls -la (month/day/time and month/day/year) timestamps', async () => {
  const conn = {
    hostId: 'h-busy',
    exec: async (cmd) => {
      if (cmd.startsWith('find ')) return { code: 1, signal: null, stdout: '', stderr: '' };
      return {
        code: 0,
        signal: null,
        stdout: [
          'total 16',
          'drwxr-xr-x    2 root     root          4096 Jan 10 14:36 .cache',
          'drwxr-xr-x    2 root     root          4096 Dec 23  2025 .config',
          '-rw-------    1 root     root           128 Nov 22 13:45 .ash_history',
        ].join('\n'),
        stderr: '',
      };
    },
  };
  const entries = await new ExecFs(conn).listDir('/root');
  assert.equal(entries.length, 3);
  assert.equal(entries[0].permissions, 'drwxr-xr-x');
  assert.equal(entries[0].owner, 'root');
  assert.equal(entries[0].group, 'root');
  assert.ok(Number.isFinite(entries[0].mtime));
  assert.equal(entries[1].name, '.config');
  assert.equal(new Date(entries[1].mtime * 1000).getFullYear(), 2025);
});

// ── Multi-host profile enable / disable semantics ───────────────────────────
test('host profile enabled toggle defaults true, persists on patch, and blocks connections when disabled', async () => {
  assert.equal(isHostEnabled({ id: 'h1' }), true);
  assert.equal(isHostEnabled({ id: 'h1', enabled: true }), true);
  assert.equal(isHostEnabled({ id: 'h1', enabled: false }), false);

  const built = buildHostConfig({ name: 'Box', host: '203.0.113.10', port: '22', user: 'root', authType: 'key' }, 'h1');
  assert.equal(built.enabled, true);

  const disabled = mergeHostPatch(built, { enabled: false }, 'h1');
  assert.equal(disabled.enabled, false);
  assert.equal(disabled.host, '203.0.113.10');

  const reenabled = mergeHostPatch(disabled, { enabled: true }, 'h1');
  assert.equal(reenabled.enabled, true);

  const svc = new SshRemoteService(new Context(), { acquire: async () => { throw new Error('should not acquire'); } });
  svc.setStoredResolver(() => disabled);
  await assert.rejects(() => svc.listRemoteDir('h1', '/root'), (e) => e.stage === 'host-disabled');
  await assert.rejects(() => svc.createPlaceholder('h1', '/root'), (e) => e.stage === 'host-disabled');
  await assert.rejects(() => svc.createBarePlaceholder('h1'), (e) => e.stage === 'host-disabled');
});

// ── Security audit: local credential isolation from model ───────────────────
test('credentials never leak via key-read errors, auth error text, or model-facing tool list', async () => {
  const secretPath = '/nonexistent/private/super-secret-dir/id_ed25519_custom';
  const conn = new SshConn({
    id: 'sec-1',
    host: '203.0.113.10',
    port: 22,
    user: 'alice',
    auth: { type: 'key', privateKeyPath: secretPath, passphrase: 'TOP_SECRET_PASSPHRASE' },
  });
  await assert.rejects(
    () => conn._loadPrivateKey(),
    (err) => err.stage === 'auth-key' && !err.message.includes(secretPath) && !err.message.includes('TOP_SECRET_PASSPHRASE'),
  );

  const pwConn = new SshConn({
    id: 'sec-2',
    host: '203.0.113.10',
    user: 'alice',
    auth: { type: 'password', password: 'SUPER_SECRET_PASSWORD' },
  });
  const scrubbed = pwConn._sanitizeAuthMessage('auth failed for SUPER_SECRET_PASSWORD');
  assert.ok(!scrubbed.includes('SUPER_SECRET_PASSWORD'));
  assert.ok(scrubbed.includes('[redacted]'));

  // Only file/shell/search/cwd tools are exposed to the LLM; never host/key management RPCs.
  for (const forbidden of ['listHosts', 'saveHost', 'deleteHost', 'testConnection', 'pickPrivateKeyFile', 'trustHostKey']) {
    assert.equal(ROUTED_TOOL_NAMES.includes(forbidden), false);
  }
});
