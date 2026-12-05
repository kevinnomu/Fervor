/* Resolve one profile before any application reads storage. A profile never
   changes inside a running document; switching is a saved, full navigation. */
(() => {
  'use strict';
  const reserved = '__fervor_profile__:';
  const mvpReserved = '__fervor_mvp__:';
  const mvp = window.FervorMVP?.enabled === true;
  const reservedName = name => name.startsWith(reserved) || name.startsWith(mvpReserved);
  const publicAPI = new Set(['/api/health', '/api/radio/schedule', '/api/radio/bulletin', '/api/radio/bulletin/play']);
  const rawFetch = window.fetch?.bind(window);
  const pending = new Map();
  let identity, failure = '', lifecycle = null, preparing = null, closed = false, recipientToken = '';
  const security = message => new DOMException(message, 'SecurityError');
  const string = value => {
    if (typeof value === 'symbol') throw TypeError('A storage name must be a string.');
    return String(value);
  };
  const assertReady = () => { if (failure) throw security(failure); };
  const loopback = url => ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname.toLowerCase());
  const uuid = () => crypto.randomUUID();

  function resolveIdentity() {
    // The standalone MVP is a separate product library. A full-app desktop
    // bootstrap must never grant it access to that app's storage or service.
    if (mvp && Object.hasOwn(window, '__FERVOR_NATIVE_PROFILE__')) {
      throw security('The MVP cannot use a full Fervor desktop profile. Open the standalone MVP file.');
    }
    // A renderer can inherit an authenticated parent's origin and native user
    // script. Its explicit transient marker always takes precedence.
    if (window.__FERVOR_TRANSIENT_PROFILE__) {
      return Object.freeze({kind: 'guest', scope: 'preview:' + uuid(), persistent: false,
        session: '', apiOrigin: null, native: false, transient: true});
    }
    if (Object.hasOwn(window, '__FERVOR_NATIVE_PROFILE__')) {
      const value = window.__FERVOR_NATIVE_PROFILE__;
      if (!value || typeof value !== 'object' || value.native !== true ||
          !['beta', 'release', 'guest'].includes(value.kind) ||
          value.persistent !== (value.kind !== 'guest') ||
          typeof value.scope !== 'string' ||
          (value.kind === 'guest' ? !/^guest:[a-zA-Z0-9_-]{8,128}$/.test(value.scope) : value.scope !== value.kind) ||
          typeof value.session !== 'string' || !/^[a-zA-Z0-9_-]{24,256}$/.test(value.session)) {
        throw security('The desktop profile identity is invalid. Reopen Fervor from its launcher.');
      }
      const origin = new URL(value.apiOrigin);
      if (origin.protocol !== 'http:' || !loopback(origin) || origin.username || origin.password ||
          origin.search || origin.hash || origin.pathname !== '/' || origin.origin !== location.origin) {
        throw security('The desktop service does not match this profile window. Reopen Fervor from its launcher.');
      }
      return Object.freeze({kind: value.kind, scope: value.scope, persistent: value.persistent,
        session: value.session, apiOrigin: origin.origin, native: true, transient: false});
    }
    const hosted = window.FervorHostedSession;
    if (hosted) {
      const account = hosted.id;
      if (account && !/^[a-f0-9-]{36}$/i.test(account)) throw security('Invalid Studio account.');
      return Object.freeze({kind:account ? 'release' : 'guest', scope:account ? 'account:' + account : 'guest:' + uuid(),
        persistent:Boolean(account), session:'', apiOrigin:null, native:false, transient:false});
    }
    const requested = new URL(location.href).searchParams.getAll('profile');
    const available = mvp ? ['release', 'guest'] : ['beta', 'release', 'guest'];
    if (requested.length > 1 || requested.length && !available.includes(requested[0])) {
      throw security(mvp ? 'The requested MVP session is invalid. Choose Local or Guest.' : 'The requested profile is invalid. Choose Beta, Release or Guest.');
    }
    const kind = requested[0] || (mvp ? window.FervorMVP.defaultProfile || 'release' : document.querySelector('meta[name="fervor-default-profile"]')?.content || 'beta');
    if (!available.includes(kind)) throw security('The default application profile is invalid.');
    return Object.freeze({kind, scope: kind === 'guest' ? 'guest:' + uuid() : kind,
      persistent: kind !== 'guest', session: '', apiOrigin: null, native: false, transient: false});
  }

  function install(name, value) {
    Object.defineProperty(window, name, {value, configurable: false, writable: false});
    if (window[name] !== value) throw security('The ' + name + ' profile boundary could not initialize.');
  }

  function storage(backing, prefix) {
    const memory = backing ? null : new Map();
    const read = backing ? backing.getItem.bind(backing) : key => memory.get(key) ?? null;
    const write = backing ? backing.setItem.bind(backing) : (key, value) => { memory.set(key, value); };
    const remove = backing ? backing.removeItem.bind(backing) : key => { memory.delete(key); };
    const visible = key => typeof key === 'string' && (prefix ? key.startsWith(prefix) : !reservedName(key));
    const logical = key => prefix ? key.slice(prefix.length) : key;
    function name(key) {
      assertReady(); key = string(key);
      if (reservedName(key)) throw security('Reserved profile storage cannot be accessed directly.');
      return prefix + key;
    }
    function keys() {
      assertReady();
      const all = memory ? [...memory.keys()] : Array.from({length: backing.length}, (_, i) => backing.key(i));
      return all.filter(visible).map(logical);
    }
    const methods = Object.freeze({
      getItem(key) {
        assertReady(); key = string(key);
        if (reservedName(key)) return null;
        return read(prefix + key);
      },
      setItem(key, value) { write(name(key), string(value)); },
      removeItem(key) { remove(name(key)); },
      clear() { for (const key of keys()) remove(prefix + key); },
      key(index) {
        if (arguments.length === 0) throw TypeError('Storage.key requires an index.');
        return keys()[Number(index) >>> 0] ?? null;
      }
    });
    const target = Object.create(null);
    const facade = new Proxy(target, {
      get(_target, key) {
        if (key === Symbol.toStringTag) return 'Storage';
        if (key === 'length') return keys().length;
        if (Object.hasOwn(methods, key)) return methods[key];
        if (typeof key !== 'string') return undefined;
        return methods.getItem(key) ?? undefined;
      },
      set(_target, key, value) {
        if (typeof key !== 'string') return false;
        methods.setItem(key, value); return true;
      },
      deleteProperty(_target, key) {
        if (typeof key !== 'string') return false;
        methods.removeItem(key); return true;
      },
      has(_target, key) { return key === 'length' || Object.hasOwn(methods, key) || typeof key === 'string' && methods.getItem(key) !== null; },
      ownKeys: keys,
      getOwnPropertyDescriptor(_target, key) {
        if (typeof key !== 'string') return undefined;
        const value = methods.getItem(key);
        return value === null ? undefined : {value, writable: true, enumerable: true, configurable: true};
      },
      defineProperty(_target, key, descriptor) {
        if (typeof key !== 'string' || !Object.hasOwn(descriptor, 'value') || descriptor.configurable === false) return false;
        methods.setItem(key, descriptor.value); return true;
      },
      preventExtensions() { return false; }
    });
    return {facade, backing, prefix, visible, logical};
  }

  function storageEvents(stores) {
    const translated = new WeakSet();
    window.addEventListener('storage', event => {
      if (translated.has(event)) return;
      const store = stores.find(value => value.backing && value.backing === event.storageArea);
      if (!store) return;
      event.stopImmediatePropagation();
      if (event.key !== null && !store.visible(event.key)) return;
      const mapped = new StorageEvent('storage', {key: event.key === null ? null : store.logical(event.key),
        oldValue: event.oldValue, newValue: event.newValue, url: event.url});
      Object.defineProperty(mapped, 'storageArea', {value: store.facade});
      translated.add(mapped);
      window.dispatchEvent(mapped);
    }, true);
  }

  function databaseFactory(factory, prefix) {
    if (!factory || typeof factory.open !== 'function' || typeof factory.deleteDatabase !== 'function') {
      throw security('IndexedDB is unavailable. This profile cannot safely open its projects.');
    }
    function name(value) {
      assertReady(); value = string(value);
      if (reservedName(value)) throw security('Reserved profile databases cannot be accessed directly.');
      return value;
    }
    const methods = {
      open(value, ...args) {
        const logical = name(value), request = factory.open(prefix + logical, ...args);
        if (prefix) {
          const label = () => { try { Object.defineProperty(request.result, 'name', {value: logical, configurable: true}); } catch (_) {} };
          request.addEventListener('upgradeneeded', label);
          request.addEventListener('success', label, {once: true});
        }
        return request;
      },
      deleteDatabase(value) { return factory.deleteDatabase(prefix + name(value)); },
      cmp(...args) { assertReady(); return factory.cmp(...args); }
    };
    if (typeof factory.databases === 'function') methods.databases = async () => {
      assertReady();
      return (await factory.databases())
        .filter(row => typeof row.name === 'string' && (prefix ? row.name.startsWith(prefix) : !reservedName(row.name)))
        .map(row => ({...row, name: prefix ? row.name.slice(prefix.length) : row.name}));
    };
    return new Proxy(factory, {get(target, key) {
      if (Object.hasOwn(methods, key)) return methods[key];
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    }});
  }

  function localAPI(url) {
    return /^\/api(?:\/|$)/.test(url.pathname) && (url.origin === location.origin || loopback(url));
  }
  function authorize(url, method = 'GET', headers = new Headers()) {
    assertReady();
    if (!localAPI(url)) {
      if (url.searchParams.has('fv_profile') || url.searchParams.has('fv_session')) {
        throw security('Profile credentials cannot be sent to another resource.');
      }
      return false;
    }
    if (!identity.native || identity.transient) {
      // The separate LAN recipient server grants access to one deliberately
      // shared project, not to the host's desktop profile or production data.
      if (!identity.transient && recipientToken && url.origin === location.origin && !url.username && !url.password &&
          !url.searchParams.has('fv_profile') && !url.searchParams.has('fv_session') &&
          !headers.has('X-Fervor-Profile') && !headers.has('X-Fervor-Session')) {
        if (url.pathname === '/api/shared-project' && ['GET', 'POST'].includes(method) && headers.get('Authorization') === 'Bearer ' + recipientToken) return 'recipient';
        if (method === 'GET' && url.pathname.startsWith('/api/radio/') && publicAPI.has(url.pathname) && !headers.has('Authorization')) return 'public';
      }
      throw security('Desktop services are unavailable in this standalone profile. Open the matching Fervor desktop application.');
    }
    if (url.origin !== identity.apiOrigin || url.username || url.password) throw security('The requested service belongs to another profile origin.');
    for (const [key, expected] of [['fv_profile', identity.scope], ['fv_session', identity.session]]) {
      const values = url.searchParams.getAll(key);
      if (values.length > 1 || values.length && values[0] !== expected) throw security('The requested service session does not match this profile.');
    }
    if (method !== 'GET' && (url.searchParams.has('fv_profile') || url.searchParams.has('fv_session'))) {
      throw security('Write requests require profile headers, not URL credentials.');
    }
    return 'native';
  }
  function authorizeURL(value) {
    const url = new URL(value, location.href);
    if (!authorize(url)) return url.href;
    if (publicAPI.has(url.pathname)) {
      url.searchParams.delete('fv_profile'); url.searchParams.delete('fv_session');
    } else {
      url.searchParams.set('fv_profile', identity.scope); url.searchParams.set('fv_session', identity.session);
    }
    return url.href;
  }
  async function profileFetch(input, init) {
    assertReady();
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    if (!localAPI(url)) {
      if (headers.has('X-Fervor-Profile') || headers.has('X-Fervor-Session')) throw security('Profile credentials cannot be sent to another resource.');
      authorize(url);
      if (!rawFetch) throw Error('Fetch is unavailable.');
      return rawFetch(input, init);
    }
    const request = new Request(input, init);
    const authority = authorize(url, request.method, headers);
    if (authority !== 'native') {
      if (!rawFetch) throw Error('Fetch is unavailable.');
      return rawFetch(new Request(request, {headers, redirect: 'error'}));
    }
    for (const [key, expected] of [['X-Fervor-Profile', identity.scope], ['X-Fervor-Session', identity.session]]) {
      if (headers.has(key) && headers.get(key) !== expected) throw security('The requested service session does not match this profile.');
      headers.set(key, expected);
    }
    if (!rawFetch) throw Error('Fetch is unavailable.');
    return rawFetch(new Request(request, {headers, redirect: 'error'}));
  }

  function nativeMessage(payload) {
    assertReady();
    if (mvp) throw security('Native document services are unavailable in the standalone MVP.');
    if (identity.transient) throw security('A temporary renderer cannot use native document services.');
    if (!payload || typeof payload !== 'object') throw TypeError('A native message must be an object.');
    if (Object.hasOwn(payload, 'profile') && payload.profile !== identity.scope ||
        Object.hasOwn(payload, 'session') && payload.session !== identity.session) throw security('The native message belongs to another profile.');
    return {...payload, profile: identity.scope, session: identity.session};
  }
  function nativeRequest(action, params = {}) {
    assertReady();
    if (mvp) return Promise.reject(security('Native profile services are unavailable in the standalone MVP.'));
    const bridge = window.webkit?.messageHandlers?.fervorDesktop;
    if (!identity.native || identity.transient || !bridge || closed) return Promise.reject(security('Open the desktop application to change native profiles.'));
    if (!['guest-open', 'guest-close', 'launch-beta', 'launch-release'].includes(action)) return Promise.reject(security('Unknown native profile action.'));
    const request = uuid();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(request); reject(Error('The desktop profile request timed out. Your current profile is still open.')); }, 30000);
      pending.set(request, {resolve, reject, timer});
      try { bridge.postMessage(JSON.stringify(nativeMessage({...params, kind: 'profile', action, request}))); }
      catch (error) { clearTimeout(timer); pending.delete(request); reject(error); }
    });
  }
  function nativeReply(request, result, error) {
    const entry = pending.get(request);
    if (!entry || closed) return false;
    clearTimeout(entry.timer); pending.delete(request);
    if (error) entry.reject(Error(String(error))); else entry.resolve(result);
    return true;
  }

  try {
    identity = resolveIdentity();
    if (!mvp && !identity.native && !identity.transient && /^https?:$/.test(location.protocol) &&
        document.querySelector('meta[name="fervor-project-sharing"]')?.content === 'lan') {
      const token = new URL(location.href).hash.slice(1);
      const values = new URLSearchParams(token).getAll('project');
      if (values.length === 1 && /^[a-zA-Z0-9_-]{43}$/.test(values[0])) recipientToken = values[0];
    }
    const ephemeral = identity.kind === 'guest' && (!identity.native || !window.webkit?.messageHandlers?.fervorDesktop);
    const profilePrefix = identity.kind === 'release' ? reserved + identity.scope + ':' : identity.kind === 'guest' && !ephemeral ? reserved + identity.scope + ':' : '';
    const prefix = (mvp && !ephemeral ? mvpReserved : '') + profilePrefix;
    const localBacking = ephemeral ? null : window.localStorage;
    if (!ephemeral && !localBacking) throw security('Persistent profile storage is unavailable.');
    const local = storage(localBacking, prefix);
    let sessionBacking = null;
    if (!ephemeral) { try { sessionBacking = window.sessionStorage; } catch (_) {} }
    const session = storage(sessionBacking, prefix);
    let factory;
    if (ephemeral) {
      if (typeof window.FervorMemoryIDB?.create !== 'function') throw security('Temporary profile storage is unavailable. Guest was not opened.');
      const memory = window.FervorMemoryIDB.create();
      factory = memory.indexedDB;
      for (const [name, value] of Object.entries(memory.constructors)) install(name, value);
    } else factory = window.indexedDB;
    const database = databaseFactory(factory, prefix);
    install('localStorage', local.facade);
    install('sessionStorage', session.facade);
    install('indexedDB', database);
    storageEvents([local, session]);
    install('fetch', profileFetch);
  } catch (error) {
    failure = 'Profile isolation could not initialize: ' + String(error?.message || error);
    identity ||= Object.freeze({kind: 'guest', scope: 'blocked', persistent: false, session: '', apiOrigin: null, native: false, transient: true});
    // Never fall back to the legacy store after a failed Release/Guest setup.
    // Already-installed facades also consult failure on every operation.
    const deny = () => { throw security(failure); };
    for (const [name, value] of [['localStorage', new Proxy({}, {get: deny, set: deny})],
      ['sessionStorage', new Proxy({}, {get: deny, set: deny})],
      ['indexedDB', {open: deny, deleteDatabase: deny, databases: async () => deny(), cmp: deny}],
      ['fetch', async () => deny()]]) {
      try { install(name, value); } catch (_) {
        // A host may make a global nonconfigurable. Deny the existing methods
        // as well rather than silently continuing against an unscoped store.
        try {
          if (name.endsWith('Storage') && window.Storage?.prototype) {
            for (const method of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) Object.defineProperty(Storage.prototype, method, {value: deny});
          } else if (name === 'indexedDB') {
            for (const method of ['open', 'deleteDatabase', 'databases', 'cmp']) Object.defineProperty(window.indexedDB, method, {value: deny});
          }
        } catch (_) {}
      }
    }
  }

  window.addEventListener('pagehide', () => {
    closed = true;
    for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(Error('The profile window closed.')); }
    pending.clear();
  });
  // Restoring a suspended page must not revive an ended Guest session, old
  // native callbacks or cached profile handles. Resolve a fresh document.
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  install('FervorProfiles', Object.freeze({
    identity,
    get current() { return identity.kind; },
    get scope() { return identity.scope; },
    get error() { return failure; },
    authorizeURL, nativeMessage, nativeRequest, nativeReply,
    configureLifecycle(callback) {
      assertReady();
      if (typeof callback !== 'function') throw TypeError('The profile save hook must be a function.');
      if (lifecycle && lifecycle !== callback) throw Error('The profile save hook is already installed.');
      lifecycle = callback;
    },
    prepare() {
      assertReady();
      if (closed) return Promise.reject(Error('This profile window is no longer active.'));
      if (!lifecycle) return Promise.reject(Error('The application has not finished preparing profile changes.'));
      if (preparing) return preparing;
      const promise = Promise.resolve().then(lifecycle).then(() => identity);
      preparing = promise;
      promise.finally(() => { if (preparing === promise) preparing = null; }).catch(() => {});
      return promise;
    }
  }));
})();
