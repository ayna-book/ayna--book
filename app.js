import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getDatabase, ref as dbRef, push, set, remove, onValue, query, limitToLast
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  getStorage, ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { DEFAULT_AVATAR, formatAuthError, initAuthController } from "./auth.js";

export const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

const POSTS_KEY = "ayna_posts_meta_v15";
const DM_KEY = "ayna_dm_local_v15";
const TOTAL_PAGES = 6;

const safeImport = (path) => import(path).catch(() => null);

const showToast = (title, msg) => {
  const el = document.getElementById("aynaToast");
  if (!el) return;
  el.textContent = `${title}: ${msg}`;
  el.classList.add("show");
  clearTimeout(window.__aynaToastT);
  window.__aynaToastT = setTimeout(() => el.classList.remove("show"), 3200);
};

class AynaBookApp {
  constructor(cfg) {
    this.cfg = cfg;
    this.currentPage = 0;
    this.autoTts = false;
    this.posts = [];
    this.marketItems = [];
    this.marketPage = 0;
    this.marketPageSize = 24;
    this.dmState = JSON.parse(localStorage.getItem(DM_KEY) || "null") || { friends: ["demo"], active: "demo", msgs: {} };
    this.mods = {};
  }

  _esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));

  speak(text) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    const ann = document.getElementById("aynaLiveAnnouncer");
    if (ann) { ann.textContent = ""; setTimeout(() => { ann.textContent = clean; }, 30); }
    if ("speechSynthesis" in window) {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean.slice(0, 600));
        u.lang = document.getElementById("langSelect")?.value || "bn-BD";
        speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  goToPage(index) {
    this.currentPage = Math.max(0, Math.min(TOTAL_PAGES - 1, Number(index) || 0));
    const track = document.getElementById("pagesTrack");
    const pages = [...document.querySelectorAll("#pagesTrack > .page")];
    const dockButtons = [...document.querySelectorAll("#bottomDock button")];
    if (track) {
      track.classList.remove("dragging");
      track.style.transform = `translateX(-${this.currentPage * (100 / TOTAL_PAGES)}%)`;
    }
    dockButtons.forEach((b, i) => b.classList.toggle("active", i === this.currentPage));
    pages.forEach((p, i) => {
      if (i === this.currentPage) p.scrollTop = 0;
    });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo(0, 0);
    const active = pages[this.currentPage];
    if (this.autoTts && active) this.speak(`${active.dataset.title || ""} পেজ`);
  }

  async boot() {
    this.app = initializeApp(this.cfg);
    this.db = getDatabase(this.app);
    this.storage = getStorage(this.app);

    this._bindChrome();
    this._bindSwipe();
    this._bindComposer();
    this._bindMarket();
    this._bindDm();
    this._bindAlerts();
    this._loadLocalPosts();
    this._subscribePosts();

    const drawer = document.getElementById("settingsDrawer");
    let draftAvatar = null;

    this.authCtl = initAuthController(this.app, (user) => {
      const profile = this.authCtl.readProfile();
      const name = profile.name || user?.email?.split("@")[0] || (user ? `Member_${user.uid.slice(0, 5)}` : "Signed out");
      const nameEl = document.getElementById("currentUserName");
      const statusEl = document.getElementById("authStatusText");
      const avatarEl = document.getElementById("currentUserAvatar");
      const inputEl = document.getElementById("drawerProfileName");
      const phoneEl = document.getElementById("drawerPhone");
      if (nameEl) nameEl.textContent = name;
      if (statusEl) statusEl.textContent = user ? (user.isAnonymous ? "Guest" : user.email) : "Signed out";
      if (avatarEl) avatarEl.src = draftAvatar || profile.avatar || DEFAULT_AVATAR;
      if (inputEl && profile.name) inputEl.value = profile.name;
      if (phoneEl && profile.phone) phoneEl.value = profile.phone;
      this._renderFeed();
    });

    document.getElementById("regPhotoInput")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        draftAvatar = String(r.result || DEFAULT_AVATAR);
        const av = document.getElementById("currentUserAvatar");
        if (av) av.src = draftAvatar;
      };
      r.readAsDataURL(f);
    });

    document.getElementById("drawerSaveProfileBtn")?.addEventListener("click", async () => {
      const name = (document.getElementById("drawerProfileName")?.value || "").trim();
      const phone = (document.getElementById("drawerPhone")?.value || "").trim();
      await this.authCtl.saveProfile({ name, phone, avatar: draftAvatar || this.authCtl.readProfile().avatar });
      showToast("প্রোফাইল", "সংরক্ষিত হয়েছে");
      this._renderFeed();
    });

    document.getElementById("registerBtn")?.addEventListener("click", async () => {
      try {
        await this.authCtl.register({
          email: (document.getElementById("regEmail")?.value || "").trim(),
          password: document.getElementById("regPass")?.value || "",
          confirmPassword: document.getElementById("regConfirm")?.value || "",
          name: (document.getElementById("drawerProfileName")?.value || "").trim(),
          phone: (document.getElementById("drawerPhone")?.value || "").trim(),
          avatar: draftAvatar || DEFAULT_AVATAR
        });
        showToast("Auth", "রেজিস্ট্রেশন সফল");
      } catch (e) { showToast("Auth", formatAuthError(e)); }
    });

    document.getElementById("loginBtn")?.addEventListener("click", async () => {
      try {
        await this.authCtl.login(
          (document.getElementById("regEmail")?.value || "").trim(),
          document.getElementById("regPass")?.value || ""
        );
        showToast("Auth", "লগইন সফল");
      } catch (e) { showToast("Auth", formatAuthError(e)); }
    });

    document.getElementById("forgotBtn")?.addEventListener("click", async () => {
      try {
        await this.authCtl.resetPassword((document.getElementById("regEmail")?.value || "").trim());
        showToast("Reset", "রিসেট লিংক পাঠানো হয়েছে");
      } catch (e) { showToast("Reset", formatAuthError(e)); }
    });

    document.getElementById("logoutBtn")?.addEventListener("click", () => this.authCtl.logout());
    document.getElementById("closeDrawerBtn")?.addEventListener("click", () => drawer?.classList.remove("open"));
    document.getElementById("scrollTopBtn")?.addEventListener("click", () => {
      const pages = [...document.querySelectorAll("#pagesTrack > .page")];
      if (pages[this.currentPage]) pages[this.currentPage].scrollTop = 0;
      drawer?.classList.remove("open");
    });

    await this._loadRepoModules();
    this.goToPage(0);
  }

  async _loadRepoModules() {
    const names = [
      "officer-module.js", "messenger.js", "messenger-bind.js", "market-importer.js",
      "market-delta-worker.js", "ayna-signaling-restart.js", "ayna-audit-bridge.js",
      "ayna-alert-relay.js", "ayna-media-cache-guard.js", "ayna-token-refresh-client.js"
    ];
    const loaded = await Promise.all(names.map((n) => safeImport(`./${n}`)));
    names.forEach((n, i) => { this.mods[n] = Boolean(loaded[i]); });
    const auditEl = document.getElementById("moduleAuditOut");
    if (auditEl) {
      auditEl.textContent = JSON.stringify({
        loadedAt: new Date().toISOString(),
        hasNativeClockBridge: Boolean(window.AynaClockBridge),
        modules: this.mods
      }, null, 2);
    }
  }

  _bindChrome() {
    const drawer = document.getElementById("settingsDrawer");
    document.querySelectorAll("#bottomDock button").forEach((b) =>
      b.addEventListener("click", () => this.goToPage(Number(b.dataset.page)))
    );
    document.getElementById("eqDrawerBtn")?.addEventListener("click", () => drawer?.classList.toggle("open"));
    document.getElementById("qrDotsBtn")?.addEventListener("click", () => { location.href = "./qr-global.html"; });
    document.getElementById("themeToggleBtn")?.addEventListener("click", () => document.body.classList.toggle("light-mode"));
    document.getElementById("autoTtsBtn")?.addEventListener("click", (e) => {
      this.autoTts = !this.autoTts;
      e.currentTarget.textContent = this.autoTts ? "Auto-TTS: ON" : "Auto-TTS: OFF";
      this.speak(this.autoTts ? "অটো টিটিএস চালু" : "অটো টিটিএস বন্ধ");
    });
    document.getElementById("speakNowBtn")?.addEventListener("click", () => {
      const msg = `এখন সময় ${new Date().toLocaleTimeString("bn-BD")}`;
      this.speak(msg);
      window.AynaClockBridge?.speakNow?.(msg);
    });
  }

  _bindSwipe() {
    const stage = document.getElementById("stage");
    const pages = [...document.querySelectorAll("#pagesTrack > .page")];
    if (!stage) return;
    let sx = 0, sy = 0, tracking = false, axis = null;
    stage.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || e.target.closest("input,textarea,select,video,audio")) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true; axis = null;
    }, { passive: true });
    stage.addEventListener("touchmove", (e) => {
      if (!tracking || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (!axis && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? "x" : "y";
      if (axis === "x") e.preventDefault();
    }, { passive: false });
    stage.addEventListener("touchend", (e) => {
      if (!tracking) return; tracking = false;
      const dx = (e.changedTouches[0]?.clientX ?? sx) - sx;
      const dy = (e.changedTouches[0]?.clientY ?? sy) - sy;
      const active = pages[this.currentPage];
      if (axis === "x" && Math.abs(dx) > 60) this.goToPage(this.currentPage + (dx < 0 ? 1 : -1));
      else if (axis === "y" && dy < -110 && active && active.scrollTop + active.clientHeight >= active.scrollHeight - 6) this.goToPage(this.currentPage + 1);
      else if (axis === "y" && dy > 110 && active && active.scrollTop <= 0) this.goToPage(this.currentPage - 1);
    }, { passive: true });
  }

  _bindComposer() {
    document.getElementById("publishPostBtn")?.addEventListener("click", async () => {
      const ta = document.getElementById("postInput");
      const text = (ta?.value || "").trim();
      if (!text) return;
      const profile = this.authCtl?.readProfile() || {};
      const user = this.authCtl?.auth?.currentUser;
      const ref = push(dbRef(this.db, "posts"));
      const post = {
        postId: ref.key,
        authorName: profile.name || user?.email?.split("@")[0] || "Guest",
        authorAvatar: profile.avatar || DEFAULT_AVATAR,
        text,
        createdAt: Date.now()
      };
      await set(ref, post).catch(() => {});
      this.posts = [post, ...this.posts];
      localStorage.setItem(POSTS_KEY, JSON.stringify(this.posts.slice(0, 50)));
      if (ta) ta.value = "";
      this._renderFeed();
    });
  }

  _loadLocalPosts() {
    try { this.posts = JSON.parse(localStorage.getItem(POSTS_KEY) || "[]"); } catch { this.posts = []; }
    this._renderFeed();
  }

  _subscribePosts() {
    onValue(query(dbRef(this.db, "posts"), limitToLast(30)), (snap) => {
      const val = snap.val() || {};
      const list = Object.entries(val).map(([k, v]) => ({ ...v, postId: v?.postId || k })).reverse();
      if (list.length) {
        this.posts = list;
        localStorage.setItem(POSTS_KEY, JSON.stringify(this.posts.slice(0, 50)));
      }
      this._renderFeed();
    });
  }

  _renderFeed() {
    const el = document.getElementById("feedList");
    if (!el) return;
    if (!this.posts.length) { el.innerHTML = `<div class="card muted">কোনো পোস্ট নেই।</div>`; return; }
    el.innerHTML = this.posts.map((p) => `
      <article class="card">
        <div class="row">
          <img src="${this._esc(p.authorAvatar || DEFAULT_AVATAR)}" class="avatar" alt="" />
          <div><strong>${this._esc(p.authorName || "সদস্য")}</strong></div>
        </div>
        <p style="margin:10px 0 0;white-space:pre-line">${this._esc(p.text || "")}</p>
      </article>
    `).join("");
  }

  _bindMarket() {
    document.getElementById("seedMarketBtn")?.addEventListener("click", () => {
      this.marketItems = Array.from({ length: 120 }, (_, i) => ({
        id: i + 1, name: `পণ্য #${i + 1}`, category: i % 2 === 0 ? "Agriculture" : "Market", price: `${100 + i} BDT`
      }));
      this.marketPage = 0;
      this._renderMarket();
    });
    document.getElementById("marketSearch")?.addEventListener("input", () => { this.marketPage = 0; this._renderMarket(); });
    this._renderMarket();
  }

  _renderMarket() {
    const grid = document.getElementById("marketGrid");
    if (!grid) return;
    const q = (document.getElementById("marketSearch")?.value || "").trim().toLowerCase();
    const filtered = this.marketItems.filter((x) => !q || x.name.toLowerCase().includes(q) || x.category.toLowerCase().includes(q));
    const slice = filtered.slice(this.marketPage * this.marketPageSize, (this.marketPage + 1) * this.marketPageSize);
    grid.innerHTML = slice.length
      ? slice.map((x) => `<div class="card"><strong>${this._esc(x.name)}</strong><div class="muted">${this._esc(x.category)} • ${this._esc(x.price)}</div></div>`).join("")
      : `<div class="muted">কোনো পণ্য তালিকা নেই।</div>`;
  }

  _bindDm() {
    const render = () => {
      const box = document.getElementById("dmMessages");
      if (!box) return;
      const list = this.dmState.msgs[this.dmState.active] || [];
      box.innerHTML = list.map((m) => `<div class="muted">${this._esc(m.by)}: ${this._esc(m.text)}</div>`).join("");
    };
    render();
    document.getElementById("dmSendBtn")?.addEventListener("click", () => {
      const inp = document.getElementById("dmInput");
      const txt = (inp?.value || "").trim();
      if (!txt) return;
      const by = this.authCtl?.readProfile()?.name || "You";
      (this.dmState.msgs[this.dmState.active] ||= []).push({ by, text: txt });
      localStorage.setItem(DM_KEY, JSON.stringify(this.dmState));
      if (inp) inp.value = "";
      render();
    });
  }

  _bindAlerts() {
    document.getElementById("fetchAlertsBtn")?.addEventListener("click", async () => {
      const out = document.getElementById("alertsOut");
      try {
        const res = await fetch("https://api.weather.gov/alerts/active?limit=5", { headers: { Accept: "application/geo+json" } });
        const json = await res.json();
        const count = Array.isArray(json.features) ? json.features.length : 0;
        if (out) out.textContent = JSON.stringify({ us_noaa_count: count, checkedAt: new Date().toISOString() }, null, 2);
      } catch (e) {
        if (out) out.textContent = JSON.stringify({ error: e.message }, null, 2);
      }
    });
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new AynaBookApp(firebaseConfig);
  window.AynaBook = app;
  app.boot();
});