// App.js — AYNA BOOK Full Application Entry (Auth, Officer Guard, Storage+RTDB Media, Messenger, TURN, Market & Hazards)

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getDatabase,
  ref as dbRef,
  set,
  remove,
  onValue,
  query,
  limitToLast
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  getStorage,
  ref as storageRef,
  deleteObject
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

import { AynaAuthManager } from "./auth.js";
import { AynaOfficerModule } from "./officer-module.js";
import { AynaMessengerEngine } from "./messenger.js";
import { bindMessengerUI } from "./messenger-bind.js";
import { publishPostWithMedia } from "./storage-rtdb-post.js";
import { importMarketFile } from "./market-importer.js";
import { filterAlertsByRadius } from "./hazard-geo-filter.js";
import { renderTelemetryBadge } from "./telemetry-status-ui.js";

const MARKET_DB_KEY = "ayna_market_persistent_v1";
const MARKET_META_KEY = "ayna_market_sync_meta_v1";
const TELEMETRY_CACHE_PREFIX = "ayna_telemetry_cache_v1_";
const TRANSLATE_PROXY_KEY = "ayna_translate_proxy";
const RTL_LANGS = new Set(["ar", "fa", "ur", "he"]);

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

export class AynaBookApp {
  constructor(cfg = firebaseConfig) {
    this.cfg = cfg;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.storage = null;

    this.authManager = null;
    this.officer = new AynaOfficerModule();
    this.messenger = null;

    this.posts = [];
    this.openMenuPostId = null;
    this.likedIds = new Set();
    this.selectedMedia = { file: null, type: "", objectUrl: "" };

    this.marketPage = 0;
    this.marketPageSize = 24;
    this.clockTimer = null;
    this.heartbeatTimer = null;
    this.marketSyncTimer = null;
    this._toastTimer = null;
  }

  async boot() {
    this._initFirebase();
    this._bindGlobalControls();
    this._bindNavigationAndSwipe();
    this._bindClockAndHeartbeat();
    this._bindAuth();
    this._bindComposerAndFeed();
    this._bindNativeAlarmBridge();
    this._bindMessenger();
    this._bindMarketSync();
    this._bindTelemetryAndHazards();

    await this.authManager.init({
      onAuthStateChanged,
      signInAnonymously,
      dbRef,
      onValue
    });

    this._subscribePosts();
    this._renderMarket();
    this._startMarketAutoSync();
  }

  _initFirebase() {
    try {
      this.app = initializeApp(this.cfg);
      this.auth = getAuth(this.app);
      this.db = getDatabase(this.app);
      this.storage = getStorage(this.app);
    } catch (err) {
      console.error("Firebase init failed:", err);
    }

    this.authManager = new AynaAuthManager({
      auth: this.auth,
      db: this.db,
      onAuthChange: (snap) => {
        const label = snap.email || (snap.authenticated ? "AYNA BOOK (Guest)" : "AYNA BOOK");
        const chip = document.getElementById("firebaseStatusChip");
        const status = document.getElementById("authUserStatus");
        if (chip) chip.textContent = label;
        if (status) status.textContent = label;
      }
    });
  }

  _esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  toast(title, body) {
    const box = document.getElementById("toastBox");
    if (!box) return;
    const t = document.getElementById("toastTitle");
    const b = document.getElementById("toastBody");
    if (t) t.textContent = title;
    if (b) b.textContent = body;
    box.style.display = "block";
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { box.style.display = "none"; }, 3000);
  }

  _bindGlobalControls() {
    const sel = document.getElementById("globalWorldLangSelect");
    const saved = localStorage.getItem("ayna_locale") || "bn-BD";
    if (sel) {
      const base = saved.split("-")[0];
      if ([...sel.options].some((o) => o.value === base)) sel.value = base;
      this._applyLocale(sel.value);
      sel.addEventListener("change", (e) => this._applyLocale(e.target.value));
    }

    document.getElementById("themeToggleBtn")?.addEventListener("click", () => {
      document.body.classList.toggle("light-mode");
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".post-menu-wrap") && this.openMenuPostId !== null) {
        this.openMenuPostId = null;
        this._renderFeed();
      }
    });
  }

  _applyLocale(code) {
    const resolved = code === "auto" ? (navigator.language || "bn-BD") : code;
    const base = String(resolved).split("-")[0].toLowerCase();
    document.documentElement.lang = resolved;
    document.documentElement.dir = RTL_LANGS.has(base) ? "rtl" : "ltr";
    localStorage.setItem("ayna_locale", resolved);
  }

  _bindNavigationAndSwipe() {
    const track = document.getElementById("swipeTrack");
    const viewport = document.getElementById("swipeViewport");
    const pages = Array.from(document.querySelectorAll(".swipe-track > .page"));
    const count = Math.max(1, pages.length);
    let active = 0;

    const go = (idx) => {
      active = Math.max(0, Math.min(count - 1, Number(idx) || 0));
      if (track) track.style.transform = `translateX(-${active * (100 / count)}%)`;
      pages.forEach((p, i) => p.classList.toggle("active", i === active));
      const num = document.getElementById("currentPageNum");
      const name = document.getElementById("currentPageName");
      if (num) num.textContent = String(active + 1);
      if (name) name.textContent = pages[active]?.dataset.pageTitle || "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    document.querySelectorAll("[data-page-idx]").forEach((el) => {
      el.addEventListener("click", () => go(el.getAttribute("data-page-idx")));
    });

    if (!viewport || !track) return;
    let sx = 0, sy = 0, dx = 0, drag = false, locked = false;
    viewport.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || e.target.closest("canvas,textarea,input,select,video,audio")) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; drag = true; locked = false;
      track.classList.add("dragging");
    }, { passive: true });
    viewport.addEventListener("touchmove", (e) => {
      if (!drag) return;
      const mx = e.touches[0].clientX - sx;
      const my = e.touches[0].clientY - sy;
      if (!locked && Math.abs(mx) > 14 && Math.abs(mx) > Math.abs(my) * 1.3) locked = true;
      if (locked) {
        dx = mx;
        const vw = viewport.clientWidth || 1;
        track.style.transform = `translateX(${-(active * (100 / count)) + (dx / vw) * (100 / count)}%)`;
      }
    }, { passive: true });
    viewport.addEventListener("touchend", () => {
      if (!drag) return;
      drag = false;
      track.classList.remove("dragging");
      if (locked && Math.abs(dx) > (viewport.clientWidth || 300) * 0.18) go(active + (dx < 0 ? 1 : -1));
      else go(active);
    });
  }

  _bindClockAndHeartbeat() {
    const tick = () => {
      const el = document.getElementById("clockText");
      if (el) el.textContent = new Date().toLocaleTimeString(localStorage.getItem("ayna_locale") || "bn-BD");
    };
    tick();
    this.clockTimer = setInterval(tick, 1000);

    document.getElementById("speakClockBtn")?.addEventListener("click", () => {
      if (!("speechSynthesis" in window)) return;
      const locale = localStorage.getItem("ayna_locale") || "bn-BD";
      const u = new SpeechSynthesisUtterance(new Date().toLocaleTimeString(locale));
      u.lang = locale;
      window.speechSynthesis.speak(u);
    });

    const pulse = () => {
      const online = navigator.onLine;
      document.getElementById("onlineLamp")?.classList.toggle("on", online);
      const t = document.getElementById("onlineText");
      if (t) t.textContent = online ? "Online" : "Offline";
    };
    pulse();
    this.heartbeatTimer = setInterval(pulse, 30000);
  }

  _bindAuth() {
    document.getElementById("loginEmailBtn")?.addEventListener("click", async () => {
      try {
        await this.authManager.loginEmail(
          document.getElementById("authEmail")?.value,
          document.getElementById("authPassword")?.value,
          { signInWithEmailAndPassword, set, dbRef }
        );
        this.toast("AYNA BOOK", "লগইন সফল");
      } catch (e) { this.toast("AYNA BOOK", e.message); }
    });

    document.getElementById("registerEmailBtn")?.addEventListener("click", async () => {
      try {
        await this.authManager.registerEmail(
          document.getElementById("authEmail")?.value,
          document.getElementById("authPassword")?.value,
          { createUserWithEmailAndPassword, set, dbRef }
        );
        this.toast("AYNA BOOK", "রেজিস্ট্রেশন সফল");
      } catch (e) { this.toast("AYNA BOOK", e.message); }
    });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
      await this.authManager.logout({ signOut, signInAnonymously }).catch(() => {});
      this.toast("AYNA BOOK", "লগআউট সম্পন্ন");
    });
  }

  _bindComposerAndFeed() {
    const bindFile = (id, type) => document.getElementById(id)?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
      const objectUrl = URL.createObjectURL(file);
      this.selectedMedia = { file, type, objectUrl };
      const prev = document.getElementById("mediaPreview");
      if (!prev) return;
      if (type === "image") prev.innerHTML = `<img src="${objectUrl}" alt="">`;
      if (type === "video") prev.innerHTML = `<video src="${objectUrl}" controls></video>`;
      if (type === "audio") prev.innerHTML = `<audio src="${objectUrl}" controls></audio>`;
    });
    bindFile("postImage", "image");
    bindFile("postAudio", "audio");
    bindFile("postVideo", "video");

    document.getElementById("publishBtn")?.addEventListener("click", async () => {
      const ta = document.getElementById("postText");
      const text = (ta?.value || "").trim();
      const btn = document.getElementById("publishBtn");
      const prog = document.getElementById("uploadProgress");
      const status = document.getElementById("uploadStatus");

      if (!text && !this.selectedMedia.file) {
        return this.toast("AYNA BOOK", "লিখুন বা অডিও/ভিডিও/ছবি দিন।");
      }

      if (btn) btn.disabled = true;
      try {
        await publishPostWithMedia({
          auth: this.auth,
          storage: this.storage,
          db: this.db,
          text,
          file: this.selectedMedia.file,
          onProgress: (pct) => {
            if (prog) { prog.hidden = false; prog.value = pct; }
            if (status) status.textContent = `${pct}%`;
          }
        });

        if (ta) ta.value = "";
        if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
        this.selectedMedia = { file: null, type: "", objectUrl: "" };
        const prev = document.getElementById("mediaPreview");
        if (prev) prev.innerHTML = "";
        if (prog) { prog.hidden = true; prog.value = 0; }
        if (status) status.textContent = "";
        this.toast("AYNA BOOK", "Published");
      } catch (err) {
        this.toast("AYNA BOOK", err.message || "Publish failed");
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  _subscribePosts() {
    if (!this.db) return this._renderFeed();
    onValue(query(dbRef(this.db, "posts"), limitToLast(30)), (snap) => {
      const val = snap.val() || {};
      this.posts = Object.entries(val).map(([k, v]) => ({ ...v, _key: k })).reverse();
      this._renderFeed();
    });
  }

  // Minimalist top-right three-dot (`…`) menu across text, image, video, and audio posts
  _renderFeed() {
    const el = document.getElementById("feed");
    if (!el) return;
    el.innerHTML = this.posts.map((p) => {
      const id = p._key;
      const open = this.openMenuPostId === id;
      const media = p.mediaUrl
        ? (p.mediaType === "video" ? `<video src="${this._esc(p.mediaUrl)}" controls></video>`
          : p.mediaType === "audio" ? `<audio src="${this._esc(p.mediaUrl)}" controls></audio>`
          : `<img src="${this._esc(p.mediaUrl)}" alt="" loading="lazy">`)
        : "";
      return `
        <article class="post-card">
          <div class="post-header-row">
            <strong>${this._esc(p.author || "AYNA BOOK")}</strong>
            <div class="post-menu-wrap" style="position:relative">
              <button type="button" class="mini-action-btn" data-dots="${this._esc(id)}">…</button>
              ${open ? `<div class="dots-menu" style="display:block">
                <button type="button" data-edit="${this._esc(id)}">Edit</button>
                <button type="button" data-del="${this._esc(id)}">Delete</button>
              </div>` : ""}
            </div>
          </div>
          ${p.text ? `<p style="margin:8px 0 0;white-space:pre-line">${this._esc(p.text)}</p>` : ""}
          ${media}
        </article>`;
    }).join("") || `<div class="post-card muted">কোনো পোস্ট নেই।</div>`;

    el.onclick = async (e) => {
      const d = e.target.closest("[data-dots]");
      if (d) {
        this.openMenuPostId = this.openMenuPostId === d.dataset.dots ? null : d.dataset.dots;
        return this._renderFeed();
      }
      const ed = e.target.closest("[data-edit]");
      if (ed) {
        const p = this.posts.find((x) => x._key === ed.dataset.edit);
        if (!p) return;
        const next = prompt("Edit:", p.text || "");
        if (next === null) return;
        const revs = Array.isArray(p.revisions) ? [...p.revisions] : [];
        revs.push({ previousText: p.text || "", editedAt: Date.now() });
        p.text = next.trim();
        p.revisions = revs;
        this.openMenuPostId = null;
        if (this.db && !p._key.startsWith("local_")) {
          const c = { ...p };
          delete c._key;
          await set(dbRef(this.db, `posts/${p._key}`), c).catch(() => {});
        }
        return this._renderFeed();
      }
      const dl = e.target.closest("[data-del]");
      if (dl) {
        const key = dl.dataset.del;
        const target = this.posts.find((x) => x._key === key);
        this.posts = this.posts.filter((x) => x._key !== key);
        this.openMenuPostId = null;
        if (target?.storagePath && this.storage) {
          await deleteObject(storageRef(this.storage, target.storagePath)).catch(() => {});
        }
        if (this.db && !key.startsWith("local_")) {
          await remove(dbRef(this.db, `posts/${key}`)).catch(() => {});
        }
        this._renderFeed();
      }
    };
  }

  _bindNativeAlarmBridge() {
    const bridge = window.AynaClockBridge;
    document.getElementById("saveNativeAlarmBtn")?.addEventListener("click", () => {
      const enabled = Boolean(document.getElementById("nativeAlarmEnabled")?.checked);
      const intervalHours = Number(document.getElementById("nativeAlarmInterval")?.value || 0);
      const [h, m] = (document.getElementById("nativeAlarmTime")?.value || "07:00").split(":").map(Number);
      const locale = localStorage.getItem("ayna_locale") || "bn-BD";
      bridge?.setAlarm?.(enabled, intervalHours, h || 7, m || 0, locale);
      this.toast("AYNA BOOK", "Alarm updated");
    });
    document.getElementById("openAlarmChannelBtn")?.addEventListener("click", () => bridge?.openChannelSettings?.());
    document.getElementById("openDndPolicyBtn")?.addEventListener("click", () => bridge?.openDndPolicySettings?.());
  }

  _bindMessenger() {
    this.messenger = new AynaMessengerEngine({
      db: this.db,
      authManager: this.authManager,
      onToast: (t, b) => this.toast(t, b),
      onStateChange: (st) => {
        const el = document.getElementById("dmCallState");
        if (el && (st.callState || st.qualityProfile)) {
          el.textContent = st.callState || `Profile: ${st.qualityProfile}`;
        }
      }
    });

    try {
      const rawIce = window.AynaTurnConfig?.getIceServersJson?.();
      if (rawIce) {
        const parsed = JSON.parse(rawIce);
        if (Array.isArray(parsed) && parsed.length) this.messenger.setIceServers(parsed);
      }
    } catch (_) {}

    const translateFn = async (text, target) => {
      const proxy = localStorage.getItem(TRANSLATE_PROXY_KEY);
      if (!proxy) return "";
      const r = await fetch(proxy, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, target })
      });
      if (!r.ok) return "";
      const j = await r.json();
      return j.translatedText || "";
    };

    bindMessengerUI({ messenger: this.messenger, translateFn, esc: (v) => this._esc(v) });
  }

  _bindMarketSync() {
    document.getElementById("marketImportFile")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const items = await importMarketFile(file);
      this._saveMarketItems(items, "USER_FILE_IMPORT");
      this._renderMarket();
      this.toast("Market", `${items.length} items saved`);
    });
    document.getElementById("marketSyncNowBtn")?.addEventListener("click", () => this.syncMarketFeed(true));
    document.getElementById("marketSearch")?.addEventListener("input", () => { this.marketPage = 0; this._renderMarket(); });
    document.getElementById("mPrev")?.addEventListener("click", () => { if (this.marketPage > 0) { this.marketPage--; this._renderMarket(); } });
    document.getElementById("mNext")?.addEventListener("click", () => { this.marketPage++; this._renderMarket(); });
  }

  _saveMarketItems(items, source) {
    const meta = { savedAt: new Date().toISOString(), source, count: items.length };
    localStorage.setItem(MARKET_DB_KEY, JSON.stringify(items));
    localStorage.setItem(MARKET_META_KEY, JSON.stringify(meta));
    this._saveTelemetry("market", meta);
  }

  _loadMarketItems() {
    try { return JSON.parse(localStorage.getItem(MARKET_DB_KEY) || "[]"); } catch { return []; }
  }

  _saveTelemetry(key, data) {
    try {
      localStorage.setItem(`${TELEMETRY_CACHE_PREFIX}${key}`, JSON.stringify({ savedAt: new Date().toISOString(), data }));
    } catch (_) {}
  }

  _readTelemetry(key) {
    try {
      return JSON.parse(localStorage.getItem(`${TELEMETRY_CACHE_PREFIX}${key}`) || "null");
    } catch (_) {
      return null;
    }
  }

  async syncMarketFeed(manual = false) {
    const url = (document.getElementById("marketFeedUrl")?.value || localStorage.getItem("ayna_market_feed_url") || "").trim();
    if (url) localStorage.setItem("ayna_market_feed_url", url);
    const meta = (() => { try { return JSON.parse(localStorage.getItem(MARKET_META_KEY) || "{}"); } catch { return {}; } })();
    const badge = document.getElementById("badge_market");
    const check = this.officer.verifyTelemetrySource({
      key: "market",
      url,
      hasCache: Boolean(meta.savedAt),
      isVerifiedSource: url.startsWith("https://")
    });
    renderTelemetryBadge(badge, { connected: false, savedAt: meta.savedAt || null, label: "MARKET" });

    if (!url) {
      if (manual) this.toast("Market", "Verified HTTPS feed URL দিন।");
      return;
    }

    try {
      const headers = { "Cache-Control": "no-cache" };
      if (meta.etag) headers["If-None-Match"] = meta.etag;
      const res = await fetch(url, { headers });
      if (res.status === 304) {
        renderTelemetryBadge(badge, { connected: true, savedAt: meta.savedAt, label: "MARKET" });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : (Array.isArray(data) ? data : []);
      const etag = res.headers.get("ETag") || meta.etag || "";
      const nextMeta = { savedAt: new Date().toISOString(), source: "LIVE_FEED", count: items.length, etag };
      localStorage.setItem(MARKET_DB_KEY, JSON.stringify(items));
      localStorage.setItem(MARKET_META_KEY, JSON.stringify(nextMeta));
      this._saveTelemetry("market", nextMeta);
      renderTelemetryBadge(badge, { connected: true, savedAt: nextMeta.savedAt, label: "MARKET" });
      this._renderMarket();
      if (manual) this.toast("Market", `Synced ${items.length} items (${check.state})`);
    } catch (err) {
      renderTelemetryBadge(badge, { connected: false, savedAt: meta.savedAt || null, label: "MARKET" });
      if (manual) this.toast("Market", `Cached fallback: ${err.message}`);
    }
  }

  _startMarketAutoSync() {
    this.syncMarketFeed(false);
    this.marketSyncTimer = setInterval(() => this.syncMarketFeed(false), 15 * 60 * 1000);
  }

  _renderMarket() {
    const grid = document.getElementById("marketImportedGrid");
    if (!grid) return;
    const q = (document.getElementById("marketSearch")?.value || "").trim().toLowerCase();
    const all = this._loadMarketItems();
    const filtered = all.filter((x) => !q || String(x.name || "").toLowerCase().includes(q) || String(x.category || "").toLowerCase().includes(q));
    const totalPages = Math.max(1, Math.ceil(filtered.length / this.marketPageSize));
    this.marketPage = Math.min(this.marketPage, totalPages - 1);
    const slice = filtered.slice(this.marketPage * this.marketPageSize, (this.marketPage + 1) * this.marketPageSize);

    const info = document.getElementById("mPageInfo");
    if (info) info.textContent = `Page ${this.marketPage + 1} / ${totalPages} (${filtered.length})`;

    if (!slice.length) {
      grid.innerHTML = `<div class="muted">কোনো যাচাইকৃত মূল্য তালিকা নেই (ভুয়া দাম দেখানো হচ্ছে না)।</div>`;
      return;
    }
    grid.innerHTML = slice.map((it) => `
      <div class="feature" style="min-height:auto">
        <strong>${this._esc(it.name)}</strong>
        <small>${this._esc(it.category || "General")} • ${this._esc(it.price ?? "N/A")} / ${this._esc(it.unit || "unit")}</small>
      </div>
    `).join("");
  }

  _bindTelemetryAndHazards() {
    document.querySelectorAll("[data-proxy-fetch]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.getAttribute("data-proxy-fetch");
        const url = (document.getElementById(btn.getAttribute("data-input-id"))?.value || "").trim();
        const badge = document.getElementById(`badge_${key}`);
        const out = document.getElementById(`${key}Output`);
        const cached = this._readTelemetry(key);

        if (!url) {
          renderTelemetryBadge(badge, { connected: false, savedAt: cached?.savedAt || null, label: key.toUpperCase() });
          if (out) out.textContent = cached?.data ? JSON.stringify(cached.data).slice(0, 800) : `${key}: NO_FEED_CONNECTED`;
          return;
        }
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          this._saveTelemetry(key, data);
          renderTelemetryBadge(badge, { connected: true, savedAt: new Date().toISOString(), label: key.toUpperCase() });
          if (key === "hazards" && navigator.geolocation) {
            navigator.geolocation.getCurrentPosition((pos) => {
              const alerts = (data.alerts || []).filter((a) => this.officer.verifyAlertPayload(a).approved);
              const near = filterAlertsByRadius(alerts, pos.coords.latitude, pos.coords.longitude, 150);
              if (out) out.textContent = JSON.stringify(near, null, 2).slice(0, 1400);
            }, () => {
              if (out) out.textContent = JSON.stringify(data).slice(0, 1400);
            });
          } else if (out) {
            out.textContent = JSON.stringify(data).slice(0, 1400);
          }
        } catch (err) {
          renderTelemetryBadge(badge, { connected: false, savedAt: cached?.savedAt || null, label: key.toUpperCase() });
          if (out) out.textContent = `${key} error: ${err.message}`;
        }
      });
    });
  }

  destroy() {
    clearInterval(this.clockTimer);
    clearInterval(this.heartbeatTimer);
    clearInterval(this.marketSyncTimer);
    clearTimeout(this._toastTimer);
    if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
    this.messenger?.destroy();
    this.authManager?.destroy();
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new AynaBookApp(firebaseConfig);
  window.AynaBook = app;
  app.boot();
});