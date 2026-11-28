// Static self-check for packages/dsh-ssh/client.js (run from repo root; no network needed).
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const code = readFileSync('packages/dsh-ssh/client.js', 'utf8');

const element = (type, props, ...children) => ({ type, props, children });
const reactStub = {
  createElement: element,
  useState: () => [{}, () => {}],
  useEffect: () => {},
  useRef: () => ({}),
  Fragment: 'Fragment',
};
const required = new Set();
const primitivesUsed = new Set();

// Verified export surface of @deepseek-ai/dsh-client-ui-primitives.
const KNOWN_PRIMITIVES = new Set([
  'Button', 'Input', 'Menu', 'Modal', 'StateDot', 'Pill', 'Checkbox', 'Switch', 'Tooltip',
  'IconPlusOutlineRegular', 'IconEditOutlineRegular', 'IconTrashOutlineRegular',
  'IconCheckOutlineRegular', 'IconRefreshOutlineRegular', 'IconCloseOutlineRegular',
  'IconLoadingOutlineRegular', 'IconFolderCloseRegular', 'IconFolderOpenOutlineRegular',
  'IconFolderOpenRegular', 'IconChevronDownOutlineRegular',
  'IconGlobeOutlineRegular', 'IconLinkOutlineRegular', 'IconShieldOutlineRegular',
  // Fallback names allowed as secondary options in || expressions:
  'IconPlusOutline16', 'IconEditOutline16', 'IconTrashOutline16',
  'IconCheckOutline16', 'IconRefreshOutline16', 'IconCloseOutline16',
  'IconLoadingOutline16', 'IconFolderClose16', 'IconChevronDownOutline14',
]);

const primitivesStub = new Proxy({}, {
  get: (_t, key) => {
    if (typeof key !== 'string') return undefined;
    primitivesUsed.add(key);
    if (key.endsWith('16') || key.endsWith('14')) return undefined;
    return (props) => element(key, props);
  },
});

const requireStub = (id) => {
  required.add(id);
  if (id === 'react') return reactStub;
  if (id === '@deepseek-ai/dsh-client-ui-primitives') return primitivesStub;
  throw new Error('client.js required an unexpected module: ' + id);
};

globalThis.window = {};
let loaded = null;
window.__ModuleLoader__ = { load: (opts) => { loaded = opts; } };

(0, eval)(code);

assert.ok(loaded, 'window.__ModuleLoader__.load was not called');
assert.equal(loaded.id, '@dsh-ssh/dsh-ssh');
const mod = loaded.factory(requireStub);
assert.equal(typeof mod.apply, 'function', 'factory must export apply');
assert.deepEqual([...mod.inject], ['slots', 'locale', 'remote']);
assert.deepEqual([...required], ['react', '@deepseek-ai/dsh-client-ui-primitives']);

for (const key of primitivesUsed) {
  assert.ok(KNOWN_PRIMITIVES.has(key), 'unexpected primitives export accessed by client.js: ' + key);
}

// Inline Typert descriptors must mirror lib/typert-contribution.js verbatim,
// and strictCodec must expose `create: function () { ... }`.
assert.ok(code.includes('create: function ()'), 'strictCodec must use create() factory');
const lib = await import('../lib/typert-contribution.js');
const sq = (value) => "'" + String(value).replaceAll("'", "\\'") + "'";
for (const d of lib.CLIENT_TYPERT_REMOTE.descriptors) {
  const params = d.parameters.map((p) => p.name);
  const resultType = d.result.typeSymbol.split('#')[1];
  const line = 'remoteDescriptor(' + sq(d.method) + ', [' + params.map(sq).join(', ') + '], ' + sq(resultType) + ')';
  assert.ok(code.includes(line), 'client.js must inline descriptor line: ' + line);
}

// All three directoryFlow holes must be registered at priority -1.
for (const hole of [
  'conversation.hero.workspace.directoryFlow',
  'sidebar.workspaces.directoryFlow',
  'workspace.picker.directoryFlow',
]) {
  assert.ok(code.includes(hole), 'client.js must reference directoryFlow hole: ' + hole);
}

// Fragile BashSshRow / hashed CSS override must stay absent.
assert.ok(!code.includes('CY-8Ka_'), 'client.js must not hardcode hashed BashRow CSS class names');
assert.ok(!code.includes('tool.call.toolview'), 'client.js should rely on presentationMeta.cwd rather than shadowing tool.call.toolview');

// SSH Connections lives in the left sidebar (`sidebar.panellist` + `main`), not Settings or sidebar footer.
assert.ok(code.includes('"sidebar.panellist"'), 'client.js must register sidebar.panellist');
assert.ok(code.includes('"main"'), 'client.js must register main panel');
assert.ok(!code.includes('"settings.section"'), 'client.js must not register settings.section');
assert.ok(!code.includes('"settings.section.icon"'), 'client.js must not register settings.section.icon');
assert.ok(!code.includes('"sidebar.footer.action"'), 'client.js must not register sidebar.footer.action');
assert.ok(!code.includes('QuickSshFooterAction'), 'client.js must not define QuickSshFooterAction');

// Key UI features: fixed-height viewport, loading overlay, profile enable switch, latency, passphrase, key picker, full SSH access label.
assert.ok(code.includes('function SshHostsPage'), 'client.js must define SshHostsPage');
assert.ok(code.includes('function SshPanelIcon'), 'client.js must define SshPanelIcon');
assert.ok(code.includes('function DirectoryFlowCombined'), 'client.js must define DirectoryFlowCombined');
assert.ok(code.includes('function LocalFlowBody'), 'client.js must define LocalFlowBody');
assert.ok(code.includes('function RemoteFlowBody'), 'client.js must define RemoteFlowBody');
assert.ok(code.includes('dsh-dir-viewport'), 'client.js must use fixed-height directory viewport');
assert.ok(code.includes('dsh-dir-overlay'), 'client.js must render loading overlay inside viewport');
assert.ok(code.includes('toggleHostEnabled'), 'client.js must support per-profile enable/disable switch');
assert.ok(code.includes('isHostEnabled'), 'client.js must filter disabled hosts in workspace picker');
assert.ok(code.includes('formatTestOkLabel'), 'client.js must format test connection latency');
assert.ok(code.includes('isHostPassphraseSet'), 'client.js must support encrypted key passphrase state');
assert.ok(code.includes('pickPrivateKeyFile'), 'client.js must invoke native private key file picker');
assert.ok(code.includes('"useBare": "完整 SSH 访问"'), 'bare SSH button must be labeled 完整 SSH 访问');
assert.ok(code.includes("ctx.get('uiWorkspace')"), 'client.js must resolve local directory trio via uiWorkspace first');
assert.ok(code.includes('ctx.locale.register("workspace.ssh"'), 'workspace.ssh locale must be registered');

// Removed verbose helper blurbs and placeholder wording must not reappear.
for (const banned of [
  '选择本机或远程主机上的目录作为工作区',
  '此会话的命令与文件在',
  '把另一台机器的目录作为工作区',
  '直接裸连（不选目录）',
  '"useBare": "完全权限"',
  '留空',
  '已设密码',
  '已设口令',
]) {
  assert.ok(!code.includes(banned), 'client.js must not include removed copy: ' + banned);
}

console.log('client.js static self-check OK');
console.log('  id =', loaded.id);
console.log('  inject =', JSON.stringify(mod.inject));
console.log('  requires =', JSON.stringify([...required]));
console.log('  endpoints =', lib.CLIENT_TYPERT_REMOTE.descriptors.length);
