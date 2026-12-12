/**
 * ============================================================================
 * AYNA BOOK — MAIN APPLICATION ORCHESTRATOR (main.js)
 * Global Social Media Super App • ES Module Entry Point
 * Theme & Architecture: Pure Black (#000000), White (#FFFFFF), Gold (#D4AF37)
 * ============================================================================
 */

const AYNA_CONFIG = Object.freeze({
  appName: "AYNA BOOK",
  version: "2026.1.0",
  totalPages: 15,
  defaultPage: 0,
  coldFiles: [
    "./ayna_unified_cold.json",
    "./ayna-cold-bundle.json",
    "./ayna-cold-backup.json",
    "./ayna-150-alerts-cold.json",
    "./ayna-desktop-ai-cold.json",
    "./ayna_mobile_ai_cold.json"
  ],
  optionalModules: [
    "./post-upload.js",
    "./firebase-init.js",
    "./ayna-indexeddb-cache.js",
    "./realtime-sync-bus.js",
    "./ayna-ai-client.js",
    "./ai-command-orchestrator.js",
    "./ayna-smart-search.js",
    "./ayna-safety-moderation.js",
    "./ayna-geo-prayer.js",
    "./gps-ai-module.js",
    "./speed-booster-engine.js",
    "./translator.js",
    "./update.js"
  ],
  storageKeys: {
    page: "ayna_book_active_page",
    appFontScale: "ayna_book_app_font_scale",
    postFontScale: "ayna_book_post_font_scale",
    coldCache: "ayna_book_cold_bundle_cache",
    moduleReport: "ayna_book_module_report"
  }
});

/**
 * Shared Application State & Event Bridge
 */
export const aynaApp = {
  config: AYNA_CONFIG,
  state: {
    currentPage: 0,
    appFontScale: 1,
    postFontScale: 1,
    isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
    loadedModules: [],
    failedModules: [],
    coldData: null,
    bootedAt: new Date().toISOString()
  },

  bridge: null,

  initBridge() {
    const existing = window.AYNA_FIREBASE_BRIDGE || {};
    const listeners = new Map();

    this.bridge = {
      ...existing,
      ready: true,
      version: AYNA_CONFIG.version,
      app: this,
      on(eventName, handler) {
        if (!listeners.has(eventName)) listeners.set(eventName, new Set());
        listeners.get(eventName).add(handler);
        return () => listeners.get(eventName)?.delete(handler);
      },
      off(eventName, handler) {
        listeners.get(eventName)?.delete(handler);
      },
      emit(eventName, payload = {}) {
        const detail = { ...payload, timestamp: Date.now() };
        document.dispatchEvent(new CustomEvent(`ayna:${eventName}`, { detail }));
        const set = listeners.get(eventName);
        if (set) {
          for (const fn of set) {
            try {
              fn(detail);
            } catch (err) {
              console.warn(`[AYNA Bridge] Listener error on "${eventName}":`, err);
            }
          }
        }
      }
    };

    window.AYNA_FIREBASE_BRIDGE = this.bridge;
  },

  /* -------------------------------------------------------------------------
     1. PERSISTENCE & FONT SCALING
     ------------------------------------------------------------------------- */
  loadPreferences() {
    try {
      const savedPage = Number(localStorage.getItem(AYNA_CONFIG.storageKeys.page));
      if (!Number.isNaN(savedPage) && savedPage >= 0 && savedPage < AYNA_CONFIG.totalPages) {
        this.state.currentPage = savedPage;
      }

      const savedAppScale = Number(localStorage.getItem(AYNA_CONFIG.storageKeys.appFontScale));
      if (!Number.isNaN(savedAppScale) && savedAppScale >= 0.8 && savedAppScale <= 1.5) {
        this.state.appFontScale = savedAppScale;
      }

      const savedPostScale = Number(localStorage.getItem(AYNA_CONFIG.storageKeys.postFontScale));
      if (!Number.isNaN(savedPostScale) && savedPostScale >= 0.8 && savedPostScale <= 1.6) {
        this.state.postFontScale = savedPostScale;
      }
    } catch (err) {
      console.warn("[AYNA main.js] Preference load fallback:", err);
    }

    this.applyFontScales();
  },

  applyFontScales() {
    const root = document.documentElement;
    root.style.setProperty("--app-font-scale", String(this.state.appFontScale));
    root.style.setProperty("--ayna-app-font-scale", String(this.state.appFontScale));
    root.style.setProperty("--post-font-scale", String(this.state.postFontScale));
    root.style.setProperty("--ayna-post-font-scale", String(this.state.postFontScale));

    try {
      localStorage.setItem(AYNA_CONFIG.storageKeys.appFontScale, String(this.state.appFontScale));
      localStorage.setItem(AYNA_CONFIG.storageKeys.postFontScale, String(this.state.postFontScale));
    } catch {
      // Ignore storage quota errors
    }

    this.bridge?.emit("fontScaleUpdated", {
      appFontScale: this.state.appFontScale,
      postFontScale: this.state.postFontScale
    });
  },

  bindFontControls() {
    const bind = (id, fn) => {
      const el = document.getElementById(id);
      if (el && !el.dataset.aynaMainBound) {
        el.dataset.aynaMainBound = "true";
        el.addEventListener("click", fn);
      }
    };

    bind("appFontInc", () => {
      this.state.appFontScale = Math.min(1.4, Number((this.state.appFontScale + 0.05).toFixed(2)));
      this.applyFontScales();
    });

    bind("appFontDec", () => {
      this.state.appFontScale = Math.max(0.85, Number((this.state.appFontScale - 0.05).toFixed(2)));
      this.applyFontScales();
    });

    bind("appFontReset", () => {
      this.state.appFontScale = 1;
      this.state.postFontScale = 1;
      this.applyFontScales();
    });

    bind("postFontInc", () => {
      this.state.postFontScale = Math.min(1.5, Number((this.state.postFontScale + 0.1).toFixed(2)));
      this.applyFontScales();
    });

    bind("postFontDec", () => {
      this.state.postFontScale = Math.max(0.8, Number((this.state.postFontScale - 0.1).toFixed(2)));
      this.applyFontScales();
    });
  },

  /* -------------------------------------------------------------------------
     2. 15-PAGE NAVIGATION CONTROLLER
     ------------------------------------------------------------------------- */
  goToPage(pageIndex) {
    const maxIdx = AYNA_CONFIG.totalPages - 1;
    const target = Math.max(0, Math.min(maxIdx, Number(pageIndex) || 0));
    this.state.currentPage = target;

    try {
      localStorage.setItem(AYNA_CONFIG.storageKeys.page, String(target));
    } catch {
      // Ignore storage error
    }

    const pages = document.querySelectorAll(".app-page");
    pages.forEach((section) => {
      const idx = Number(section.getAttribute("data-page-index"));
      const isCurrent = idx === target;
      section.classList.toggle("active-page", isCurrent);
      section.hidden = !isCurrent;
      section.setAttribute("aria-hidden", String(!isCurrent));
    });

    const indicator = document.getElementById("pageIndicator");
    if (indicator) {
      const currentFormatted = String(target + 1).padStart(2, "0");
      const totalFormatted = String(AYNA_CONFIG.totalPages).padStart(2, "0");
      indicator.textContent = `${currentFormatted} / ${totalFormatted}`;
    }

    document.querySelectorAll(".main-navigation .nav-button, .bottom-navigation button").forEach((btn) => {
      const btnPage = Number(btn.getAttribute("data-page"));
      btn.setAttribute("aria-pressed", String(btnPage === target));
    });

    document.querySelectorAll("#menuPanel button").forEach((btn) => {
      btn.classList.toggle("active-menu-item", Number(btn.getAttribute("data-page")) === target);
    });

    // Close slide/grid menu panel cleanly
    const menuPanel = document.getElementById("menuPanel");
    const menuButton = document.getElementById("menuButton");
    if (menuPanel && menuButton) {
      menuPanel.hidden = true;
      menuButton.setAttribute("aria-expanded", "false");
    }

    this.bridge?.emit("pageChanged", {
      pageIndex: target,
      pageNumber: target + 1,
      totalPages: AYNA_CONFIG.totalPages
    });
  },

  nextPage() {
    this.goToPage((this.state.currentPage + 1) % AYNA_CONFIG.totalPages);
  },

  prevPage() {
    this.goToPage((this.state.currentPage - 1 + AYNA_CONFIG.totalPages) % AYNA_CONFIG.totalPages);
  },

  bindNavigation() {
    const menuButton = document.getElementById("menuButton");
    const menuPanel = document.getElementById("menuPanel");

    if (menuButton && menuPanel && !menuButton.dataset.aynaMainMenuBound) {
      menuButton.dataset.aynaMainMenuBound = "true";
      menuButton.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const isOpen = menuButton.getAttribute("aria-expanded") === "true";
        menuButton.setAttribute("aria-expanded", String(!isOpen));
        menuPanel.hidden = isOpen;
      });

      document.addEventListener("click", (ev) => {
        if (!menuPanel.hidden && !menuPanel.contains(ev.target) && !menuButton.contains(ev.target)) {
          menuPanel.hidden = true;
          menuButton.setAttribute("aria-expanded", "false");
        }
      });
    }

    document.querySelectorAll("[data-page]").forEach((el) => {
      if (!el.dataset.aynaMainNavBound) {
        el.dataset.aynaMainNavBound = "true";
        el.addEventListener("click", () => {
          const p = Number(el.getAttribute("data-page"));
          this.goToPage(p);
        });
      }
    });

    const prevBtn = document.getElementById("previousPage");
    if (prevBtn && !prevBtn.dataset.aynaMainPrevBound) {
      prevBtn.dataset.aynaMainPrevBound = "true";
      prevBtn.addEventListener("click", () => this.prevPage());
    }

    const nextBtn = document.getElementById("nextPage");
    if (nextBtn && !nextBtn.dataset.aynaMainNextBound) {
      nextBtn.dataset.aynaMainNextBound = "true";
      nextBtn.addEventListener("click", () => this.nextPage());
    }

    // Alt + Left / Alt + Right page switching
    if (!document.body.dataset.aynaMainKeysBound) {
      document.body.dataset.aynaMainKeysBound = "true";
      document.addEventListener("keydown", (e) => {
        if (e.altKey && e.key === "ArrowRight") {
          e.preventDefault();
          this.nextPage();
        } else if (e.altKey && e.key === "ArrowLeft") {
          e.preventDefault();
          this.prevPage();
        } else if (e.key === "Escape" && menuPanel && !menuPanel.hidden) {
          menuPanel.hidden = true;
          menuButton?.setAttribute("aria-expanded", "false");
        }
      });
    }

    this.goToPage(this.state.currentPage);
  },

  /* -------------------------------------------------------------------------
     3. DYNAMIC MODULE LOADER (./post-upload.js & PROJECT MODULES)
     ------------------------------------------------------------------------- */
  async loadModuleSafely(modulePath) {
    try {
      const mod = await import(modulePath);
      this.state.loadedModules.push(modulePath);
      if (mod && typeof mod.init === "function") {
        await mod.init(this);
      }
      this.bridge?.emit("moduleLoaded", { modulePath });
      return mod;
    } catch (err) {
      this.state.failedModules.push({
        modulePath,
        reason: err?.message || "Not available in current build"
      });
      return null;
    }
  },

  async loadProjectModules() {
    // Prioritize ./post-upload.js first as specified by project architecture
    await this.loadModuleSafely("./post-upload.js");

    // Load remaining optional modules concurrently without blocking UI
    await Promise.allSettled(
      AYNA_CONFIG.optionalModules
        .filter((m) => m !== "./post-upload.js")
        .map((m) => this.loadModuleSafely(m))
    );

    try {
      localStorage.setItem(
        AYNA_CONFIG.storageKeys.moduleReport,
        JSON.stringify({
          loaded: this.state.loadedModules,
          failedCount: this.state.failedModules.length,
          checkedAt: new Date().toISOString()
        })
      );
    } catch {
      // Ignore storage error
    }

    this.bridge?.emit("modulesReady", {
      loaded: this.state.loadedModules,
      failed: this.state.failedModules
    });
  },

  /* -------------------------------------------------------------------------
     4. COLD JSON FALLBACK & SYNC ENGINE
     ------------------------------------------------------------------------- */
  async loadColdFallbackData() {
    const merged = {
      sourcesLoaded: [],
      loadedAt: new Date().toISOString()
    };

    for (const file of AYNA_CONFIG.coldFiles) {
      try {
        const res = await fetch(file, { cache: "no-store" });
        if (!res.ok) continue;
        const json = await res.json();
        const key = file.replace(/^\.\/|\.json$/g, "");
        merged[key] = json;
        merged.sourcesLoaded.push(file);
      } catch {
        // Cold JSON file optional if not yet created in repo
      }
    }

    if (merged.sourcesLoaded.length > 0) {
      this.state.coldData = merged;
      try {
        localStorage.setItem(AYNA_CONFIG.storageKeys.coldCache, JSON.stringify(merged));
      } catch {
        // Ignore storage quota issues
      }
    } else {
      try {
        const cached = localStorage.getItem(AYNA_CONFIG.storageKeys.coldCache);
        if (cached) this.state.coldData = JSON.parse(cached);
      } catch {
        this.state.coldData = null;
      }
    }

    this.bridge?.emit("coldDataSynced", { coldData: this.state.coldData });
    return this.state.coldData;
  },

  /* -------------------------------------------------------------------------
     5. CONNECTIVITY, CLOCK & GLOBAL ERROR GUARDS
     ------------------------------------------------------------------------- */
  bindConnectivityAndClock() {
    const updateStatus = () => {
      this.state.isOnline = navigator.onLine;
      const textEl = document.getElementById("networkStatusText");
      if (textEl) {
        textEl.textContent = this.state.isOnline
          ? "Online • Cold Sync Ready"
          : "Offline • Cold JSON Fallback";
      }
      this.bridge?.emit("connectivityChanged", { online: this.state.isOnline });
    };

    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);

    const quickSyncBtn = document.getElementById("btnQuickSync");
    if (quickSyncBtn && !quickSyncBtn.dataset.aynaSyncBound) {
      quickSyncBtn.dataset.aynaSyncBound = "true";
      quickSyncBtn.addEventListener("click", async () => {
        const statusEl = document.getElementById("uploadStatus");
        if (statusEl) statusEl.textContent = "🔄 Cold JSON ও মডিউল সিঙ্ক চলছে...";
        await this.loadColdFallbackData();
        if (statusEl) {
          const count = this.state.coldData?.sourcesLoaded?.length || 0;
          statusEl.textContent = `✓ সিঙ্ক সম্পন্ন (${count} Cold JSON সোর্স যাচাইকৃত)।`;
        }
      });
    }

    const clockEl = document.getElementById("clockHeaderPill");
    if (clockEl) {
      const renderClock = () => {
        clockEl.textContent = "🕒 " + new Date().toLocaleTimeString("bn-BD");
      };
      renderClock();
      setInterval(renderClock, 1000);
    }
  },

  bindGlobalErrorGuards() {
    window.addEventListener("error", (event) => {
      console.warn("[AYNA BOOK Global Error]:", event.message || event.error);
    });

    window.addEventListener("unhandledrejection", (event) => {
      console.warn("[AYNA BOOK Unhandled Promise]:", event.reason);
    });
  },

  /* -------------------------------------------------------------------------
     6. BOOTSTRAP LIFECYCLE
     ------------------------------------------------------------------------- */
  async start() {
    this.bindGlobalErrorGuards();
    this.initBridge();
    this.loadPreferences();
    this.bindNavigation();
    this.bindFontControls();
    this.bindConnectivityAndClock();

    await this.loadColdFallbackData();
    await this.loadProjectModules();

    this.bridge?.emit("appReady", {
      version: AYNA_CONFIG.version,
      page: this.state.currentPage,
      loadedModules: this.state.loadedModules
    });
  }
};

// Expose global reference for debugging and external scripts
window.aynaApp = aynaApp;

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => aynaApp.start(), { once: true });
} else {
  aynaApp.start();
}

export default aynaApp;