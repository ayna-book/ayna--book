/**
 * AYNA BOOK — MAIN APPLICATION ORCHESTRATOR
 * Version: 2026.2.0
 * 15 Pages + Smart Four-Way Swipe
 */

const AYNA_CONFIG = Object.freeze({
  appName: "AYNA BOOK",
  version: "2026.2.0",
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
    legacyPage: "ayna_active_page_v1",
    appFontScale: "ayna_book_app_font_scale",
    postFontScale: "ayna_book_post_font_scale",
    coldCache: "ayna_book_cold_bundle_cache",
    moduleReport: "ayna_book_module_report",
    swipe: "ayna_book_swipe_enabled"
  }
});

export const aynaApp = {
  config: AYNA_CONFIG,

  state: {
    currentPage: 0,
    appFontScale: 1,
    postFontScale: 1,
    swipeEnabled: true,
    isOnline: navigator.onLine,
    loadedModules: [],
    failedModules: [],
    coldData: null,
    bootedAt: new Date().toISOString()
  },

  bridge: null,

  /* =====================================================
     1. FIREBASE / APPLICATION EVENT BRIDGE
  ===================================================== */

  initBridge() {
    const existing = window.AYNA_FIREBASE_BRIDGE || {};
    const listeners = new Map();

    this.bridge = {
      ...existing,
      ready: true,
      version: AYNA_CONFIG.version,
      app: this,

      on(eventName, handler) {
        if (!listeners.has(eventName)) {
          listeners.set(eventName, new Set());
        }

        listeners.get(eventName).add(handler);

        return () => listeners.get(eventName)?.delete(handler);
      },

      off(eventName, handler) {
        listeners.get(eventName)?.delete(handler);
      },

      emit(eventName, payload = {}) {
        const detail = {
          ...payload,
          timestamp: Date.now()
        };

        document.dispatchEvent(
          new CustomEvent(`ayna:${eventName}`, { detail })
        );

        const handlers = listeners.get(eventName);

        if (handlers) {
          for (const fn of handlers) {
            try {
              fn(detail);
            } catch (error) {
              console.warn("[AYNA Bridge]", error);
            }
          }
        }
      }
    };

    window.AYNA_FIREBASE_BRIDGE = this.bridge;

    // Synchronize the existing index.html navigation state.
    document.addEventListener("ayna:pageChanged", (event) => {
      const page = Number(event.detail?.pageIndex);

      if (
        Number.isInteger(page) &&
        page >= 0 &&
        page < AYNA_CONFIG.totalPages
      ) {
        this.state.currentPage = page;

        try {
          localStorage.setItem(
            AYNA_CONFIG.storageKeys.page,
            String(page)
          );
          localStorage.setItem(
            AYNA_CONFIG.storageKeys.legacyPage,
            String(page)
          );
        } catch {}
      }
    });
  },

  /* =====================================================
     2. PREFERENCES
  ===================================================== */

  loadPreferences() {
    try {
      const savedPage =
        localStorage.getItem(AYNA_CONFIG.storageKeys.page) ??
        localStorage.getItem(AYNA_CONFIG.storageKeys.legacyPage);

      const page = Number(savedPage);

      if (
        Number.isInteger(page) &&
        page >= 0 &&
        page < AYNA_CONFIG.totalPages
      ) {
        this.state.currentPage = page;
      }

      const appScale = Number(
        localStorage.getItem(AYNA_CONFIG.storageKeys.appFontScale)
      );

      if (appScale >= 0.8 && appScale <= 1.5) {
        this.state.appFontScale = appScale;
      }

      const postScale = Number(
        localStorage.getItem(AYNA_CONFIG.storageKeys.postFontScale)
      );

      if (postScale >= 0.8 && postScale <= 1.6) {
        this.state.postFontScale = postScale;
      }

      this.state.swipeEnabled =
        localStorage.getItem(AYNA_CONFIG.storageKeys.swipe) !== "false";

    } catch (error) {
      console.warn("[AYNA Preferences]", error);
    }

    this.applyFontScales();
  },

  applyFontScales() {
    const root = document.documentElement;

    root.style.setProperty(
      "--app-font-scale",
      String(this.state.appFontScale)
    );

    root.style.setProperty(
      "--ayna-app-font-scale",
      String(this.state.appFontScale)
    );

    root.style.setProperty(
      "--post-font-scale",
      String(this.state.postFontScale)
    );

    root.style.setProperty(
      "--ayna-post-font-scale",
      String(this.state.postFontScale)
    );

    try {
      localStorage.setItem(
        AYNA_CONFIG.storageKeys.appFontScale,
        String(this.state.appFontScale)
      );

      localStorage.setItem(
        AYNA_CONFIG.storageKeys.postFontScale,
        String(this.state.postFontScale)
      );
    } catch {}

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
      this.state.appFontScale = Math.min(
        1.4,
        Number((this.state.appFontScale + 0.05).toFixed(2))
      );
      this.applyFontScales();
    });

    bind("appFontDec", () => {
      this.state.appFontScale = Math.max(
        0.85,
        Number((this.state.appFontScale - 0.05).toFixed(2))
      );
      this.applyFontScales();
    });

    bind("appFontReset", () => {
      this.state.appFontScale = 1;
      this.state.postFontScale = 1;
      this.applyFontScales();
    });

    bind("postFontInc", () => {
      this.state.postFontScale = Math.min(
        1.5,
        Number((this.state.postFontScale + 0.1).toFixed(2))
      );
      this.applyFontScales();
    });

    bind("postFontDec", () => {
      this.state.postFontScale = Math.max(
        0.8,
        Number((this.state.postFontScale - 0.1).toFixed(2))
      );
      this.applyFontScales();
    });
  },

  /* =====================================================
     3. 15-PAGE NAVIGATION
  ===================================================== */

  goToPage(pageIndex) {
    const target = Math.max(
      0,
      Math.min(
        AYNA_CONFIG.totalPages - 1,
        Number(pageIndex) || 0
      )
    );

    this.state.currentPage = target;

    try {
      localStorage.setItem(
        AYNA_CONFIG.storageKeys.page,
        String(target)
      );

      localStorage.setItem(
        AYNA_CONFIG.storageKeys.legacyPage,
        String(target)
      );
    } catch {}

    document.querySelectorAll(".app-page").forEach((page) => {
      const index = Number(page.getAttribute("data-page-index"));
      const active = index === target;

      page.classList.toggle("active-page", active);
      page.hidden = !active;
      page.setAttribute("aria-hidden", String(!active));
    });

    const indicator = document.getElementById("pageIndicator");

    if (indicator) {
      indicator.textContent =
        `${String(target + 1).padStart(2, "0")} / ` +
        `${String(AYNA_CONFIG.totalPages).padStart(2, "0")}`;
    }

    document.querySelectorAll(
      ".main-navigation .nav-button, " +
      ".bottom-navigation button"
    ).forEach((button) => {
      const index = Number(button.getAttribute("data-page"));

      button.setAttribute(
        "aria-pressed",
        String(index === target)
      );
    });

    document.querySelectorAll("#menuPanel button").forEach((button) => {
      button.classList.toggle(
        "active-menu-item",
        Number(button.getAttribute("data-page")) === target
      );
    });

    const menu = document.getElementById("menuPanel");
    const menuButton = document.getElementById("menuButton");

    if (menu && menuButton) {
      menu.hidden = true;
      menuButton.setAttribute("aria-expanded", "false");
    }

    this.bridge?.emit("pageChanged", {
      pageIndex: target,
      pageNumber: target + 1,
      totalPages: AYNA_CONFIG.totalPages
    });
  },

  nextPage() {
    this.goToPage(
      (this.state.currentPage + 1) % AYNA_CONFIG.totalPages
    );
  },

  prevPage() {
    this.goToPage(
      (this.state.currentPage - 1 + AYNA_CONFIG.totalPages) %
      AYNA_CONFIG.totalPages
    );
  },

  bindNavigation() {
    const menuButton = document.getElementById("menuButton");
    const menuPanel = document.getElementById("menuPanel");

    if (
      menuButton &&
      menuPanel &&
      !menuButton.dataset.aynaMainMenuBound
    ) {
      menuButton.dataset.aynaMainMenuBound = "true";

      menuButton.addEventListener("click", (event) => {
        event.stopPropagation();

        const open =
          menuButton.getAttribute("aria-expanded") === "true";

        menuButton.setAttribute("aria-expanded", String(!open));
        menuPanel.hidden = open;
      });

      document.addEventListener("click", (event) => {
        if (
          !menuPanel.hidden &&
          !menuPanel.contains(event.target) &&
          !menuButton.contains(event.target)
        ) {
          menuPanel.hidden = true;
          menuButton.setAttribute("aria-expanded", "false");
        }
      });
    }

    document.querySelectorAll("[data-page]").forEach((element) => {
      if (element.dataset.aynaMainNavBound) return;

      element.dataset.aynaMainNavBound = "true";

      element.addEventListener("click", () => {
        this.goToPage(
          Number(element.getAttribute("data-page"))
        );
      });
    });

    const prev = document.getElementById("previousPage");

    if (prev && !prev.dataset.aynaMainPrevBound) {
      prev.dataset.aynaMainPrevBound = "true";
      prev.addEventListener("click", () => this.prevPage());
    }

    const next = document.getElementById("nextPage");

    if (next && !next.dataset.aynaMainNextBound) {
      next.dataset.aynaMainNextBound = "true";
      next.addEventListener("click", () => this.nextPage());
    }

    if (!document.body.dataset.aynaMainKeysBound) {
      document.body.dataset.aynaMainKeysBound = "true";

      document.addEventListener("keydown", (event) => {
        if (event.altKey && event.key === "ArrowRight") {
          event.preventDefault();
          this.nextPage();
        } else if (event.altKey && event.key === "ArrowLeft") {
          event.preventDefault();
          this.prevPage();
        } else if (
          event.key === "Escape" &&
          menuPanel &&
          !menuPanel.hidden
        ) {
          menuPanel.hidden = true;
          menuButton?.setAttribute("aria-expanded", "false");
        }
      });
    }

    this.goToPage(this.state.currentPage);
  },

  /* =====================================================
     4. SMART FOUR-WAY SWIPE
  ===================================================== */

  setupSmartSwipe() {
    const viewport = document.getElementById("pageViewport");

    if (!viewport || viewport.dataset.aynaSwipeBound) return;

    viewport.dataset.aynaSwipeBound = "true";

    const threshold = 65;
    const maxDuration = 700;

    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let tracking = false;

    const excluded = (target) => {
      return Boolean(
        target.closest(
          "button, a, input, textarea, select, label, " +
          "video, audio, [contenteditable='true'], " +
          ".media-upload-item"
        )
      );
    };

    viewport.addEventListener("touchstart", (event) => {
      if (
        !this.state.swipeEnabled ||
        event.touches.length !== 1 ||
        excluded(event.target)
      ) {
        tracking = false;
        return;
      }

      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      startTime = Date.now();
      tracking = true;
    }, { passive: true });

    viewport.addEventListener("touchend", (event) => {
      if (!tracking || !this.state.swipeEnabled) {
        tracking = false;
        return;
      }

      tracking = false;

      if (!event.changedTouches.length) return;

      const endX = event.changedTouches[0].clientX;
      const endY = event.changedTouches[0].clientY;

      const dx = endX - startX;
      const dy = endY - startY;

      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (Date.now() - startTime > maxDuration) return;

      if (Math.max(absX, absY) < threshold) return;

      // Left / Right navigation
      if (absX > absY * 1.25) {
        if (dx < 0) {
          this.nextPage();
        } else {
          this.prevPage();
        }

        return;
      }

      // Up / Down navigation only at scroll boundaries
      if (absY > absX * 1.5) {
        const atTop = window.scrollY <= 2;

        const atBottom =
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 2;

        if (dy < 0 && atBottom) {
          this.nextPage();
        } else if (dy > 0 && atTop) {
          this.prevPage();
        }
      }
    }, { passive: true });

    viewport.addEventListener("touchcancel", () => {
      tracking = false;
    }, { passive: true });

    this.updateSwipeControl();
  },

  updateSwipeControl() {
    const panel = document.getElementById("profilePanel");

    if (!panel) return;

    let button = document.getElementById("aynaSwipeToggle");

    if (!button) {
      button = document.createElement("button");

      button.type = "button";
      button.id = "aynaSwipeToggle";
      button.className = "gold-button";
      button.style.gridColumn = "1 / -1";
      button.style.width = "100%";

      panel.appendChild(button);
    }

    button.textContent = this.state.swipeEnabled
      ? "👆 Smart Swipe: ON — বন্ধ করতে চাপ দিন"
      : "👆 Smart Swipe: OFF — চালু করতে চাপ দিন";

    button.setAttribute(
      "aria-pressed",
      String(this.state.swipeEnabled)
    );

    if (!button.dataset.aynaSwipeToggleBound) {
      button.dataset.aynaSwipeToggleBound = "true";

      button.addEventListener("click", () => {
        this.state.swipeEnabled = !this.state.swipeEnabled;

        try {
          localStorage.setItem(
            AYNA_CONFIG.storageKeys.swipe,
            String(this.state.swipeEnabled)
          );
        } catch (error) {
          console.warn("[AYNA Swipe]", error);
        }

        this.updateSwipeControl();

        this.bridge?.emit("swipeSettingChanged", {
          enabled: this.state.swipeEnabled
        });
      });
    }
  },

  /* =====================================================
     5. DYNAMIC MODULE LOADER
  ===================================================== */

  async loadModuleSafely(modulePath) {
    try {
      const module = await import(modulePath);

      this.state.loadedModules.push(modulePath);

      if (typeof module?.init === "function") {
        await module.init(this);
      }

      this.bridge?.emit("moduleLoaded", { modulePath });

      return module;

    } catch (error) {
      this.state.failedModules.push({
        modulePath,
        reason: error?.message || "Module unavailable"
      });

      console.warn("[AYNA Module]", modulePath, error);

      return null;
    }
  },

  async loadProjectModules() {
    await this.loadModuleSafely("./post-upload.js");

    await Promise.allSettled(
      AYNA_CONFIG.optionalModules
        .filter((module) => module !== "./post-upload.js")
        .map((module) => this.loadModuleSafely(module))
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
    } catch {}

    this.bridge?.emit("modulesReady", {
      loaded: this.state.loadedModules,
      failed: this.state.failedModules
    });
  },

  /* =====================================================
     6. COLD JSON FALLBACK & SYNC
  ===================================================== */

  async loadColdFallbackData() {
    const merged = {
      sourcesLoaded: [],
      loadedAt: new Date().toISOString()
    };

    for (const file of AYNA_CONFIG.coldFiles) {
      try {
        const response = await fetch(file, {
          cache: "no-store"
        });

        if (!response.ok) continue;

        const json = await response.json();

        const key = file.replace(/^\.\/|\.json$/g, "");

        merged[key] = json;
        merged.sourcesLoaded.push(file);

      } catch {
        // Optional fallback file
      }
    }

    if (merged.sourcesLoaded.length) {
      this.state.coldData = merged;

      try {
        localStorage.setItem(
          AYNA_CONFIG.storageKeys.coldCache,
          JSON.stringify(merged)
        );
      } catch {}
    } else {
      try {
        const cached = localStorage.getItem(
          AYNA_CONFIG.storageKeys.coldCache
        );

        this.state.coldData = cached ? JSON.parse(cached) : null;

      } catch {
        this.state.coldData = null;
      }
    }

    this.bridge?.emit("coldDataSynced", {
      coldData: this.state.coldData
    });

    return this.state.coldData;
  },

  /* =====================================================
     7. NETWORK, CLOCK & QUICK SYNC
  ===================================================== */

  bindConnectivityAndClock() {
    const updateStatus = () => {
      this.state.isOnline = navigator.onLine;

      const element = document.getElementById("networkStatusText");

      if (element) {
        element.textContent = this.state.isOnline
          ? "Online • Cold Sync Ready"
          : "Offline • Cold JSON Fallback";
      }

      this.bridge?.emit("connectivityChanged", {
        online: this.state.isOnline
      });
    };

    updateStatus();

    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);

    const syncButton = document.getElementById("btnQuickSync");

    if (syncButton && !syncButton.dataset.aynaSyncBound) {
      syncButton.dataset.aynaSyncBound = "true";

      syncButton.addEventListener("click", async () => {
        const status = document.getElementById("uploadStatus");

        if (status) {
          status.textContent = "🔄 সিঙ্ক চলছে...";
        }

        await this.loadColdFallbackData();

        if (status) {
          const count =
            this.state.coldData?.sourcesLoaded?.length || 0;

          status.textContent =
            `✓ সিঙ্ক সম্পন্ন (${count} Cold JSON সোর্স)।`;
        }
      });
    }

    const clock = document.getElementById("clockHeaderPill");

    if (clock) {
      const renderClock = () => {
        clock.textContent =
          "🕒 " + new Date().toLocaleTimeString("bn-BD");
      };

      renderClock();
      setInterval(renderClock, 1000);
    }
  },

  /* =====================================================
     8. GLOBAL ERROR HANDLING
  ===================================================== */

  bindGlobalErrorGuards() {
    if (window.aynaGlobalErrorBound) return;

    window.aynaGlobalErrorBound = true;

    window.addEventListener("error", (event) => {
      console.warn(
        "[AYNA BOOK Global Error]",
        event.message || event.error
      );
    });

    window.addEventListener("unhandledrejection", (event) => {
      console.warn(
        "[AYNA BOOK Promise Error]",
        event.reason
      );
    });
  },

  /* =====================================================
     9. APPLICATION STARTUP
  ===================================================== */

  async start() {
    if (this.state.started) return;

    this.state.started = true;

    this.bindGlobalErrorGuards();
    this.initBridge();
    this.loadPreferences();

    this.bindNavigation();
    this.bindFontControls();
    this.bindConnectivityAndClock();

    this.setupSmartSwipe();
    this.updateSwipeControl();

    await this.loadColdFallbackData();
    await this.loadProjectModules();

    this.bridge?.emit("appReady", {
      version: AYNA_CONFIG.version,
      page: this.state.currentPage,
      loadedModules: this.state.loadedModules
    });
  }
};

/* =====================================================
   GLOBAL APPLICATION REFERENCE
===================================================== */

window.aynaApp = aynaApp;

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    () => aynaApp.start(),
    { once: true }
  );
} else {
  aynaApp.start();
}

export default aynaApp;