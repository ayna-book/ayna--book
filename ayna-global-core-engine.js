
/* =====================================================
   AYNA BOOK — GLOBAL CORE ENGINE
   Version: 1.0.0
   Purpose: Global control, diagnostics and monitoring
   Compatible with existing Firebase and Core engines
===================================================== */

const VERSION = "1.0.0";
const MAX_LOGS = 200;

function timestamp() {
  return new Date().toISOString();
}

function normalizeError(error) {
  return {
    name: error?.name || "Error",
    message: String(error?.message || error || "Unknown error"),
    time: timestamp()
  };
}

export function createAynaGlobalCoreEngine({
  appName = "AYNA BOOK",
  eventTarget = typeof window !== "undefined" ? window : null,
  documentRef = typeof document !== "undefined" ? document : null,
  navigatorRef = typeof navigator !== "undefined" ? navigator : null
} = {}) {

  const actions = new Map();
  const pages = new Map();
  const logs = [];
  const subscribers = new Set();
  const clickCounts = new Map();

  let started = false;
  let startedAt = null;
  let online = navigatorRef?.onLine ?? null;
  let lastError = null;
  let lastAction = null;
  let lastPage = null;
  let cleanup = [];

  /* 1. CENTRAL LOG SYSTEM */

  function log(level, event, detail = {}) {
    const entry = Object.freeze({
      time: timestamp(),
      level,
      event,
      detail
    });

    logs.push(entry);

    if (logs.length > MAX_LOGS) {
      logs.shift();
    }

    for (const callback of subscribers) {
      try {
        callback(entry);
      } catch (error) {
        console.error("[AYNA Global] Subscriber error:", error);
      }
    }

    const method =
      level === "error" ? "error" :
      level === "warn" ? "warn" : "info";

    console[method]("[AYNA Global]", event, detail);

    return entry;
  }

  /* 2. SUBSCRIBE TO EVENTS */

  function subscribe(callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback must be a function.");
    }

    subscribers.add(callback);

    return () => subscribers.delete(callback);
  }

  /* 3. REGISTER ACTION */

  function registerAction(name, handler) {
    const key = String(name || "").trim();

    if (!key || typeof handler !== "function") {
      throw new TypeError("Valid action name and handler required.");
    }

    if (actions.has(key)) {
      throw new Error("Duplicate action: " + key);
    }

    actions.set(key, handler);

    log("info", "action:registered", { name: key });

    return () => actions.delete(key);
  }

  /* 4. EXECUTE ACTION */

  async function runAction(name, payload = {}) {
    const key = String(name || "").trim();
    const handler = actions.get(key);

    if (!handler) {
      const error = new Error(
        "Action not registered: " + key
      );

      lastError = normalizeError(error);

      log("warn", "action:not-found", { name: key });

      throw error;
    }

    const startedTime = timestamp();

    clickCounts.set(
      key,
      (clickCounts.get(key) || 0) + 1
    );

    lastAction = {
      name: key,
      status: "running",
      startedAt: startedTime
    };

    log("info", "action:started", { name: key });

    try {
      const result = await handler(payload);

      lastAction = {
        name: key,
        status: "success",
        startedAt: startedTime,
        finishedAt: timestamp()
      };

      log("info", "action:completed", { name: key });

      return result;

    } catch (error) {
      lastError = normalizeError(error);

      lastAction = {
        name: key,
        status: "error",
        startedAt: startedTime,
        finishedAt: timestamp(),
        error: lastError
      };

      log("error", "action:failed", {
        name: key,
        error: lastError
      });

      throw error;
    }
  }

  /* 5. REGISTER PAGE */

  function registerPage(name, elementId) {
    const key = String(name || "").trim();
    const id = String(elementId || "").trim();

    if (!key || !id) {
      throw new TypeError("Page name and element ID required.");
    }

    pages.set(key, id);

    log("info", "page:registered", {
      name: key,
      elementId: id
    });

    return () => pages.delete(key);
  }

  /* 6. PAGE NAVIGATION */

  function navigate(name) {
    const key = String(name || "").trim();
    const elementId = pages.get(key);

    if (!elementId || !documentRef) {
      log("warn", "page:not-found", { name: key });
      return false;
    }

    const target = documentRef.getElementById(elementId);

    if (!target) {
      log("warn", "page:element-missing", {
        name: key,
        elementId
      });

      return false;
    }

    target.hidden = false;

    lastPage = {
      name: key,
      time: timestamp()
    };

    log("info", "page:navigated", { name: key });

    return true;
  }

  /* 7. INSPECT ALL UI BUTTONS */

  function inspectUI() {
    if (!documentRef) {
      return {
        available: false,
        reason: "Document unavailable"
      };
    }

    const buttons = [
      ...documentRef.querySelectorAll(
        "button, [role='button'], [data-action], [data-page]"
      )
    ];

    const actionNames = [
      ...new Set(
        buttons
          .map(button => button.dataset?.action)
          .filter(Boolean)
      )
    ];

    const pageNames = [
      ...new Set(
        buttons
          .map(button => button.dataset?.page)
          .filter(Boolean)
      )
    ];

    const unnamedButtons = buttons
      .filter(button =>
        !button.disabled &&
        !button.getAttribute("aria-label") &&
        !(button.textContent || "").trim() &&
        !button.querySelector("svg, img")
      )
      .map(button => ({
        id: button.id || null,
        tag: button.tagName.toLowerCase()
      }));

    return {
      available: true,
      buttonCount: buttons.length,
      actionNames,
      registeredActions: [...actions.keys()],
      pageNames,
      registeredPages: [...pages.keys()],
      unnamedButtons
    };
  }

  /* 8. NETWORK MONITOR */

  function onOnline() {
    online = true;
    log("info", "network:online");
  }

  function onOffline() {
    online = false;
    log("warn", "network:offline");
  }

  /* 9. GLOBAL ERROR MONITOR */

  function onError(event) {
    lastError = normalizeError(
      event?.error || event?.message
    );

    log("error", "javascript:error", lastError);
  }

  function onRejection(event) {
    lastError = normalizeError(event?.reason);

    log("error", "promise:rejection", lastError);
  }

  /* 10. START ENGINE */

  function start() {
    if (started) return getStatus();

    if (eventTarget?.addEventListener) {
      eventTarget.addEventListener("online", onOnline);
      eventTarget.addEventListener("offline", onOffline);
      eventTarget.addEventListener("error", onError);

      eventTarget.addEventListener(
        "unhandledrejection",
        onRejection
      );

      cleanup = [
        () => eventTarget.removeEventListener("online", onOnline),
        () => eventTarget.removeEventListener("offline", onOffline),
        () => eventTarget.removeEventListener("error", onError),
        () => eventTarget.removeEventListener(
          "unhandledrejection",
          onRejection
        )
      ];
    }

    online = navigatorRef?.onLine ?? online;

    started = true;
    startedAt = timestamp();

    log("info", "engine:started", {
      version: VERSION
    });

    return getStatus();
  }

  /* 11. ENGINE STATUS */

  function getStatus() {
    return Object.freeze({
      name: appName,
      version: VERSION,
      started,
      startedAt,
      online,
      lastError,
      lastAction,
      lastPage,
      actionCount: actions.size,
      pageCount: pages.size,
      ui: inspectUI(),
      actionClicks: Object.fromEntries(clickCounts)
    });
  }

  /* 12. READ LOGS */

  function getLogs({ limit = 50, level = null } = {}) {
    const count = Math.max(
      1,
      Math.min(MAX_LOGS, Number(limit) || 50)
    );

    return logs
      .filter(item => !level || item.level === level)
      .slice(-count)
      .map(item => ({ ...item }));
  }

  /* 13. STOP ENGINE */

  function stop() {
    cleanup.forEach(remove => remove());

    cleanup = [];
    started = false;

    log("info", "engine:stopped");

    return true;
  }

  /* 14. PUBLIC API */

  return Object.freeze({
    version: VERSION,
    start,
    stop,
    subscribe,
    registerAction,
    runAction,
    registerPage,
    navigate,
    inspectUI,
    getStatus,
    getLogs
  });
}

export default createAynaGlobalCoreEngine;

/* END — AYNA GLOBAL CORE ENGINE */
