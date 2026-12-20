// App.js — AYNA BOOK Main Application Orchestrator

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
  push,
  set,
  remove,
  onValue,
  query,
  limitToLast
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

import { AynaAuthManager } from "./auth.js";

const RTL_LANGS = new Set(["ar", "fa", "ur", "he"]);
const ALARM_UI_KEY = "ayna_native_alarm_ui_v1";
const MARKET_UI_KEY = "ayna_market_imported_v1";

export class AynaBookApp {
  constructor(firebaseConfig) {
    this.firebaseConfig = firebaseConfig;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.storage = null;
    this.authManager = null;

    this.activePage = 0;
    this.totalPages = 10;
    this.posts = [];
    this.openMenuPostId = null;
    this.savedIds = new Set();
    this.likedIds = new Set();
    this.selectedMedia = { file: null, type: "", objectUrl: "" };
    this.liveStream = null;
    this.clockTimer = null;
    this.heartbeatTimer = null;
    this.cleanupIceRecovery = null;
    this.pc = null;
  }

  async boot() {
    this._initFirebase();
    this._bindGlobalControls();
    this._bindNavigationAndSwipe();
    this._bindClockAndHeartbeat();
    this._bindComposerAndFeed();
    this._bindAuthUI();
    this._bindNativeAlarmBridgeUI();
    this._bindMarketAndStreamsUI();
    this._bindTelemetryHooksUI();

    await this.authManager.init({
      onAuthStateChanged,
      signInAnonymously,
      dbRef,
      onValue
    });

    this._startPostsSubscription();
    this._renderMarketCatalog();
    this._renderAlarmBridgeState();
    this._updateTelemetryBadges({
      market: { connected: false, savedAt: this._getSavedMarketTimestamp() },
      radio: { connected: false, savedAt: null },
      aviation: { connected: false, savedAt: null },
      weather: { connected: false, savedAt: null },
      hazards: { connected: false, savedAt: null }
    });
  }

  _initFirebase() {
    try {
      this.app = initializeApp(this.firebaseConfig);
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
        const chip = document.getElementById("firebaseStatusChip");
        const status = document.getElementById("authUserStatus");
        const label = snap.email || (snap.authenticated ? "AYNA BOOK (Guest)" : "AYNA BOOK");
        if (chip) chip.textContent = label;
        if (status) status.textContent = label;
      }
    });
  }

  _esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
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
    this._toastTimer = setTimeout(() => {
      box.style.display = "none";
    }, 3000);
  }

  _bindGlobalControls() {
    const langSel = document.getElementById("globalWorldLangSelect");
    const savedLocale = localStorage.getItem("ayna_locale") || "bn-BD";
    if (langSel) {
      const shortCode = savedLocale.split("-")[0];
      if ([...langSel.options].some((o) => o.value === shortCode)) {
        langSel.value = shortCode;
      }
      this._applyLocale(langSel.value);
      langSel.addEventListener("change", (e) => {
        this._applyLocale(e.target.value);
      });
    }

    document.getElementById("themeToggleBtn")?.addEventListener("click", () => {
      document.body.classList.toggle("light-mode");
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".post-menu-wrap")) {
        if (this.openMenuPostId !== null) {
          this.openMenuPostId = null;
          this._renderFeed();
        }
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
    this.totalPages = Math.max(1, pages.length);

    const go = (idx) => {
      const clamped = Math.max(0, Math.min(this.totalPages - 1, Number(idx) || 0));
      this.activePage = clamped;
      if (track) {
        track.style.transform = `translateX(-${clamped * (100 / this.totalPages)}%)`;
      }
      pages.forEach((sec, i) => sec.classList.toggle("active", i === clamped));
      document.querySelectorAll("[data-page-idx]").forEach((el) => {
        const target = Number(el.getAttribute("data-page-idx"));
        if (el.closest(".nav") || el.closest(".bottom-nav")) {
          el.classList.toggle("active", target === clamped);
        }
      });
      const numEl = document.getElementById("currentPageNum");
      const nameEl = document.getElementById("currentPageName");
      if (numEl) numEl.textContent = String(clamped + 1);
      if (nameEl) nameEl.textContent = pages[clamped]?.dataset.pageTitle || "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    document.querySelectorAll("[data-page-idx]").forEach((el) => {
      el.addEventListener("click", () => go(el.getAttribute("data-page-idx")));
    });

    if (!viewport || !track) return;
    let startX = 0, startY = 0, deltaX = 0, active = false, locked = false;

    viewport.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest("canvas, textarea, input, select, video, audio")) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      deltaX = 0;
      active = true;
      locked = false;
      track.classList.add("dragging");
    }, { passive: true });

    viewport.addEventListener("touchmove", (e) => {
      if (!active || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!locked) {
        if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.3) locked = true;
        else if (Math.abs(dy) > 14) {
          active = false;
          track.classList.remove("dragging");
          return;
        }
      }
      if (locked) {
        deltaX = dx;
        const vw = viewport.clientWidth || 1;
        const base = -(this.activePage * (100 / this.totalPages));
        const drag = (deltaX / vw) * (100 / this.totalPages);
        track.style.transform = `translateX(${base + drag}%)`;
      }
    }, { passive: true });

    viewport.addEventListener("touchend", () => {
      if (!active) return;
      active = false;
      track.classList.remove("dragging");
      const threshold = (viewport.clientWidth || 320) * 0.18;
      if (locked && Math.abs(deltaX) > threshold) {
        go(this.activePage + (deltaX < 0 ? 1 : -1));
      } else {
        go(this.activePage);
      }
    });
  }

  _bindClockAndHeartbeat() {
    const updateClock = () => {
      const el = document.getElementById("clockText");
      if (!el) return;
      const locale = localStorage.getItem("ayna_locale") || "bn-BD";
      el.textContent = new Date().toLocaleTimeString(locale);
    };
    updateClock();
    this.clockTimer = setInterval(updateClock, 1000);

    document.getElementById("speakClockBtn")?.addEventListener("click", () => {
      if (!("speechSynthesis" in window)) return;
      const locale = localStorage.getItem("ayna_locale") || "bn-BD";
      const text = new Date().toLocaleTimeString(locale);
      const u = new SpeechSynthesisUtterance(text);
      u.lang = locale;
      window.speechSynthesis.speak(u);
    });

    const pulseOnline = () => {
      const lamp = document.getElementById("onlineLamp");
      const label = document.getElementById("onlineText");
      const online = navigator.onLine;
      lamp?.classList.toggle("on", online);
      if (label) label.textContent = online ? "Online" : "Offline";
    };
    pulseOnline();
    this.heartbeatTimer = setInterval(pulseOnline, 30000);
  }

  _bindComposerAndFeed() {
    const imgInput = document.getElementById("postImage");
    const audInput = document.getElementById("postAudio");
    const vidInput = document.getElementById("postVideo");
    const preview = document.getElementById("mediaPreview");

    const setMedia = (file, type) => {
      if (!file) return;
      if (this.selectedMedia.objectUrl) {
        URL.revokeObjectURL(this.selectedMedia.objectUrl);
      }
      const objectUrl = URL.createObjectURL(file);
      this.selectedMedia = { file, type, objectUrl };
      if (!preview) return;
      preview.innerHTML = "";
      if (type === "image") preview.innerHTML = `<img src="${objectUrl}" alt="">`;
      if (type === "video") preview.innerHTML = `<video src="${objectUrl}" controls></video>`;
      if (type === "audio") preview.innerHTML = `<audio src="${objectUrl}" controls></audio>`;
    };

    imgInput?.addEventListener("change", (e) => setMedia(e.target.files?.[0], "image"));
    audInput?.addEventListener("change", (e) => setMedia(e.target.files?.[0], "audio"));
    vidInput?.addEventListener("change", (e) => setMedia(e.target.files?.[0], "video"));

    document.getElementById("toggleVoiceRecBtn")?.addEventListener("click", () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return this.toast("AYNA BOOK", "এই ডিভাইসে ভয়েস ইনপুট নেই।");
      const rec = new SR();
      rec.lang = localStorage.getItem("ayna_locale") || "bn-BD";
      rec.onresult = (e) => {
        const ta = document.getElementById("postText");
        if (!ta) return;
        const txt = e.results?.[0]?.[0]?.transcript || "";
        ta.value = ta.value ? `${ta.value} ${txt}` : txt;
      };
      rec.start();
    });

    document.getElementById("publishBtn")?.addEventListener("click", async () => {
      const ta = document.getElementById("postText");
      const text = (ta?.value || "").trim();
      if (!text && !this.selectedMedia.file) {
        return this.toast("AYNA BOOK", "লিখুন বা মিডিয়া যুক্ত করুন।");
      }

      const btn = document.getElementById("publishBtn");
      const prog = document.getElementById("uploadProgress");
      const status = document.getElementById("uploadStatus");
      if (btn) btn.disabled = true;

      let mediaUrl = "";
      const mediaType = this.selectedMedia.type || "";

      try {
        if (this.selectedMedia.file && this.storage) {
          if (prog) { prog.hidden = false; prog.value = 15; }
          const refPath = storageRef(this.storage, `posts/${Date.now()}_${this.selectedMedia.file.name}`);
          const task = uploadBytesResumable(refPath, this.selectedMedia.file);
          mediaUrl = await new Promise((resolve, reject) => {
            task.on(
              "state_changed",
              (snap) => {
                const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
                if (prog) prog.value = pct;
                if (status) status.textContent = `${pct}%`;
              },
              reject,
              async () => resolve(await getDownloadURL(task.snapshot.ref))
            );
          });
        } else {
          mediaUrl = this.selectedMedia.objectUrl || "";
        }
      } catch (_) {
        mediaUrl = this.selectedMedia.objectUrl || "";
      }

      const snap = this.authManager.getSessionSnapshot();
      const payload = {
        author: snap.email || "AYNA BOOK",
        authorUid: snap.uid || "guest",
        text,
        mediaUrl,
        mediaType,
        likes: 0,
        reacts: 0,
        comments: [],
        revisions: [],
        createdAt: Date.now()
      };

      if (this.db) {
        try {
          await push(dbRef(this.db, "posts"), payload);
        } catch (_) {
          this.posts.unshift({ ...payload, _key: `local_${Date.now()}` });
          this._renderFeed();
        }
      } else {
        this.posts.unshift({ ...payload, _key: `local_${Date.now()}` });
        this._renderFeed();
      }

      if (ta) ta.value = "";
      if (preview) preview.innerHTML = "";
      if (prog) { prog.hidden = true; prog.value = 0; }
      if (status) status.textContent = "";
      this.selectedMedia = { file: null, type: "", objectUrl: "" };
      if (btn) btn.disabled = false;
      this.toast("AYNA BOOK", "Published");
    });
  }

  _startPostsSubscription() {
    if (!this.db) {
      this._renderFeed();
      return;
    }
    const q = query(dbRef(this.db, "posts"), limitToLast(30));
    onValue(q, (snap) => {
      const val = snap.val();
      if (!val) {
        this.posts = [];
        this._renderFeed();
        return;
      }
      this.posts = Object.entries(val)
        .map(([k, item]) => ({ ...item, _key: k }))
        .reverse();
      this._renderFeed();
    });
  }

  // Minimalist top-right three-dot (`…`) menu for text, image, video, and audio posts
  _renderFeed() {
    const feed = document.getElementById("feed");
    if (!feed) return;
    if (!this.posts.length) {
      feed.innerHTML = `<div class="post-card muted">কোনো পোস্ট নেই।</div>`;
      return;
    }

    feed.innerHTML = this.posts.map((p) => {
      const id = p._key;
      const isOpen = this.openMenuPostId === id;
      const media = p.mediaUrl
        ? (p.mediaType === "video"
            ? `<video src="${this._esc(p.mediaUrl)}" controls></video>`
            : p.mediaType === "audio"
              ? `<audio src="${this._esc(p.mediaUrl)}" controls></audio>`
              : `<img src="${this._esc(p.mediaUrl)}" alt="" loading="lazy">`)
        : "";
      const likes = Number(p.likes || 0);
      const comments = Array.isArray(p.comments) ? p.comments.length : 0;

      return `
        <article class="post-card" data-post-id="${this._esc(id)}">
          <div class="post-header-row">
            <div>
              <strong>${this._esc(p.author || "AYNA BOOK")}</strong>
              <span class="chip">${p.createdAt ? new Date(p.createdAt).toLocaleTimeString() : ""}</span>
            </div>
            <div class="post-menu-wrap" style="position:relative">
              <button type="button" class="mini-action-btn" data-menu-toggle="${this._esc(id)}" aria-label="Post options">…</button>
              ${isOpen ? `
                <div class="dots-menu" style="display:block">
                  <button type="button" data-post-edit="${this._esc(id)}">Edit</button>
                  <button type="button" data-post-delete="${this._esc(id)}">Delete</button>
                </div>
              ` : ""}
            </div>
          </div>
          ${p.text ? `<p style="margin:10px 0 0;white-space:pre-line">${this._esc(p.text)}</p>` : ""}
          ${media}
          <div class="post-actions-bar">
            <div class="post-actions-left">
              <button type="button" class="mini-action-btn" data-post-like="${this._esc(id)}">${this.likedIds.has(id) ? "💛" : "👍"} Like (${likes})</button>
              <span class="chip">💬 ${comments}</span>
            </div>
          </div>
        </article>
      `;
    }).join("");

    feed.onclick = async (e) => {
      const toggle = e.target.closest("[data-menu-toggle]");
      if (toggle) {
        const id = toggle.getAttribute("data-menu-toggle");
        this.openMenuPostId = this.openMenuPostId === id ? null : id;
        this._renderFeed();
        return;
      }

      const editBtn = e.target.closest("[data-post-edit]");
      if (editBtn) {
        const id = editBtn.getAttribute("data-post-edit");
        const post = this.posts.find((x) => x._key === id);
        if (!post) return;
        const nextText = prompt("পোস্ট সম্পাদনা করুন:", post.text || "");
        if (nextText === null) return;
        const revs = Array.isArray(post.revisions) ? [...post.revisions] : [];
        revs.push({ previousText: post.text || "", editedAt: Date.now() });
        post.text = nextText.trim();
        post.revisions = revs;
        this.openMenuPostId = null;
        if (this.db && !id.startsWith("local_")) {
          const clean = { ...post }; delete clean._key;
          await set(dbRef(this.db, `posts/${id}`), clean).catch(() => {});
        }
        this._renderFeed();
        return;
      }

      const delBtn = e.target.closest("[data-post-delete]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-post-delete");
        this.posts = this.posts.filter((x) => x._key !== id);
        this.openMenuPostId = null;
        if (this.db && !id.startsWith("local_")) {
          await remove(dbRef(this.db, `posts/${id}`)).catch(() => {});
        }
        this._renderFeed();
        return;
      }

      const likeBtn = e.target.closest("[data-post-like]");
      if (likeBtn) {
        const id = likeBtn.getAttribute("data-post-like");
        const post = this.posts.find((x) => x._key === id);
        if (!post) return;
        const liked = !this.likedIds.has(id);
        if (liked) this.likedIds.add(id); else this.likedIds.delete(id);
        post.likes = Math.max(0, Number(post.likes || 0) + (liked ? 1 : -1));
        if (this.db && !id.startsWith("local_")) {
          const clean = { ...post }; delete clean._key;
          await set(dbRef(this.db, `posts/${id}`), clean).catch(() => {});
        }
        this._renderFeed();
      }
    };
  }

  _bindAuthUI() {
    document.getElementById("loginEmailBtn")?.addEventListener("click", async () => {
      try {
        await this.authManager.loginEmail(
          document.getElementById("authEmail")?.value,
          document.getElementById("authPassword")?.value,
          { signInWithEmailAndPassword, set, dbRef }
        );
        this.toast("AYNA BOOK", "লগইন সফল");
      } catch (err) {
        this.toast("AYNA BOOK", err.message);
      }
    });

    document.getElementById("registerEmailBtn")?.addEventListener("click", async () => {
      try {
        await this.authManager.registerEmail(
          document.getElementById("authEmail")?.value,
          document.getElementById("authPassword")?.value,
          { createUserWithEmailAndPassword, set, dbRef }
        );
        this.toast("AYNA BOOK", "রেজিস্ট্রেশন সফল");
      } catch (err) {
        this.toast("AYNA BOOK", err.message);
      }
    });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
      try {
        await this.authManager.logout({ signOut, signInAnonymously });
        this.toast("AYNA BOOK", "লগআউট সম্পন্ন");
      } catch (err) {
        this.toast("AYNA BOOK", err.message);
      }
    });
  }

  _bindNativeAlarmBridgeUI() {
    const bridge = window.AynaClockBridge;
    const toggle = document.getElementById("nativeAlarmEnabled");
    const intervalSel = document.getElementById("nativeAlarmInterval");
    const timeInp = document.getElementById("nativeAlarmTime");

    document.getElementById("saveNativeAlarmBtn")?.addEventListener("click", () => {
      const enabled = Boolean(toggle?.checked);
      const intervalHours = Number(intervalSel?.value || 0);
      const [hStr, mStr] = (timeInp?.value || "07:00").split(":");
      const hour = Number(hStr || 7);
      const minute = Number(mStr || 0);
      const localeTag = localStorage.getItem("ayna_locale") || "bn-BD";

      const state = { enabled, intervalHours, hour, minute, localeTag };
      localStorage.setItem(ALARM_UI_KEY, JSON.stringify(state));

      if (bridge && typeof bridge.setAlarm === "function") {
        bridge.setAlarm(enabled, intervalHours, hour, minute, localeTag);
        this.toast("AYNA BOOK", "Native Alarm synced");
      } else {
        this.toast("AYNA BOOK", "Saved locally (Android WebView bridge not detected)");
      }
      this._renderAlarmBridgeState();
    });

    document.getElementById("openAlarmChannelBtn")?.addEventListener("click", () => {
      if (bridge?.openChannelSettings) bridge.openChannelSettings();
      else this.toast("AYNA BOOK", "Android Alarm Channel settings require WebView bridge");
    });

    document.getElementById("openDndPolicyBtn")?.addEventListener("click", () => {
      if (bridge?.openDndPolicySettings) bridge.openDndPolicySettings();
      else this.toast("AYNA BOOK", "DND Policy settings require WebView bridge");
    });
  }

  _renderAlarmBridgeState() {
    const bridge = window.AynaClockBridge;
    const badge = document.getElementById("nativeAlarmStatus");
    if (!badge) return;

    let cfg = null;
    try {
      if (bridge?.getAlarmConfigJson) {
        cfg = JSON.parse(bridge.getAlarmConfigJson());
      } else {
        cfg = JSON.parse(localStorage.getItem(ALARM_UI_KEY) || "null");
      }
    } catch (_) {}

    if (!cfg) {
      badge.textContent = "Alarm: OFF";
      return;
    }

    const mode = cfg.intervalHours === 1 || cfg.intervalHours === 2
      ? `Every ${cfg.intervalHours}h`
      : `Daily ${String(cfg.hour).padStart(2, "0")}:${String(cfg.minute).padStart(2, "0")}`;
    const dnd = bridge?.canBypassDnd ? (bridge.canBypassDnd() ? "DND: Allowed" : "DND: Channel Check") : "Web Mode";
    badge.textContent = `Alarm: ${cfg.enabled ? "ON" : "OFF"} • ${mode} • ${dnd}`;
  }

  _getSavedMarketTimestamp() {
    try {
      const raw = JSON.parse(localStorage.getItem(MARKET_UI_KEY) || "null");
      return raw?.savedAt || null;
    } catch (_) {
      return null;
    }
  }

  _bindMarketAndStreamsUI() {
    document.getElementById("marketImportFile")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        let items = [];
        if (file.name.toLowerCase().endsWith(".json")) {
          const parsed = JSON.parse(text);
          items = Array.isArray(parsed) ? parsed : (parsed.items || []);
        } else {
          const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          const headers = (lines[0] || "").split(",").map((h) => h.trim().toLowerCase());
          const iName = headers.indexOf("name");
          const iCat = headers.indexOf("category");
          const iPrice = headers.indexOf("price");
          const iUnit = headers.indexOf("unit");
          items = lines.slice(1).map((line, i) => {
            const c = line.split(",").map((x) => x.trim());
            return {
              id: `csv_${i + 1}`,
              name: c[iName] || `Item ${i + 1}`,
              category: c[iCat] || "General",
              price: c[iPrice] || "",
              unit: c[iUnit] || "unit"
            };
          });
        }
        const savedAt = new Date().toISOString();
        localStorage.setItem(MARKET_UI_KEY, JSON.stringify({ savedAt, items }));
        this._renderMarketCatalog();
        this._updateTelemetryBadges({ market: { connected: false, savedAt } });
        this.toast("AYNA BOOK", `Imported ${items.length} market items`);
      } catch (err) {
        this.toast("AYNA BOOK", `Import failed: ${err.message}`);
      }
    });

    document.getElementById("playStream")?.addEventListener("click", () => {
      const url = (document.getElementById("streamInput")?.value || "").trim();
      const player = document.getElementById("streamPlayer");
      if (!url || !player) return this.toast("AYNA BOOK", "সচল HTTPS স্ট্রিম URL দিন।");
      player.src = url;
      player.play().catch((err) => this.toast("AYNA BOOK", err.message));
    });
  }

  _renderMarketCatalog() {
    const grid = document.getElementById("marketImportedGrid");
    if (!grid) return;
    let items = [];
    try {
      items = JSON.parse(localStorage.getItem(MARKET_UI_KEY) || "null")?.items || [];
    } catch (_) {}

    if (!items.length) {
      grid.innerHTML = `<div class="muted">কোনো ভেরিফায়েড মার্কেট ফাইল/ফিড যুক্ত নেই (ভুয়া দাম দেখানো হচ্ছে না)।</div>`;
      return;
    }

    grid.innerHTML = items.slice(0, 60).map((it) => `
      <div class="feature" style="min-height:auto">
        <strong>${this._esc(it.name)}</strong>
        <small>${this._esc(it.category || "General")} • ${this._esc(it.price || "N/A")} / ${this._esc(it.unit || "unit")}</small>
      </div>
    `).join("");
  }

  _bindTelemetryHooksUI() {
    document.querySelectorAll("[data-proxy-fetch]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.getAttribute("data-proxy-fetch");
        const inputId = btn.getAttribute("data-input-id");
        const url = (document.getElementById(inputId)?.value || "").trim();
        const out = document.getElementById(`${key}Output`);
        if (!url) {
          if (out) out.textContent = `${key}: NO_FEED_CONNECTED`;
          this._updateTelemetryBadges({ [key]: { connected: false, savedAt: null } });
          return;
        }
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const text = await res.text();
          if (out) out.textContent = text.slice(0, 1200);
          this._updateTelemetryBadges({ [key]: { connected: true, savedAt: new Date().toISOString() } });
        } catch (err) {
          if (out) out.textContent = `${key} error: ${err.message}`;
          this._updateTelemetryBadges({ [key]: { connected: false, savedAt: null } });
        }
      });
    });
  }

  _updateTelemetryBadges(patch = {}) {
    for (const [key, info] of Object.entries(patch)) {
      const el = document.getElementById(`badge_${key}`);
      if (!el) continue;
      if (info.connected) {
        el.textContent = `${key.toUpperCase()}: LIVE`;
        el.dataset.state = "LIVE";
      } else if (info.savedAt) {
        el.textContent = `${key.toUpperCase()}: CACHED`;
        el.dataset.state = "CACHED_SNAPSHOT";
      } else {
        el.textContent = `${key.toUpperCase()}: NO_FEED_CONNECTED`;
        el.dataset.state = "NO_FEED_CONNECTED";
      }
    }
  }

  destroy() {
    clearInterval(this.clockTimer);
    clearInterval(this.heartbeatTimer);
    this.cleanupIceRecovery?.();
    this.pc?.close?.();
    this.authManager?.destroy();
  }
}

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

window.addEventListener("DOMContentLoaded", () => {
  const app = new AynaBookApp(firebaseConfig);
  window.AynaBook = app;
  app.boot();
});