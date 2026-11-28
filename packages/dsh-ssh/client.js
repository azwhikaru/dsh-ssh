// @dsh-ssh/dsh-ssh — client plugin (web / Electron Desktop).
// Self-contained classic script loaded via window.__ModuleLoader__.load.
// Pure model helpers mirror lib/hosts-model.js and Typert descriptors mirror
// lib/typert-contribution.js (the web ModuleLoader does not resolve relative imports).
window.__ModuleLoader__.load({
  id: "@dsh-ssh/dsh-ssh",
  factory: function (require) {
    var React = require("react");
    var primitives = require("@deepseek-ai/dsh-client-ui-primitives");
    var Button = primitives.Button;
    var Input = primitives.Input;
    var Menu = primitives.Menu;
    var Modal = primitives.Modal;
    var StateDot = primitives.StateDot;
    var Pill = primitives.Pill;
    var Checkbox = primitives.Checkbox;
    var Switch = primitives.Switch;
    var Tooltip = primitives.Tooltip;

    // Resolve UI primitive icons with graceful fallback across hosts.
    var IconPlus = primitives.IconPlusOutlineRegular || primitives.IconPlusOutline16;
    var IconEdit = primitives.IconEditOutlineRegular || primitives.IconEditOutline16;
    var IconTrash = primitives.IconTrashOutlineRegular || primitives.IconTrashOutline16;
    var IconCheck = primitives.IconCheckOutlineRegular || primitives.IconCheckOutline16;
    var IconRefresh = primitives.IconRefreshOutlineRegular || primitives.IconRefreshOutline16;
    var IconClose = primitives.IconCloseOutlineRegular || primitives.IconCloseOutline16;
    var IconLoading = primitives.IconLoadingOutlineRegular || primitives.IconLoadingOutline16;
    var IconFolder = primitives.IconFolderCloseRegular || primitives.IconFolderClose16;
    var IconFolderOpen = primitives.IconFolderOpenOutlineRegular || primitives.IconFolderOpenRegular || IconFolder;
    var IconChevronDown = primitives.IconChevronDownOutlineRegular || primitives.IconChevronDownOutline14;
    var IconGlobe = primitives.IconGlobeOutlineRegular || IconFolder;
    var IconShield = primitives.IconShieldOutlineRegular || primitives.IconLinkOutlineRegular || IconGlobe;

    // Minimal inline SVG icons for actions not present in the base icon set.
    function svgIcon(size, children) {
      var s = size || 14;
      return React.createElement("svg", {
        width: s,
        height: s,
        viewBox: "0 0 16 16",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.5,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true",
        style: { display: "block", flex: "none" },
      }, children);
    }
    function IconHomeSvg(props) {
      return svgIcon(props && props.size, [
        React.createElement("path", { key: "a", d: "M2.5 7.25L8 2.5l5.5 4.75" }),
        React.createElement("path", { key: "b", d: "M4 6.25V13a.5.5 0 0 0 .5.5h2.25V10h2.5v3.5h2.25A.5.5 0 0 0 12 13V6.25" }),
      ]);
    }
    function IconUpSvg(props) {
      return svgIcon(props && props.size, [
        React.createElement("path", { key: "a", d: "M8 13V3.5" }),
        React.createElement("path", { key: "b", d: "M4 7.25L8 3.25l4 4" }),
      ]);
    }
    function IconGoSvg(props) {
      return svgIcon(props && props.size, [
        React.createElement("path", { key: "a", d: "M3 8h9.5" }),
        React.createElement("path", { key: "b", d: "M8.75 4.25L12.5 8l-3.75 3.75" }),
      ]);
    }
    function IconFileSvg(props) {
      return svgIcon(props && props.size, [
        React.createElement("path", { key: "a", d: "M4 2.5h5l3 3V13a.5.5 0 0 1-.5.5h-7A.5.5 0 0 1 4 13V2.5z" }),
        React.createElement("path", { key: "b", d: "M9 2.5V5.5h3" }),
      ]);
    }

    function withTooltip(label, node) {
      if (!Tooltip || !label) return node;
      return React.createElement(Tooltip, { label: label, side: "top", delayMs: 350 }, node);
    }

    // ---------- locale ----------
    var ZH = {
      "nav": "SSH 连接",
      "title": "SSH 连接",
      "listLabel": "主机配置",
      "add": "添加主机",
      "edit": "编辑",
      "save": "保存",
      "cancel": "取消",
      "delete": "删除",
      "test": "测试连接",
      "testing": "测试中…",
      "testOk": "已连接",
      "testFail": "连接失败",
      "disabled": "已停用",
      "toggleEnable": "启用 {name}",
      "confirmDelete": "删除主机「{name}」?",
      "confirmDeleteHint": "将从本机配置中移除此主机。",
      "confirmDeleteAction": "删除",
      "field.name": "名称",
      "field.namePh": "例如：生产服务器",
      "field.host": "地址",
      "field.hostPh": "203.0.113.10",
      "field.port": "端口",
      "field.user": "用户名",
      "field.userPh": "root",
      "field.auth": "认证方式",
      "field.authKey": "SSH 密钥",
      "field.authPassword": "密码",
      "field.keyPath": "私钥路径",
      "field.keyPathPh": "~/.ssh/id_ed25519",
      "field.keyBrowse": "选择文件",
      "field.keyPickerTitle": "选择 SSH 私钥文件",
      "field.passphrase": "私钥口令",
      "field.passphrasePh": "可空",
      "field.clearPassphrase": "清除已保存的私钥口令",
      "field.password": "密码",
      "field.passwordPh": "输入密码",
      "field.passwordPhSaved": "可空",
      "err.required": "此项必填",
      "err.noSpaces": "地址不能包含空格",
      "err.range": "端口需在 1–65535",
      "err.conflict": "配置已在其他位置修改，请刷新后重试。",
      "empty": "暂无主机",
      "loading": "加载中…",
      "loadError": "读取配置失败",
      "saveError": "保存失败",
      "deleteError": "删除失败",
      "unavailable": "配置服务不可用",
      "readonly": "当前配置只读",
      "saved": "已保存",
      "mountFail": "远程服务挂载失败",
      "notReady": "远程服务未就绪",
      "pickKeyFail": "无法打开文件选择器",
      "trust.title": "信任此主机？",
      "trust.intro": "首次连接 {host}，请核对主机密钥指纹：",
      "trust.host": "主机",
      "trust.keyType": "密钥类型",
      "trust.fingerprint": "密钥指纹",
      "trust.copy": "复制",
      "trust.copied": "已复制",
      "trust.trust": "信任并保存",
      "trust.trusting": "保存中…",
      "trust.cancel": "取消",
      "trust.error": "保存失败",
    };
    var EN = {
      "nav": "SSH Connections",
      "title": "SSH Connections",
      "listLabel": "Host Profiles",
      "add": "Add host",
      "edit": "Edit",
      "save": "Save",
      "cancel": "Cancel",
      "delete": "Remove",
      "test": "Test",
      "testing": "Testing…",
      "testOk": "Connected",
      "testFail": "Connection failed",
      "disabled": "Disabled",
      "toggleEnable": "Enable {name}",
      "confirmDelete": "Remove “{name}”?",
      "confirmDeleteHint": "Removes this host from local configuration.",
      "confirmDeleteAction": "Remove",
      "field.name": "Name",
      "field.namePh": "e.g. prod-box",
      "field.host": "Address",
      "field.hostPh": "203.0.113.10",
      "field.port": "Port",
      "field.user": "Username",
      "field.userPh": "root",
      "field.auth": "Authentication",
      "field.authKey": "SSH key",
      "field.authPassword": "Password",
      "field.keyPath": "Private key",
      "field.keyPathPh": "~/.ssh/id_ed25519",
      "field.keyBrowse": "Browse",
      "field.keyPickerTitle": "Select SSH Private Key",
      "field.passphrase": "Key passphrase",
      "field.passphrasePh": "Optional",
      "field.clearPassphrase": "Clear saved passphrase",
      "field.password": "Password",
      "field.passwordPh": "Password",
      "field.passwordPhSaved": "Optional",
      "err.required": "Required",
      "err.noSpaces": "No spaces allowed",
      "err.range": "Port must be 1–65535",
      "err.conflict": "Configuration changed elsewhere. Reload and try again.",
      "empty": "No hosts",
      "loading": "Loading…",
      "loadError": "Failed to load configuration",
      "saveError": "Failed to save",
      "deleteError": "Failed to remove",
      "unavailable": "Configuration unavailable",
      "readonly": "Read-only configuration",
      "saved": "Saved",
      "mountFail": "Remote service mount failed",
      "notReady": "Remote service not ready",
      "pickKeyFail": "Failed to open file dialog",
      "trust.title": "Trust this host?",
      "trust.intro": "First connection to {host}. Verify the host key fingerprint:",
      "trust.host": "Host",
      "trust.keyType": "Key type",
      "trust.fingerprint": "Fingerprint",
      "trust.copy": "Copy",
      "trust.copied": "Copied",
      "trust.trust": "Trust & save",
      "trust.trusting": "Saving…",
      "trust.cancel": "Cancel",
      "trust.error": "Failed to save",
    };

    var SSH_ZH = {
      "title": "选择工作区目录",
      "tab.local": "本机",
      "tab.remote": "远程主机",
      "local.title": "本机目录",
      "local.home": "主目录",
      "local.up": "上一级",
      "local.open": "打开目录",
      "local.newFolder": "新建文件夹",
      "local.folderName": "文件夹名称",
      "local.create": "创建",
      "local.empty": "空文件夹",
      "local.loadFailed": "无法读取目录",
      "local.createFailed": "无法新建文件夹",
      "local.nativePick": "选择文件夹…",
      "host": "主机",
      "hostPh": "选择主机…",
      "noHosts": "暂无可用主机",
      "noEnabledHosts": "暂无已启用的主机",
      "path": "远端路径",
      "pathPh": "/path/to/directory",
      "go": "跳转",
      "pathInvalid": "请输入以 / 开头的绝对路径",
      "home": "主目录",
      "up": "上一级",
      "retry": "重试",
      "use": "打开目录",
      "useBare": "完整 SSH 访问",
      "using": "连接中…",
      "cancel": "取消",
      "emptyDir": "空目录",
      "loadHostsFailed": "无法读取主机列表",
      "loadDirFailed": "无法读取远端目录",
      "placeholderFailed": "无法连接到主机",
      "remoteResolveError": "远程返回异常",
      "select.remote.emptyCTA": "管理主机",
      "col.name": "名称",
      "col.perms": "权限",
      "col.owner": "所有者",
      "col.group": "所有组",
      "col.mtime": "修改日期",
      "trust.title": "信任此主机？",
      "trust.intro": "首次连接 {host}，请核对主机密钥指纹：",
      "trust.host": "主机",
      "trust.keyType": "密钥类型",
      "trust.fingerprint": "密钥指纹",
      "trust.copy": "复制",
      "trust.copied": "已复制",
      "trust.trust": "信任并保存",
      "trust.trusting": "保存中…",
      "trust.cancel": "取消",
      "trust.error": "保存失败",
    };
    var SSH_EN = {
      "title": "Select Workspace Directory",
      "tab.local": "This machine",
      "tab.remote": "Remote host",
      "local.title": "Local Directory",
      "local.home": "Home",
      "local.up": "Up",
      "local.open": "Open folder",
      "local.newFolder": "New folder",
      "local.folderName": "Folder name",
      "local.create": "Create",
      "local.empty": "Empty folder",
      "local.loadFailed": "Failed to read directory",
      "local.createFailed": "Failed to create folder",
      "local.nativePick": "Choose folder…",
      "host": "Host",
      "hostPh": "Select host…",
      "noHosts": "No hosts configured",
      "noEnabledHosts": "No enabled hosts",
      "path": "Remote path",
      "pathPh": "/path/to/directory",
      "go": "Go",
      "pathInvalid": "Enter an absolute path starting with /",
      "home": "Home",
      "up": "Up",
      "retry": "Retry",
      "use": "Open folder",
      "useBare": "Full SSH access",
      "using": "Connecting…",
      "cancel": "Cancel",
      "emptyDir": "Empty directory",
      "loadHostsFailed": "Failed to load hosts",
      "loadDirFailed": "Failed to read remote directory",
      "placeholderFailed": "Failed to connect",
      "remoteResolveError": "remote error",
      "select.remote.emptyCTA": "Manage hosts",
      "col.name": "Name",
      "col.perms": "Permissions",
      "col.owner": "Owner",
      "col.group": "Group",
      "col.mtime": "Modified",
      "trust.title": "Trust this host?",
      "trust.intro": "First connection to {host}. Verify the host key fingerprint:",
      "trust.host": "Host",
      "trust.keyType": "Key type",
      "trust.fingerprint": "Fingerprint",
      "trust.copy": "Copy",
      "trust.copied": "Copied",
      "trust.trust": "Trust & save",
      "trust.trusting": "Saving…",
      "trust.cancel": "Cancel",
      "trust.error": "Failed to save",
    };

    // ---------- pure model helpers (inlined mirror of lib/hosts-model.js) ----------
    function normalizePort(value) {
      if (value === '' || value === null || value === undefined) return null;
      var n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > 65535) return null;
      return n;
    }
    function validateHostForm(form) {
      var errors = {};
      var name = String(form && form.name != null ? form.name : '').trim();
      var host = String(form && form.host != null ? form.host : '').trim();
      var user = String(form && form.user != null ? form.user : '').trim();
      var authType = form && form.authType === 'password' ? 'password' : 'key';
      var privateKeyPath = String(form && form.privateKeyPath != null ? form.privateKeyPath : '').trim();
      var port = normalizePort(form && form.port);
      if (!name) errors.name = 'required';
      if (!host) errors.host = 'required';
      else if (host.includes(' ')) errors.host = 'noSpaces';
      if (form && form.port !== undefined && form.port !== null && form.port !== '' && port === null) errors.port = 'range';
      if (!user) errors.user = 'required';
      if (Object.keys(errors).length > 0) return { ok: false, errors: errors };
      return { ok: true, value: { name: name, host: host, port: port, user: user, authType: authType, privateKeyPath: privateKeyPath } };
    }
    function displayHostTitle(host) {
      var name = host && host.name && String(host.name).trim() ? String(host.name).trim() : '';
      var id = host && host.id ? String(host.id) : '';
      var hostPart = host && host.host ? String(host.host) : '';
      return name || (hostPart ? hostPart + (id ? ' (' + id + ')' : '') : id || '(unnamed)');
    }
    function isHostEnabled(host) {
      return !(host && host.enabled === false);
    }
    function displayAuthType(host) {
      return host && host.auth && host.auth.type === 'password' ? 'password' : 'key';
    }
    function maskHostAddress(addr) {
      var s = String(addr == null ? '' : addr);
      var parts = s.split('.');
      if (parts.length <= 2) return s;
      var out = [parts[0]];
      for (var i = 1; i < parts.length - 1; i++) out.push('***');
      out.push(parts[parts.length - 1]);
      return out.join('.');
    }
    function buildHostConfig(form, existingId, newPassword, newPassphrase) {
      var rawPassword = newPassword !== undefined ? newPassword : (form && form.newPassword != null ? form.newPassword : '');
      var password = String(rawPassword).trim();
      var rawPassphrase = newPassphrase !== undefined ? newPassphrase : (form && form.newPassphrase != null ? form.newPassphrase : '');
      var passphrase = rawPassphrase !== null && rawPassphrase !== undefined ? String(rawPassphrase) : '';
      var auth;
      if (form && form.authType === 'password') {
        auth = password ? { type: 'password', password: password } : { type: 'password' };
      } else {
        auth = { type: 'key' };
        var keyPath = String(form && form.privateKeyPath != null ? form.privateKeyPath : '').trim();
        if (keyPath) auth.privateKeyPath = keyPath;
        if (passphrase.length > 0) auth.passphrase = passphrase;
        else if (form && form.clearPassphrase === true) auth.clearPassphrase = true;
      }
      var cfg = {
        id: existingId != null ? existingId : newHostId(),
        name: String(form && form.name != null ? form.name : '').trim(),
        enabled: !(form && form.enabled === false),
        host: String(form && form.host != null ? form.host : '').trim(),
        port: normalizePort(form && form.port) != null ? normalizePort(form && form.port) : 22,
        user: String(form && form.user != null ? form.user : '').trim(),
        auth: auth,
      };
      if (form && form.knownHostsPath != null && String(form.knownHostsPath).trim()) cfg.knownHostsPath = String(form.knownHostsPath).trim();
      if (form && form.connectTimeoutMs) cfg.connectTimeoutMs = Number(form.connectTimeoutMs);
      return cfg;
    }
    function newHostId() {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
      return 'h-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }
    function hasSecretPath(secrets, target) {
      if (!Array.isArray(secrets)) return false;
      return secrets.some(function (s) {
        return s && s.set === true && Array.isArray(s.path)
          && s.path.length === target.length && s.path.every(function (p, i) { return p === target[i]; });
      });
    }
    function isHostSecretSet(secrets, hostId) {
      return hasSecretPath(secrets, ['hosts', String(hostId), 'auth', 'password']);
    }
    function isHostPassphraseSet(secrets, hostId) {
      return hasSecretPath(secrets, ['hosts', String(hostId), 'auth', 'passphrase']);
    }
    function sortedHosts(hosts) {
      if (!hosts || typeof hosts !== 'object') return [];
      var list = [];
      for (var id in hosts) {
        if (!Object.prototype.hasOwnProperty.call(hosts, id)) continue;
        list.push(Object.assign({}, hosts[id], { id: String(hosts[id] && hosts[id].id != null ? hosts[id].id : id) }));
      }
      list.sort(function (a, b) {
        var an = displayHostTitle(a).toLowerCase();
        var bn = displayHostTitle(b).toLowerCase();
        return an < bn ? -1 : an > bn ? 1 : 0;
      });
      return list;
    }
    function messageOf(error) {
      if (error && typeof error === 'object') {
        if (error.message) return String(error.message);
        if (error.code) return String(error.code);
      }
      return String(error);
    }
    function nowMs() {
      return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
    }

    // ---------- remote POSIX path & formatting helpers ----------
    function normalizeRemoteInputPath(raw) {
      var text = String(raw == null ? '' : raw).trim();
      if (!text || text.charAt(0) !== '/' || text.indexOf('\0') !== -1) return null;
      var parts = text.split('/');
      var stack = [];
      for (var i = 0; i < parts.length; i++) {
        var seg = parts[i];
        if (!seg || seg === '.') continue;
        if (seg === '..') {
          if (stack.length > 0) stack.pop();
          continue;
        }
        stack.push(seg);
      }
      return '/' + stack.join('/');
    }
    function parentRemotePath(cwd) {
      var normalized = normalizeRemoteInputPath(cwd);
      if (!normalized || normalized === '/') return null;
      var idx = normalized.lastIndexOf('/');
      return idx <= 0 ? '/' : normalized.slice(0, idx);
    }
    function pad2(n) {
      return n < 10 ? '0' + n : String(n);
    }
    function formatMtime(mtimeSec) {
      if (typeof mtimeSec !== 'number' || !Number.isFinite(mtimeSec) || mtimeSec <= 0) return '—';
      var ms = mtimeSec > 1e12 ? mtimeSec : mtimeSec * 1000;
      var d = new Date(ms);
      if (isNaN(d.getTime())) return '—';
      return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
        + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }
    function formatTestOkLabel(t, result) {
      var base = t('testOk');
      if (result && typeof result.latencyMs === 'number' && Number.isFinite(result.latencyMs)) {
        return base + ' · ' + Math.max(0, Math.round(result.latencyMs)) + ' ms';
      }
      return base;
    }

    // ---------- Typert client remote (inlined mirror of lib/typert-contribution.js) ----------
    var PASSTHROUGH_PARSER = { parse: function (value) { return value; } };
    function strictCodec(typeSymbol) {
      return {
        mode: 'strict',
        typeSymbol: typeSymbol,
        create: function () { return PASSTHROUGH_PARSER; },
      };
    }
    function remoteDescriptor(method, params, resultType) {
      return {
        id: '@dsh-ssh/dsh-ssh#ssh/' + method,
        service: 'ssh',
        namespace: 'ssh',
        method: method,
        invocation: { kind: 'direct' },
        parameters: params.map(function (name) {
          return { name: name, wire: name, source: 'json', codec: strictCodec('@dsh-ssh/dsh-ssh#' + name) };
        }),
        result: strictCodec('@dsh-ssh/dsh-ssh#' + resultType),
      };
    }
    var CLIENT_TYPERT_REMOTE = {
      package: '@dsh-ssh/dsh-ssh',
      descriptors: [
        remoteDescriptor('testConnection', ['cfg'], 'TestConnectionResult'),
        remoteDescriptor('listHosts', [], 'ListHostsResult'),
        remoteDescriptor('saveHost', ['id', 'patch', 'revision'], 'SaveHostResult'),
        remoteDescriptor('deleteHost', ['id', 'revision'], 'DeleteHostResult'),
        remoteDescriptor('listRemoteDir', ['hostId', 'path'], 'ListRemoteDirResult'),
        remoteDescriptor('statRemote', ['hostId', 'path'], 'StatRemoteResult'),
        remoteDescriptor('resolveRemoteHome', ['hostId'], 'ResolveRemoteHomeResult'),
        remoteDescriptor('createPlaceholder', ['hostId', 'remotePath'], 'CreatePlaceholderResult'),
        remoteDescriptor('trustHostKey', ['hostId', 'rawKeyBase64', 'fingerprint', 'target'], 'TrustHostKeyResult'),
        remoteDescriptor('createBarePlaceholder', ['hostId'], 'CreateBarePlaceholderResult'),
        remoteDescriptor('connectBareQuick', ['cfg', 'saveHost'], 'ConnectBareQuickResult'),
        remoteDescriptor('pickPrivateKeyFile', ['options'], 'PickPrivateKeyFileResult'),
      ],
    };

    function unwrapRemoteResponse(response) {
      return response && typeof response === 'object' && response.ok === true ? response.value : null;
    }
    function remoteResponseError(response, fallback) {
      var err = response && typeof response === 'object' ? response : null;
      var msg = err && err.error && typeof err.error === 'object' && typeof err.error.message === 'string'
        ? err.error.message : '';
      return msg || fallback;
    }
    function isBrowseCapabilityError(err) {
      if (!err || typeof err !== 'object') return false;
      var rpc = err.rpcError && typeof err.rpcError === 'object' ? err.rpcError : null;
      if (rpc && rpc.code === 'directory-picker-unavailable') return true;
      var rpcMsg = rpc && typeof rpc.message === 'string' ? rpc.message : '';
      var errMsg = typeof err.message === 'string' ? err.message : '';
      return rpcMsg.indexOf('needs the browse capability') !== -1
        || errMsg.indexOf('needs the browse capability') !== -1;
    }

    // ---------- local directory face (runtime capability detection) ----------
    function resolveDirectoryFace(ctx) {
      var uiWs = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : ctx.uiWorkspace;
      var ws = typeof ctx.get === 'function' ? ctx.get('workspaces') : ctx.workspaces;
      var pickSource = function (method) {
        if (uiWs && typeof uiWs[method] === 'function') return uiWs;
        if (ws && typeof ws[method] === 'function') return ws;
        return null;
      };
      return {
        listDirectory: function (path, signal) {
          var src = pickSource('listDirectory');
          if (!src) return Promise.reject(new Error('directory-picker-unavailable: needs the browse capability'));
          return src.listDirectory(path, signal);
        },
        createDirectory: function (path, name) {
          var src = pickSource('createDirectory');
          if (!src) return Promise.reject(new Error('directory-picker-unavailable: needs the browse capability'));
          return src.createDirectory(path, name);
        },
        pickDirectory: function () {
          var nativeBridge = typeof globalThis !== 'undefined' ? globalThis.__DSH_DIRECTORY_PICKER__ : null;
          if (nativeBridge && typeof nativeBridge.pick === 'function') {
            return Promise.resolve(nativeBridge.pick());
          }
          var src = pickSource('pickDirectory');
          if (!src) return Promise.reject(new Error('native directory picker is unavailable'));
          return src.pickDirectory();
        },
      };
    }

    // ---------- store ----------
    function createStore(initial) {
      var snapshot = initial;
      var listeners = new Set();
      return {
        getSnapshot: function () { return snapshot; },
        subscribe: function (fn) {
          listeners.add(fn);
          return function () { listeners.delete(fn); };
        },
        set: function (patch) {
          snapshot = Object.assign({}, snapshot, patch);
          listeners.forEach(function (fn) { try { fn(); } catch (e) {} });
        },
      };
    }

    var PANEL_ID = 'ssh-hosts';
    var PLUGIN_ENTRY_NS = '@dsh-ssh/dsh-ssh';
    var HOSTS_NS = 'dsh-ssh-hosts';
    var LEGACY_HOSTS_NS = 'dssh-hosts';
    var HOST_KEY_UNKNOWN_STAGE = 'host-key-unknown';
    var INITIAL = {
      status: 'idle',
      error: null,
      writable: false,
      hosts: {},
      secrets: [],
      revision: 0,
      form: null,
      formData: {},
      formErrors: {},
      saving: false,
      pickingKey: false,
      togglingId: null,
      pendingDelete: null,
      deleting: false,
      testing: null,
      testResult: null,
      notice: null,
      formTesting: false,
      formTestResult: null,
      trustHostKey: null,
    };

    // ---------- controller ----------
    function createController(getSsh, remoteError, sshT) {
      var store = createStore(INITIAL);
      var testingSeq = 0;
      function set(patch) { store.set(patch); }

      function isConflict(error) {
        return messageOf(error).indexOf('SETTINGS_CONFLICT') !== -1;
      }

      var mountFailureSource = null;
      function setMountFailureSource(fn) { mountFailureSource = fn; }
      function setLoadError(message) { set({ status: 'error', error: String(message) }); }

      async function load() {
        try {
          var ssh = getSsh();
          if (!ssh) { set({ status: 'error', error: remoteError() }); return; }
          var response = await ssh.listHosts();
          if (!response || !response.ok) {
            var loadErr = response && response.error && response.error.message ? String(response.error.message) : 'ssh.listHosts failed';
            set({ status: 'error', error: loadErr });
            return;
          }
          var value = response.value || {};
          set({
            status: 'ready',
            writable: !!value.writable,
            hosts: value.hosts && typeof value.hosts === 'object' ? value.hosts : {},
            secrets: Array.isArray(value.secrets) ? value.secrets : [],
            revision: typeof value.revision === 'number' ? value.revision : 0,
            error: null,
          });
        } catch (e) {
          var root = mountFailureSource ? mountFailureSource() : null;
          if (root) { set({ status: 'error', error: sshT('mountFail') + ': ' + root }); return; }
          set({ status: 'error', error: messageOf(e) });
        }
      }

      function beginAdd() {
        set({
          form: { mode: 'add' },
          formData: {
            name: '', enabled: true, host: '', port: '22', user: '',
            authType: 'key', privateKeyPath: '', newPassphrase: '', clearPassphrase: false,
            newPassword: '',
          },
          formErrors: {},
          formTestResult: null,
          testResult: null,
          error: null,
        });
      }
      function beginEdit(id) {
        var hosts = store.getSnapshot().hosts || {};
        var host = hosts[id];
        if (!host) return;
        set({
          form: { mode: 'edit', id: id },
          formData: {
            name: host.name || '',
            enabled: isHostEnabled(host),
            host: host.host || '',
            port: host.port ? String(host.port) : '22',
            user: host.user || '',
            authType: displayAuthType(host),
            privateKeyPath: (host.auth && host.auth.type === 'key' && host.auth.privateKeyPath) || '',
            newPassphrase: '',
            clearPassphrase: false,
            newPassword: '',
          },
          formErrors: {},
          formTestResult: null,
          testResult: null,
          error: null,
        });
      }
      function cancelForm() { set({ form: null, formData: {}, formErrors: {}, formTestResult: null, saving: false, pickingKey: false }); }
      function patchForm(patch) {
        set({ formData: Object.assign({}, store.getSnapshot().formData, patch), formErrors: {}, formTestResult: null });
      }
      async function pickPrivateKeyFile() {
        var snap = store.getSnapshot();
        if (snap.pickingKey || snap.saving) return;
        set({ pickingKey: true, error: null });
        try {
          var ssh = getSsh();
          if (!ssh || typeof ssh.pickPrivateKeyFile !== 'function') {
            set({ pickingKey: false, error: remoteError() });
            return;
          }
          var initialPath = snap.formData && snap.formData.privateKeyPath ? String(snap.formData.privateKeyPath) : '';
          var response = await ssh.pickPrivateKeyFile({
            title: sshT('field.keyPickerTitle'),
            initialPath: initialPath,
          });
          var val = unwrapRemoteResponse(response);
          if (!response || !response.ok) {
            set({ pickingKey: false, error: remoteResponseError(response, sshT('pickKeyFail')) });
            return;
          }
          if (val && val.ok === false && val.error) {
            set({ pickingKey: false, error: String(val.error) });
            return;
          }
          if (val && !val.canceled && typeof val.path === 'string' && val.path.length > 0) {
            var latest = store.getSnapshot();
            set({
              pickingKey: false,
              formData: Object.assign({}, latest.formData, { privateKeyPath: val.path }),
              formErrors: {},
              formTestResult: null,
            });
            return;
          }
          set({ pickingKey: false });
        } catch (e) {
          set({ pickingKey: false, error: messageOf(e) });
        }
      }
      async function toggleHostEnabled(id, nextEnabled) {
        var snap = store.getSnapshot();
        if (!id || snap.togglingId || snap.saving || !snap.writable) return;
        set({ togglingId: id, error: null });
        try {
          var ssh = getSsh();
          if (!ssh) { set({ togglingId: null, error: remoteError() }); return; }
          var response = await ssh.saveHost(id, { enabled: !!nextEnabled }, snap.revision);
          if (!response || !response.ok) {
            var errMsg = response && response.error && response.error.message ? String(response.error.message) : 'ssh.saveHost failed';
            set({ togglingId: null, error: isConflict(response && response.error) ? 'conflict' : errMsg });
            return;
          }
          set({ togglingId: null });
          await load();
        } catch (e) {
          set({ togglingId: null, error: messageOf(e) });
        }
      }
      async function saveForm() {
        var snap = store.getSnapshot();
        if (!snap.form) return;
        var validated = validateHostForm(snap.formData);
        if (!validated.ok) { set({ formErrors: validated.errors }); return; }
        var id = snap.form.mode === 'edit' ? snap.form.id : null;
        var host = buildHostConfig(snap.formData, id, snap.formData.newPassword || '', snap.formData.newPassphrase || '');
        set({ saving: true, formErrors: {}, error: null });
        try {
          var ssh = getSsh();
          if (!ssh) { set({ saving: false, error: remoteError() }); return; }
          var response = await ssh.saveHost(host.id, host, snap.revision);
          if (!response || !response.ok) {
            var saveErr = response && response.error && response.error.message ? String(response.error.message) : 'ssh.saveHost failed';
            set({ saving: false, error: isConflict(response && response.error) ? 'conflict' : saveErr });
            return;
          }
          set({ saving: false, form: null, formData: {}, formErrors: {}, formTestResult: null, notice: 'saved' });
          await load();
        } catch (e) {
          set({ saving: false, error: messageOf(e) });
        }
      }
      function requestDelete(id) { set({ pendingDelete: id, deleting: false }); }
      function cancelDelete() { set({ pendingDelete: null, deleting: false }); }
      async function confirmDelete() {
        var snap = store.getSnapshot();
        var id = snap.pendingDelete;
        if (!id) return;
        set({ deleting: true, error: null });
        try {
          var ssh = getSsh();
          if (!ssh) { set({ deleting: false, error: remoteError() }); return; }
          var response = await ssh.deleteHost(id, snap.revision);
          if (!response || !response.ok) {
            var delErr = response && response.error && response.error.message ? String(response.error.message) : 'ssh.deleteHost failed';
            set({ deleting: false, error: isConflict(response && response.error) ? 'conflict' : delErr });
            return;
          }
          set({ deleting: false, pendingDelete: null, notice: 'saved' });
          await load();
        } catch (e) {
          set({ deleting: false, error: messageOf(e) });
        }
      }
      async function testConnection(id) {
        var hosts = store.getSnapshot().hosts || {};
        var host = hosts[id];
        if (!host) return;
        var seq = ++testingSeq;
        var startedAt = nowMs();
        set({ testing: { id: id }, testResult: null });
        try {
          var ssh = getSsh();
          if (!ssh) { set({ testing: null, testResult: { id: id, ok: false, text: remoteError() } }); return; }
          var response = await ssh.testConnection({ cfg: host });
          if (seq !== testingSeq) return;
          var fallbackMs = Math.max(1, Math.round(nowMs() - startedAt));
          var result = response && response.ok ? response.value : null;
          if (result && result.stage === HOST_KEY_UNKNOWN_STAGE) {
            set({ testing: null });
            openHostKeyTrust({
              hostId: id,
              host: result.host,
              port: result.port,
              keyType: result.keyType,
              fingerprint: result.fingerprint,
              rawKeyBase64: result.rawKeyBase64,
              target: { host: host.host, port: host.port, knownHostsPath: host.knownHostsPath },
              retry: function () { testConnection(id); },
            });
            return;
          }
          if (result && result.ok) {
            var latencyMs = (typeof result.latencyMs === 'number' && Number.isFinite(result.latencyMs)) ? result.latencyMs : fallbackMs;
            set({
              testing: null,
              testResult: { id: id, ok: true, latencyMs: latencyMs, text: '' },
            });
          } else {
            var msg = result ? String(result.error || 'connection failed')
              : (response && response.error && response.error.message) || 'test connection failed';
            set({ testing: null, testResult: { id: id, ok: false, text: msg } });
          }
        } catch (e) {
          if (seq !== testingSeq) return;
          set({ testing: null, testResult: { id: id, ok: false, text: messageOf(e) } });
        }
      }
      function dismissTest() { set({ testResult: null }); }
      function dismissFormTest() { set({ formTestResult: null }); }
      function dismissNotice() { set({ notice: null }); }

      function openHostKeyTrust(info) {
        set({
          trustHostKey: {
            hostId: info.hostId || '',
            host: info.host,
            port: info.port,
            keyType: info.keyType,
            fingerprint: info.fingerprint,
            rawKeyBase64: info.rawKeyBase64,
            target: info.target || null,
            retry: info.retry,
            trusting: false,
            error: null,
          },
        });
      }
      function cancelHostKeyTrust() { set({ trustHostKey: null }); }
      async function trustAndRetry() {
        var info = store.getSnapshot().trustHostKey;
        if (!info) return;
        set({ trustHostKey: Object.assign({}, info, { trusting: true, error: null }) });
        try {
          var ssh = getSsh();
          if (!ssh) { set({ trustHostKey: Object.assign({}, info, { trusting: false, error: remoteError() }) }); return; }
          var response = await ssh.trustHostKey(info.hostId || '', info.rawKeyBase64, info.fingerprint, info.target || null);
          if (!response || !response.ok) {
            var errMsg = response && response.error && response.error.message ? String(response.error.message) : 'trustHostKey failed';
            set({ trustHostKey: Object.assign({}, info, { trusting: false, error: errMsg }) });
            return;
          }
          set({ trustHostKey: null, testing: null, formTesting: false });
          if (typeof info.retry === 'function') { try { info.retry(); } catch (e) {} }
        } catch (e) {
          set({ trustHostKey: Object.assign({}, info, { trusting: false, error: messageOf(e) }) });
        }
      }

      async function testConnectionForm() {
        var snap = store.getSnapshot();
        var validated = validateHostForm(snap.formData);
        if (!validated.ok) { set({ formErrors: validated.errors }); return; }
        var id = snap.form && snap.form.mode === 'edit' ? snap.form.id : null;
        var cfg = buildHostConfig(snap.formData, id, snap.formData.newPassword || '', snap.formData.newPassphrase || '');
        var seq = ++testingSeq;
        var startedAt = nowMs();
        set({ formTesting: true, formTestResult: null, formErrors: {} });
        try {
          var ssh = getSsh();
          if (!ssh) { set({ formTesting: false, formTestResult: { ok: false, text: remoteError() } }); return; }
          var response = await ssh.testConnection({ cfg: cfg });
          if (seq !== testingSeq) return;
          var fallbackMs = Math.max(1, Math.round(nowMs() - startedAt));
          var result = response && response.ok ? response.value : null;
          if (result && result.stage === HOST_KEY_UNKNOWN_STAGE) {
            set({ formTesting: false });
            openHostKeyTrust({
              hostId: id ? String(id) : '',
              host: result.host,
              port: result.port,
              keyType: result.keyType,
              fingerprint: result.fingerprint,
              rawKeyBase64: result.rawKeyBase64,
              target: { host: cfg.host, port: cfg.port, knownHostsPath: cfg.knownHostsPath },
              retry: function () { testConnectionForm(); },
            });
            return;
          }
          if (result && result.ok) {
            var latencyMs = (typeof result.latencyMs === 'number' && Number.isFinite(result.latencyMs)) ? result.latencyMs : fallbackMs;
            set({
              formTesting: false,
              formTestResult: { ok: true, latencyMs: latencyMs, text: '' },
            });
          } else {
            var msg = result ? String(result.error || 'connection failed')
              : (response && response.error && response.error.message) || 'test connection failed';
            set({ formTesting: false, formTestResult: { ok: false, text: msg } });
          }
        } catch (e) {
          if (seq !== testingSeq) return;
          set({ formTesting: false, formTestResult: { ok: false, text: messageOf(e) } });
        }
      }

      return {
        store: store,
        load: load,
        setLoadError: setLoadError,
        setMountFailureSource: setMountFailureSource,
        beginAdd: beginAdd,
        beginEdit: beginEdit,
        cancelForm: cancelForm,
        patchForm: patchForm,
        pickPrivateKeyFile: pickPrivateKeyFile,
        toggleHostEnabled: toggleHostEnabled,
        saveForm: saveForm,
        requestDelete: requestDelete,
        cancelDelete: cancelDelete,
        confirmDelete: confirmDelete,
        testConnection: testConnection,
        dismissTest: dismissTest,
        dismissNotice: dismissNotice,
        testConnectionForm: testConnectionForm,
        dismissFormTest: dismissFormTest,
        openHostKeyTrust: openHostKeyTrust,
        cancelHostKeyTrust: cancelHostKeyTrust,
        trustAndRetry: trustAndRetry,
      };
    }

    // ---------- styles ----------
    var CSS = ".dsh-page{display:flex;flex-direction:column;align-items:center;box-sizing:border-box;height:100%;overflow-y:auto;padding:28px clamp(24px,4vw,48px) 48px;color:var(--dsw-alias-label-primary,#e6e6e6)}" +
      ".dsh-hosts{display:flex;flex-direction:column;gap:14px;width:100%;max-width:820px;font-size:13px;line-height:18px;color:var(--dsw-alias-label-primary,#e6e6e6)}" +
      ".dsh-hosts-header{display:flex;align-items:center;justify-content:space-between;gap:12px}" +
      ".dsh-hosts-title{margin:0;color:var(--dsw-alias-label-primary,#e6e6e6);font-size:20px;line-height:28px;font-weight:600}" +
      ".dsh-hosts-group{flex-direction:column;gap:10px;display:flex}" +
      ".dsh-hosts-groupHead{letter-spacing:.06em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#9a9a9a);margin:0;font-size:12px;font-weight:600}" +
      ".dsh-hosts-empty{display:flex;align-items:center;justify-content:center;min-height:140px;border:1px dashed var(--dsw-alias-border-l2,#36373b);border-radius:12px;color:var(--dsw-alias-label-tertiary,#9a9a9a);font-size:13px;padding:16px}" +
      ".dsh-row-card{display:flex;flex-direction:column;gap:6px}" +
      ".dsh-row{display:flex;align-items:center;gap:12px;padding:11px 14px;border:1px solid var(--dsw-alias-border-l2,#36373b);border-radius:12px;background:var(--dsw-alias-bg-layer-1,#1c1d21);transition:opacity .15s ease}" +
      ".dsh-row.is-disabled .dsh-row-main{opacity:.55}" +
      ".dsh-row-main{flex:1;min-width:0}" +
      ".dsh-row-name{font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".dsh-row-sub{display:flex;align-items:center;gap:6px;margin-top:2px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary,#9a9a9a);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".dsh-pill{display:inline-flex;align-items:center;gap:3px;height:18px;padding:0 7px;border-radius:9px;font-size:10px;line-height:14px;color:var(--dsw-alias-label-secondary,#b8b8b8);background:var(--dsw-alias-bg-layer-2,#232529);border:1px solid var(--dsw-alias-border-l1,#2c2d31)}" +
      ".dsh-row-actions{display:flex;align-items:center;gap:6px;flex:none}" +
      ".dsh-row-switch{display:inline-flex;align-items:center;margin-left:4px;padding-left:8px;border-left:1px solid var(--dsw-alias-border-l2,#36373b)}" +
      ".dsh-form{display:flex;flex-direction:column;gap:12px;padding:16px;border:1px solid var(--dsw-alias-border-l2,#36373b);border-radius:12px;background:var(--dsw-alias-bg-layer-1,#1c1d21)}" +
      ".dsh-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}" +
      ".dsh-field{display:flex;flex-direction:column;gap:4px;min-width:0}" +
      ".dsh-field.full{grid-column:1 / -1}" +
      ".dsh-field-head{display:flex;align-items:center;justify-content:space-between;gap:8px}" +
      ".dsh-field-label{font-size:11px;line-height:14px;color:var(--dsw-alias-label-tertiary,#9a9a9a)}" +
      ".dsh-field-err{font-size:11px;line-height:14px;color:var(--dsw-alias-state-error-primary,#ef4444)}" +
      ".dsh-key-row{display:flex;align-items:stretch;gap:8px;width:100%;min-width:0}" +
      ".dsh-key-input-wrap{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}" +
      ".dsh-key-input-wrap>*,.dsh-key-input-wrap input{width:100%;box-sizing:border-box}" +
      ".dsh-key-browse-btn{flex:none;white-space:nowrap}" +
      ".dsh-clear-check{display:inline-flex;align-items:center;gap:6px;margin-top:2px;font-size:12px;color:var(--dsw-alias-label-secondary,#b8b8b8);cursor:pointer}" +
      ".dsh-select{display:flex;align-items:center;gap:6px;flex:1 1 0%;min-width:0;height:32px;padding:0 8px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,#36373b);background:var(--dsw-alias-bg-layer-2,#232529);color:var(--dsw-alias-label-primary,#e6e6e6);font-family:inherit;font-size:12px;line-height:16px;cursor:pointer;box-sizing:border-box}" +
      ".dsh-select:hover:not(:disabled){border-color:var(--dsw-alias-border-l1,#2c2d31);background:var(--dsw-alias-bg-layer-1,#1c1d21)}" +
      ".dsh-select:focus-visible,.dsh-select.open{border-color:var(--dsw-alias-brand-primary,#4c8dff);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary,#4c8dff) 25%,transparent)}" +
      ".dsh-select:disabled{opacity:.5;cursor:default}" +
      ".dsh-select-value{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}" +
      ".dsh-select-chevron{flex:none;color:var(--dsw-alias-label-tertiary,#9a9a9a);transition:transform .12s ease}" +
      ".dsh-select.open .dsh-select-chevron{transform:rotate(180deg)}" +
      ".dsh-select-wrap{display:flex;min-width:0}" +
      ".dsh-add-btn{white-space:nowrap;flex-shrink:0;min-width:0}" +
      ".dsh-form-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:2px}" +
      ".dsh-hint{font-size:11px;line-height:14px;color:var(--dsw-alias-label-tertiary,#9a9a9a)}" +
      ".dsh-remote-dialog{width:min(760px,94vw)}" +
      ".dsh-remote-pick,.dsh-remote-browse{display:flex;flex-direction:column;gap:10px}" +
      ".dsh-remote-label{font-size:11px;line-height:14px;color:var(--dsw-alias-label-tertiary,#9a9a9a)}" +
      ".dsh-remote-pathbar{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;min-width:0}" +
      ".dsh-remote-hostswitch{flex:none;min-width:140px;max-width:190px}" +
      ".dsh-local-pathbox{flex:1 1 auto;min-width:0;height:32px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,#36373b);background:var(--dsw-alias-bg-layer-2,#232529);color:var(--dsw-alias-label-primary,#e6e6e6);font-family:inherit;font-size:13px;line-height:30px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;box-sizing:border-box}" +
      ".dsh-remote-path-input{flex:1 1 180px;min-width:120px;height:32px;padding:0 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,#36373b);background:var(--dsw-alias-bg-layer-2,#232529);color:var(--dsw-alias-label-primary,#e6e6e6);font-family:inherit;font-size:13px;line-height:18px;box-sizing:border-box}" +
      ".dsh-remote-path-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary,#4c8dff);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary,#4c8dff) 25%,transparent)}" +
      ".dsh-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;flex:none}" +
      ".dsh-dir-viewport{position:relative;display:flex;flex-direction:column;height:clamp(260px,44vh,440px);border:1px solid var(--dsw-alias-border-l2,#36373b);border-radius:10px;background:var(--dsw-alias-bg-layer-1,#1c1d21);overflow:hidden}" +
      ".dsh-dir-head,.dsh-dir-row{display:grid;grid-template-columns:minmax(170px,1fr) 92px 80px 80px 128px;align-items:center;gap:8px;padding:7px 12px;box-sizing:border-box;width:100%}" +
      ".dsh-dir-head{flex:none;font-size:11px;line-height:16px;font-weight:500;color:var(--dsw-alias-label-tertiary,#9a9a9a);background:var(--dsw-alias-bg-layer-2,#232529);border-bottom:1px solid var(--dsw-alias-border-l2,#36373b);user-select:none}" +
      ".dsh-dir-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow-y:auto}" +
      ".dsh-dir-empty-fill{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;color:var(--dsw-alias-label-tertiary,#9a9a9a);font-size:13px;text-align:center}" +
      ".dsh-dir-overlay{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,#1c1d21) 70%,transparent);backdrop-filter:blur(1px);color:var(--dsw-alias-label-secondary,#b8b8b8)}" +
      ".dsh-dir-row{border:none;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-border-l2,#36373b) 45%,transparent);background:transparent;color:var(--dsw-alias-label-primary,#e6e6e6);font-family:inherit;font-size:12px;line-height:18px;text-align:left;cursor:pointer}" +
      ".dsh-dir-row:last-child{border-bottom:none}" +
      ".dsh-dir-row:hover:not(:disabled):not(.dsh-dir-row-file){background:var(--dsw-alias-bg-layer-2,#232529)}" +
      ".dsh-dir-row:disabled{opacity:.5;cursor:default}" +
      ".dsh-dir-row-file{cursor:default;color:var(--dsw-alias-label-secondary,#b8b8b8)}" +
      ".dsh-dir-namecell{display:flex;align-items:center;gap:8px;min-width:0}" +
      ".dsh-dir-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".dsh-dir-meta{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:var(--dsw-alias-label-tertiary,#9a9a9a);font-variant-numeric:tabular-nums}" +
      ".dsh-local-row{display:flex;align-items:center;gap:8px;width:100%;padding:8px 12px;border:none;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-border-l2,#36373b) 45%,transparent);background:transparent;color:var(--dsw-alias-label-primary,#e6e6e6);font-family:inherit;font-size:13px;line-height:18px;text-align:left;cursor:pointer;box-sizing:border-box}" +
      ".dsh-local-row:last-child{border-bottom:none}" +
      ".dsh-local-row:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2,#232529)}" +
      ".dsh-local-row:disabled{opacity:.5;cursor:default}" +
      ".dsh-local-row-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".dsh-local-native-badge{display:flex;align-items:center;justify-content:center;width:48px;height:48px;border-radius:12px;background:var(--dsw-alias-bg-layer-2,#232529);border:1px solid var(--dsw-alias-border-l2,#36373b);color:var(--dsw-alias-label-primary,#e6e6e6)}" +
      ".dsh-local-native-title{font-size:14px;font-weight:500;color:var(--dsw-alias-label-primary,#e6e6e6)}" +
      ".dsh-remote-actions{display:flex;justify-content:flex-end;align-items:center;gap:8px;flex-wrap:wrap;margin-top:2px}" +
      ".dsh-remote-actions-spacer{flex:1}" +
      ".dsh-flow{display:flex;flex-direction:column;gap:10px;min-height:0}" +
      ".dsh-tabs{display:flex;gap:4px;flex:none}" +
      ".dsh-tab{display:inline-flex;align-items:center;height:28px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2,#36373b);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#b8b8b8);font-family:inherit;font-size:12px;line-height:16px;cursor:pointer}" +
      ".dsh-tab:hover:not(.active){background:var(--dsw-alias-bg-layer-2,#232529)}" +
      ".dsh-tab.active{color:var(--dsw-alias-label-primary,#e6e6e6);background:var(--dsw-alias-bg-layer-2,#232529);border-color:var(--dsw-alias-border-l1,#2c2d31)}" +
      ".dsh-newfolder-bar{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l2,#36373b);background:var(--dsw-alias-bg-layer-2,#232529)}" +
      ".dsh-newfolder-input{flex:1;min-width:0;height:30px;padding:0 10px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2,#36373b);background:var(--dsw-alias-bg-layer-1,#1c1d21);color:var(--dsw-alias-label-primary,#e6e6e6);font-family:inherit;font-size:12px;box-sizing:border-box}" +
      ".dsh-saved-notice{color:var(--dsw-alias-state-success-primary,#22c55e);margin:0;font-size:12px;line-height:18px}" +
      ".dsh-statusnote{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;font-size:12px;line-height:18px;word-break:break-word}" +
      ".dsh-statusnote.done{color:var(--dsw-alias-state-success-primary,#22c55e);background:color-mix(in srgb,var(--dsw-alias-state-success-primary,#22c55e) 10%,transparent)}" +
      ".dsh-statusnote.error{color:var(--dsw-alias-state-error-primary,#ef4444);background:color-mix(in srgb,var(--dsw-alias-state-error-primary,#ef4444) 12%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-state-error-primary,#ef4444) 30%,transparent)}" +
      ".dsh-statusnote.warning{color:var(--dsw-alias-state-warn-primary,#d9a03d);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary,#d9a03d) 12%,transparent)}" +
      ".dsh-statusnote.ongoing{color:var(--dsw-alias-state-business-primary,#4c8dff);background:color-mix(in srgb,var(--dsw-alias-state-business-primary,#4c8dff) 12%,transparent)}" +
      ".dsh-statusnote-dot{display:inline-flex;align-items:center;justify-content:center;flex:none;height:18px;align-self:flex-start}" +
      ".dsh-statusnote-text{flex:1;min-width:0;line-height:18px}" +
      ".dsh-statusnote-dismiss{display:inline-flex;align-items:center;justify-content:center;border:none;background:transparent;color:inherit;cursor:pointer;padding:0;flex:none;height:18px;align-self:flex-start}" +
      ".dsh-delete-modal{width:min(440px,100%)}" +
      ".dsh-trust-dialog{width:min(480px,100%)}" +
      ".dsh-trust{display:flex;flex-direction:column;gap:10px}" +
      ".dsh-trust-intro{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary,#9a9a9a);word-break:break-word}" +
      ".dsh-trust-row{display:flex;align-items:flex-start;gap:8px;font-size:12px;line-height:20px}" +
      ".dsh-trust-label{flex:none;width:76px;color:var(--dsw-alias-label-tertiary,#9a9a9a)}" +
      ".dsh-trust-value{flex:1;min-width:0;color:var(--dsw-alias-label-primary,#e6e6e6);word-break:break-all}" +
      ".dsh-trust-fp{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;line-height:20px;color:var(--dsw-alias-label-primary,#e6e6e6);word-break:break-all}" +
      ".dsh-trust-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}";

    if (typeof document !== "undefined") {
      var cssId = "@dsh-ssh/dsh-ssh/client.css";
      var existingStyle = document.querySelector("style[data-plugin-css='" + cssId + "']");
      if (existingStyle) {
        existingStyle.textContent = CSS;
      } else {
        var styleTag = document.createElement("style");
        styleTag.dataset.plugin = "@dsh-ssh/dsh-ssh";
        styleTag.dataset.pluginCss = cssId;
        styleTag.textContent = CSS;
        document.head.appendChild(styleTag);
      }
    }

    // ---------- shared UI primitives ----------
    function StatusNote(props) {
      var state = props.state || 'warning';
      var label = props.retryLabel || 'retry';
      var dismissLabel = props.dismissLabel || 'close';
      return React.createElement("div", {
        className: "dsh-statusnote " + state,
        role: state === 'error' ? 'alert' : 'status',
      },
        React.createElement("span", { className: "dsh-statusnote-dot" },
          React.createElement(StateDot, { state: state })
        ),
        React.createElement("span", { className: "dsh-statusnote-text" },
          props.text,
          props.detail ? React.createElement(React.Fragment, null, React.createElement("br", null), React.createElement("span", { style: { opacity: 0.8 } }, props.detail)) : null
        ),
        props.onRetry ? React.createElement(Button, { variant: "ghost", size: "sm", onClick: props.onRetry }, label) : null,
        props.onDismiss ? React.createElement("button", {
          type: "button",
          className: "dsh-statusnote-dismiss",
          "aria-label": dismissLabel,
          onClick: props.onDismiss,
        }, React.createElement(IconClose, { size: 14 })) : null
      );
    }

    function HostTestResult(props) {
      var result = props.result;
      if (!result) return null;
      var ok = result.ok;
      var label = ok
        ? formatTestOkLabel(props.t, result)
        : props.t("testFail") + (result.text ? ": " + result.text : "");
      return React.createElement(StatusNote, {
        state: ok ? 'done' : 'error',
        text: label,
        onDismiss: props.onDismiss,
        dismissLabel: props.t("cancel"),
      });
    }

    function LoadingOverlay() {
      return React.createElement("div", { className: "dsh-dir-overlay", role: "status", "aria-busy": "true" },
        React.createElement(IconLoading, { size: 20 })
      );
    }

    function TrustHostKeyModal(props) {
      var info = props.info;
      if (!info) return null;
      var t = props.t;
      var copiedState = React.useState(false);
      var copied = copiedState[0];
      var setCopied = copiedState[1];
      function copyFingerprint() {
        var fp = String(info.fingerprint || '');
        if (!fp) return;
        var done = function () { setCopied(true); setTimeout(function () { setCopied(false); }, 2000); };
        if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(fp).then(done, function () {});
        } else if (document) {
          var ta = document.createElement('textarea');
          ta.value = fp; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); } catch (e) {}
          document.body.removeChild(ta);
          done();
        }
      }
      var host = String(info.host || '') + (info.port ? ':' + info.port : '');
      return React.createElement(Modal, {
        open: true,
        onClose: props.onCancel,
        title: t('trust.title'),
        closeLabel: t('trust.cancel'),
        className: 'dsh-trust-dialog',
        children: React.createElement('div', { className: 'dsh-trust' },
          React.createElement('div', { className: 'dsh-trust-intro' }, t('trust.intro', { host: host })),
          React.createElement('div', { className: 'dsh-trust-row' },
            React.createElement('span', { className: 'dsh-trust-label' }, t('trust.host')),
            React.createElement('span', { className: 'dsh-trust-value' }, host)
          ),
          React.createElement('div', { className: 'dsh-trust-row' },
            React.createElement('span', { className: 'dsh-trust-label' }, t('trust.keyType')),
            React.createElement('span', { className: 'dsh-trust-value' }, info.keyType || 'ssh-host-key')
          ),
          React.createElement('div', { className: 'dsh-trust-row' },
            React.createElement('span', { className: 'dsh-trust-label' }, t('trust.fingerprint')),
            React.createElement('span', { className: 'dsh-trust-fp', title: info.fingerprint }, info.fingerprint || ''),
            React.createElement(Button, {
              variant: 'ghost', size: 'sm', onClick: copyFingerprint,
              icon: copied ? React.createElement(IconCheck, { size: 14 }) : null,
            }, copied ? t('trust.copied') : t('trust.copy'))
          ),
          info.error ? React.createElement(StatusNote, { state: 'error', text: t('trust.error') + ': ' + info.error }) : null,
          React.createElement('div', { className: 'dsh-trust-actions' },
            React.createElement(Button, { variant: 'outline', size: 'sm', disabled: info.trusting, onClick: props.onCancel }, t('trust.cancel')),
            React.createElement(Button, {
              variant: 'primary', size: 'sm', disabled: info.trusting,
              icon: info.trusting ? React.createElement(IconLoading, { size: 14 }) : null,
              onClick: props.onTrust,
            }, info.trusting ? t('trust.trusting') : t('trust.trust'))
          )
        ),
      });
    }

    function SelectMenu(props) {
      var openState = React.useState(false);
      var open = openState[0];
      var setOpen = openState[1];
      var options = props.options || [];
      var value = props.value;
      var disabled = props.disabled;
      var placeholder = props.placeholder;
      var selected = null;
      for (var i = 0; i < options.length; i++) {
        if (String(options[i].value) === String(value)) { selected = options[i]; break; }
      }
      var items = options.map(function (o) {
        return { id: String(o.value), label: o.label };
      });
      var anchor = React.createElement("button", {
        type: "button",
        className: "dsh-select" + (open ? " open" : ""),
        disabled: disabled,
        "aria-haspopup": "listbox",
        "aria-expanded": open,
        onClick: function (e) { e.stopPropagation(); setOpen(!open); },
      },
        React.createElement("span", { className: "dsh-select-value" }, selected ? selected.label : (placeholder || "")),
        React.createElement(IconChevronDown, { size: 14, className: "dsh-select-chevron" })
      );
      return React.createElement(Menu, {
        open: open,
        anchor: anchor,
        items: items,
        selectedId: selected ? String(selected.value) : undefined,
        align: "start",
        portal: true,
        className: "dsh-select-wrap",
        onSelect: function (id) {
          setOpen(false);
          props.onChange(id);
        },
        onClose: function () { setOpen(false); },
      });
    }

    function Field(props) {
      var errNode = props.error ? React.createElement("div", { className: "dsh-field-err" }, props.error) : null;
      var inputNode;
      if (props.kind === "select") {
        inputNode = React.createElement(SelectMenu, {
          value: props.value,
          disabled: props.disabled,
          options: props.options,
          onChange: props.onChange,
        });
      } else {
        inputNode = React.createElement(Input, {
          className: "dsh-input",
          type: props.type || "text",
          value: props.value,
          placeholder: props.placeholder,
          disabled: props.disabled,
          autoComplete: props.autoComplete,
          onChange: function (e) { props.onChange(e.target.value); },
        });
      }
      return React.createElement("div", { className: "dsh-field" + (props.full ? " full" : "") },
        React.createElement("div", { className: "dsh-field-label" }, props.label),
        inputNode,
        errNode
      );
    }

    // ---------- Left sidebar panel: SSH Connections ----------
    function SshPanelIcon(props) {
      return React.createElement(IconGlobe, { size: (props && props.size) || 16 });
    }

    function HostRow(props) {
      var host = props.host;
      var id = host.id;
      var state = props.state;
      var t = props.t;
      var enabled = isHostEnabled(host);
      var testing = state.testing && state.testing.id === id;
      var toggling = state.togglingId === id;
      var testResult = state.testResult && state.testResult.id === id ? state.testResult : null;
      var auth = displayAuthType(host);
      var title = displayHostTitle(host);
      var addr = maskHostAddress(host.host) + (host.port && host.port !== 22 ? ":" + host.port : "") + " · " + host.user;
      var authLabel = auth === 'password' ? t("field.authPassword") : t("field.authKey");

      var toggleControl = Switch
        ? React.createElement(Switch, {
            checked: enabled,
            disabled: !state.writable || toggling || testing,
            label: t("toggleEnable", { name: title }),
            onChange: function (val) { props.toggleHostEnabled(id, !!val); },
          })
        : React.createElement("input", {
            type: "checkbox",
            checked: enabled,
            disabled: !state.writable || toggling || testing,
            "aria-label": t("toggleEnable", { name: title }),
            onChange: function (e) { props.toggleHostEnabled(id, !!e.target.checked); },
          });

      return React.createElement("div", { className: "dsh-row-card" },
        React.createElement("div", { className: "dsh-row" + (enabled ? "" : " is-disabled") },
          React.createElement("div", { className: "dsh-row-main" },
            React.createElement("div", { className: "dsh-row-name" }, title),
            React.createElement("div", { className: "dsh-row-sub" },
              React.createElement("span", null, addr),
              React.createElement("span", { className: "dsh-pill" }, authLabel),
              enabled ? null : React.createElement("span", { className: "dsh-pill" }, t("disabled"))
            )
          ),
          React.createElement("div", { className: "dsh-row-actions" },
            React.createElement(Button, {
              variant: "outline",
              size: "sm",
              disabled: testing || toggling,
              icon: testing ? React.createElement(IconLoading, { size: 14 }) : React.createElement(IconRefresh, { size: 14 }),
              onClick: function () { props.testConnection(id); },
              "data-test-connection": id,
            }, testing ? t("testing") : t("test")),
            React.createElement(Button, {
              variant: "ghost",
              size: "sm",
              disabled: toggling,
              icon: React.createElement(IconEdit, { size: 14 }),
              onClick: function () { props.beginEdit(id); },
            }, t("edit")),
            React.createElement(Button, {
              variant: "ghost",
              size: "sm",
              disabled: toggling,
              icon: React.createElement(IconTrash, { size: 14 }),
              onClick: function () { props.requestDelete(id); },
            }, t("delete")),
            React.createElement("div", { className: "dsh-row-switch" }, toggleControl)
          )
        ),
        React.createElement(HostTestResult, { result: testResult, t: t, onDismiss: props.dismissTest })
      );
    }

    function HostForm(props) {
      var t = props.t;
      var state = props.state;
      var data = state.formData || {};
      var errors = state.formErrors || {};
      var editing = state.form && state.form.mode === 'edit';
      var secretSet = editing && isHostSecretSet(state.secrets, state.form.id);
      var passphraseSet = editing && isHostPassphraseSet(state.secrets, state.form.id);
      var err = function (key) { return errors[key] ? t("err." + errors[key]) : null; };
      var authOptions = [
        { value: "key", label: t("field.authKey") },
        { value: "password", label: t("field.authPassword") },
      ];

      var clearPassphraseControl = passphraseSet && !data.newPassphrase
        ? (Checkbox
            ? React.createElement(Checkbox, {
                checked: !!data.clearPassphrase,
                disabled: state.saving,
                onChange: function (v) { props.patchForm({ clearPassphrase: !!v }); },
                label: t("field.clearPassphrase"),
              })
            : React.createElement("label", { className: "dsh-clear-check" },
                React.createElement("input", {
                  type: "checkbox",
                  checked: !!data.clearPassphrase,
                  disabled: state.saving,
                  onChange: function (e) { props.patchForm({ clearPassphrase: !!e.target.checked }); },
                }),
                React.createElement("span", null, t("field.clearPassphrase"))
              ))
        : null;

      var authFields = data.authType === 'password'
        ? React.createElement("div", { className: "dsh-field full" },
            React.createElement("div", { className: "dsh-field-label" }, t("field.password")),
            React.createElement(Input, {
              type: "password",
              value: data.newPassword || "",
              placeholder: secretSet ? t("field.passwordPhSaved") : t("field.passwordPh"),
              autoComplete: "new-password",
              onChange: function (e) { props.patchForm({ newPassword: e.target.value }); },
            })
          )
        : React.createElement(React.Fragment, null,
            React.createElement("div", { className: "dsh-field full" },
              React.createElement("div", { className: "dsh-field-label" }, t("field.keyPath")),
              React.createElement("div", { className: "dsh-key-row" },
                React.createElement("div", { className: "dsh-key-input-wrap" },
                  React.createElement(Input, {
                    value: data.privateKeyPath || "",
                    placeholder: t("field.keyPathPh"),
                    disabled: state.saving || state.pickingKey,
                    onChange: function (e) { props.patchForm({ privateKeyPath: e.target.value }); },
                  })
                ),
                React.createElement(Button, {
                  variant: "outline",
                  size: "sm",
                  className: "dsh-key-browse-btn",
                  disabled: state.saving || state.pickingKey,
                  icon: state.pickingKey ? React.createElement(IconLoading, { size: 14 }) : React.createElement(IconFolderOpen, { size: 14 }),
                  onClick: props.pickPrivateKeyFile,
                }, t("field.keyBrowse"))
              )
            ),
            React.createElement("div", { className: "dsh-field full" },
              React.createElement("div", { className: "dsh-field-label" }, t("field.passphrase")),
              React.createElement(Input, {
                type: "password",
                value: data.newPassphrase || "",
                placeholder: t("field.passphrasePh"),
                disabled: state.saving || !!data.clearPassphrase,
                autoComplete: "new-password",
                onChange: function (e) { props.patchForm({ newPassphrase: e.target.value, clearPassphrase: false }); },
              }),
              clearPassphraseControl
            )
          );

      return React.createElement("div", { className: "dsh-form" },
        React.createElement("div", { className: "dsh-form-grid" },
          React.createElement(Field, {
            label: t("field.name"), value: data.name || "", placeholder: t("field.namePh"),
            error: err("name"), onChange: function (v) { props.patchForm({ name: v }); },
          }),
          React.createElement(Field, {
            label: t("field.host"), value: data.host || "", placeholder: t("field.hostPh"),
            error: err("host"), onChange: function (v) { props.patchForm({ host: v }); },
          }),
          React.createElement(Field, {
            label: t("field.port"), value: data.port || "", placeholder: "22",
            error: err("port"), onChange: function (v) { props.patchForm({ port: v }); },
          }),
          React.createElement(Field, {
            label: t("field.user"), value: data.user || "", placeholder: t("field.userPh"),
            error: err("user"), onChange: function (v) { props.patchForm({ user: v }); },
          }),
          React.createElement(Field, {
            kind: "select", full: true, label: t("field.auth"), value: data.authType || "key", options: authOptions,
            onChange: function (v) { props.patchForm({ authType: v }); },
          }),
          authFields
        ),
        state.formTestResult ? React.createElement(HostTestResult, {
          result: state.formTestResult,
          t: t,
          onDismiss: props.dismissFormTest,
        }) : null,
        React.createElement("div", { className: "dsh-form-actions" },
          React.createElement(Button, {
            variant: "outline", size: "sm", disabled: state.saving || state.formTesting || state.pickingKey,
            icon: state.formTesting ? React.createElement(IconLoading, { size: 14 }) : React.createElement(IconRefresh, { size: 14 }),
            onClick: props.testConnectionForm,
          }, state.formTesting ? t("testing") : t("test")),
          React.createElement(Button, { variant: "ghost", size: "sm", onClick: props.cancelForm }, t("cancel")),
          React.createElement(Button, {
            variant: "primary", size: "sm", disabled: state.saving || state.formTesting || state.pickingKey,
            className: "dsh-add-btn",
            onClick: props.saveForm,
          }, editing ? t("save") : t("add"))
        )
      );
    }

    function SshHostsPage(props) {
      var state = props.useSshHosts(function (snap) { return snap; });
      var t = props.t;
      React.useEffect(function () {
        props.load();
      }, []);

      var hosts = sortedHosts(state.hosts);
      var rows = hosts.map(function (host) {
        return React.createElement(HostRow, {
          key: host.id,
          host: host,
          state: state,
          t: t,
          testConnection: props.testConnection,
          toggleHostEnabled: props.toggleHostEnabled,
          beginEdit: props.beginEdit,
          requestDelete: props.requestDelete,
          dismissTest: props.dismissTest,
        });
      });

      var errorText = state.error === 'conflict' ? t("err.conflict") : state.error;
      var errorNode = state.error ? React.createElement(StatusNote, { state: 'error', text: errorText }) : null;
      var noticeNode = state.notice ? React.createElement("p", { className: "dsh-saved-notice", role: "status", "aria-live": "polite" }, t("saved")) : null;

      var body;
      if (state.status === 'idle' || state.status === 'loading') {
        body = React.createElement("div", { className: "dsh-hosts-empty" }, t("loading"));
      } else if (state.status === 'error') {
        body = React.createElement("div", { className: "dsh-hosts-empty" }, t("loadError"));
      } else if (state.status === 'unavailable') {
        body = React.createElement("div", { className: "dsh-hosts-empty" }, t("unavailable"));
      } else if (state.status === 'ready') {
        if (hosts.length === 0 && !state.form) {
          body = React.createElement("div", { className: "dsh-hosts-empty" }, t("empty"));
        } else {
          body = React.createElement("section", { className: "dsh-hosts-group" },
            React.createElement("h3", { className: "dsh-hosts-groupHead" }, t("listLabel")),
            React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 8 } }, rows)
          );
        }
      } else {
        body = null;
      }

      var readonlyNode = state.writable ? null : React.createElement("div", { className: "dsh-hint" }, t("readonly"));

      var pendHost = null;
      if (state.pendingDelete != null) {
        for (var pi = 0; pi < hosts.length; pi++) {
          if (hosts[pi].id === String(state.pendingDelete)) { pendHost = hosts[pi]; break; }
        }
      }
      var deleteModal = state.pendingDelete != null ? React.createElement(Modal, {
        open: true,
        onClose: props.cancelDelete,
        title: t("confirmDelete", { name: displayHostTitle(pendHost) }),
        closeLabel: t("cancel"),
        description: t("confirmDeleteHint"),
        className: "dsh-delete-modal",
        footer: React.createElement(React.Fragment, null,
          React.createElement(Button, { variant: "outline", size: "sm", disabled: state.deleting, onClick: props.cancelDelete }, t("cancel")),
          React.createElement(Button, { variant: "primary", size: "sm", disabled: state.deleting, onClick: props.confirmDelete }, t("confirmDeleteAction"))
        ),
      }) : null;

      return React.createElement(React.Fragment, null,
        React.createElement("div", { className: "dsh-page" },
          React.createElement("div", { className: "dsh-hosts" },
            React.createElement("div", { className: "dsh-hosts-header" },
              React.createElement("h2", { className: "dsh-hosts-title" }, t("title")),
              state.form ? null : React.createElement(Button, {
                variant: "primary", size: "sm", disabled: !state.writable,
                className: "dsh-add-btn",
                icon: React.createElement(IconPlus, { size: 14 }),
                onClick: props.beginAdd,
              }, t("add"))
            ),
            readonlyNode,
            noticeNode,
            errorNode,
            state.form ? React.createElement(HostForm, {
              state: state, t: t,
              patchForm: props.patchForm,
              pickPrivateKeyFile: props.pickPrivateKeyFile,
              saveForm: props.saveForm,
              cancelForm: props.cancelForm,
              testConnectionForm: props.testConnectionForm,
              dismissFormTest: props.dismissFormTest,
            }) : body
          )
        ),
        deleteModal,
        React.createElement(TrustHostKeyModal, {
          info: state.trustHostKey,
          t: t,
          onCancel: props.cancelTrust,
          onTrust: props.trustAndRetry,
        })
      );
    }

    // ---------- combined directory-flow occupant (local + remote + full SSH access) ----------
    function LocalFlowBody(props) {
      var t = props.t;
      var busy = props.busy;
      var onPicked = props.onPicked;
      var onCancel = props.onCancel;
      var onError = props.onError;
      var listDirectory = props.listDirectory;
      var createDirectory = props.createDirectory;
      var pickDirectory = props.pickDirectory;
      var nativeModeRef = props.nativeModeRef;
      var reportOutcome = props.reportOutcome;

      var cwdState = React.useState(null);
      var cwd = cwdState[0];
      var setCwd = cwdState[1];
      var homeState = React.useState('');
      var home = homeState[0];
      var setHome = homeState[1];
      var crumbsState = React.useState([]);
      var crumbs = crumbsState[0];
      var setCrumbs = crumbsState[1];
      var entriesState = React.useState([]);
      var entries = entriesState[0];
      var setEntries = entriesState[1];
      var loadingState = React.useState(false);
      var loading = loadingState[0];
      var setLoading = loadingState[1];
      var errorState = React.useState(null);
      var error = errorState[0];
      var setError = errorState[1];
      var creatingState = React.useState(false);
      var creating = creatingState[0];
      var setCreating = creatingState[1];
      var createErrorState = React.useState(null);
      var createError = createErrorState[0];
      var setCreateError = createErrorState[1];
      var newFolderState = React.useState(false);
      var newFolder = newFolderState[0];
      var setNewFolder = newFolderState[1];
      var draftState = React.useState('');
      var draft = draftState[0];
      var setDraft = draftState[1];
      var scanRef = React.useRef(null);
      var nativeModeState = React.useState(false);
      var nativeMode = nativeModeState[0];
      var setNativeMode = nativeModeState[1];
      var nativeFiredRef = React.useRef(false);

      function failureText(err) {
        if (err && typeof err === 'object') {
          if (err.rpcError && err.rpcError.message) return String(err.rpcError.message);
          if (err.message) return String(err.message);
        }
        return String(err);
      }
      function supersede() {
        if (scanRef.current) {
          try { scanRef.current.abort(); } catch (e) {}
          scanRef.current = null;
        }
      }
      function list(path) {
        var gen = props.generationRef.current;
        supersede();
        var controller = new AbortController();
        scanRef.current = controller;
        var request = path === undefined || path === null ? undefined : path;
        setLoading(true);
        setError(null);
        Promise.resolve().then(function () {
          return listDirectory(request, controller.signal);
        }).then(function (listing) {
          if (gen !== props.generationRef.current || scanRef.current !== controller) return;
          scanRef.current = null;
          setLoading(false);
          setCwd(listing && listing.path ? listing.path : null);
          setHome(listing && listing.home ? listing.home : '');
          setCrumbs(listing && Array.isArray(listing.crumbs) ? listing.crumbs : []);
          setEntries(listing && Array.isArray(listing.entries) ? listing.entries : []);
          setCreateError(null);
        }, function (err) {
          if (gen !== props.generationRef.current || scanRef.current !== controller) return;
          scanRef.current = null;
          if (isBrowseCapabilityError(err)) {
            enterNativeMode();
            return;
          }
          setLoading(false);
          setError(t('local.loadFailed') + (request ? ': ' + request : '') + ' — ' + failureText(err));
        });
      }
      React.useEffect(function () {
        if (nativeModeRef && nativeModeRef.current) enterNativeMode();
        else list(undefined);
        return function () { supersede(); };
      }, []);

      function goUp() {
        if (!cwd || loading || busy || crumbs.length < 2) return;
        list(crumbs[crumbs.length - 2].path);
      }
      function goHome() { if (!loading && !busy) list(undefined); }
      function enter(entry) { if (entry && entry.path && !loading && !busy) list(entry.path); }
      function retry() { if (!loading && !busy) list(cwd == null ? undefined : cwd); }
      function openCurrent() { if (cwd && !loading && !busy) reportOutcome(onPicked, cwd); }
      function toggleNewFolder() {
        if (loading || busy) return;
        setCreateError(null);
        setNewFolder(!newFolder);
        if (!newFolder) setDraft('');
      }
      function createFolder() {
        var name = String(draft || '').trim();
        if (!cwd || creating || !name) return;
        var gen = props.generationRef.current;
        setCreating(true);
        setCreateError(null);
        Promise.resolve().then(function () {
          return createDirectory(cwd, name);
        }).then(function () {
          if (gen !== props.generationRef.current) return;
          setCreating(false);
          setNewFolder(false);
          setDraft('');
          list(cwd);
        }, function (err) {
          if (gen !== props.generationRef.current) return;
          setCreating(false);
          setCreateError(t('local.createFailed') + ': ' + failureText(err));
        });
      }
      function onDraftKeyDown(e) {
        if (e.key === 'Enter') { e.preventDefault(); createFolder(); }
      }

      function fireNativePick() {
        if (nativeFiredRef.current) return;
        nativeFiredRef.current = true;
        var gen = props.generationRef.current;
        Promise.resolve().then(function () { return pickDirectory(); }).then(function (path) {
          if (gen !== props.generationRef.current) return;
          if (path === null || path === undefined) onCancel();
          else reportOutcome(onPicked, path);
        }, function (err) {
          if (gen !== props.generationRef.current) return;
          reportOutcome(onError, failureText(err));
        });
      }
      function enterNativeMode() {
        if (nativeModeRef) nativeModeRef.current = true;
        setNativeMode(true);
        setLoading(false);
        setError(null);
        setCreateError(null);
        setNewFolder(false);
      }
      function pickNative() {
        nativeFiredRef.current = false;
        fireNativePick();
      }

      if (nativeMode) {
        return React.createElement('div', { className: 'dsh-remote-browse' },
          React.createElement('div', { className: 'dsh-dir-viewport' },
            React.createElement('div', { className: 'dsh-dir-empty-fill' },
              React.createElement('div', { className: 'dsh-local-native-badge' },
                React.createElement(IconFolderOpen, { size: 22 })
              ),
              React.createElement('div', { className: 'dsh-local-native-title' }, t('local.title')),
              React.createElement(Button, {
                variant: 'primary',
                size: 'sm',
                disabled: busy,
                icon: React.createElement(IconFolderOpen, { size: 14 }),
                onClick: pickNative,
              }, t('local.nativePick'))
            )
          ),
          React.createElement('div', { className: 'dsh-remote-actions' },
            React.createElement(Button, { variant: 'outline', size: 'sm', disabled: busy, onClick: onCancel }, t('cancel'))
          )
        );
      }

      var pathBar = React.createElement('div', { className: 'dsh-remote-pathbar' },
        React.createElement('div', { className: 'dsh-local-pathbox', title: cwd || home }, cwd || home || '—'),
        withTooltip(t('local.home'), React.createElement(Button, {
          variant: 'ghost', size: 'sm', className: 'dsh-icon-btn',
          'aria-label': t('local.home'), title: t('local.home'),
          disabled: loading || busy, onClick: goHome,
        }, React.createElement(IconHomeSvg, { size: 14 }))),
        withTooltip(t('local.up'), React.createElement(Button, {
          variant: 'ghost', size: 'sm', className: 'dsh-icon-btn',
          'aria-label': t('local.up'), title: t('local.up'),
          disabled: loading || busy || crumbs.length < 2, onClick: goUp,
        }, React.createElement(IconUpSvg, { size: 14 }))),
        withTooltip(t('local.newFolder'), React.createElement(Button, {
          variant: 'ghost', size: 'sm', className: 'dsh-icon-btn',
          'aria-label': t('local.newFolder'), title: t('local.newFolder'),
          disabled: !cwd || loading || busy, onClick: toggleNewFolder,
        }, React.createElement(IconPlus, { size: 14 })))
      );

      var createBar = newFolder ? React.createElement('div', { className: 'dsh-newfolder-bar' },
        React.createElement('input', {
          className: 'dsh-newfolder-input',
          value: draft,
          placeholder: t('local.folderName'),
          disabled: creating,
          autoFocus: true,
          onChange: function (e) { setDraft(e.target.value); },
          onKeyDown: onDraftKeyDown,
        }),
        React.createElement(Button, { variant: 'primary', size: 'sm', disabled: creating || !String(draft || '').trim(), onClick: createFolder }, t('local.create')),
        React.createElement(Button, { variant: 'ghost', size: 'sm', disabled: creating, onClick: toggleNewFolder }, t('cancel'))
      ) : null;

      var listContent = entries.length === 0 && !loading
        ? React.createElement('div', { className: 'dsh-dir-empty-fill' }, t('local.empty'))
        : entries.map(function (entry) {
            return React.createElement('button', {
              key: entry.path,
              type: 'button',
              className: 'dsh-local-row',
              disabled: loading || busy,
              onClick: function () { enter(entry); },
              title: entry.path,
            },
              React.createElement(IconFolder, { size: 14 }),
              React.createElement('span', { className: 'dsh-local-row-name' }, entry.name)
            );
          });

      var errorNode = error ? React.createElement(StatusNote, { state: 'error', text: error, onRetry: retry, retryLabel: t('retry') }) : null;

      return React.createElement('div', { className: 'dsh-remote-browse' },
        pathBar,
        React.createElement('div', { className: 'dsh-dir-viewport' },
          createBar,
          React.createElement('div', { className: 'dsh-dir-body' }, listContent),
          loading ? React.createElement(LoadingOverlay, null) : null
        ),
        createError ? React.createElement(StatusNote, { state: 'error', text: createError }) : null,
        errorNode,
        React.createElement('div', { className: 'dsh-remote-actions' },
          React.createElement(Button, { variant: 'outline', size: 'sm', disabled: busy, onClick: onCancel }, t('cancel')),
          React.createElement(Button, { variant: 'primary', size: 'sm', disabled: !cwd || loading || busy, onClick: openCurrent }, t('local.open'))
        )
      );
    }

    function RemoteFlowBody(props) {
      var t = props.t;
      var busy = props.busy;
      var onPicked = props.onPicked;
      var reportOutcome = props.reportOutcome;
      var adoptingRef = props.adoptingRef;
      var onSelectHost = props.onSelectHost;
      var initialHostId = props.initialHostId;
      var openSshPanel = props.openSshPanel;
      var ssh = {
        listHosts: props.listHosts,
        listRemoteDir: props.listRemoteDir,
        resolveRemoteHome: props.resolveRemoteHome,
        createPlaceholder: props.createPlaceholder,
        createBarePlaceholder: props.createBarePlaceholder,
        trustHostKey: props.trustHostKey,
      };

      var HKU_STAGE = 'host-key-unknown';
      var trustState = React.useState(null);
      var trustInfo = trustState[0];
      var setTrustInfo = trustState[1];
      function hostKeyInfoOf(response) {
        if (response && typeof response === 'object') {
          var value = response.ok === true ? response.value : response;
          if (value && typeof value === 'object' && value.stage === HKU_STAGE) return value;
        }
        return null;
      }
      function openTrust(info) {
        setTrustInfo({
          hostId: info.hostId, host: info.host, port: info.port, keyType: info.keyType,
          fingerprint: info.fingerprint, rawKeyBase64: info.rawKeyBase64,
          retry: info.retry, trusting: false, error: null,
        });
      }
      function cancelTrust() { setTrustInfo(null); }
      function trustAndRetry() {
        if (!trustInfo) return;
        setTrustInfo(Object.assign({}, trustInfo, { trusting: true, error: null }));
        call('trustHostKey', trustInfo.hostId, trustInfo.rawKeyBase64, trustInfo.fingerprint, null).then(function (response) {
          if (!response || !response.ok) {
            setTrustInfo(Object.assign({}, trustInfo, { trusting: false, error: messageOfRemote(response, t('placeholderFailed')) }));
            return;
          }
          setTrustInfo(null);
          if (typeof trustInfo.retry === 'function') { try { trustInfo.retry(); } catch (e) {} }
        }, function (err) {
          setTrustInfo(Object.assign({}, trustInfo, { trusting: false, error: messageOf(err) }));
        });
      }

      var phaseState = React.useState('loading');
      var phase = phaseState[0];
      var setPhase = phaseState[1];
      var hostsState = React.useState([]);
      var hosts = hostsState[0];
      var setHosts = hostsState[1];
      var totalConfiguredState = React.useState(0);
      var totalConfigured = totalConfiguredState[0];
      var setTotalConfigured = totalConfiguredState[1];
      var hostIdState = React.useState('');
      var hostId = hostIdState[0];
      var setHostId = hostIdState[1];
      var cwdState = React.useState('');
      var cwd = cwdState[0];
      var setCwd = cwdState[1];
      var pathDraftState = React.useState('');
      var pathDraft = pathDraftState[0];
      var setPathDraft = pathDraftState[1];
      var pathErrorState = React.useState(null);
      var pathError = pathErrorState[0];
      var setPathError = pathErrorState[1];
      var entriesState = React.useState([]);
      var entries = entriesState[0];
      var setEntries = entriesState[1];
      var loadingState = React.useState(false);
      var loading = loadingState[0];
      var setLoading = loadingState[1];
      var errorState = React.useState(null);
      var error = errorState[0];
      var setError = errorState[1];
      var loadErrorState = React.useState(null);
      var loadError = loadErrorState[0];
      var setLoadError = loadErrorState[1];
      var adoptingState = React.useState(false);
      var adopting = adoptingState[0];
      var setAdopting = adoptingState[1];
      var autoBrowseRef = React.useRef(false);
      var composingRef = React.useRef(false);

      function call(name) {
        var args = Array.prototype.slice.call(arguments, 1);
        var fn = ssh[name];
        try { return Promise.resolve(fn.apply(ssh, args)); }
        catch (err) { return Promise.reject(err); }
      }
      function messageOfRemote(response, fallback) {
        return response && response.error && response.error.message
          ? String(response.error.message)
          : (fallback || 'remote call failed');
      }

      function reloadHosts() {
        var gen = props.generationRef.current;
        setAdopting(false);
        setLoading(true);
        setError(null);
        setLoadError(null);
        setPathError(null);
        setPhase('loading');
        call('listHosts').then(function (response) {
          if (gen !== props.generationRef.current) return;
          setLoading(false);
          if (!response || !response.ok) {
            setPhase('error');
            setLoadError(messageOfRemote(response, t('loadHostsFailed')));
            return;
          }
          var dict = (response.value && response.value.hosts) || {};
          var allIds = Object.keys(dict);
          setTotalConfigured(allIds.length);
          var list = [];
          for (var i = 0; i < allIds.length; i++) {
            var id = allIds[i];
            var entry = dict[id] && typeof dict[id] === 'object' ? dict[id] : {};
            if (!isHostEnabled(entry)) continue;
            list.push({ id: id, title: displayHostTitle(Object.assign({}, entry, { id: entry.id != null ? entry.id : id })) });
          }
          list.sort(function (a, b) {
            var an = String(a.title).toLowerCase();
            var bn = String(b.title).toLowerCase();
            return an < bn ? -1 : an > bn ? 1 : 0;
          });
          setHosts(list);
          if (list.length === 0) {
            setPhase('empty');
            return;
          }
          var preferred = null;
          if (initialHostId) {
            for (var ai = 0; ai < list.length; ai++) {
              if (String(list[ai].id) === String(initialHostId)) { preferred = list[ai].id; break; }
            }
          }
          if (!preferred) preferred = list[0].id;
          autoBrowseRef.current = true;
          startBrowse(preferred);
        }, function (err) {
          if (gen !== props.generationRef.current) return;
          setLoading(false);
          setPhase('error');
          setLoadError(messageOf(err));
        });
      }
      React.useEffect(function () { reloadHosts(); }, []);

      function listInto(host, targetPath) {
        var gen = props.generationRef.current;
        setLoading(true);
        setError(null);
        setPathError(null);
        call('listRemoteDir', host, targetPath).then(function (response) {
          if (gen !== props.generationRef.current) return;
          setLoading(false);
          var hki = hostKeyInfoOf(response);
          if (hki) {
            openTrust({ hostId: host, host: hki.host, port: hki.port, keyType: hki.keyType, fingerprint: hki.fingerprint, rawKeyBase64: hki.rawKeyBase64, retry: function () { listInto(host, targetPath); } });
            return;
          }
          if (!response || !response.ok) {
            setError(messageOfRemote(response, t('loadDirFailed') + ': ' + targetPath));
            return;
          }
          setCwd(targetPath);
          setPathDraft(targetPath);
          setEntries(Array.isArray(response.value) ? response.value : []);
          setPhase('browse');
        }, function (err) {
          if (gen !== props.generationRef.current) return;
          setLoading(false);
          setError(messageOf(err));
        });
      }

      function startBrowse(host) {
        var gen = props.generationRef.current;
        setHostId(host);
        setPhase('browse');
        setLoading(true);
        setError(null);
        setPathError(null);
        call('resolveRemoteHome', host).then(function (home) {
          if (gen !== props.generationRef.current) return;
          var hki = hostKeyInfoOf(home);
          if (hki) {
            setLoading(false);
            openTrust({ hostId: host, host: hki.host, port: hki.port, keyType: hki.keyType, fingerprint: hki.fingerprint, rawKeyBase64: hki.rawKeyBase64, retry: function () { startBrowse(host); } });
            return;
          }
          var resolved = unwrapRemoteResponse(home);
          if (typeof resolved === 'string' && resolved.startsWith('/')) {
            listInto(host, resolved);
          } else {
            setLoading(false);
            setError(remoteResponseError(home, t('loadDirFailed') + '（' + t('remoteResolveError') + '）'));
          }
        }, function (err) {
          if (gen !== props.generationRef.current) return;
          setLoading(false);
          setError(messageOf(err));
        });
      }

      function selectHost(id) {
        if (!id || loading || adopting) return;
        if (onSelectHost) onSelectHost(id);
        startBrowse(id);
      }
      function enterDir(entry) {
        if (!entry || entry.type !== 'dir' || loading || adopting) return;
        var nextPath = (cwd === '/' ? '/' : cwd.replace(/\/+$/, '') + '/') + entry.name;
        listInto(hostId, nextPath);
      }
      function goParent() {
        var parent = parentRemotePath(cwd);
        if (!parent || loading || adopting) return;
        listInto(hostId, parent);
      }
      function goHome() {
        if (!hostId || loading || adopting) return;
        startBrowse(hostId);
      }
      function navigatePath() {
        if (!hostId || loading || adopting) return;
        var normalized = normalizeRemoteInputPath(pathDraft);
        if (!normalized) {
          setPathError(t('pathInvalid'));
          return;
        }
        setPathError(null);
        listInto(hostId, normalized);
      }
      function onPathKeyDown(e) {
        if (e.key === 'Enter' && !composingRef.current && !(e.nativeEvent && e.nativeEvent.isComposing)) {
          e.preventDefault();
          navigatePath();
        }
      }
      function retry() {
        if (cwd && !loading && !adopting) listInto(hostId, cwd);
        else if (hostId && !loading && !adopting) startBrowse(hostId);
      }
      function adopt() {
        if (!cwd || loading || adopting || busy) return;
        var gen = props.generationRef.current;
        setAdopting(true);
        adoptingRef.current = true;
        setError(null);
        call('createPlaceholder', hostId, cwd).then(function (response) {
          if (gen !== props.generationRef.current) return;
          setAdopting(false);
          adoptingRef.current = false;
          if (!response || !response.ok) {
            setError(messageOfRemote(response, t('placeholderFailed')));
            return;
          }
          var localPath = response.value && typeof response.value.localPath === 'string' ? response.value.localPath : null;
          if (!localPath) {
            setError(t('placeholderFailed') + ': missing localPath');
            return;
          }
          reportOutcome(onPicked, localPath);
        }, function (err) {
          if (gen !== props.generationRef.current) return;
          setAdopting(false);
          adoptingRef.current = false;
          setError(messageOf(err));
        });
      }
      function adoptBare(targetHostId) {
        var hid = targetHostId || hostId;
        if (!hid || adopting || busy) return;
        var gen = props.generationRef.current;
        setAdopting(true);
        adoptingRef.current = true;
        setError(null);
        call('createBarePlaceholder', hid).then(function (response) {
          if (gen !== props.generationRef.current) return;
          setAdopting(false);
          adoptingRef.current = false;
          if (!response || !response.ok) {
            setError(messageOfRemote(response, t('placeholderFailed')));
            return;
          }
          var localPath = response.value && typeof response.value.localPath === 'string' ? response.value.localPath : null;
          if (!localPath) {
            setError(t('placeholderFailed') + ': missing localPath');
            return;
          }
          reportOutcome(onPicked, localPath);
        }, function (err) {
          if (gen !== props.generationRef.current) return;
          setAdopting(false);
          adoptingRef.current = false;
          setError(messageOf(err));
        });
      }
      function handleEmptyCta() {
        if (typeof props.onCancel === 'function') props.onCancel();
        if (typeof openSshPanel === 'function') openSshPanel();
      }

      var body = null;
      if (phase === 'loading' || phase === 'empty' || phase === 'error') {
        var viewportInner = null;
        if (phase === 'error') {
          viewportInner = React.createElement('div', { className: 'dsh-dir-empty-fill' },
            React.createElement(StatusNote, {
              state: 'error', text: loadError || t('loadHostsFailed'),
              onRetry: reloadHosts, retryLabel: t('retry'),
            })
          );
        } else if (phase === 'empty') {
          viewportInner = React.createElement('div', { className: 'dsh-dir-empty-fill' },
            React.createElement('div', null, totalConfigured > 0 ? t('noEnabledHosts') : t('noHosts')),
            React.createElement(Button, { variant: 'outline', size: 'sm', disabled: busy, onClick: handleEmptyCta }, t('select.remote.emptyCTA'))
          );
        }
        body = React.createElement('div', { className: 'dsh-remote-browse' },
          React.createElement('div', { className: 'dsh-dir-viewport' },
            viewportInner,
            phase === 'loading' || loading ? React.createElement(LoadingOverlay, null) : null
          ),
          React.createElement('div', { className: 'dsh-remote-actions' },
            React.createElement(Button, { variant: 'outline', size: 'sm', disabled: busy || adopting, onClick: props.onCancel }, t('cancel'))
          )
        );
      } else if (phase === 'browse') {
        var tableBodyContent = entries.length === 0 && !loading
          ? React.createElement('div', { className: 'dsh-dir-empty-fill' }, t('emptyDir'))
          : entries.map(function (entry) {
              var isDir = entry.type === 'dir';
              var perms = entry.permissions || '—';
              var owner = entry.owner || '—';
              var group = entry.group || '—';
              var mtimeText = formatMtime(entry.mtime);
              return React.createElement(isDir ? 'button' : 'div', {
                key: entry.name,
                type: isDir ? 'button' : undefined,
                className: 'dsh-dir-row' + (isDir ? '' : ' dsh-dir-row-file'),
                disabled: isDir ? (loading || adopting) : undefined,
                onClick: isDir ? function () { enterDir(entry); } : undefined,
                title: entry.name,
              },
                React.createElement('span', { className: 'dsh-dir-namecell' },
                  isDir ? React.createElement(IconFolder, { size: 14 }) : React.createElement(IconFileSvg, { size: 14 }),
                  React.createElement('span', { className: 'dsh-dir-name' }, entry.name)
                ),
                React.createElement('span', { className: 'dsh-dir-meta', title: perms }, perms),
                React.createElement('span', { className: 'dsh-dir-meta', title: owner }, owner),
                React.createElement('span', { className: 'dsh-dir-meta', title: group }, group),
                React.createElement('span', { className: 'dsh-dir-meta', title: mtimeText }, mtimeText)
              );
            });

        var dirViewport = React.createElement('div', { className: 'dsh-dir-viewport' },
          React.createElement('div', { className: 'dsh-dir-head' },
            React.createElement('span', null, t('col.name')),
            React.createElement('span', null, t('col.perms')),
            React.createElement('span', null, t('col.owner')),
            React.createElement('span', null, t('col.group')),
            React.createElement('span', null, t('col.mtime'))
          ),
          React.createElement('div', { className: 'dsh-dir-body' }, tableBodyContent),
          loading ? React.createElement(LoadingOverlay, null) : null
        );

        var curHostTitle = '';
        for (var ci = 0; ci < hosts.length; ci++) {
          if (String(hosts[ci].id) === String(hostId)) { curHostTitle = hosts[ci].title; break; }
        }
        var switchOptions = hosts.map(function (h) { return { value: h.id, label: h.title }; });
        var hostSwitcher = switchOptions.length > 0
          ? React.createElement('div', { className: 'dsh-remote-hostswitch' },
              React.createElement(SelectMenu, {
                value: hostId,
                disabled: loading || adopting,
                options: switchOptions,
                onChange: selectHost,
              })
            )
          : (curHostTitle ? React.createElement(Pill, { active: true }, curHostTitle) : null);

        var parentDir = parentRemotePath(cwd);
        var pathBar = React.createElement('div', { className: 'dsh-remote-pathbar' },
          hostSwitcher,
          React.createElement('input', {
            type: 'text',
            className: 'dsh-remote-path-input',
            value: pathDraft,
            placeholder: t('pathPh'),
            disabled: loading || adopting,
            'aria-label': t('path'),
            onChange: function (e) { setPathDraft(e.target.value); setPathError(null); },
            onCompositionStart: function () { composingRef.current = true; },
            onCompositionEnd: function () { composingRef.current = false; },
            onKeyDown: onPathKeyDown,
          }),
          withTooltip(t('go'), React.createElement(Button, {
            variant: 'ghost', size: 'sm', className: 'dsh-icon-btn',
            'aria-label': t('go'), title: t('go'),
            disabled: loading || adopting, onClick: navigatePath,
          }, React.createElement(IconGoSvg, { size: 14 }))),
          withTooltip(t('home'), React.createElement(Button, {
            variant: 'ghost', size: 'sm', className: 'dsh-icon-btn',
            'aria-label': t('home'), title: t('home'),
            disabled: loading || adopting, onClick: goHome,
          }, React.createElement(IconHomeSvg, { size: 14 }))),
          withTooltip(t('up'), React.createElement(Button, {
            variant: 'ghost', size: 'sm', className: 'dsh-icon-btn',
            'aria-label': t('up'), title: t('up'),
            disabled: !parentDir || loading || adopting, onClick: goParent,
          }, React.createElement(IconUpSvg, { size: 14 })))
        );

        body = React.createElement('div', { className: 'dsh-remote-browse' },
          pathBar,
          dirViewport,
          pathError ? React.createElement(StatusNote, { state: 'error', text: pathError }) : null,
          error ? React.createElement(StatusNote, { state: 'error', text: error, onRetry: retry, retryLabel: t('retry') }) : null,
          React.createElement('div', { className: 'dsh-remote-actions' },
            React.createElement(Button, {
              variant: 'outline',
              size: 'sm',
              disabled: !hostId || busy || adopting,
              icon: React.createElement(IconShield, { size: 14 }),
              onClick: function () { adoptBare(hostId); },
            }, t('useBare')),
            React.createElement('span', { className: 'dsh-remote-actions-spacer' }),
            React.createElement(Button, { variant: 'outline', size: 'sm', disabled: busy || adopting, onClick: props.onCancel }, t('cancel')),
            React.createElement(Button, {
              variant: 'primary',
              size: 'sm',
              disabled: !cwd || loading || busy || adopting,
              onClick: adopt,
            }, adopting ? t('using') : t('use'))
          )
        );
      }

      var trustModal = trustInfo ? React.createElement(TrustHostKeyModal, {
        info: trustInfo,
        t: t,
        onCancel: cancelTrust,
        onTrust: trustAndRetry,
      }) : null;
      return React.createElement(React.Fragment, null, body, trustModal);
    }

    var UI_TAB_KEY = 'dsh-ssh.ui.lastWorkspaceTab';
    var UI_HOST_KEY = 'dsh-ssh.ui.lastHostId';
    function uiRead(key) {
      try { return (typeof window !== 'undefined' && window.localStorage) ? window.localStorage.getItem(key) : null; }
      catch (e) { return null; }
    }
    function uiWrite(key, value) {
      try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(key, value); } catch (e) {}
    }

    function DirectoryFlowCombined(props) {
      var open = props.open;
      var busy = props.busy;
      var t = props.t;
      var onPicked = props.onPicked;
      var onCancel = props.onCancel;
      var onError = props.onError;

      var tabState = React.useState(null);
      var tab = tabState[0];
      var setTab = tabState[1];
      var decidingState = React.useState(false);
      var deciding = decidingState[0];
      var setDeciding = decidingState[1];
      var generation = React.useRef(0);
      var reported = React.useRef(false);
      var adoptingRef = React.useRef(false);
      var prevOpen = React.useRef(false);
      var nativeModeRef = React.useRef(false);
      var openRef = React.useRef(open);
      openRef.current = open;

      if (open !== prevOpen.current) {
        prevOpen.current = open;
        if (open) {
          generation.current += 1;
          reported.current = false;
        }
      }
      function reportOutcome(fn, value) {
        if (reported.current) return;
        reported.current = true;
        fn(value);
      }
      function cancel() {
        if (busy || adoptingRef.current || reported.current) return;
        reportOutcome(onCancel, undefined);
      }

      React.useEffect(function () {
        if (!open) return;
        var remembered = uiRead(UI_TAB_KEY);
        if (remembered === 'local' || remembered === 'remote') {
          setTab(remembered);
          setDeciding(false);
          return;
        }
        setDeciding(true);
        setTab(null);
        Promise.resolve().then(function () { return props.listHosts(); }).then(function (response) {
          if (!openRef.current) return;
          var dict = response && response.ok && response.value ? response.value.hosts : null;
          var hasEnabled = false;
          if (dict && typeof dict === 'object') {
            var keys = Object.keys(dict);
            for (var ki = 0; ki < keys.length; ki++) {
              if (isHostEnabled(dict[keys[ki]])) { hasEnabled = true; break; }
            }
          }
          setTab(hasEnabled ? 'remote' : 'local');
          setDeciding(false);
        }, function () {
          if (!openRef.current) return;
          setTab('local');
          setDeciding(false);
        });
      }, [open]);

      function selectTab(next) {
        setTab(next);
        uiWrite(UI_TAB_KEY, next);
      }
      function rememberHost(id) {
        if (id) uiWrite(UI_HOST_KEY, String(id));
      }

      if (!open) return null;

      var shared = {
        busy: busy,
        t: t,
        reportOutcome: reportOutcome,
        generationRef: generation,
      };
      var body;
      if (tab === null || deciding) {
        body = React.createElement('div', { className: 'dsh-dir-viewport' },
          React.createElement(LoadingOverlay, null)
        );
      } else if (tab === 'local') {
        body = React.createElement(LocalFlowBody, Object.assign({}, shared, {
          onPicked: onPicked,
          onCancel: cancel,
          onError: onError,
          listDirectory: props.listDirectory,
          createDirectory: props.createDirectory,
          pickDirectory: props.pickDirectory,
          nativeModeRef: nativeModeRef,
        }));
      } else {
        body = React.createElement(RemoteFlowBody, Object.assign({}, shared, {
          onPicked: onPicked,
          onCancel: cancel,
          onError: onError,
          adoptingRef: adoptingRef,
          listHosts: props.listHosts,
          listRemoteDir: props.listRemoteDir,
          resolveRemoteHome: props.resolveRemoteHome,
          createPlaceholder: props.createPlaceholder,
          createBarePlaceholder: props.createBarePlaceholder,
          trustHostKey: props.trustHostKey,
          openSshPanel: props.openSshPanel,
          onSelectHost: rememberHost,
          initialHostId: uiRead(UI_HOST_KEY) || '',
        }));
      }
      var tabBar = React.createElement('div', { className: 'dsh-tabs' },
        React.createElement('button', {
          type: 'button',
          className: 'dsh-tab' + (tab === 'local' ? ' active' : ''),
          onClick: function () { selectTab('local'); },
        }, t('tab.local')),
        React.createElement('button', {
          type: 'button',
          className: 'dsh-tab' + (tab === 'remote' ? ' active' : ''),
          onClick: function () { selectTab('remote'); },
        }, t('tab.remote'))
      );
      return React.createElement(Modal, {
        open: open,
        onClose: cancel,
        title: t('title'),
        closeLabel: t('cancel'),
        className: 'dsh-remote-dialog',
        children: React.createElement('div', { className: 'dsh-flow' }, tabBar, body),
      });
    }

    // ---------- plugin registration ----------
    var inject = ["slots", "locale", "remote"];

    function apply(ctx) {
      ctx.effect(function () {
        return ctx.locale.register("settings.ssh", { zh: ZH, en: EN });
      }, "@dsh-ssh/dsh-ssh: ssh panel locale");

      ctx.effect(function () {
        return ctx.locale.register("workspace.ssh", { zh: SSH_ZH, en: SSH_EN });
      }, "@dsh-ssh/dsh-ssh: workspace ssh locale");

      var sshService = null;
      var mountFailure = null;
      function getSsh() { return sshService; }
      var sshT = ctx.locale.bind("settings.ssh");
      function remoteError() { return sshT('notReady') + (mountFailure ? ': ' + mountFailure : ''); }

      var controller = createController(getSsh, remoteError, sshT);
      controller.setMountFailureSource(function () { return mountFailure; });

      ctx.remote.$mount(CLIENT_TYPERT_REMOTE).catch(function (err) {
        mountFailure = err && err.message ? String(err.message) : String(err);
        console.error("@dsh-ssh/dsh-ssh: typert remote mount failed:", err);
        controller.setLoadError(sshT('mountFail') + ': ' + mountFailure);
      });

      ctx.effect(function () {
        var refresh = function () { controller.load(); };
        var disposers = [
          ctx.remote.$on("settings/document-updated", function (ns) {
            if (ns !== PLUGIN_ENTRY_NS && ns !== HOSTS_NS && ns !== LEGACY_HOSTS_NS) return;
            refresh();
          }),
          ctx.on("connection/reset", refresh),
        ];
        return function () {
          for (var i = 0; i < disposers.length; i++) disposers[i]();
        };
      }, "@dsh-ssh/dsh-ssh: settings refresh");

      ctx.inject(["remote.ssh"], function (sshCtx) {
        if (mountFailure !== null) return;
        sshService = sshCtx.remote.ssh;
        controller.load();
      });

      var remoteCall = function (methodName) {
        return function () {
          var args = Array.prototype.slice.call(arguments);
          var ssh = getSsh();
          if (!ssh || typeof ssh[methodName] !== 'function') {
            return Promise.reject(new Error(remoteError()));
          }
          return ssh[methodName].apply(ssh, args);
        };
      };

      var openSshPanel = function () {
        var layout = typeof ctx.get === 'function' ? ctx.get('layout') : ctx.layout;
        if (layout && typeof layout.selectPanel === 'function') {
          layout.selectPanel(PANEL_ID);
        }
      };

      // Left sidebar entry + main page for SSH Connections
      var injectedHosts = function () {
        return {
          hooks: { sshHosts: controller.store },
          load: controller.load,
          beginAdd: controller.beginAdd,
          beginEdit: controller.beginEdit,
          cancelForm: controller.cancelForm,
          patchForm: controller.patchForm,
          pickPrivateKeyFile: controller.pickPrivateKeyFile,
          toggleHostEnabled: controller.toggleHostEnabled,
          saveForm: controller.saveForm,
          requestDelete: controller.requestDelete,
          cancelDelete: controller.cancelDelete,
          confirmDelete: controller.confirmDelete,
          testConnection: controller.testConnection,
          dismissTest: controller.dismissTest,
          dismissNotice: controller.dismissNotice,
          testConnectionForm: controller.testConnectionForm,
          dismissFormTest: controller.dismissFormTest,
          cancelTrust: controller.cancelHostKeyTrust,
          trustAndRetry: controller.trustAndRetry,
        };
      };

      ctx.slots.inject("main", function () {
        return ctx.slots.register({
          name: "main",
          key: PANEL_ID,
          locale: "settings.ssh",
          inject: injectedHosts,
        }, SshHostsPage);
      });

      ctx.slots.inject("sidebar.panellist", function () {
        return ctx.slots.register({
          name: "sidebar.panellist",
          id: PANEL_ID,
          order: 30,
          label: function () { return ctx.locale.bind("settings.ssh")("nav"); },
          locale: "settings.ssh",
        }, SshPanelIcon);
      });

      // Directory picker holes: shadow the stock browse picker across workspace surfaces
      var injectedFlow = function () {
        var dirFace = resolveDirectoryFace(ctx);
        return {
          listHosts: remoteCall('listHosts'),
          listRemoteDir: remoteCall('listRemoteDir'),
          resolveRemoteHome: remoteCall('resolveRemoteHome'),
          createPlaceholder: remoteCall('createPlaceholder'),
          createBarePlaceholder: remoteCall('createBarePlaceholder'),
          trustHostKey: remoteCall('trustHostKey'),
          openSshPanel: openSshPanel,
          listDirectory: dirFace.listDirectory,
          createDirectory: dirFace.createDirectory,
          pickDirectory: dirFace.pickDirectory,
          t: ctx.locale.bind("workspace.ssh"),
        };
      };

      var directoryHoles = [
        "conversation.hero.workspace.directoryFlow",
        "sidebar.workspaces.directoryFlow",
        "workspace.picker.directoryFlow",
      ];
      for (var hi = 0; hi < directoryHoles.length; hi++) {
        (function (hole) {
          ctx.slots.inject(hole, function () {
            return ctx.slots.register({
              name: hole,
              priority: -1,
              inject: injectedFlow,
            }, DirectoryFlowCombined);
          });
        })(directoryHoles[hi]);
      }
    }

    return { apply: apply, inject: inject };
  },
});
