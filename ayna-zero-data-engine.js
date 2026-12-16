
/* =========================================================
   AYNA BOOK — ZERO DATA SAVING ENGINE
   Version: 1.0.0
   Purpose: Offline-first and low-data operation

   NOTE:
   This does not provide free internet or true 0MB access.
========================================================= */

const VERSION = "1.0.0";

export function createAynaZeroDataEngine(config = {}) {

  const settings = {
    storageKey: "ayna_zero_data_queue",
    enabledByDefault: true,
    maxQueueItems: 200,
    maxItemLength: 50000,
    ...config
  };

  let enabled = settings.enabledByDefault;
  let online = navigator.onLine;

  const events = new Map();

  const metrics = {
    requests: 0,
    estimatedBytes: 0,
    queuedItems: 0,
    syncedItems: 0,
    failedItems: 0
  };

  /* ---------- EVENTS ---------- */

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
    for (const fn of events.get(name) || []) {
      try {
        fn(data);
      } catch (error) {
        console.error(error);
      }
    }
  }

  /* ---------- STORAGE ---------- */

  function readQueue() {
    try {
      const raw = localStorage.getItem(settings.storageKey);
      const data = raw ? JSON.parse(raw) : [];
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function writeQueue(queue) {
    try {
      localStorage.setItem(
        settings.storageKey,
        JSON.stringify(queue)
      );
      return true;
    } catch {
      return false;
    }
  }

  /* ---------- DATA SAVER ---------- */

  function setEnabled(value) {
    enabled = Boolean(value);

    emit("setting:changed", {
      enabled
    });

    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  function getMediaPolicy() {
    return {
      images: !enabled,
      videos: !enabled,
      audioAutoPlay: !enabled,
      automaticDownloads: !enabled,
      text: true,
      offlineDrafts: true
    };
  }

  /* ---------- REQUEST CONTROL ---------- */

  async function request(url, options = {}) {

    if (!enabled) {
      metrics.requests++;

      const response = await fetch(url, options);

      return response;
    }

    const requestOptions = {
      ...options,
      headers: {
        ...options.headers,
        "Accept": "application/json, text/plain"
      }
    };

    metrics.requests++;

    const response = await fetch(url, requestOptions);

    const length = Number(
      response.headers.get("content-length") || 0
    );

    metrics.estimatedBytes += length;

    emit("request:completed", {
      url,
      status: response.status,
      estimatedBytes: length
    });

    return response;
  }

  /* ---------- OFFLINE QUEUE ---------- */

  function enqueue(type, payload) {

    if (typeof type !== "string" ||
        !/^[a-z0-9_-]{1,40}$/i.test(type)) {
      throw new Error("Invalid queue type");
    }

    const serialized = JSON.stringify(payload);

    if (serialized.length > settings.maxItemLength) {
      throw new Error("Queue item too large");
    }

    const queue = readQueue();

    if (queue.length >= settings.maxQueueItems) {
      throw new Error("Offline queue is full");
    }

    const item = {
      id: crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
      type,
      payload,
      createdAt: new Date().toISOString(),
      status: "pending"
    };

    queue.push(item);

    if (!writeQueue(queue)) {
      throw new Error("Could not save offline item");
    }

    metrics.queuedItems++;

    emit("queue:added", item);

    return item;
  }

  function getQueue() {
    return readQueue();
  }

  function removeFromQueue(id) {
    const queue = readQueue();

    return writeQueue(
      queue.filter(item => item.id !== id)
    );
  }

  /* ---------- SYNC QUEUE ---------- */

  async function syncQueue(handler) {

    if (!online || typeof handler !== "function") {
      return {
        synced: 0,
        failed: 0,
        reason: "Offline or sync handler missing"
      };
    }

    const queue = readQueue();

    let synced = 0;
    let failed = 0;

    for (const item of queue) {

      try {

        await handler(item);

        removeFromQueue(item.id);

        synced++;
        metrics.syncedItems++;

        emit("queue:synced", item);

      } catch (error) {

        failed++;
        metrics.failedItems++;

        emit("queue:failed", {
          item,
          error: error.message
        });

        // Stop on first failure to preserve ordering.
        break;
      }
    }

    return {
      synced,
      failed,
      remaining: readQueue().length
    };
  }

  /* ---------- NETWORK ---------- */

  function updateNetwork() {
    online = navigator.onLine;

    emit("network:changed", {
      online
    });
  }

  function start() {
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);

    updateNetwork();

    return getStatus();
  }

  function stop() {
    window.removeEventListener("online", updateNetwork);
    window.removeEventListener("offline", updateNetwork);
  }

  /* ---------- STATUS ---------- */

  function getStatus() {
    return {
      version: VERSION,
      enabled,
      online,
      mode: enabled ? "LOW_DATA" : "NORMAL",
      queueLength: readQueue().length,
      mediaPolicy: getMediaPolicy(),
      metrics: { ...metrics }
    };
  }

  function destroy() {
    stop();
    events.clear();
  }

  return Object.freeze({
    version: VERSION,
    start,
    stop,
    destroy,

    on,
    setEnabled,
    isEnabled,
    getMediaPolicy,

    request,
    enqueue,
    getQueue,
    removeFromQueue,
    syncQueue,

    getStatus
  });
}

export default createAynaZeroDataEngine;
