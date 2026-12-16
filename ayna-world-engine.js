
/* =========================================================
   AYNA BOOK — WORLD ENGINE
   Version: 1.0.0
   Type: Central Platform Orchestrator
   Compatible: Browser ES Modules
   Purpose: Engine Management, Actions, Health, Security
========================================================= */

const VERSION = "1.0.0";

export function createAynaWorldEngine(config = {}) {
  const settings = {
    appName: config.appName || "AYNA BOOK",
    actionTimeout: config.actionTimeout || 15000,
    maxLogs: config.maxLogs || 300,
    defaultCooldown: config.defaultCooldown || 500,
    ...config
  };

  const engines = new Map();
  const actions = new Map();
  const features = new Map();
  const listeners = new Map();
  const lastRuns = new Map();
  const logs = [];

  let started = false;
  let destroyed = false;
  let online = typeof navigator === "undefined"
    ? true
    : navigator.onLine;

  const state = {
    status: "stopped",
    startedAt: null,
    lastHealthCheck: null,
    errors: 0,
    successfulActions: 0,
    failedActions: 0
  };

  /* ---------- LOGGING ---------- */

  function log(level, message, details = null) {
    const entry = {
      time: new Date().toISOString(),
      level,
      message: String(message),
      details
    };

    logs.push(entry);

    if (logs.length > settings.maxLogs) {
      logs.shift();
    }

    emit("log", entry);

    if (level === "error") {
      state.errors++;
    }

    return entry;
  }

  /* ---------- EVENT SYSTEM ---------- */

  function on(eventName, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback must be a function");
    }

    if (!listeners.has(eventName)) {
      listeners.set(eventName, new Set());
    }

    listeners.get(eventName).add(callback);

    return () => off(eventName, callback);
  }

  function off(eventName, callback) {
    listeners.get(eventName)?.delete(callback);
  }

  function emit(eventName, payload = null) {
    const callbacks = listeners.get(eventName);

    if (!callbacks) return;

    for (const callback of callbacks) {
      try {
        callback(payload);
      } catch (error) {
        log("error", "Event listener failed", {
          eventName,
          error: error.message
        });
      }
    }
  }

  /* ---------- FEATURE CONTROL ---------- */

  function setFeature(name, enabled) {
    features.set(name, Boolean(enabled));

    log("info", "Feature setting changed", {
      feature: name,
      enabled: Boolean(enabled)
    });

    emit("feature:changed", {
      name,
      enabled: Boolean(enabled)
    });

    return Boolean(enabled);
  }

  function isFeatureEnabled(name) {
    return features.get(name) !== false;
  }

  /* ---------- ENGINE REGISTRY ---------- */

  function registerEngine(name, engine) {
    if (started) {
      throw new Error("Register engines before starting the World Engine");
    }

    if (!name || !engine || typeof engine !== "object") {
      throw new TypeError("Valid engine name and object required");
    }

    if (engines.has(name)) {
      throw new Error(`Engine already registered: ${name}`);
    }

    engines.set(name, {
      instance: engine,
      status: "registered",
      registeredAt: new Date().toISOString(),
      error: null
    });

    log("info", "Engine registered", { name });

    return true;
  }

  /* ---------- ACTION REGISTRY ---------- */

  function registerAction(name, handler, options = {}) {
    if (!name || typeof handler !== "function") {
      throw new TypeError("Action name and handler are required");
    }

    if (actions.has(name)) {
      throw new Error(`Action already registered: ${name}`);
    }

    actions.set(name, {
      handler,
      enabled: options.enabled !== false,
      cooldown: Math.max(
        0,
        Number(options.cooldownMs ?? settings.defaultCooldown)
      )
    });

    log("info", "Action registered", { name });

    return true;
  }

  function setActionEnabled(name, enabled) {
    const action = actions.get(name);

    if (!action) return false;

    action.enabled = Boolean(enabled);
    return true;
  }

  async function runAction(name, payload = null) {
    if (!started || destroyed) {
      return {
        ok: false,
        error: "World Engine is not running"
      };
    }

    const action = actions.get(name);

    if (!action) {
      return {
        ok: false,
        error: `Unknown action: ${name}`
      };
    }

    if (!action.enabled || !isFeatureEnabled(name)) {
      return {
        ok: false,
        error: "Action is disabled"
      };
    }

    const now = Date.now();
    const previous = lastRuns.get(name) || 0;

    if (now - previous < action.cooldown) {
      return {
        ok: false,
        error: "Please wait before repeating this action"
      };
    }

    lastRuns.set(name, now);

    emit("action:started", { name });

    try {
      const timeout = new Promise((_, reject) => {
        setTimeout(
          () => reject(new Error("Action timed out")),
          settings.actionTimeout
        );
      });

      const result = await Promise.race([
        Promise.resolve().then(() => action.handler(payload)),
        timeout
      ]);

      state.successfulActions++;

      log("info", "Action completed", { name });
      emit("action:completed", { name, result });

      return {
        ok: true,
        result
      };

    } catch (error) {
      state.failedActions++;

      log("error", "Action failed", {
        name,
        error: error.message
      });

      emit("action:failed", {
        name,
        error: error.message
      });

      return {
        ok: false,
        error: error.message
      };
    }
  }

  /* ---------- NETWORK MONITOR ---------- */

  function updateNetworkStatus(value) {
    online = Boolean(value);

    state.network = online ? "online" : "offline";

    log("info", "Network status changed", {
      online
    });

    emit("network:changed", { online });
  }

  /* ---------- HEALTH CHECK ---------- */

  async function healthCheck() {
    const results = [];

    for (const [name, record] of engines) {
      let healthy = true;
      let message = "Engine ready";

      try {
        if (typeof record.instance.healthCheck === "function") {
          const result = await record.instance.healthCheck();

          healthy = result !== false;
          message = healthy ? "Healthy" : "Health check failed";
        }
      } catch (error) {
        healthy = false;
        message = error.message;
      }

      record.status = healthy ? "healthy" : "unhealthy";
      record.error = healthy ? null : message;

      results.push({
        name,
        healthy,
        message
      });
    }

    state.lastHealthCheck = new Date().toISOString();

    const healthyCount = results.filter(
      item => item.healthy
    ).length;

    state.status = healthyCount === results.length
      ? "running"
      : "degraded";

    emit("health:checked", results);

    return {
      status: state.status,
      total: results.length,
      healthy: healthyCount,
      engines: results
    };
  }

  /* ---------- START ENGINE ---------- */

  async function start() {
    if (destroyed) {
      throw new Error("Engine has been destroyed");
    }

    if (started) return getStatus();

    state.status = "starting";

    for (const [name, record] of engines) {
      try {
        if (typeof record.instance.start === "function") {
          await record.instance.start();
        }

        record.status = "healthy";
        log("info", "Engine started", { name });

      } catch (error) {
        record.status = "unhealthy";
        record.error = error.message;

        log("error", "Engine startup failed", {
          name,
          error: error.message
        });
      }
    }

    started = true;
    state.startedAt = new Date().toISOString();

    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      window.addEventListener("error", handleError);
      window.addEventListener(
        "unhandledrejection",
        handleRejection
      );
    }

    await healthCheck();

    log("info", "AYNA World Engine started", {
      version: VERSION
    });

    emit("engine:started", getStatus());

    return getStatus();
  }

  /* ---------- STOP ENGINE ---------- */

  async function stop() {
    if (!started) return;

    const records = [...engines.entries()].reverse();

    for (const [name, record] of records) {
      try {
        if (typeof record.instance.stop === "function") {
          await record.instance.stop();
        }

        record.status = "stopped";

      } catch (error) {
        log("error", "Engine shutdown failed", {
          name,
          error: error.message
        });
      }
    }

    if (typeof window !== "undefined") {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("error", handleError);
      window.removeEventListener(
        "unhandledrejection",
        handleRejection
      );
    }

    started = false;
    state.status = "stopped";

    log("info", "AYNA World Engine stopped");
    emit("engine:stopped");
  }

  /* ---------- ERROR MONITOR ---------- */

  function handleOnline() {
    updateNetworkStatus(true);
  }

  function handleOffline() {
    updateNetworkStatus(false);
  }

  function handleError(event) {
    log("error", "Application error", {
      message: event.message || "Unknown error"
    });
  }

  function handleRejection(event) {
    log("error", "Unhandled promise rejection", {
      reason: String(event.reason)
    });
  }

  /* ---------- STATUS ---------- */

  function getStatus() {
    return {
      appName: settings.appName,
      version: VERSION,
      started,
      destroyed,
      network: online ? "online" : "offline",
      status: state.status,
      startedAt: state.startedAt,
      lastHealthCheck: state.lastHealthCheck,
      engineCount: engines.size,
      actionCount: actions.size,
      errors: state.errors,
      successfulActions: state.successfulActions,
      failedActions: state.failedActions
    };
  }

  function getEngines() {
    return [...engines.entries()].map(([name, record]) => ({
      name,
      status: record.status,
      error: record.error
    }));
  }

  function getActions() {
    return [...actions.entries()].map(([name, action]) => ({
      name,
      enabled: action.enabled,
      cooldown: action.cooldown
    }));
  }

  function getLogs(limit = 50) {
    return logs.slice(-Math.max(0, Number(limit) || 0));
  }

  /* ---------- DESTROY ---------- */

  async function destroy() {
    await stop();

    engines.clear();
    actions.clear();
    features.clear();
    listeners.clear();
    lastRuns.clear();

    destroyed = true;
    state.status = "destroyed";

    log("info", "AYNA World Engine destroyed");
  }

  return Object.freeze({
    version: VERSION,
    start,
    stop,
    destroy,
    on,
    off,
    emit,
    registerEngine,
    registerAction,
    runAction,
    setActionEnabled,
    setFeature,
    isFeatureEnabled,
    healthCheck,
    updateNetworkStatus,
    getStatus,
    getEngines,
    getActions,
    getLogs
  });
}

export default createAynaWorldEngine;
