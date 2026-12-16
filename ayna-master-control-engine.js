
/* =========================================================
   AYNA BOOK — MASTER CONTROL ENGINE
   File: ayna-master-control-engine.js
   Version: 1.0.0

   PURPOSE:
   1. Register all AYNA engines
   2. Check required engine methods
   3. Register and control application actions
   4. Detect missing action handlers
   5. Monitor engine errors
   6. Generate a central health report

   IMPORTANT:
   This engine does not replace Firebase or backend services.
========================================================= */

const VERSION = "1.0.0";

const ENGINE_NAME_PATTERN = /^[a-zA-Z0-9_-]{2,80}$/;

function makeError(message) {
  return new Error(`[AYNA MASTER] ${message}`);
}

function safeObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

export function createAynaMasterControlEngine({
  appName = "AYNA BOOK",
  version = VERSION,
  getCoreState = null,
  services = {}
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

    for (const listener of [...listeners]) {
      try {
        listener(message);
      } catch (error) {
        console.error(
          "[AYNA MASTER] Listener error:",
          error
        );
      }
    }

    return message;
  }

  function recordError(source, error) {
    const item = Object.freeze({
      source: String(source || "unknown"),
      message: error?.message || String(error),
      time: new Date().toISOString()
    });

    errors.unshift(item);

    if (errors.length > 100) {
      errors.length = 100;
    }

    emit("error", item);

    return item;
  }

  /* =========================================
     1. REGISTER ENGINE
  ========================================= */

  function registerEngine(
    name,
    instance,
    requiredMethods = []
  ) {

    if (
      typeof name !== "string" ||
      !ENGINE_NAME_PATTERN.test(name)
    ) {
      throw makeError("Invalid engine name.");
    }

    if (!safeObject(instance)) {
      throw makeError(
        `${name}: engine instance is missing.`
      );
    }

    if (!Array.isArray(requiredMethods)) {
      throw makeError(
        `${name}: requiredMethods must be an array.`
      );
    }

    const methods = [...new Set(requiredMethods)];

    const missingMethods = methods.filter(
      method =>
        typeof instance[method] !== "function"
    );

    const record = {
      name,
      instance,
      requiredMethods: methods,
      missingMethods,
      registeredAt: new Date().toISOString()
    };

    engines.set(name, record);

    emit("engine:registered", {
      name,
      healthy: missingMethods.length === 0,
      missingMethods
    });

    return Object.freeze({
      name,
      healthy: missingMethods.length === 0,
      missingMethods: [...missingMethods]
    });
  }

  /* =========================================
     2. REMOVE ENGINE
  ========================================= */

  function unregisterEngine(name) {
    const removed = engines.delete(name);

    if (removed) {
      emit("engine:removed", { name });
    }

    return removed;
  }

  /* =========================================
     3. REGISTER APPLICATION ACTION
  ========================================= */

  function registerAction(name, callback) {

    if (
      typeof name !== "string" ||
      !name.trim()
    ) {
      throw makeError("Action name is required.");
    }

    if (typeof callback !== "function") {
      throw makeError(
        `${name}: action handler must be a function.`
      );
    }

    actions.set(name, callback);

    emit("action:registered", { name });

    return true;
  }

  /* =========================================
     4. RUN APPLICATION ACTION
  ========================================= */

  async function runAction(name, payload = {}) {

    const callback = actions.get(name);

    if (!callback) {
      const error = makeError(
        `Action handler not found: ${name}`
      );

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

  /* =========================================
     5. CHECK ALL REGISTERED ENGINES
  ========================================= */

  function checkEngines() {

    const results = [];

    for (const [name, record] of engines) {

      const missing = record.requiredMethods.filter(
        method =>
          typeof record.instance[method] !== "function"
      );

      const healthy = missing.length === 0;

      results.push({
        name,
        healthy,
        missingMethods: missing
      });
    }

    return results;
  }

  /* =========================================
     6. CHECK FIREBASE SERVICES
  ========================================= */

  function checkServices() {

    const checks = {
      auth: Boolean(services.auth),
      database: Boolean(services.database),
      storage: Boolean(services.storage),
      firestore: Boolean(services.firestore)
    };

    return Object.freeze(checks);
  }

  /* =========================================
     7. CHECK REGISTERED UI ACTIONS
  ========================================= */

  function auditButtons(
    root = globalThis.document
  ) {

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

      const actionName =
        button.getAttribute("data-master-action");

      if (!actionName || !actions.has(actionName)) {
        missing.push({
          action: actionName || "(empty)",
          label:
            button.textContent?.trim() || "Unnamed button"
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

  /* =========================================
     8. CENTRAL DIAGNOSTICS
  ========================================= */

  function runDiagnostics({
    documentRef = globalThis.document
  } = {}) {

    const engineResults = checkEngines();
    const serviceResults = checkServices();

    const buttonResults = auditButtons(documentRef);

    const coreState =
      typeof getCoreState === "function"
        ? (() => {
            try {
              return getCoreState();
            } catch (error) {
              recordError("core-state", error);
              return null;
            }
          })()
        : null;

    const missingEngines = engineResults.filter(
      item => !item.healthy
    );

    const missingServices = Object.entries(
      serviceResults
    )
      .filter(([, available]) => !available)
      .map(([name]) => name);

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

  /* =========================================
     9. START MASTER ENGINE
  ========================================= */

  function start() {

    if (started) {
      return getStatus();
    }

    started = true;

    emit("master:started", {
      appName,
      version
    });

    return runDiagnostics();
  }

  /* =========================================
     10. STOP MASTER ENGINE
  ========================================= */

  function stop() {

    if (!started) return false;

    started = false;

    emit("master:stopped");

    return true;
  }

  /* =========================================
     11. SUBSCRIBE TO EVENTS
  ========================================= */

  function subscribe(callback) {

    if (typeof callback !== "function") {
      throw makeError(
        "Subscriber must be a function."
      );
    }

    listeners.add(callback);

    return () => listeners.delete(callback);
  }

  /* =========================================
     12. GET STATUS
  ========================================= */

  function getStatus() {

    return Object.freeze({
      appName,
      version,
      started,
      engineCount: engines.size,
      actionCount: actions.size,
      errorCount: errors.length,
      lastReport
    });
  }

  /* =========================================
     13. GET ENGINE
  ========================================= */

  function getEngine(name) {
    return engines.get(name)?.instance || null;
  }

  /* =========================================
     14. GET ERROR LOG
  ========================================= */

  function getErrors() {
    return [...errors];
  }

  /* =========================================
     15. CLEAR ERROR LOG
  ========================================= */

  function clearErrors() {
    errors.length = 0;

    emit("errors:cleared");

    return true;
  }

  /* =========================================
     16. PUBLIC MASTER API
  ========================================= */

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

/* =========================================================
   END — AYNA MASTER CONTROL ENGINE
========================================================= */
