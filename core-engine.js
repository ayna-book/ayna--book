
/* =====================================================
   AYNA BOOK — HUMANITY-FIRST CORE ENGINE
   Version: 0.1.0
   Technology: Framework-free ES Module
   Purpose: Core State, Events, Authentication,
            Network Monitoring & Low-Data Detection
===================================================== */

export const AYNA_CORE_VERSION = '0.1.0';

const DEFAULT_STATE = Object.freeze({
  phase: 'idle',
  online: typeof navigator === 'undefined'
    ? null
    : Boolean(navigator.onLine),
  lowData: false,
  user: null,
  lastError: null,
  updatedAt: null
});

const ALLOWED_PHASES = new Set([
  'idle',
  'starting',
  'ready',
  'degraded',
  'stopped'
]);

/* ===============================
   1. CENTRAL STATE STORE
================================ */

export function createAynaStore(initialState = {}) {
  let state = { ...DEFAULT_STATE, ...initialState };
  const listeners = new Set();

  const snapshot = () =>
    Object.freeze({ ...state });

  const subscribe = (listener) => {
    if (typeof listener !== 'function') {
      throw new TypeError('Listener must be a function');
    }

    listeners.add(listener);
    listener(snapshot());

    return () => listeners.delete(listener);
  };

  const update = (patch) => {
    if (
      !patch ||
      typeof patch !== 'object' ||
      Array.isArray(patch)
    ) {
      throw new TypeError('State update must be an object');
    }

    const next = { ...state, ...patch };

    if (!ALLOWED_PHASES.has(next.phase)) {
      throw new TypeError('Invalid application phase');
    }

    state = {
      ...next,
      updatedAt: Date.now()
    };

    const current = snapshot();

    for (const listener of [...listeners]) {
      try {
        listener(current);
      } catch (error) {
        console.error(
          '[AYNA] Store subscriber failed',
          error
        );
      }
    }

    return current;
  };

  return Object.freeze({
    getState: snapshot,
    subscribe,
    update
  });
}

/* ===============================
   2. EVENT BUS
================================ */

export function createAynaEventBus() {
  const handlers = new Map();

  return Object.freeze({

    on(name, callback) {
      if (
        typeof name !== 'string' ||
        !name.trim() ||
        typeof callback !== 'function'
      ) {
        throw new TypeError(
          'A valid event name and callback are required'
        );
      }

      if (!handlers.has(name)) {
        handlers.set(name, new Set());
      }

      handlers.get(name).add(callback);

      return () => handlers.get(name)?.delete(callback);
    },

    emit(name, detail) {
      for (
        const callback of [
          ...(handlers.get(name) || [])
        ]
      ) {
        try {
          callback(detail);
        } catch (error) {
          console.error(
            `[AYNA] Event handler failed: ${name}`,
            error
          );
        }
      }
    },

    clear() {
      handlers.clear();
    }
  });
}

/* ===============================
   3. DISPLAY NAME VALIDATION
================================ */

export function validateDisplayName(value) {
  const name = String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');

  if (name.length < 2 || name.length > 80) {
    return {
      valid: false,
      value: name,
      reason: 'Name must contain 2–80 characters.'
    };
  }

  if (/[<>\u0000-\u001F]/.test(name)) {
    return {
      valid: false,
      value: name,
      reason: 'Name contains unsupported characters.'
    };
  }

  return {
    valid: true,
    value: name,
    reason: null
  };
}

/* ===============================
   4. POST TEXT VALIDATION
================================ */

export function validatePostText(
  value,
  maxLength = 10000
) {
  const text = String(value ?? '').trim();

  if (
    !Number.isInteger(maxLength) ||
    maxLength < 1 ||
    maxLength > 10000
  ) {
    throw new RangeError(
      'maxLength must be an integer from 1 to 10000'
    );
  }

  if (!text) {
    return {
      valid: false,
      value: text,
      reason: 'Post text is empty.'
    };
  }

  if (text.length > maxLength) {
    return {
      valid: false,
      value: text,
      reason: `Post exceeds ${maxLength} characters.`
    };
  }

  return {
    valid: true,
    value: text,
    reason: null
  };
}

/* ===============================
   5. NETWORK & LOW-DATA DETECTION
================================ */

export function getAynaNetworkSnapshot(
  nav = globalThis.navigator
) {
  if (!nav) {
    return Object.freeze({
      online: null,
      lowData: false,
      effectiveType: 'unknown',
      downlink: null,
      rtt: null
    });
  }

  const connection =
    nav.connection ||
    nav.mozConnection ||
    nav.webkitConnection ||
    null;

  const effectiveType =
    connection?.effectiveType || 'unknown';

  const lowData =
    connection?.saveData === true ||
    ['slow-2g', '2g', '3g'].includes(effectiveType);

  return Object.freeze({
    online: Boolean(nav.onLine),
    lowData,
    effectiveType,

    downlink: Number.isFinite(connection?.downlink)
      ? connection.downlink
      : null,

    rtt: Number.isFinite(connection?.rtt)
      ? connection.rtt
      : null
  });
}

/* ===============================
   6. AYNA CORE ENGINE
================================ */

export function createAynaCore({
  auth = null,
  navigatorRef = globalThis.navigator,
  eventTarget = globalThis.window,
  onStateChange = () => {}
} = {}) {

  const store = createAynaStore();
  const events = createAynaEventBus();

  let started = false;
  let unsubscribeAuth = null;
  let removeNetworkListeners = [];

  const publish = (patch) => {
    const state = store.update(patch);

    try {
      onStateChange(state);
    } catch (error) {
      console.error(
        '[AYNA] State callback failed',
        error
      );
    }

    events.emit('state:change', state);

    return state;
  };

  /* Network refresh */

  const refreshNetwork = () => {
    const network =
      getAynaNetworkSnapshot(navigatorRef);

    publish({
      online: network.online,
      lowData: network.lowData
    });

    events.emit('network:change', network);

    return network;
  };

  /* Start engine */

  async function start() {
    if (started) {
      return store.getState();
    }

    started = true;

    publish({
      phase: 'starting',
      lastError: null
    });

    if (eventTarget?.addEventListener) {
      const online = () => refreshNetwork();
      const offline = () => refreshNetwork();

      eventTarget.addEventListener(
        'online',
        online
      );

      eventTarget.addEventListener(
        'offline',
        offline
      );

      removeNetworkListeners.push(() =>
        eventTarget.removeEventListener(
          'online',
          online
        )
      );

      removeNetworkListeners.push(() =>
        eventTarget.removeEventListener(
          'offline',
          offline
        )
      );
    }

    refreshNetwork();

    /* Authentication observer */

    if (auth) {
      if (
        typeof auth.onAuthStateChanged !== 'function'
      ) {
        publish({
          phase: 'degraded',
          lastError:
            'Invalid auth adapter: onAuthStateChanged is missing.'
        });

        return store.getState();
      }

      unsubscribeAuth = auth.onAuthStateChanged(

        (user) => {
          publish({
            user: user
              ? {
                  uid: user.uid,
                  displayName:
                    user.displayName || null,
                  emailVerified:
                    Boolean(user.emailVerified)
                }
              : null
          });
        },

        (error) => {
          publish({
            phase: 'degraded',
            lastError:
              error?.message ||
              'Authentication state unavailable.'
          });
        }
      );
    }

    publish({
      phase: 'ready'
    });

    events.emit(
      'core:ready',
      store.getState()
    );

    return store.getState();
  }

  /* Stop engine and clean listeners */

  function stop() {
    if (!started) return;

    started = false;

    if (typeof unsubscribeAuth === 'function') {
      unsubscribeAuth();
    }

    unsubscribeAuth = null;

    for (const remove of removeNetworkListeners) {
      remove();
    }

    removeNetworkListeners = [];

    publish({
      phase: 'stopped'
    });
  }

  return Object.freeze({
    version: AYNA_CORE_VERSION,
    start,
    stop,
    refreshNetwork,
    getState: store.getState,
    subscribe: store.subscribe,
    on: events.on,
    emit: events.emit
  });
}

/* =====================================================
   IMPORTANT:
   No automatic boot.
   The main application must initialize this engine.
===================================================== */
