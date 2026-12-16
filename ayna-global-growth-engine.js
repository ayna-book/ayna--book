
/* =========================================================
   AYNA BOOK — GLOBAL GROWTH ENGINE
   Version: 1.0.0
   Platform: Browser / ES Modules
   Purpose:
   - Global User Growth
   - Referral Tracking
   - Localization
   - Growth Analytics
   - Performance Monitoring
   - Privacy-aware Events
   - Feature Flags
========================================================= */

const VERSION = "1.0.0";

export function createAynaGlobalGrowthEngine(config = {}) {

  const settings = {
    appName: "AYNA BOOK",
    referralPrefix: "AYNA",
    referralStorageKey: "ayna_referral_code",
    languageStorageKey: "ayna_language",
    maxEvents: 500,
    defaultLanguage: "en",
    supportedLanguages: [
      "en", "bn", "ar", "hi", "fr",
      "es", "pt", "id", "tr", "ur"
    ],
    ...config
  };

  const events = [];
  const features = new Map();
  const listeners = new Map();
  const referralStats = new Map();

  let started = false;
  let destroyed = false;

  const metrics = {
    sessions: 0,
    pageViews: 0,
    registrations: 0,
    referrals: 0,
    shares: 0,
    errors: 0,
    startedAt: null,
    lastEventAt: null
  };

  /* ---------- SAFE STORAGE ---------- */

  function storageGet(key) {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      globalThis.localStorage?.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  function storageRemove(key) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // Storage may be unavailable.
    }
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

    return () => {
      listeners.get(eventName)?.delete(callback);
    };
  }

  function emit(eventName, payload = {}) {
    for (const callback of listeners.get(eventName) || []) {
      try {
        callback(payload);
      } catch (error) {
        console.error("[AYNA Growth]", error);
      }
    }
  }

  /* ---------- ANALYTICS ---------- */

  function track(eventName, data = {}) {
    if (destroyed) return false;

    const allowedName =
      /^[a-zA-Z0-9_-]{1,80}$/.test(eventName);

    if (!allowedName) {
      throw new Error("Invalid analytics event name");
    }

    const event = {
      name: eventName,
      timestamp: new Date().toISOString(),
      data
    };

    events.push(event);

    if (events.length > settings.maxEvents) {
      events.shift();
    }

    metrics.lastEventAt = event.timestamp;

    if (eventName === "page_view") metrics.pageViews++;
    if (eventName === "registration") metrics.registrations++;
    if (eventName === "referral") metrics.referrals++;
    if (eventName === "share") metrics.shares++;
    if (eventName === "error") metrics.errors++;

    emit("analytics:event", event);

    return true;
  }

  function getAnalytics() {
    return {
      ...metrics,
      eventCount: events.length,
      version: VERSION
    };
  }

  function getEvents(limit = 50) {
    const count = Math.max(0, Math.min(
      Number(limit) || 0,
      settings.maxEvents
    ));

    return events.slice(-count);
  }

  /* ---------- REFERRAL ENGINE ---------- */

  function createReferralCode(userId) {
    if (
      typeof userId !== "string" ||
      userId.length < 3 ||
      userId.length > 128
    ) {
      throw new Error("Valid user ID required");
    }

    // Deterministic display code, not an authentication token.
    let hash = 0;

    for (let i = 0; i < userId.length; i++) {
      hash = ((hash << 5) - hash + userId.charCodeAt(i)) | 0;
    }

    const code = settings.referralPrefix + "-" +
      Math.abs(hash).toString(36).toUpperCase();

    return code;
  }

  function captureReferral(code) {
    if (typeof code !== "string") return false;

    const normalized = code.trim().toUpperCase();

    if (!/^[A-Z0-9-]{4,64}$/.test(normalized)) {
      return false;
    }

    const saved = storageSet(
      settings.referralStorageKey,
      normalized
    );

    if (saved) {
      track("referral", { code: normalized });
      emit("referral:captured", { code: normalized });
    }

    return saved;
  }

  function getReferralCode() {
    return storageGet(settings.referralStorageKey);
  }

  function clearReferral() {
    storageRemove(settings.referralStorageKey);
  }

  function recordReferralConversion(code) {
    if (!code || typeof code !== "string") return false;

    const normalized = code.trim().toUpperCase();

    if (!/^[A-Z0-9-]{4,64}$/.test(normalized)) {
      return false;
    }

    const current = referralStats.get(normalized) || 0;
    referralStats.set(normalized, current + 1);

    track("referral_conversion", {
      code: normalized
    });

    emit("referral:converted", {
      code: normalized,
      conversions: current + 1
    });

    return true;
  }

  function getReferralStats() {
    return Object.fromEntries(referralStats);
  }

  /* ---------- LANGUAGE ENGINE ---------- */

  function normalizeLanguage(language) {
    const code = String(language || "")
      .toLowerCase()
      .split("-")[0];

    return settings.supportedLanguages.includes(code)
      ? code
      : settings.defaultLanguage;
  }

  function setLanguage(language) {
    const selected = normalizeLanguage(language);

    storageSet(settings.languageStorageKey, selected);

    if (typeof document !== "undefined") {
      document.documentElement.lang = selected;
    }

    track("language_changed", {
      language: selected
    });

    emit("language:changed", {
      language: selected
    });

    return selected;
  }

  function getLanguage() {
    const saved = storageGet(settings.languageStorageKey);

    if (saved) return normalizeLanguage(saved);

    const browserLanguage =
      typeof navigator !== "undefined"
        ? navigator.language
        : settings.defaultLanguage;

    return normalizeLanguage(browserLanguage);
  }

  /* ---------- FEATURE FLAGS ---------- */

  function setFeature(name, enabled) {
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(name)) {
      throw new Error("Invalid feature name");
    }

    features.set(name, Boolean(enabled));

    emit("feature:changed", {
      name,
      enabled: Boolean(enabled)
    });

    return Boolean(enabled);
  }

  function isFeatureEnabled(name) {
    return features.get(name) === true;
  }

  function getFeatures() {
    return Object.fromEntries(features);
  }

  /* ---------- PERFORMANCE ---------- */

  function getPerformance() {
    if (typeof performance === "undefined") {
      return {
        supported: false
      };
    }

    const navigation =
      performance.getEntriesByType?.("navigation")?.[0];

    return {
      supported: true,
      pageLoadTime: navigation
        ? Math.round(navigation.loadEventEnd)
        : null,
      domContentLoaded: navigation
        ? Math.round(navigation.domContentLoadedEventEnd)
        : null,
      memory: performance.memory
        ? {
            usedJSHeapSize:
              performance.memory.usedJSHeapSize,
            totalJSHeapSize:
              performance.memory.totalJSHeapSize
          }
        : null,
      online: typeof navigator !== "undefined"
        ? navigator.onLine
        : null
    };
  }

  /* ---------- GLOBAL SHARE ---------- */

  async function share(content = {}) {
    const title = String(content.title || settings.appName);
    const text = String(content.text || "");
    const url = String(
      content.url ||
      (typeof location !== "undefined" ? location.href : "")
    );

    if (typeof navigator !== "undefined" &&
        typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });

        track("share", { method: "native" });

        return {
          ok: true,
          method: "native"
        };
      } catch (error) {
        if (error.name === "AbortError") {
          return {
            ok: false,
            cancelled: true
          };
        }
      }
    }

    try {
      if (typeof navigator !== "undefined" &&
          navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);

        track("share", { method: "clipboard" });

        return {
          ok: true,
          method: "clipboard"
        };
      }
    } catch {
      // Clipboard may be blocked by browser permissions.
    }

    return {
      ok: false,
      error: "Sharing is not supported"
    };
  }

  /* ---------- SESSION ---------- */

  function start() {
    if (destroyed) {
      throw new Error("Growth Engine has been destroyed");
    }

    if (started) return getStatus();

    started = true;
    metrics.sessions++;
    metrics.startedAt = new Date().toISOString();

    track("session_started", {
      language: getLanguage()
    });

    emit("engine:started", getStatus());

    return getStatus();
  }

  function stop() {
    if (!started) return;

    started = false;

    track("session_stopped");

    emit("engine:stopped", getStatus());
  }

  /* ---------- STATUS ---------- */

  function getStatus() {
    return {
      appName: settings.appName,
      version: VERSION,
      started,
      destroyed,
      language: getLanguage(),
      analytics: getAnalytics(),
      performance: getPerformance(),
      referral: getReferralCode()
    };
  }

  /* ---------- DESTROY ---------- */

  function destroy() {
    stop();

    listeners.clear();
    events.length = 0;
    features.clear();
    referralStats.clear();

    destroyed = true;
  }

  return Object.freeze({
    version: VERSION,
    start,
    stop,
    destroy,

    on,
    track,
    getAnalytics,
    getEvents,

    createReferralCode,
    captureReferral,
    getReferralCode,
    clearReferral,
    recordReferralConversion,
    getReferralStats,

    setLanguage,
    getLanguage,

    setFeature,
    isFeatureEnabled,
    getFeatures,

    getPerformance,
    share,
    getStatus
  });
}

export default createAynaGlobalGrowthEngine;
