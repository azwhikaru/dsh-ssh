// @dsh-ssh/dsh-ssh — Typert remote contribution for SSH host management,
// remote directory browsing, native key file selection, and direct SSH sessions.
// Host side uses { mode: 'src-json' } codecs; client side uses { mode: 'strict' }
// codecs exposing `create: () => ({ parse })`.
// Pure data + structural checker (zero imports) so node --test and client.js stay in sync.

export const REMOTE_PACKAGE = '@dsh-ssh/dsh-ssh';
export const REMOTE_SERVICE = 'ssh';
export const REMOTE_NAMESPACE = 'ssh';
export const TEST_CONNECTION_METHOD = 'testConnection';
export const TEST_CONNECTION_ENDPOINT = REMOTE_NAMESPACE + '/' + TEST_CONNECTION_METHOD;
export const LIST_HOSTS_METHOD = 'listHosts';
export const LIST_HOSTS_ENDPOINT = REMOTE_NAMESPACE + '/' + LIST_HOSTS_METHOD;
export const SAVE_HOST_METHOD = 'saveHost';
export const SAVE_HOST_ENDPOINT = REMOTE_NAMESPACE + '/' + SAVE_HOST_METHOD;
export const DELETE_HOST_METHOD = 'deleteHost';
export const DELETE_HOST_ENDPOINT = REMOTE_NAMESPACE + '/' + DELETE_HOST_METHOD;
export const LIST_REMOTE_DIR_METHOD = 'listRemoteDir';
export const LIST_REMOTE_DIR_ENDPOINT = REMOTE_NAMESPACE + '/' + LIST_REMOTE_DIR_METHOD;
export const STAT_REMOTE_METHOD = 'statRemote';
export const STAT_REMOTE_ENDPOINT = REMOTE_NAMESPACE + '/' + STAT_REMOTE_METHOD;
export const RESOLVE_REMOTE_HOME_METHOD = 'resolveRemoteHome';
export const RESOLVE_REMOTE_HOME_ENDPOINT = REMOTE_NAMESPACE + '/' + RESOLVE_REMOTE_HOME_METHOD;
export const CREATE_PLACEHOLDER_METHOD = 'createPlaceholder';
export const CREATE_PLACEHOLDER_ENDPOINT = REMOTE_NAMESPACE + '/' + CREATE_PLACEHOLDER_METHOD;
export const TRUST_HOST_KEY_METHOD = 'trustHostKey';
export const TRUST_HOST_KEY_ENDPOINT = REMOTE_NAMESPACE + '/' + TRUST_HOST_KEY_METHOD;
export const CREATE_BARE_PLACEHOLDER_METHOD = 'createBarePlaceholder';
export const CREATE_BARE_PLACEHOLDER_ENDPOINT = REMOTE_NAMESPACE + '/' + CREATE_BARE_PLACEHOLDER_METHOD;
export const CONNECT_BARE_QUICK_METHOD = 'connectBareQuick';
export const CONNECT_BARE_QUICK_ENDPOINT = REMOTE_NAMESPACE + '/' + CONNECT_BARE_QUICK_METHOD;
export const PICK_PRIVATE_KEY_FILE_METHOD = 'pickPrivateKeyFile';
export const PICK_PRIVATE_KEY_FILE_ENDPOINT = REMOTE_NAMESPACE + '/' + PICK_PRIVATE_KEY_FILE_METHOD;

const SRC_JSON = { mode: 'src-json' };
const PASSTHROUGH_PARSER = Object.freeze({ parse: (value) => value });

/** Identity JSON schema satisfying the strict-codec contract (`create: () => schema`). */
function passthroughSchema(typeSymbol) {
  return {
    mode: 'strict',
    typeSymbol,
    create: () => PASSTHROUGH_PARSER,
  };
}

/** One remote method descriptor, parameterized by codec style. */
function descriptor(client, method, parameters, resultType) {
  return {
    id: REMOTE_PACKAGE + '#' + REMOTE_NAMESPACE + '/' + method,
    service: REMOTE_SERVICE,
    namespace: REMOTE_NAMESPACE,
    method,
    invocation: { kind: 'direct' },
    parameters: parameters.map((name) => ({
      name,
      wire: name,
      source: 'json',
      codec: client ? passthroughSchema('@dsh-ssh/dsh-ssh#' + name) : SRC_JSON,
    })),
    result: client ? passthroughSchema('@dsh-ssh/dsh-ssh#' + resultType) : SRC_JSON,
  };
}

function testConnectionDescriptor(client) {
  return descriptor(client, TEST_CONNECTION_METHOD, ['cfg'], 'TestConnectionResult');
}

function listHostsDescriptor(client) {
  return descriptor(client, LIST_HOSTS_METHOD, [], 'ListHostsResult');
}

function saveHostDescriptor(client) {
  return descriptor(client, SAVE_HOST_METHOD, ['id', 'patch', 'revision'], 'SaveHostResult');
}

function deleteHostDescriptor(client) {
  return descriptor(client, DELETE_HOST_METHOD, ['id', 'revision'], 'DeleteHostResult');
}

function listRemoteDirDescriptor(client) {
  return descriptor(client, LIST_REMOTE_DIR_METHOD, ['hostId', 'path'], 'ListRemoteDirResult');
}

function statRemoteDescriptor(client) {
  return descriptor(client, STAT_REMOTE_METHOD, ['hostId', 'path'], 'StatRemoteResult');
}

function resolveRemoteHomeDescriptor(client) {
  return descriptor(client, RESOLVE_REMOTE_HOME_METHOD, ['hostId'], 'ResolveRemoteHomeResult');
}

function createPlaceholderDescriptor(client) {
  return descriptor(client, CREATE_PLACEHOLDER_METHOD, ['hostId', 'remotePath'], 'CreatePlaceholderResult');
}

function trustHostKeyDescriptor(client) {
  return descriptor(client, TRUST_HOST_KEY_METHOD, ['hostId', 'rawKeyBase64', 'fingerprint', 'target'], 'TrustHostKeyResult');
}

function createBarePlaceholderDescriptor(client) {
  return descriptor(client, CREATE_BARE_PLACEHOLDER_METHOD, ['hostId'], 'CreateBarePlaceholderResult');
}

function connectBareQuickDescriptor(client) {
  return descriptor(client, CONNECT_BARE_QUICK_METHOD, ['cfg', 'saveHost'], 'ConnectBareQuickResult');
}

function pickPrivateKeyFileDescriptor(client) {
  return descriptor(client, PICK_PRIVATE_KEY_FILE_METHOD, ['options'], 'PickPrivateKeyFileResult');
}

/** Host-side contribution: ctx.typert.register(this) claims the /api/ssh/* endpoints. */
export const HOST_TYPERT_CONTRIBUTION = Object.freeze({
  package: REMOTE_PACKAGE,
  face: 'host',
  schemas: [],
  invocations: Object.freeze([
    Object.freeze(testConnectionDescriptor(false)),
    Object.freeze(listHostsDescriptor(false)),
    Object.freeze(saveHostDescriptor(false)),
    Object.freeze(deleteHostDescriptor(false)),
    Object.freeze(listRemoteDirDescriptor(false)),
    Object.freeze(statRemoteDescriptor(false)),
    Object.freeze(resolveRemoteHomeDescriptor(false)),
    Object.freeze(createPlaceholderDescriptor(false)),
    Object.freeze(trustHostKeyDescriptor(false)),
    Object.freeze(createBarePlaceholderDescriptor(false)),
    Object.freeze(connectBareQuickDescriptor(false)),
    Object.freeze(pickPrivateKeyFileDescriptor(false)),
  ]),
  model: undefined,
});

/** Client-side contribution: ctx.remote.$mount(this) installs ctx.remote.ssh.* methods. */
export const CLIENT_TYPERT_REMOTE = Object.freeze({
  package: REMOTE_PACKAGE,
  descriptors: Object.freeze([
    Object.freeze(testConnectionDescriptor(true)),
    Object.freeze(listHostsDescriptor(true)),
    Object.freeze(saveHostDescriptor(true)),
    Object.freeze(deleteHostDescriptor(true)),
    Object.freeze(listRemoteDirDescriptor(true)),
    Object.freeze(statRemoteDescriptor(true)),
    Object.freeze(resolveRemoteHomeDescriptor(true)),
    Object.freeze(createPlaceholderDescriptor(true)),
    Object.freeze(trustHostKeyDescriptor(true)),
    Object.freeze(createBarePlaceholderDescriptor(true)),
    Object.freeze(connectBareQuickDescriptor(true)),
    Object.freeze(pickPrivateKeyFileDescriptor(true)),
  ]),
});

function isValidStrictCodec(codec) {
  if (!codec || typeof codec !== 'object' || codec.mode !== 'strict') return false;
  if (typeof codec.typeSymbol !== 'string' || codec.typeSymbol.length === 0) return false;
  if (typeof codec.create !== 'function') return false;
  const schema = codec.create();
  return Boolean(schema && typeof schema.parse === 'function');
}

/**
 * Structural checker mirroring dsh-typert-registry validateInvocation and
 * dsh-api-gateway strict-codec enforcement (`create: () => schema`).
 */
export function assertContributionShape(contribution) {
  if (!contribution || typeof contribution !== 'object') throw new Error('typert contribution must be an object');
  const isHost = contribution.face === 'host' || Array.isArray(contribution.invocations);
  const list = isHost ? contribution.invocations : contribution.descriptors;
  if (!Array.isArray(list) || list.length === 0) throw new Error('typert contribution needs invocations/descriptors');
  const segment = (subject, value) => {
    if (typeof value !== 'string' || value.length === 0 || value.includes('#')) {
      throw new Error('typert: invalid ' + subject + ' ' + JSON.stringify(value));
    }
  };
  const nonempty = (subject, value) => {
    if (typeof value !== 'string' || value.length === 0) {
      throw new Error('typert: invalid ' + subject + ' ' + JSON.stringify(value));
    }
  };
  const wireName = (subject, value) => {
    if (typeof value !== 'string' || value === '.' || value === '..' || !/^[A-Za-z0-9_$.-]+$/.test(value)) {
      throw new Error('typert: invalid ' + subject + ' ' + JSON.stringify(value));
    }
  };
  const codec = (c, subject, requireStrict) => {
    if (!c || typeof c !== 'object') throw new Error('typert: ' + subject + ' has no codec');
    if (c.mode === 'src-json') {
      if (requireStrict) throw new Error('typert: ' + subject + ' client codec must be strict');
      return;
    }
    if (c.mode !== 'strict') throw new Error('typert: ' + subject + ' has unknown codec mode');
    if (typeof c.typeSymbol !== 'string' || c.typeSymbol.length === 0) throw new Error('typert: ' + subject + ' strict codec needs typeSymbol');
    if (typeof c.create !== 'function') throw new Error('typert: ' + subject + ' strict codec needs create()');
    const created = c.create();
    if (!created || typeof created.parse !== 'function') throw new Error('typert: ' + subject + ' strict codec create() has no parse()');
  };
  const endpoints = new Set();
  const ids = new Set();
  for (const d of list) {
    nonempty('invocation id', d.id);
    segment('invocation service key', d.service);
    wireName('invocation namespace', d.namespace);
    wireName('invocation method', d.method);
    const endpoint = d.namespace + '/' + d.method;
    if (endpoints.has(endpoint)) throw new Error('typert: endpoint "' + endpoint + '" repeats');
    if (ids.has(d.id)) throw new Error('typert: invocation id "' + d.id + '" repeats');
    endpoints.add(endpoint);
    ids.add(d.id);
    if (d.invocation && d.invocation.kind !== 'direct' && d.invocation.kind !== 'context') {
      throw new Error('typert: invocation "' + d.id + '" has invalid invocation kind');
    }
    codec(d.result, d.id + ' result', !isHost);
    const wires = new Set();
    if (Array.isArray(d.parameters)) {
      for (const p of d.parameters) {
        wireName('parameter name', p.name);
        wireName('parameter wire field', p.wire);
        if (wires.has(p.wire)) throw new Error('typert: invocation "' + d.id + '" repeats wire field "' + p.wire + '"');
        wires.add(p.wire);
        if (p.source === 'lookup') {
          if (!p.lookup) throw new Error('typert: invocation "' + d.id + '" lookup parameter has no lookup key');
          segment('lookup key', p.lookup);
        } else if (p.lookup !== undefined) {
          throw new Error('typert: invocation "' + d.id + '" JSON parameter declares a lookup key');
        }
        codec(p.codec, d.id + ' parameter ' + p.name, !isHost);
      }
    }
    if (d.cancellation !== undefined && (!d.cancellation || d.cancellation.parameter !== 'signal')) {
      throw new Error('typert: invocation "' + d.id + '" cancellation must be "signal"');
    }
  }
  return true;
}

/** True when every parameter and result codec in descriptors is a valid strict codec. */
export function allClientCodecsStrict(descriptors) {
  return descriptors.every((d) => {
    return isValidStrictCodec(d.result)
      && d.parameters.every((p) => isValidStrictCodec(p.codec))
      && (d.invocation.kind !== 'context' || isValidStrictCodec(d.invocation.codec));
  });
}

/** Unwrap a gateway response ({ ok: true, value } | { ok: false, error }). */
export function unwrapRemoteResponse(response) {
  return response && typeof response === 'object' && response.ok === true ? response.value : null;
}

/** Extract a displayable error message from a gateway failure response. */
export function remoteResponseError(response, fallback) {
  const err = response && typeof response === 'object' ? response : null;
  const msg = err && err.error && typeof err.error === 'object' && typeof err.error.message === 'string'
    ? err.error.message
    : '';
  return msg || fallback;
}

/** Detect a missing directory-browsing capability error from the host directory picker. */
export function isBrowseCapabilityError(err) {
  if (!err || typeof err !== 'object') return false;
  const rpc = err.rpcError && typeof err.rpcError === 'object' ? err.rpcError : null;
  if (rpc && rpc.code === 'directory-picker-unavailable') return true;
  const rpcMsg = rpc && typeof rpc.message === 'string' ? rpc.message : '';
  const errMsg = typeof err.message === 'string' ? err.message : '';
  return rpcMsg.indexOf('needs the browse capability') !== -1
    || errMsg.indexOf('needs the browse capability') !== -1;
}
