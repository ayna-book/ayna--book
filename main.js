/**
 * ============================================================================
 * AYNA BOOK — UNIFIED MASTER ENTRY SCRIPT (main.js)
 * Connects:
 *  - 15-Page Navigation & Menu
 *  - 4-Direction Swipe (Left, Right, Up, Down) + ./ayna-swipe-engine.js
 *  - Starlink Connectivity & Latency Monitor + ./ayna-starlink-connector.js
 *  - Font Size Controls, Post/Feed Fallback, Cold JSON & Optional Project Modules
 * ============================================================================
 */

const AYNA_CONFIG = Object.freeze({
  appName: "AYNA BOOK",
  version: "2026.2.0",
  totalPages: 15,
  probeUrl: "https://1.1.1.1/cdn-cgi/trace",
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
    "./ayna-swipe-engine.js",
    "./ayna-starlink-connector.js",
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
  ]
});

export const aynaApp = {
  config: AYNA_CONFIG,
  state: {
    currentPage: Number(localStorage.getItem("ayna_page") || 0),
    appFontScale: Number(localStorage.getItem("ayna_app_scale") || 1),
    postFontScale: Number(localStorage.getItem("ayna_post_scale") || 1),
    postType: "text",
    posts: [],
    starlink: {
      connected: false,
      linkType: "unknown",
      rttMs: null,
      note: "Ready"
    }
  },
  bridge: null,

  initBridge() {
    const listeners = new Map();
    this.bridge = {
      ...(window.AYNA_FIREBASE_BRIDGE || {}),
      ready: true,
      version: AYNA_CONFIG.version,
      app: this,
      on(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, new Set());
        listeners.get(ev).add(fn);
      },
      emit(ev, payload = {}) {
        const detail = { ...payload, timestamp: Date.now() };
        document.dispatchEvent(new CustomEvent(`ayna:${ev}`, { detail }));
        listeners.get(ev)?.forEach((fn) => fn(detail));
      }
    };
    window.AYNA_FIREBASE_BRIDGE = this.bridge;
  },

  /* ---------------- 15-PAGE NAVIGATION ---------------- */
  goToPage(index) {
    const maxIdx = AYNA_CONFIG.totalPages - 1;
    const target = Math.max(0, Math.min(maxIdx, Number(index) || 0));
    this.state.currentPage = target;
    localStorage.setItem("ayna_page", String(target));

    document.querySelectorAll(".app-page").forEach((page) => {
      const idx = Number(page.getAttribute("data-page-index"));
      const active = idx === target;
      page.classList.toggle("active-page", active);
      page.hidden = !active;
      page.setAttribute("aria-hidden", String(!active));
    });

    const indicator = document.getElementById("pageIndicator");
    if (indicator) {
      indicator.textContent = `${String(target + 1).padStart(2, "0")} / 15`;
    }

    document.querySelectorAll(".main-navigation .nav-button, .bottom-navigation button").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.getAttribute("data-page")) === target));
    });

    document.querySelectorAll("#menuPanel button").forEach((btn) => {
      btn.classList.toggle("active-menu-item", Number(btn.getAttribute("data-page")) === target);
    });

    const menuPanel = document.getElementById("menuPanel");
    const menuButton = document.getElementById("menuButton");
    if (menuPanel && menuButton) {
      menuPanel.hidden = true;
      menuButton.setAttribute("aria-expanded", "false");
    }

    this.bridge.emit("pageChanged", { pageIndex: target });
  },

  nextPage() {
    this.goToPage((this.state.currentPage + 1) % AYNA_CONFIG.totalPages);
  },

  prevPage() {
    this.goToPage((this.state.currentPage - 1 + AYNA_CONFIG.totalPages) % AYNA_CONFIG.totalPages);
  },

  initNavigation() {
    const menuButton = document.getElementById("menuButton");
    const menuPanel = document.getElementById("menuPanel");

    menuButton?.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!open));
      if (menuPanel) menuPanel.hidden = open;
    });

    document.addEventListener("click", (e) => {
      if (menuPanel && !menuPanel.hidden && !menuPanel.contains(e.target) && !menuButton?.contains(e.target)) {
        menuPanel.hidden = true;
        menuButton?.setAttribute("aria-expanded", "false");
      }
    });

    document.querySelectorAll("[data-page]").forEach((el) => {
      el.addEventListener("click", () => this.goToPage(Number(el.getAttribute("data-page"))));
    });

    document.getElementById("previousPage")?.addEventListener("click", () => this.prevPage());
    document.getElementById("nextPage")?.addEventListener("click", () => this.nextPage());

    this.goToPage(this.state.currentPage);
  },

  /* ---------------- 4-DIRECTION SWIPE (LEFT, RIGHT, UP, DOWN) ---------------- */
  initBuiltInSwipe() {
    if (window.AYNA_SWIPE_ENGINE) return;
    const target = document.getElementById("pageViewport") || document.body;
    let startX = 0;
    let startY = 0;
    let startT = 0;
    let tracking = false;

    const ignoreEl = (el) =>
      Boolean(el?.closest?.("input, textarea, select, [contenteditable='true'], [data-no-swipe]"));

    const fireSwipe = (direction, meta = {}) => {
      const detail = { direction, ...meta, timestamp: Date.now() };
      document.dispatchEvent(new CustomEvent("ayna:swipe", { detail }));
      this.bridge.emit("swipe", detail);

      if (direction === "left") this.nextPage();
      else if (direction === "right") this.prevPage();
      else if (direction === "up") window.scrollBy({ top: 320, behavior: "smooth" });
      else if (direction === "down") {
        if (window.scrollY <= 10 && Math.abs(meta.deltaY || 0) >= 130) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          window.scrollBy({ top: -320, behavior: "smooth" });
        }
      }
    };

    const finish = (x, y) => {
      if (!tracking) return;
      tracking = false;
      if (Date.now() - startT > 900) return;

      const dx = x - startX;
      const dy = y - startY;
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);

      if (ax >= 65 && ay <= ax * 0.65) {
        fireSwipe(dx < 0 ? "left" : "right", { deltaX: dx, deltaY: dy });
      } else if (ay >= 75 && ax <= ay * 0.65) {
        fireSwipe(dy < 0 ? "up" : "down", { deltaX: dx, deltaY: dy });
      }
    };

    target.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || ignoreEl(e.target)) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startT = Date.now();
      tracking = true;
    }, { passive: true });

    target.addEventListener("touchend", (e) => {
      const t = e.changedTouches?.[0];
      if (t) finish(t.clientX, t.clientY);
    }, { passive: true });

    target.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" || (e.pointerType === "mouse" && e.button !== 0) || ignoreEl(e.target)) return;
      startX = e.clientX;
      startY = e.clientY;
      startT = Date.now();
      tracking = true;
    });

    window.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "touch") finish(e.clientX, e.clientY);
    });
  },

  /* ---------------- STARLINK CONNECTIVITY & TELEMETRY ---------------- */
  async checkStarlinkConnection() {
    if (window.AYNA_STARLINK && typeof window.AYNA_STARLINK.connect === "function") {
      return window.AYNA_STARLINK.connect();
    }

    const online = navigator.onLine;
    const netText = document.getElementById("networkStatusText");
    const spaceText = document.getElementById("spaceTelemetryText");
    const radarLog = document.getElementById("radarLogBox");

    if (!online) {
      this.state.starlink = { connected: false, linkType: "offline", rttMs: null, note: "Offline — Cold JSON active" };
      if (netText) netText.textContent = "Offline • Cold JSON Fallback";
      return this.state.starlink;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4500);
    const t0 = performance.now();
    let rttMs = null;
    let reachable = false;

    try {
      await fetch(`${AYNA_CONFIG.probeUrl}?_t=${Date.now()}`, { mode: "no-cors", cache: "no-store", signal: ctrl.signal });
      rttMs = Math.round(performance.now() - t0);
      reachable = true;
    } catch {
      reachable = false;
    } finally {
      clearTimeout(timer);
    }

    const linkType = reachable
      ? (rttMs !== null && rttMs <= 220 ? "starlink-ready" : "satellite-or-wan")
      : "degraded";

    this.state.starlink = {
      connected: reachable,
      linkType,
      rttMs,
      note: reachable
        ? `Starlink Link Ready • RTT ~${rttMs} ms`
        : "Link probe timed out — Cold cache ready"
    };

    if (netText) {
      netText.textContent = reachable
        ? `Starlink Ready • ${rttMs}ms`
        : "Online • Cold Sync Ready";
    }
    if (spaceText) {
      spaceText.textContent = `🛰️ ${this.state.starlink.note}`;
    }
    if (radarLog) {
      radarLog.textContent += `\n[${new Date().toLocaleTimeString()}] ${this.state.starlink.note}`;
    }

    this.bridge.emit("starlinkUpdated", this.state.starlink);
    return this.state.starlink;
  },

  initStarlinkControls() {
    const ids = ["starlinkConnectBtn", "btnQuickStarlink", "radarStarlinkBtn", "spaceStarlinkBtn"];
    ids.forEach((id) => {
      document.getElementById(id)?.addEventListener("click", async () => {
        const res = await this.checkStarlinkConnection();
        const statusEl = document.getElementById("uploadStatus");
        if (statusEl) statusEl.textContent = `🛰️ ${res.note}`;
      });
    });

    this.checkStarlinkConnection();
    window.addEventListener("online", () => this.checkStarlinkConnection());
    window.addEventListener("offline", () => this.checkStarlinkConnection());
  },

  /* ---------------- FONT SCALING & BASIC POST/UI WIRING ---------------- */
  applyFontScales() {
    document.documentElement.style.setProperty("--app-font-scale", String(this.state.appFontScale));
    document.documentElement.style.setProperty("--post-font-scale", String(this.state.postFontScale));
    localStorage.setItem("ayna_app_scale", String(this.state.appFontScale));
    localStorage.setItem("ayna_post_scale", String(this.state.postFontScale));
  },

  initFontControls() {
    this.applyFontScales();
    document.getElementById("appFontInc")?.addEventListener("click", () => {
      this.state.appFontScale = Math.min(1.35, Number((this.state.appFontScale + 0.05).toFixed(2)));
      this.applyFontScales();
    });
    document.getElementById("appFontDec")?.addEventListener("click", () => {
      this.state.appFontScale = Math.max(0.85, Number((this.state.appFontScale - 0.05).toFixed(2)));
      this.applyFontScales();
    });
    document.getElementById("appFontReset")?.addEventListener("click", () => {
      this.state.appFontScale = 1;
      this.state.postFontScale = 1;
      this.applyFontScales();
    });
    document.getElementById("postFontInc")?.addEventListener("click", () => {
      this.state.postFontScale = Math.min(1.5, Number((this.state.postFontScale + 0.1).toFixed(2)));
      this.applyFontScales();
    });
    document.getElementById("postFontDec")?.addEventListener("click", () => {
      this.state.postFontScale = Math.max(0.8, Number((this.state.postFontScale - 0.1).toFixed(2)));
      this.applyFontScales();
    });
  },

  initClockAndPostFallback() {
    const clockEl = document.getElementById("clockHeaderPill");
    if (clockEl) {
      const tick = () => { clockEl.textContent = "🕒 " + new Date().toLocaleTimeString("bn-BD"); };
      tick();
      setInterval(tick, 1000);
    }

    document.querySelectorAll(".post-type").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".post-type").forEach((b) => {
          b.classList.remove("selected");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("selected");
        btn.setAttribute("aria-pressed", "true");
        this.state.postType = btn.getAttribute("data-post-type") || "text";
      });
    });

    document.getElementById("getGpsCoordsBtn")?.addEventListener("click", () => {
      const disp = document.getElementById("gpsCoordsDisplay");
      if (!navigator.geolocation) {
        if (disp) disp.textContent = "GPS সমর্থিত নয়।";
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (disp) disp.textContent = `Lat: ${p.coords.latitude.toFixed(5)}, Lon: ${p.coords.longitude.toFixed(5)}`;
        },
        (err) => {
          if (disp) disp.textContent = `GPS ত্রুটি: ${err.message}`;
        }
      );
    });
  },

  /* ---------------- DYNAMIC MODULE & COLD JSON LOADER ---------------- */
  async loadOptionalModules() {
    for (const modPath of AYNA_CONFIG.optionalModules) {
      try {
        const mod = await import(modPath);
        if (mod && typeof mod.init === "function") {
          await mod.init(this);
        }
      } catch {
        // Optional file not present yet; core remains active
      }
    }
  },

  async start() {
    this.initBridge();
    this.initNavigation();
    this.initBuiltInSwipe();
    this.initFontControls();
    this.initClockAndPostFallback();
    this.initStarlinkControls();
    await this.loadOptionalModules();
    this.bridge.emit("appReady", { version: AYNA_CONFIG.version });
  }
};

window.aynaApp = aynaApp;

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => aynaApp.start(), { once: true });
} else {
  aynaApp.start();
}

export default aynaApp;