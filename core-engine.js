
/* =========================================================
   AYNA BOOK — HUMANITY-FIRST CORE ENGINE
   Version: 1.0.0
   Framework-free ES Module
========================================================= */

export const AYNA_CORE_VERSION = "1.0.0";

/* 1. DEFAULT STATE */

const DEFAULT_STATE = Object.freeze({
  phase: "idle",
  online: typeof navigator === "undefined"
    ? null
    : Boolean(navigator.onLine),
  lowData: false,
  user: null,
  lastError: null,
  updatedAt: null
});

const ALLOWED_PHASES = new Set([
  "idle",
  "starting",
  "ready",
  "degraded",
  "stopped"
]);

/* 2. CENTRAL STATE STORE */

export function createAynaStore(initialState = {}) {
  let state = {
    ...DEFAULT_STATE,
    ...initialState
  };

  const listeners = new Set();

  function snapshot() {
    return Object.freeze({ ...state });
  }

  function subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("Listener must be a function.");
    }

    listeners.add(listener);
    listener(snapshot());

    return () => listeners.delete(listener);
  }

  function update(patch) {
    if (
      !patch ||
      typeof patch !== "object" ||
      Array.isArray(patch)
    ) {
      throw new TypeError("State update must be an object.");
    }

    const next = {
      ...state,
      ...patch
    };

    if (!ALLOWED_PHASES.has(next.phase)) {
      throw new TypeError("Invalid application phase.");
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
        console.error("[AYNA] Store subscriber failed:", error);
      }
    }

    return current;
  }

  return Object.freeze({
    getState: snapshot,
    subscribe,
    update
  });
}

/* 3. EVENT BUS */

export function createAynaEventBus() {
  const handlers = new Map();

  function on(name, callback) {
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof callback !== "function"
    ) {
      throw new TypeError(
        "A valid event name and callback are required."
      );
    }

    if (!handlers.has(name)) {
      handlers.set(name, new Set());
    }

    handlers.get(name).add(callback);

    return () => {
      const group = handlers.get(name);
      if (!group) return;

      group.delete(callback);

      if (group.size === 0) {
        handlers.delete(name);
      }
    };
  }

  function emit(name, detail) {
    const group = handlers.get(name);

    for (const callback of [...(group || [])]) {
      try {
        callback(detail);
      } catch (error) {
        console.error(
          `[AYNA] Event handler failed: ${name}`,
          error
        );
      }
    }
  }

  function clear() {
    handlers.clear();
  }

  return Object.freeze({
    on,
    emit,
    clear
  });
}

/* 4. DISPLAY NAME VALIDATION */

export function validateDisplayName(value) {
  const name = String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");

  if (name.length < 2 || name.length > 80) {
    return {
      valid: false,
      value: name,
      reason: "Name must contain 2–80 characters."
    };
  }

  if (/[<>\u0000-\u001F]/.test(name)) {
    return {
      valid: false,
      value: name,
      reason: "Name contains unsupported characters."
    };
  }

  return {
    valid: true,
    value: name,
    reason: null
  };
}

/* 5. POST TEXT VALIDATION */

export function validatePostText(value, maxLength = 10000) {
  const text = String(value ?? "").trim();

  if (
    !Number.isInteger(maxLength) ||
    maxLength < 1 ||
    maxLength > 10000
  ) {
    throw new RangeError(
      "maxLength must be an integer from 1 to 10000."
    );
  }

  if (!text) {
    return {
      valid: false,
      value: text,
      reason: "Post text is empty."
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

/* 6. NETWORK SNAPSHOT */

export function getAynaNetworkSnapshot(
  nav = globalThis.navigator
) {
  if (!nav) {
    return Object.freeze({
      online: null,
      lowData: false,
      effectiveType: "unknown",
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
    connection?.effectiveType || "unknown";

  const lowData =
    connection?.saveData === true ||
    ["slow-2g", "2g", "3g"].includes(effectiveType);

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

/* 7. CORE ENGINE */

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

  /* 8. STATE PUBLISHER */

  function publish(patch) {
    const state = store.update(patch);

    try {
      onStateChange(state);
    } catch (error) {
      console.error("[AYNA] State callback failed:", error);
    }

    events.emit("state:change", state);

    return state;
  }

  /* 9. NETWORK REFRESH */

  function refreshNetwork() {
    const network =
      getAynaNetworkSnapshot(navigatorRef);

    publish({
      online: network.online,
      lowData: network.lowData
    });

    events.emit("network:change", network);

    return network;
  }

  /* 10. START ENGINE */

  async function start() {
    if (started) {
      return store.getState();
    }

    started = true;

    publish({
      phase: "starting",
      lastError: null
    });

    if (eventTarget?.addEventListener) {
      const online = () => refreshNetwork();
      const offline = () => refreshNetwork();

      eventTarget.addEventListener("online", online);
      eventTarget.addEventListener("offline", offline);

      removeNetworkListeners.push(() => {
        eventTarget.removeEventListener("online", online);
      });

      removeNetworkListeners.push(() => {
        eventTarget.removeEventListener("offline", offline);
      });
    }

    refreshNetwork();

    /* AUTHENTICATION OBSERVER */

    if (auth) {
      if (
        typeof auth.onAuthStateChanged !== "function"
      ) {
        publish({
          phase: "degraded",
          lastError:
            "Invalid auth adapter: onAuthStateChanged is missing."
        });

        return store.getState();
      }

      try {
        unsubscribeAuth = auth.onAuthStateChanged(
          user => {
            publish({
              user: user
                ? {
                    uid: user.uid,
                    displayName: user.displayName || null,
                    emailVerified: Boolean(user.emailVerified)
                  }
                : null
            });
          },

          error => {
            publish({
              phase: "degraded",
              lastError:
                error?.message ||
                "Authentication state unavailable."
            });
          }
        );
      } catch (error) {
        publish({
          phase: "degraded",
          lastError: error?.message || "Auth observer failed."
        });

        return store.getState();
      }
    }

    publish({
      phase: "ready"
    });

    events.emit("core:ready", store.getState());

    return store.getState();
  }

  /* 11. STOP ENGINE */

  function stop() {
    if (!started) return;

    started = false;

    if (typeof unsubscribeAuth === "function") {
      unsubscribeAuth();
    }

    unsubscribeAuth = null;

    for (const remove of removeNetworkListeners) {
      remove();
    }

    removeNetworkListeners = [];

    publish({
      phase: "stopped"
    });
  }

  /* 12. PUBLIC API */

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

/* =========================================================
   END — AYNA BOOK CORE ENGINE
========================================================= */
