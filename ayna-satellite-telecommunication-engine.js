
/* =========================================================
   AYNA BOOK — SATELLITE TELECOMMUNICATION ENGINE
   Version: 1.0.0

   Browser network monitor + optional Android native bridge.

   IMPORTANT:
   This engine does NOT activate Starlink or control a modem.
   Satellite status is reported only by a trusted native bridge.
========================================================= */

const VERSION = "1.0.0";

export function createAynaSatelliteEngine(config = {}) {

  const settings = {
    healthUrl: null,
    healthTimeout: 8000,
    maxQueue: 100,
    queueStorageKey: "ayna_satellite_message_queue",
    ...config
  };

  let started = false;
  let destroyed = false;
  let nativeStatus = null;

  const events = new Map();
  const logs = [];

  const state = {
    internet: false,
    connectionType: "unknown",
    effectiveType: "unknown",
    saveData: false,
    lowDataMode: true,
    satellite: "unknown",
    lastCheck: null,
    lastError: null
  };

  /* ---------- EVENT SYSTEM ---------- */

  function on(name, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback required");
    }

    if (!events.has(name)) {
      events.set(name, new Set());
    }

    events.get(name).add(callback);

    return () => events.get(name)?.delete(callback);
  }

  function emit(name, data = {}) {
    for (const callback of events.get(name) || []) {
      try {
        callback(data);
      } catch (error) {
        console.error("[AYNA Satellite]", error);
      }
    }
  }

  /* ---------- LOGGING ---------- */

  function log(type, message, details = null) {
    const entry = {
      timestamp: new Date().toISOString(),
      type,
      message,
      details
    };

    logs.push(entry);

    if (logs.length > 200) {
      logs.shift();
    }

    emit("log", entry);

    return entry;
  }

  /* ---------- NETWORK INFORMATION ---------- */

  function readNetwork() {
    const connection =
      navigator.connection ||
      navigator.mozConnection ||
      navigator.webkitConnection ||
      null;

    state.internet = navigator.onLine;

    state.connectionType =
      connection?.type || "unknown";

    state.effectiveType =
      connection?.effectiveType || "unknown";

    state.saveData =
      connection?.saveData === true;

    state.lowDataMode =
      state.saveData ||
      ["slow-2g", "2g", "3g"].includes(
        state.effectiveType
      );

    state.lastCheck = new Date().toISOString();

    emit("network:changed", getStatus());

    return getStatus();
  }

  /* ---------- SATELLITE NATIVE BRIDGE ---------- */

  async function readSatelliteStatus() {

    const bridge =
      globalThis.AYNA_SATELLITE_BRIDGE;

    if (!bridge ||
        typeof bridge.getStatus !== "function") {

      state.satellite = "unsupported";

      return {
        available: false,
        connected: false,
        status: "unsupported",
        message:
          "Satellite status requires a compatible Android native bridge."
      };
    }

    try {
      const result = await bridge.getStatus();

      if (!result ||
          typeof result.connected !== "boolean") {
        throw new Error("Invalid native bridge response");
      }

      nativeStatus = result;

      state.satellite = result.connected
        ? "connected"
        : "disconnected";

      emit("satellite:status", result);

      return {
        available: true,
        ...result
      };

    } catch (error) {

      state.satellite = "unknown";
      state.lastError = error.message;

      log("error", "Satellite bridge failed", {
        error: error.message
      });

      return {
        available: false,
        connected: false,
        status: "unknown",
        error: error.message
      };
    }
  }

  /* ---------- CONNECTION HEALTH TEST ---------- */

  async function checkConnection() {

    readNetwork();

    if (!navigator.onLine) {
      return {
        online: false,
        reachable: false,
        message: "Device reports offline"
      };
    }

    if (!settings.healthUrl) {
      return {
        online: true,
        reachable: null,
        message:
          "Online reported by device; server test not configured"
      };
    }

    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      settings.healthTimeout
    );

    try {

      const response = await fetch(
        settings.healthUrl,
        {
          method: "GET",
          cache: "no-store",
          signal: controller.signal
        }
      );

      clearTimeout(timer);

      return {
        online: true,
        reachable: response.ok,
        statusCode: response.status,
        message: response.ok
          ? "Server reachable"
          : "Server returned an error"
      };

    } catch (error) {

      clearTimeout(timer);

      return {
        online: true,
        reachable: false,
        message: error.name === "AbortError"
          ? "Connection test timed out"
          : error.message
      };
    }
  }

  /* ---------- LOCAL MESSAGE QUEUE ---------- */

  function loadQueue() {
    try {
      const raw = localStorage.getItem(
        settings.queueStorageKey
      );

      const queue = raw ? JSON.parse(raw) : [];

      return Array.isArray(queue) ? queue : [];

    } catch {
      return [];
    }
  }

  function saveQueue(queue) {
    try {
      localStorage.setItem(
        settings.queueStorageKey,
        JSON.stringify(queue)
      );

      return true;

    } catch {
      return false;
    }
  }

  function queueMessage(message) {

    if (typeof message !== "string" ||
        !message.trim() ||
        message.length > 2000) {
      throw new Error("Invalid message");
    }

    const queue = loadQueue();

    if (queue.length >= settings.maxQueue) {
      throw new Error("Message queue is full");
    }

    const item = {
      id: crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
      message: message.trim(),
      createdAt: new Date().toISOString(),
      status: "pending"
    };

    queue.push(item);

    if (!saveQueue(queue)) {
      throw new Error("Unable to save message locally");
    }

    log("info", "Message queued locally", {
      id: item.id
    });

    emit("message:queued", item);

    return item;
  }

  function getQueuedMessages() {
    return loadQueue();
  }

  function removeQueuedMessage(id) {
    const queue = loadQueue();

    const updated = queue.filter(
      item => item.id !== id
    );

    return saveQueue(updated);
  }

  /* ---------- NETWORK EVENTS ---------- */

  function handleOnline() {
    readNetwork();
    log("info", "Internet connection restored");
  }

  function handleOffline() {
    readNetwork();
    log("warning", "Internet connection lost");
  }

  function handleConnectionChange() {
    readNetwork();
  }

  /* ---------- START ---------- */

  function start() {

    if (destroyed) {
      throw new Error("Engine destroyed");
    }

    if (started) return getStatus();

    started = true;

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const connection =
      navigator.connection ||
      navigator.mozConnection ||
      navigator.webkitConnection;

    connection?.addEventListener(
      "change",
      handleConnectionChange
    );

    readNetwork();

    log("info", "Satellite communication engine started");

    return getStatus();
  }

  /* ---------- STOP ---------- */

  function stop() {

    if (!started) return;

    window.removeEventListener("online", handleOnline);
    window.removeEventListener("offline", handleOffline);

    const connection =
      navigator.connection ||
      navigator.mozConnection ||
      navigator.webkitConnection;

    connection?.removeEventListener(
      "change",
      handleConnectionChange
    );

    started = false;

    log("info", "Satellite engine stopped");
  }

  /* ---------- STATUS ---------- */

  function getStatus() {

    return {
      app: "AYNA BOOK",
      version: VERSION,
      started,
      internet: state.internet,
      connectionType: state.connectionType,
      effectiveType: state.effectiveType,
      lowDataMode: state.lowDataMode,
      satellite: state.satellite,
      nativeBridgeAvailable: Boolean(
        globalThis.AYNA_SATELLITE_BRIDGE
      ),
      queuedMessages: loadQueue().length,
      lastCheck: state.lastCheck,
      lastError: state.lastError
    };
  }

  function getLogs() {
    return [...logs];
  }

  /* ---------- DESTROY ---------- */

  function destroy() {
    stop();

    events.clear();
    logs.length = 0;

    destroyed = true;
  }

  return Object.freeze({
    version: VERSION,
    start,
    stop,
    destroy,

    on,
    readNetwork,
    readSatelliteStatus,
    checkConnection,

    queueMessage,
    getQueuedMessages,
    removeQueuedMessage,

    getStatus,
    getLogs
  });
}

export default createAynaSatelliteEngine;
