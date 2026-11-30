// @dsh-ssh/dsh-ssh — unit tests for DSH 0.2.2 adaptation, GitHub issue fixes,
// and bare (workspace-less) SSH mode. Zero network / real host dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createHmac } from 'node:crypto';
import { Context } from '@deepseek-ai/cordis';
import {
  checkHostKey,
  parseKnownHosts,
  appendKnownHost,
  SftpWrapper,
  SshError,
  HOST_KEY_UNKNOWN_STAGE,
  sshKeyFingerprint,
} from '../src/ssh-core.js';
import {
  BARE_SEGMENT,
  mapBareRemoteToLocal,
  mapLocalToRemote,
  mapRemoteToLocal,
  routeByCwd,
  isBareRoute,
} from '../src/router.js';
import {
  bareWorkspaceTitle,
  createBarePlaceholderDir,
} from '../src/placeholder.js';
import {
  PluginConfigSchema,
  PLUGIN_ENTRY_ID,
  readHostsFromConfig,
  readHostsFromSettings,
  configureSettingsPresentation,
} from '../src/settings.js';
import { mutationDenialMode } from '../src/policy.js';
import { buildHostConfig, parseQuickConnectTarget } from '../lib/hosts-model.js';
import { SshRemoteService } from '../src/remote.js';
import { createRemoteBashJobHooks } from '../src/remote-jobs.js';
import {
  SshPoolService,
  buildCapabilitySection,
  installRemotePromptHook,
  installToolRoutingHook,
} from '../index.js';
import { registerRoutedTools, ROUTED_TOOL_NAMES } from '../tools.js';
import { sniffImageMediaType } from '../tools/fs.js';

function makeKeyBlob(algo, bodyText) {
  const algoBuf = Buffer.from(algo, 'utf8');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(algoBuf.length, 0);
  return Buffer.concat([lenBuf, algoBuf, Buffer.from(bodyText, 'utf8')]);
}

// ── Issue #1 / PR #2: algorithm-aware checkHostKey ──────────────────────────
test('checkHostKey treats cross-keyType entries as unknown (TOFU), not false mismatch', () => {
  const ecdsaKey = makeKeyBlob('ecdsa-sha2-nistp256', 'ecdsa-payload-1');
  const edKey = makeKeyBlob('ssh-ed25519', 'ed25519-payload-1');
  const edKey2 = makeKeyBlob('ssh-ed25519', 'ed25519-payload-2');
  const entries = parseKnownHosts('203.0.113.10 ecdsa-sha2-nistp256 ' + ecdsaKey.toString('base64'));

  assert.equal(checkHostKey('203.0.113.10', 22, ecdsaKey, entries), 'match');
  assert.equal(checkHostKey('203.0.113.10', 22, edKey, entries), 'unknown');

  const bothEntries = parseKnownHosts(
    '203.0.113.10 ecdsa-sha2-nistp256 ' + ecdsaKey.toString('base64') + '\n'
    + '203.0.113.10 ssh-ed25519 ' + edKey.toString('base64'),
  );
  assert.equal(checkHostKey('203.0.113.10', 22, edKey, bothEntries), 'match');
  assert.equal(checkHostKey('203.0.113.10', 22, edKey2, bothEntries), 'mismatch');
});

test('checkHostKey supports hashed non-22 port entries and skips cross-keyType hashed entries', () => {
  const salt = Buffer.from('0123456789abcdef0123');
  const saltB64 = salt.toString('base64');
  const hashPort = createHmac('sha1', salt).update('[203.0.113.10]:2222').digest('base64');
  const ecdsaKey = makeKeyBlob('ecdsa-sha2-nistp256', 'ecdsa-payload');
  const edKey = makeKeyBlob('ssh-ed25519', 'ed25519-payload');
  const entries = parseKnownHosts(`|1|${saltB64}|${hashPort} ecdsa-sha2-nistp256 ${ecdsaKey.toString('base64')}`);

  assert.equal(checkHostKey('203.0.113.10', 2222, ecdsaKey, entries), 'match');
  assert.equal(checkHostKey('203.0.113.10', 2222, edKey, entries), 'unknown');
});

// ── Windows SFTP POSIX temp paths + appendKnownHost mkdir ───────────────────
test('SftpWrapper.writeFileAtomic always uses POSIX separators for remote temp path', async () => {
  const calls = [];
  const fakeSftp = {
    extensions: { 'posix-rename@openssh.com': '1' },
    writeFile(tmp, _data, cb) { calls.push(['writeFile', tmp]); cb(null); },
    ext_openssh_rename(tmp, dest, cb) { calls.push(['rename', tmp, dest]); cb(null); },
  };
  const wrapper = new SftpWrapper({ hostId: 'h1' }, fakeSftp);
  await wrapper.writeFileAtomic('/srv/app/config.json', Buffer.from('{}'));
  assert.equal(calls.length, 2);
  assert.ok(calls[0][1].startsWith('/srv/app/.dsh-tmp-config.json-'));
  assert.ok(!calls[0][1].includes('\\'), 'remote temp path must never contain Windows backslashes');
});

test('appendKnownHost auto-creates missing parent directory (e.g. ~/.ssh)', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-kh-'));
  const nested = path.join(tmp, 'nested', '.ssh', 'known_hosts');
  const key = makeKeyBlob('ssh-ed25519', 'test-key-payload');
  const res = await appendKnownHost(nested, '203.0.113.10', 22, 'ssh-ed25519', key.toString('base64'));
  assert.equal(res.appended, true);
  assert.ok(fs.existsSync(nested));
  fs.rmSync(tmp, { recursive: true, force: true });
});

// ── hosts-model fixes + parseQuickConnectTarget ─────────────────────────────
test('buildHostConfig honors explicit 3rd parameter newPassword', () => {
  const cfg = buildHostConfig({ name: 'box', host: '203.0.113.10', port: '22', user: 'alice', authType: 'password' }, 'h1', 'secret-123');
  assert.equal(cfg.auth.type, 'password');
  assert.equal(cfg.auth.password, 'secret-123');
});

test('parseQuickConnectTarget parses user@host, user@host:port, ssh -p, IPv6, and rejects bad input', () => {
  assert.deepEqual(parseQuickConnectTarget('alice@203.0.113.10'), { ok: true, user: 'alice', host: '203.0.113.10', port: 22 });
  assert.deepEqual(parseQuickConnectTarget('alice@203.0.113.10:2222'), { ok: true, user: 'alice', host: '203.0.113.10', port: 2222 });
  assert.deepEqual(parseQuickConnectTarget('ssh -p 2200 alice@203.0.113.10'), { ok: true, user: 'alice', host: '203.0.113.10', port: 2200 });
  assert.deepEqual(parseQuickConnectTarget('alice@[2001:db8::1]:2222'), { ok: true, user: 'alice', host: '2001:db8::1', port: 2222 });
  assert.equal(parseQuickConnectTarget('').ok, false);
  assert.equal(parseQuickConnectTarget('alice@203.0.113.10:99999').ok, false);
});

// ── DSH 0.2.2 Settings (Issue #4) ───────────────────────────────────────────
test('DSH 0.2 PluginConfigSchema + readHostsFromSettings + configureSettingsPresentation', () => {
  assert.ok(PluginConfigSchema);
  const volatileRef = { get: () => ({ h1: { id: 'h1', name: 'Box', host: '203.0.113.10', port: 22, user: 'alice', auth: { type: 'key' } } }) };
  assert.equal(readHostsFromConfig({ hosts: volatileRef }).h1.name, 'Box');

  const settings022 = {
    writable: true,
    describe: () => [{ ns: PLUGIN_ENTRY_ID, revision: 7, value: { hosts: { h1: { id: 'h1', name: 'Box', host: '203.0.113.10', port: 22, user: 'alice', auth: { type: 'password', password: 'pw' } } } } }],
  };
  const state = readHostsFromSettings(settings022);
  assert.equal(state.revision, 7);
  assert.equal(state.targetNs, PLUGIN_ENTRY_ID);
  assert.equal(state.hosts.h1.auth.password, 'pw');

  const calls = [];
  const ownerFiber = { uid: 42 };
  const fakeCtx = {
    settings: { configure: (opts, fiber) => { calls.push({ opts, fiber }); return () => {}; } },
    effect: (fn) => fn(),
  };
  configureSettingsPresentation(fakeCtx, ownerFiber);
  assert.deepEqual(calls, [{ opts: { auto: false }, fiber: ownerFiber }]);
});

// ── Bare SSH routing, placeholders, policy & SshRemoteService ───────────────
test('bare SSH routing (_bare) is distinct from workspace routes and never collides', () => {
  const env = { DSH_SSH_REMOTE_ROOT: '/tmp/dsh-bare-root' };
  const bareLocal = mapBareRemoteToLocal('h1', env);
  assert.ok(bareLocal.endsWith(path.sep + 'h1' + path.sep + BARE_SEGMENT));
  assert.deepEqual(mapLocalToRemote(bareLocal, env), { hostId: 'h1', remotePath: null, mode: 'bare' });
  const route = routeByCwd(bareLocal, env);
  assert.deepEqual(route, { kind: 'remote', mode: 'bare', hostId: 'h1', remoteCwd: null });
  assert.equal(isBareRoute(route), true);

  const wsLocal = mapRemoteToLocal('h1', '/srv/app', env);
  assert.equal(isBareRoute(routeByCwd(wsLocal, env)), false);
  assert.equal(bareWorkspaceTitle('Prod Box'), 'Prod Box (SSH)');
});

test('bare SSH policy allows /tmp and resolved $HOME under workspace-write, blocks under read-only', () => {
  assert.equal(mutationDenialMode('danger-full-access', '/etc/hosts', '/home/alice', { bare: true }), null);
  assert.equal(mutationDenialMode('read-only', '/home/alice/a.txt', '/home/alice', { bare: true }), 'read-only');
  assert.equal(mutationDenialMode('workspace-write', '/home/alice/a.txt', '/home/alice', { bare: true }), null);
  assert.equal(mutationDenialMode('workspace-write', '/tmp/scratch.txt', '/home/alice', { bare: true }), null);
  assert.equal(mutationDenialMode('workspace-write', '/etc/passwd', '/home/alice', { bare: true }), 'workspace-write');
});

test('SshRemoteService: createBarePlaceholder, connectBareQuick (ephemeral + TOFU + saved), trustHostKey unsaved target, pool invalidation', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-bare-svc-'));
  const khPath = path.join(tmp, '.ssh', 'known_hosts');
  const invalidated = [];
  const persisted = { hosts: { saved1: { id: 'saved1', name: 'SavedBox', host: '203.0.113.10', port: 22, user: 'alice', auth: { type: 'key' } } } };
  let rev = 1;
  const ephemeral = new Map();
  let nextTestRes = { ok: true, banner: 'ok' };

  const fakePool = {
    getHosts: () => persisted.hosts,
    setEphemeralHost: (cfg) => ephemeral.set(cfg.id, cfg),
    getEphemeralHost: (id) => ephemeral.get(id),
    deleteEphemeralHost: (id) => ephemeral.delete(id),
    invalidate: async (id) => { invalidated.push(id); },
    testConnection: async () => nextTestRes,
  };
  const fakeSettings = {
    writable: true,
    describe: () => [{ ns: PLUGIN_ENTRY_ID, revision: rev, value: { hosts: { ...persisted.hosts } } }],
    mutate: async (_ns, ops) => {
      for (const op of ops) {
        if (op.op === 'set' && op.path.length === 1 && op.path[0] === 'hosts') {
          persisted.hosts = op.value;
          rev += 1;
        }
      }
    },
  };
  const createdWorkspaces = [];
  const fakeRegistry = {
    create: async (localPath, title) => {
      createdWorkspaces.push({ localPath, title });
      return { title, setTitle: async () => {} };
    },
  };

  const svc = new SshRemoteService(new Context(), fakePool);
  svc.env = { DSH_HOME: tmp };
  svc.setSettingsApi(fakeSettings);
  svc.setWorkspaceRegistry(() => fakeRegistry);

  // 1. Saved host bare placeholder
  const bare1 = await svc.createBarePlaceholder('saved1');
  assert.equal(bare1.mode, 'bare');
  assert.equal(bare1.title, 'SavedBox (SSH)');
  assert.ok(fs.existsSync(bare1.localPath));
  assert.equal(createdWorkspaces[0].title, 'SavedBox (SSH)');

  // 2. Quick connect returns TOFU host-key-unknown before creating anything
  const rawKey = makeKeyBlob('ssh-ed25519', 'quick-host-key');
  const fp = sshKeyFingerprint(rawKey);
  nextTestRes = {
    ok: false,
    stage: HOST_KEY_UNKNOWN_STAGE,
    host: '203.0.113.20',
    port: 2222,
    fingerprint: fp,
    rawKeyBase64: rawKey.toString('base64'),
    keyType: 'ssh-ed25519',
  };
  const tofuRes = await svc.connectBareQuick({ host: '203.0.113.20', port: 2222, user: 'bob', auth: { type: 'key' } }, false);
  assert.equal(tofuRes.ok, false);
  assert.equal(tofuRes.stage, HOST_KEY_UNKNOWN_STAGE);
  assert.equal(ephemeral.size, 0);

  // 3. trustHostKey works for an unsaved host via 4th `target` arg
  const trusted = await svc.trustHostKey('', rawKey.toString('base64'), fp, { host: '203.0.113.20', port: 2222, knownHostsPath: khPath });
  assert.equal(trusted.ok, true);
  assert.equal(trusted.appended, true);

  // 4. Ephemeral quick connect succeeds without mutating persisted settings
  nextTestRes = { ok: true, banner: 'ok' };
  const quickEph = await svc.connectBareQuick({ host: '203.0.113.20', port: 2222, user: 'bob', auth: { type: 'key' } }, false);
  assert.equal(quickEph.ok, true);
  assert.equal(quickEph.saved, false);
  assert.equal(quickEph.mode, 'bare');
  assert.ok(ephemeral.has(quickEph.hostId));
  assert.equal(Object.prototype.hasOwnProperty.call(persisted.hosts, quickEph.hostId), false);

  // 5. Saved quick connect persists to settings + invalidates pool
  const quickSaved = await svc.connectBareQuick({ host: '203.0.113.30', port: 22, user: 'carol', auth: { type: 'key' } }, true);
  assert.equal(quickSaved.ok, true);
  assert.equal(quickSaved.saved, true);
  assert.ok(Object.prototype.hasOwnProperty.call(persisted.hosts, quickSaved.hostId));
  assert.ok(invalidated.includes(quickSaved.hostId));

  // 6. deleteHost invalidates pool
  await svc.deleteHost(quickSaved.hostId, rev);
  assert.equal(Object.prototype.hasOwnProperty.call(persisted.hosts, quickSaved.hostId), false);
  assert.ok(invalidated.filter((x) => x === quickSaved.hostId).length >= 2);

  fs.rmSync(tmp, { recursive: true, force: true });
});

// ── Tools: bash workdir + presentationMeta + working_directory + bare $HOME + 0.2 jobs ──
test('bash honors args.workdir, emits presentationMeta.cwd, and working_directory changes remote cwd in bare mode', async () => {
  const prevRoot = process.env.DSH_SSH_REMOTE_ROOT;
  process.env.DSH_SSH_REMOTE_ROOT = '/tmp/dsh-bare-tools-root';
  try {
    const execCalls = [];
    const jobStarts = [];
    const appendedChunks = [];
    const conn = {
      exec: async (cmd, opts) => {
        execCalls.push({ cmd, cwd: opts?.cwd });
        if (cmd.includes('HOME:-$(pwd)')) return { code: 0, signal: null, stdout: '/home/alice\n', stderr: '' };
        if (cmd.includes('echo $!')) return { code: 0, signal: null, stdout: '54321\n', stderr: '' };
        if (cmd.includes('kill -0')) return { code: 0, signal: null, stdout: 'DEAD\n', stderr: '' };
        return { code: 0, signal: null, stdout: 'ok\n', stderr: '' };
      },
      fs: async () => ({
        stat: async (p) => (p === '/var/log' || p === '/home/alice' ? { type: 'directory', size: 0, mtime: 0 } : undefined),
        readBytes: async () => Buffer.from('hello'),
        unlink: async () => {},
      }),
    };
    const pool = {
      getHosts: () => ({ h1: { id: 'h1', name: 'Box', host: '203.0.113.10', port: 22, user: 'alice', auth: { type: 'key' } } }),
      acquire: async () => conn,
      release: () => {},
    };
    const jobs = {
      start: (spec) => {
        jobStarts.push(spec);
        const hooks = spec.run({ append: (delta, opts) => appendedChunks.push({ delta, opts }) });
        hooks.cancel();
        return 'bash-1';
      },
    };
    const registered = new Map();
    const ctx = {
      tools: { register: (def) => registered.set(def.name, def), get: () => undefined },
      get: (k) => (k === 'sshPool' ? pool : k === 'jobs' ? jobs : undefined),
    };
    registerRoutedTools(ctx, ROUTED_TOOL_NAMES, { remoteRouting: true });

    const bareCwd = mapBareRemoteToLocal('h1');
    const sessionObj = { id: 'sess-bare-1', header: { cwd: bareCwd } };
    const exec = { agent: { id: 'sess-bare-1', session: sessionObj }, callId: 'call-1', rootCallId: 'root-1' };

    // 1. Initial bare bash resolves $HOME and honors relative workdir
    const bashDef = registered.get('bash');
    const r1 = await bashDef.execute({ command: 'pwd', description: 'print dir', workdir: 'sub' }, exec);
    assert.equal(r1.cwd, '/home/alice/sub');
    assert.deepEqual(bashDef.output.presentationMeta({}, r1), { cwd: '/home/alice/sub' });
    assert.equal(execCalls.at(-1).cwd, '/home/alice/sub');

    // 2. working_directory cd updates remote cwd for subsequent calls
    const wdDef = registered.get('working_directory');
    assert.deepEqual(await wdDef.execute({}, exec), { cwd: '/home/alice' });
    assert.deepEqual(await wdDef.execute({ cd: '/var/log' }, exec), { cwd: '/var/log' });
    await assert.rejects(() => wdDef.execute({ cd: '/does-not-exist' }, exec), /remote directory does not exist/);

    const r2 = await bashDef.execute({ command: 'ls', description: 'list log dir' }, exec);
    assert.equal(r2.cwd, '/var/log');

    // 3. Background job passes SessionId string owner + toolCall + workdir
    const bg = await bashDef.execute({ command: 'sleep 1', description: 'bg task', workdir: '/tmp', run_in_background: true }, exec);
    assert.equal(bg.kind, 'background');
    assert.equal(bg.cwd, '/tmp');
    assert.equal(jobStarts[0].owner, 'sess-bare-1');
    assert.deepEqual(jobStarts[0].toolCall, { callId: 'call-1', rootCallId: 'root-1' });
  } finally {
    if (prevRoot === undefined) delete process.env.DSH_SSH_REMOTE_ROOT;
    else process.env.DSH_SSH_REMOTE_ROOT = prevRoot;
  }
});

test('createRemoteBashJobHooks pushes incremental log deltas to DSH 0.2 handle.append', async () => {
  let logText = 'line1\n';
  let killed = false;
  const appended = [];
  const conn = {
    exec: async (cmd) => {
      if (cmd.startsWith('mkdir')) return { code: 0, stdout: '', stderr: '' };
      if (cmd.includes('echo $!')) return { code: 0, stdout: '12345\n', stderr: '' };
      if (cmd.includes('kill -TERM')) { killed = true; return { code: 0, stdout: '', stderr: '' }; }
      return { code: 0, stdout: killed ? 'DEAD\n' : 'ALIVE\n', stderr: '' };
    },
    fs: async () => ({
      readBytes: async (p) => (p.endsWith('.log') ? Buffer.from(logText) : Buffer.from('')),
      unlink: async () => {},
    }),
  };
  const hooks = createRemoteBashJobHooks({
    conn, cmd: 'echo hi', cwd: '/tmp', hostId: 'h1', jobDir: '/tmp/jobs', pollMs: 10,
    handle: { append: (delta, meta) => appended.push({ delta, meta }) },
  });
  await hooks._spawned;
  await hooks._refresh();
  logText = 'line1\nline2\n';
  await hooks._refresh();
  hooks.cancel();
  const outcome = await hooks.done;
  assert.equal(outcome.status, 'killed');
  assert.equal(appended.map((a) => a.delta).join(''), 'line1\nline2\n');
  assert.equal(appended[0].meta.channel, 'stdout');
});

test('sniffImageMediaType identifies PNG, JPEG, GIF, WebP without file extensions', () => {
  assert.equal(sniffImageMediaType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
  assert.equal(sniffImageMediaType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(sniffImageMediaType(Buffer.from('GIF89a...')), 'image/gif');
  assert.equal(sniffImageMediaType(Buffer.from('RIFF\x00\x00\x00\x00WEBP')), 'image/webp');
  assert.equal(sniffImageMediaType(Buffer.from('plain text')), undefined);
});

// ── System-prompt context rewrite + bare capability surface ──────────────────
test('installRemotePromptHook rewrites placeholder paths for remote sessions and skips local sessions', async () => {
  const prevRoot = process.env.DSH_SSH_REMOTE_ROOT;
  process.env.DSH_SSH_REMOTE_ROOT = '/tmp/dsh-prompt-root';
  try {
    let listener = null;
    const hostCtx = {
      on: (_evt, fn) => { listener = fn; return () => {}; },
      effect: () => () => {},
      get: (k) => (k === 'sshPool' ? { getHosts: () => ({ h1: { id: 'h1', name: 'DevBox' } }) } : undefined),
    };
    installRemotePromptHook(hostCtx);

    // Local session untouched
    const localAssembly = { contexts: [{ name: 'working-directory:current', text: 'Current working directory: "/local/dir".' }] };
    const outLocal = await listener({}, { agent: { session: { header: { cwd: '/local/dir' } } } }, async () => localAssembly);
    assert.equal(outLocal.contexts[0].text, 'Current working directory: "/local/dir".');

    // Remote bare session rewritten without leaking local placeholder path
    const bareLocal = mapBareRemoteToLocal('h1');
    const bareAssembly = {
      contexts: [
        { name: 'working-directory:current', text: `Current working directory: ${JSON.stringify(bareLocal)}.` },
        { name: 'sandbox:policy', text: `workspace: ${JSON.stringify(bareLocal)}.` },
      ],
    };
    const outBare = await listener({}, { agent: { session: { header: { cwd: bareLocal } } } }, async () => bareAssembly);
    assert.ok(!outBare.contexts[0].text.includes(bareLocal));
    assert.ok(outBare.contexts[0].text.includes('DevBox'));
    assert.ok(!outBare.contexts[1].text.includes(bareLocal));

    // Bare capability section mentions full SSH access mode and working_directory
    const cap = buildCapabilitySection({ kind: 'remote', mode: 'bare', hostId: 'h1', remoteCwd: null }, { hostLabel: 'DevBox' });
    assert.ok(cap.text.includes('完整 SSH 访问'));
    assert.ok(cap.text.includes('working_directory'));
  } finally {
    if (prevRoot === undefined) delete process.env.DSH_SSH_REMOTE_ROOT;
    else process.env.DSH_SSH_REMOTE_ROOT = prevRoot;
  }
});

// ── Client plugin: uiWorkspace / Desktop native picker / 3 directoryFlow holes / sidebar panel ──
test('client.js resolves uiWorkspace first, Desktop native bridge, all 3 directoryFlow holes, and sidebar panellist + main panel', async () => {
  const code = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  let loaded = null;
  globalThis.window = { __ModuleLoader__: { load: (opts) => { loaded = opts; } } };
  (0, eval)(code);
  const reactStub = { createElement: (t, p, ...c) => ({ t, p, c }), useState: () => [{}, () => {}], useEffect: () => {}, useRef: () => ({}), Fragment: 'Fragment' };
  const primStub = new Proxy({}, { get: (_t, k) => (typeof k === 'string' && !k.endsWith('16') && !k.endsWith('14') ? () => null : undefined) });
  const mod = loaded.factory((id) => (id === 'react' ? reactStub : primStub));

  const calls = [];
  const registered = [];
  const selectedPanels = [];
  const services = {
    layout: { selectPanel: (id) => selectedPanels.push(id) },
    uiWorkspace: {
      listDirectory: (p) => { calls.push(['uiWorkspace.listDirectory', p]); return Promise.resolve({ path: p || '/', entries: [] }); },
      createDirectory: (p, n) => { calls.push(['uiWorkspace.createDirectory', p, n]); return Promise.resolve(); },
      pickDirectory: () => { calls.push(['uiWorkspace.pickDirectory']); return Promise.resolve('/ui-picked'); },
    },
    workspaces: {
      listDirectory: () => { calls.push(['workspaces.listDirectory']); return Promise.resolve(); },
    },
  };
  const ctx = {
    get: (name) => services[name],
    effect: (fn) => { const d = fn(); return typeof d === 'function' ? d : () => {}; },
    on: () => () => {},
    inject: () => {},
    locale: { register: () => () => {}, bind: () => (k) => k },
    slots: {
      register: (opts) => { registered.push(opts); return () => {}; },
      inject: (_name, cb) => cb(),
    },
    remote: { $mount: () => Promise.resolve(() => {}), $on: () => () => {} },
  };

  mod.apply(ctx);

  const names = registered.map((r) => r.name);
  assert.ok(names.includes('main'));
  assert.ok(names.includes('sidebar.panellist'));
  assert.equal(names.includes('settings.section'), false);
  assert.equal(names.includes('settings.section.icon'), false);
  assert.equal(names.includes('sidebar.footer.action'), false);
  assert.ok(names.includes('conversation.hero.workspace.directoryFlow'));
  assert.ok(names.includes('sidebar.workspaces.directoryFlow'));
  assert.ok(names.includes('workspace.picker.directoryFlow'));

  const mainSlot = registered.find((r) => r.name === 'main');
  const navSlot = registered.find((r) => r.name === 'sidebar.panellist');
  assert.equal(mainSlot.key, 'ssh-hosts');
  assert.equal(navSlot.id, 'ssh-hosts');

  const flowSlot = registered.find((r) => r.name === 'workspace.picker.directoryFlow');
  assert.equal(flowSlot.priority, -1);
  const face = flowSlot.inject();
  face.openSshPanel();
  assert.deepEqual(selectedPanels, ['ssh-hosts']);
  await face.listDirectory('/tmp', new AbortController().signal);
  await face.createDirectory('/tmp', 'demo');
  assert.equal(await face.pickDirectory(), '/ui-picked');
  assert.deepEqual(calls, [
    ['uiWorkspace.listDirectory', '/tmp'],
    ['uiWorkspace.createDirectory', '/tmp', 'demo'],
    ['uiWorkspace.pickDirectory'],
  ]);

  // Electron Desktop bridge takes precedence for pickDirectory
  globalThis.__DSH_DIRECTORY_PICKER__ = { pick: async () => 'C:\\desktop-picked' };
  try {
    assert.equal(await face.pickDirectory(), 'C:\\desktop-picked');
  } finally {
    delete globalThis.__DSH_DIRECTORY_PICKER__;
  }
});
