
/* =========================================================
   AYNA BOOK — AUTO CONNECTION ENGINE
   Version: 1.0.0
   Platform: Browser ES Modules

   Automatically reconnects to AYNA server.
   Does NOT switch SIM/Wi-Fi or activate satellites.
========================================================= */

const VERSION = "1.0.0";

export function createAynaAutoConnectionEngine(config = {}) {

  const settings = {
    healthUrl: null, // Set your own HTTPS health endpoint
    interval: 10000,
    maxRetryDelay: 60000,
    requestTimeout: 8000,
    ...config
  };

  let started = false;
  let connected = false;
  let retryCount = 0;
  let timer = null;
  let controller = null;
  let generation = 0;

  const listeners = new Map();

  const state = {
    network: "unknown",
    server: "unknown",
    lastConnected: null,
    lastAttempt: null,
    lastError: null
  };

  function emit(name, data) {
    for (const fn of listeners.get(name) || []) {
      try {
        fn(data);
      } catch (error) {
        console.error("[AYNA Auto Connection]", error);
      }
    }
  }

  function on(name, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback required");
    }

    if (!listeners.has(name)) {
      listeners.set(name, new Set());
    }

    listeners.get(name).add(callback);

    return () => listeners.get(name)?.delete(callback);
  }

  function getNetwork() {
    if (typeof navigator === "undefined") {
      return "unknown";
    }

    return navigator.onLine ? "online" : "offline";
  }

  function getRetryDelay() {
    const delay = Math.min(
      settings.maxRetryDelay,
      1000 * (2 ** Math.min(retryCount, 6))
    );

    return Math.round(delay * (0.8 + Math.random() * 0.4));
  }

  function scheduleNext(delay) {
    clearTimeout(timer);

    if (!started) return;

    timer = setTimeout(checkConnection, delay);
  }

  async function checkConnection() {

    if (!started) return;

    const currentGeneration = generation;

    state.network = getNetwork();
    state.lastAttempt = new Date().toISOString();

    if (state.network !== "online") {
      connected = false;
      state.server = "unreachable";

      emit("disconnected", getStatus());

      scheduleNext(getRetryDelay());
      return;
    }

    if (!settings.healthUrl) {
      connected = false;
      state.server = "endpoint-not-configured";

      emit("configuration-required", getStatus());

      scheduleNext(settings.interval);
      return;
    }

    controller?.abort();
    controller = new AbortController();

    const activeController = controller;

    const timeout = setTimeout(
      () => activeController.abort(),
      settings.requestTimeout
    );

    try {

      const response = await fetch(settings.healthUrl, {
        method: "GET",
        cache: "no-store",
        signal: activeController.signal
      });

      if (currentGeneration !== generation) return;

      if (!response.ok) {
        throw new Error(`Server HTTP ${response.status}`);
      }

      clearTimeout(timeout);

      const wasConnected = connected;

      connected = true;
      retryCount = 0;

      state.server = "connected";
      state.lastConnected = new Date().toISOString();
      state.lastError = null;

      if (!wasConnected) {
        emit("connected", getStatus());
      }

      scheduleNext(settings.interval);

    } catch (error) {

      clearTimeout(timeout);

      if (currentGeneration !== generation) return;

      connected = false;
      retryCount++;

      state.server = "unreachable";
      state.lastError = error.message;

      emit("connection-error", {
        error: error.message,
        retryCount,
        status: getStatus()
      });

      scheduleNext(getRetryDelay());
    }
  }

  function handleOnline() {
    emit("network-online", getStatus());
    retryCount = 0;
    scheduleNext(0);
  }

  function handleOffline() {
    connected = false;
    state.network = "offline";
    state.server = "unreachable";

    controller?.abort();

    emit("disconnected", getStatus());
    scheduleNext(1000);
  }

  function start() {

    if (started) return getStatus();

    started = true;
    generation++;

    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
    }

    emit("started", getStatus());

    checkConnection();

    return getStatus();
  }

  function stop() {

    if (!started) return;

    started = false;
    generation++;

    clearTimeout(timer);
    controller?.abort();

    if (typeof window !== "undefined") {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    }

    connected = false;

    emit("stopped", getStatus());
  }

  function getStatus() {
    return {
      app: "AYNA BOOK",
      version: VERSION,
      running: started,
      connected,
      network: getNetwork(),
      server: state.server,
      retryCount,
      lastAttempt: state.lastAttempt,
      lastConnected: state.lastConnected,
      lastError: state.lastError
    };
  }

  function destroy() {
    stop();
    listeners.clear();
  }

  return Object.freeze({
    version: VERSION,
    start,
    stop,
    destroy,
    on,
    checkConnection,
    getStatus
  });
}

export default createAynaAutoConnectionEngine;
