
/* =====================================================
   AYNA BOOK — MASTER CONTROL ENGINE
   Version: 1.1.0
   Purpose: Central Engine Registry, Actions & Diagnostics
===================================================== */

const VERSION = "1.1.0";

export function createAynaMasterControlEngine({
  appName = "AYNA BOOK",
  version = VERSION,
  getCoreState = null,
  services = {},
  optionalServices = ["firestore"]
} = {}) {

  const engines = new Map();
  const actions = new Map();
  const listeners = new Set();
  const errors = [];

  let started = false;
  let lastReport = null;

  function emit(event, detail = {}) {
    const message = Object.freeze({
      event,
      detail,
      time: new Date().toISOString()
    });

    for (const callback of [...listeners]) {
      try {
        callback(message);
      } catch (error) {
        console.error("[AYNA MASTER] Listener:", error);
      }
    }

    return message;
  }

  function recordError(source, error) {
    const item = Object.freeze({
      source,
      message: error?.message || String(error),
      time: new Date().toISOString()
    });

    errors.unshift(item);

    if (errors.length > 100) errors.length = 100;

    emit("error", item);
    return item;
  }

  function registerEngine(name, instance, requiredMethods = []) {
    if (!/^[a-zA-Z0-9_-]{2,80}$/.test(name)) {
      throw new Error("Invalid engine name: " + name);
    }

    if (!instance || typeof instance !== "object") {
      throw new Error("Engine instance missing: " + name);
    }

    if (!Array.isArray(requiredMethods)) {
      throw new Error("Required methods must be an array.");
    }

    const methods = [...new Set(requiredMethods)];

    const missingMethods = methods.filter(
      method => typeof instance[method] !== "function"
    );

    engines.set(name, {
      name,
      instance,
      requiredMethods: methods
    });

    emit("engine:registered", {
      name,
      healthy: missingMethods.length === 0,
      missingMethods
    });

    return {
      name,
      healthy: missingMethods.length === 0,
      missingMethods
    };
  }

  function unregisterEngine(name) {
    const result = engines.delete(name);
    if (result) emit("engine:removed", { name });
    return result;
  }

  function registerAction(name, callback) {
    if (!name || typeof name !== "string") {
      throw new Error("Action name required.");
    }

    if (typeof callback !== "function") {
      throw new Error("Action callback required.");
    }

    actions.set(name, callback);
    emit("action:registered", { name });

    return true;
  }

  async function runAction(name, payload = {}) {
    const callback = actions.get(name);

    if (!callback) {
      const error = new Error("Action not registered: " + name);
      recordError(name, error);
      throw error;
    }

    try {
      emit("action:started", { name });

      const result = await callback(payload);

      emit("action:completed", { name });
      return result;

    } catch (error) {
      recordError(name, error);
      throw error;
    }
  }

  function checkEngines() {
    return [...engines.values()].map(record => {
      const missingMethods = record.requiredMethods.filter(
        method => typeof record.instance[method] !== "function"
      );

      return {
        name: record.name,
        healthy: missingMethods.length === 0,
        missingMethods
      };
    });
  }

  function checkServices() {
    const checks = {};

    for (const name of [
      "auth",
      "database",
      "storage",
      "firestore"
    ]) {
      checks[name] = Boolean(services[name]);
    }

    return checks;
  }

  function auditButtons(root = globalThis.document) {
    if (!root?.querySelectorAll) {
      return {
        supported: false,
        total: 0,
        registered: 0,
        missing: []
      };
    }

    const buttons = [
      ...root.querySelectorAll("[data-master-action]")
    ];

    const missing = [];

    for (const button of buttons) {
      const name = button.dataset.masterAction;

      if (!name || !actions.has(name)) {
        missing.push({
          action: name || "(empty)",
          label: button.textContent?.trim() || "Unnamed"
        });
      }
    }

    return {
      supported: true,
      total: buttons.length,
      registered: buttons.length - missing.length,
      missing
    };
  }

  function runDiagnostics({
    documentRef = globalThis.document
  } = {}) {

    const engineResults = checkEngines();
    const serviceResults = checkServices();
    const buttonResults = auditButtons(documentRef);

    const missingEngines = engineResults.filter(
      engine => !engine.healthy
    );

    const requiredServices = Object.keys(serviceResults)
      .filter(name => !optionalServices.includes(name));

    const missingServices = requiredServices.filter(
      name => !serviceResults[name]
    );

    let coreState = null;

    try {
      if (typeof getCoreState === "function") {
        coreState = getCoreState();
      }
    } catch (error) {
      recordError("core-state", error);
    }

    const healthy =
      missingEngines.length === 0 &&
      missingServices.length === 0 &&
      buttonResults.missing.length === 0;

    const report = Object.freeze({
      appName,
      version,
      healthy,
      status: healthy ? "HEALTHY" : "NEEDS_ATTENTION",

      summary: {
        totalEngines: engineResults.length,
        healthyEngines:
          engineResults.length - missingEngines.length,
        totalActions: actions.size,
        totalErrors: errors.length
      },

      engines: engineResults,
      services: serviceResults,
      missingServices,
      buttons: buttonResults,
      core: coreState,
      errors: [...errors],
      checkedAt: new Date().toISOString()
    });

    lastReport = report;
    emit("diagnostics:completed", report);

    return report;
  }

  function start() {
    started = true;
    emit("master:started", { appName, version });
    return runDiagnostics();
  }

  function stop() {
    if (!started) return false;

    started = false;
    emit("master:stopped");

    return true;
  }

  function subscribe(callback) {
    if (typeof callback !== "function") {
      throw new Error("Subscriber must be a function.");
    }

    listeners.add(callback);
    return () => listeners.delete(callback);
  }

  function getStatus() {
    return {
      appName,
      version,
      started,
      engineCount: engines.size,
      actionCount: actions.size,
      errorCount: errors.length,
      lastReport
    };
  }

  function getEngine(name) {
    return engines.get(name)?.instance || null;
  }

  function getErrors() {
    return [...errors];
  }

  function clearErrors() {
    errors.length = 0;
    emit("errors:cleared");
    return true;
  }

  return Object.freeze({
    version: VERSION,
    registerEngine,
    unregisterEngine,
    registerAction,
    runAction,
    checkEngines,
    checkServices,
    auditButtons,
    runDiagnostics,
    start,
    stop,
    subscribe,
    getStatus,
    getEngine,
    getErrors,
    clearErrors
  });
}
