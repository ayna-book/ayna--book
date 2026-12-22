import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getDatabase, ref as dbRef, push, set, onValue, query, limitToLast } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import { getStorage, ref as sRef, uploadBytesResumable, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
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

const TOTAL_PAGES = 6;
const MARKET_PAGE_SIZE = 30;
const LOCAL_POSTS_KEY = "ayna_posts_fallback_v2";
const DAILY_MARKET_KEY = "ayna_daily_market_v1";
const DM_KEY = "ayna_dm_local_v15";
const safeImport = (p) => import(p).catch(() => null);

class AynaBookCore {
  constructor() {
    this.page = 0;
    this.fontScale = Number(localStorage.getItem("ayna_font_scale") || "1");
    this.blindReader = true;
    this.posts = [];
    this.market = [];
    this.marketSource = "init";
    this.marketPage = 0;
    this.draftAvatar = DEFAULT_AVATAR;
    this.recordedMedia = null;
    this.recorder = null;
    this.chunks = [];
    this.liveStream = null;
    this.postingLock = false;
    this.dmState = JSON.parse(localStorage.getItem(DM_KEY) || "null") || { active: "demo", msgs: {} };
    this.mods = {};
    this.manifestAudit = null;
  }

  esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));

  setPostStatus(msg) {
    const el = document.getElementById("postStatus");
    if (el) el.textContent = msg;
  }

  applyFontScale(next) {
    this.fontScale = Math.max(0.85, Math.min(1.5, Number(next.toFixed(2))));
    document.documentElement.style.setProperty("--font-scale", String(this.fontScale));
    localStorage.setItem("ayna_font_scale", String(this.fontScale));
    this.speak(`লেখার সাইজ ${Math.round(this.fontScale * 100)} শতাংশ`, true);
  }

  speak(text, force = false) {
    if (!force && !this.blindReader) return;
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return;
    const ann = document.getElementById("aynaLiveAnnouncer");
    if (ann) { ann.textContent = ""; setTimeout(() => { ann.textContent = clean; }, 25); }
    if ("speechSynthesis" in window) {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean.slice(0, 800));
        u.lang = document.getElementById("langSelect")?.value || "bn-BD";
        speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  goToPage(idx) {
    this.page = Math.max(0, Math.min(TOTAL_PAGES - 1, Number(idx) || 0));
    const track = document.getElementById("pagesTrack");
    const pages = [...document.querySelectorAll("#pagesTrack > .page")];
    const btns = [...document.querySelectorAll("#bottomDock button")];
    if (track) {
      track.classList.remove("dragging");
      track.style.transform = `translateX(-${this.page * (100 / TOTAL_PAGES)}%)`;
    }
    btns.forEach((b, i) => b.classList.toggle("active", i === this.page));
    const active = pages[this.page];
    if (active) {
      active.scrollTop = 0;
      this.speak(`${active.dataset.title || ""} পেজ`, false);
    }
  }

  async boot() {
    document.documentElement.style.setProperty("--font-scale", String(this.fontScale));
    this.app = initializeApp(firebaseConfig);
    this.db = getDatabase(this.app);
    this.storage = getStorage(this.app);

    this.authCtl = initAuthController(this.app, (u) => {
      const p = this.authCtl.readProfile();
      this.draftAvatar = p.avatar || DEFAULT_AVATAR;
      const av = document.getElementById("drawerAvatarPreview");
      if (av) av.src = this.draftAvatar;
      document.getElementById("currentUserName").textContent = p.name || u?.email || "Member";
      document.getElementById("authStatusText").textContent = u ? (u.isAnonymous ? "Guest" : u.email) : "Signed out";
    });

    this.bindUI();
    this.bindSwipe();
    this.loadLocalPosts();
    this.subscribePosts();
    this.renderDm();
    await this.syncDailyMarket();
    setInterval(() => { this.syncDailyMarket(); }, 24 * 60 * 60 * 1000);
    await this.loadModules();
    await this.loadManifestModules();
    this.renderAudit();
    this.goToPage(0);
  }

  async loadModules() {
    const names = [
      "officer-module.js", "messenger.js", "messenger-bind.js", "market-importer.js",
      "market-delta-worker.js", "ayna-signaling-restart.js", "ayna-audit-bridge.js",
      "ayna-alert-relay.js", "ayna-media-cache-guard.js", "ayna-token-refresh-client.js"
    ];
    const res = await Promise.all(names.map((n) => safeImport(`./${n}`)));
    names.forEach((n, i) => { this.mods[n] = Boolean(res[i]); });
  }

  async loadManifestModules() {
    try {
      const res = await fetch("./modules-manifest.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const manifest = await res.json();
      const jsFiles = (manifest.files || []).filter((f) => f.ext === ".js" && !/app\.js$|auth\.js$/.test(f.path));
      const settled = await Promise.allSettled(jsFiles.map((f) => import(f.path)));
      const loaded = settled.filter((s) => s.status === "fulfilled").length;
      const failed = jsFiles.filter((_, i) => settled[i].status === "rejected").map((f) => f.path);
      this.manifestAudit = {
        manifestTotal: manifest.count,
        jsChecked: jsFiles.length,
        jsLoaded: loaded,
        jsFailedSample: failed.slice(0, 25)
      };
    } catch (err) {
      this.manifestAudit = { error: err.message };
    }
  }

  renderAudit() {
    const out = document.getElementById("moduleAuditOut");
    if (!out) return;
    out.textContent = JSON.stringify({
      checkedAt: new Date().toISOString(),
      hasNativeClockBridge: Boolean(window.AynaClockBridge),
      marketCount: this.market.length,
      marketSource: this.marketSource,
      coreModules: this.mods,
      manifestAudit: this.manifestAudit
    }, null, 2);
  }

  bindUI() {
    const drawer = document.getElementById("settingsDrawer");
    document.getElementById("menuBarBtn")?.addEventListener("click", () => drawer?.classList.toggle("open"));
    document.getElementById("closeDrawerBtn")?.addEventListener("click", () => drawer?.classList.remove("open"));
    document.getElementById("scrollTopBtn")?.addEventListener("click", () => {
      const pages = [...document.querySelectorAll("#pagesTrack > .page")];
      if (pages[this.page]) pages[this.page].scrollTop = 0;
      drawer?.classList.remove("open");
    });

    document.querySelectorAll("#bottomDock button").forEach((b) =>
      b.addEventListener("click", () => this.goToPage(Number(b.dataset.page)))
    );

    document.getElementById("fontSmallerBtn")?.addEventListener("click", () => this.applyFontScale(this.fontScale - 0.1));
    document.getElementById("fontResetBtn")?.addEventListener("click", () => this.applyFontScale(1));
    document.getElementById("fontLargerBtn")?.addEventListener("click", () => this.applyFontScale(this.fontScale + 0.1));

    document.getElementById("blindReaderBtn")?.addEventListener("click", (e) => {
      this.blindReader = !this.blindReader;
      e.currentTarget.textContent = this.blindReader ? "অন্ধ রিডার: ON" : "অন্ধ রিডার: OFF";
      this.speak(this.blindReader ? "অন্ধ রিডার চালু" : "অন্ধ রিডার বন্ধ", true);
    });
    const readActive = () => this.speak(document.querySelectorAll("#pagesTrack > .page")[this.page]?.innerText || "", true);
    document.getElementById("readScreenBtn")?.addEventListener("click", readActive);
    document.getElementById("readPageBtn")?.addEventListener("click", readActive);
    document.getElementById("speakNowBtn")?.addEventListener("click", () => {
      const msg = `এখন সময় ${new Date().toLocaleTimeString("bn-BD")}`;
      this.speak(msg, true);
      window.AynaClockBridge?.speakNow?.(msg);
    });

    document.getElementById("regAvatarInput")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        this.draftAvatar = String(r.result || DEFAULT_AVATAR);
        const av = document.getElementById("drawerAvatarPreview");
        if (av) av.src = this.draftAvatar;
      };
      r.readAsDataURL(f);
    });

    document.getElementById("drawerSaveProfileBtn")?.addEventListener("click", async () => {
      await this.authCtl.saveProfile({
        name: document.getElementById("drawerProfileName")?.value.trim() || "",
        phone: document.getElementById("drawerPhone")?.value.trim() || "",
        avatar: this.draftAvatar
      });
      this.speak("প্রোফাইল সেভ হয়েছে", true);
    });

    document.getElementById("registerBtn")?.addEventListener("click", async () => {
      try {
        await this.authCtl.register({
          email: document.getElementById("regEmail")?.value.trim() || "",
          password: document.getElementById("regPass")?.value || "",
          confirmPassword: document.getElementById("regConfirm")?.value || "",
          name: document.getElementById("drawerProfileName")?.value.trim() || "",
          phone: document.getElementById("drawerPhone")?.value.trim() || "",
          avatar: this.draftAvatar
        });
        this.speak("রেজিস্ট্রেশন সফল", true);
      } catch (err) { this.speak(formatAuthError(err), true); }
    });

    document.getElementById("loginBtn")?.addEventListener("click", async () => {
      try {
        await this.authCtl.login(
          document.getElementById("loginEmail")?.value.trim() || "",
          document.getElementById("loginPass")?.value || ""
        );
        this.speak("লগইন সফল", true);
      } catch (err) { this.speak(formatAuthError(err), true); }
    });

    document.getElementById("forgotBtn")?.addEventListener("click", async () => {
      try {
        await this.authCtl.resetPassword(document.getElementById("loginEmail")?.value.trim() || "");
        this.speak("রিসেট লিংক পাঠানো হয়েছে", true);
      } catch (err) { this.speak(formatAuthError(err), true); }
    });
    document.getElementById("logoutBtn")?.addEventListener("click", () => this.authCtl.logout());

    const startRec = async (mode, btn) => {
      if (!this.recorder || this.recorder.state === "inactive") {
        const stream = await navigator.mediaDevices.getUserMedia(mode === "video" ? { video: true, audio: true } : { audio: true });
        this.chunks = [];
        this.recorder = new MediaRecorder(stream);
        this.recorder.ondataavailable = (ev) => { if (ev.data.size) this.chunks.push(ev.data); };
        this.recorder.onstop = () => {
          const mime = mode === "video" ? "video/webm" : "audio/webm";
          this.recordedMedia = new File([new Blob(this.chunks, { type: mime })], `${mode}_${Date.now()}.webm`, { type: mime });
          stream.getTracks().forEach((t) => t.stop());
          this.setPostStatus(`সংরক্ষিত: ${this.recordedMedia.name}`);
        };
        this.recorder.start();
        btn.textContent = "⏹️ বন্ধ";
      } else {
        this.recorder.stop();
        btn.textContent = mode === "video" ? "🎥 ভিডিও" : "🎙️ অডিও";
      }
    };
    document.getElementById("recordAudioBtn")?.addEventListener("click", (e) => startRec("audio", e.currentTarget));
    document.getElementById("recordVideoBtn")?.addEventListener("click", (e) => startRec("video", e.currentTarget));

    document.getElementById("toggleLiveCamBtn")?.addEventListener("click", async (e) => {
      const vid = document.getElementById("livePreviewVideo");
      if (!this.liveStream) {
        this.liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        vid.srcObject = this.liveStream;
        vid.style.display = "block";
        e.currentTarget.textContent = "⏹️ লাইভ বন্ধ";
      } else {
        this.liveStream.getTracks().forEach((t) => t.stop());
        this.liveStream = null;
        vid.style.display = "none";
        e.currentTarget.textContent = "🔴 লাইভ ভিডিও";
      }
    });

    document.getElementById("publishPostBtn")?.addEventListener("click", async (e) => {
      e.preventDefault();
      if (this.postingLock) return;
      this.postingLock = true;
      try {
        document.activeElement?.blur?.();
        const textarea = document.getElementById("postInput");
        const fileInput = document.getElementById("mediaFileInput");
        const text = (textarea?.value || "").trim();
        const file = fileInput?.files?.[0] || this.recordedMedia;
        if (!text && !file) { this.setPostStatus("লেখা বা ফাইল দিন।"); return; }

        let mediaUrl = "", mediaType = file?.type || "";
        if (file) {
          this.setPostStatus("মিডিয়া আপলোড হচ্ছে...");
          try {
            const ref = sRef(this.storage, `posts_media/${Date.now()}_${file.name || "media.webm"}`);
            const task = uploadBytesResumable(ref, file);
            await new Promise((res, rej) => task.on("state_changed", null, rej, res));
            mediaUrl = await getDownloadURL(task.snapshot.ref);
          } catch (err) {
            mediaUrl = URL.createObjectURL(file);
            this.setPostStatus(`Storage ব্লক (${err.code || err.message}) — লোকাল প্রিভিউ যুক্ত হয়েছে।`);
          }
        }

        const ref = push(dbRef(this.db, "posts"));
        const post = {
          postId: ref.key || String(Date.now()),
          authorName: this.authCtl.readProfile().name || "Member",
          text, mediaUrl, mediaType, createdAt: Date.now()
        };

        try {
          await set(ref, post);
          this.setPostStatus("পোস্ট প্রকাশিত হয়েছে।");
        } catch (err) {
          const prev = JSON.parse(localStorage.getItem(LOCAL_POSTS_KEY) || "[]");
          const next = [post, ...prev].slice(0, 60);
          localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(next));
          this.posts = next;
          this.renderFeed();
          this.setPostStatus(`RTDB অনুমতি নেই (${err.code || err.message}) — লোকাল ফিডে পোস্ট যুক্ত হয়েছে।`);
        }

        if (textarea) textarea.value = "";
        if (fileInput) fileInput.value = "";
        this.recordedMedia = null;
        this.speak("পোস্ট প্রকাশিত হয়েছে", true);
      } finally {
        this.postingLock = false;
      }
    });

    document.getElementById("dmSendBtn")?.addEventListener("click", () => {
      const inp = document.getElementById("dmInput");
      const txt = (inp?.value || "").trim();
      if (!txt) return;
      (this.dmState.msgs[this.dmState.active] ||= []).push({ by: this.authCtl.readProfile().name || "You", text: txt });
      localStorage.setItem(DM_KEY, JSON.stringify(this.dmState));
      inp.value = "";
      this.renderDm();
    });

    document.getElementById("loadBulkMarketBtn")?.addEventListener("click", () => { this.syncDailyMarket(); });
    document.getElementById("marketCatSelect")?.addEventListener("change", () => { this.marketPage = 0; this.renderMarket(); });
    document.getElementById("marketSearch")?.addEventListener("input", () => { this.marketPage = 0; this.renderMarket(); });
    document.getElementById("marketPrevBtn")?.addEventListener("click", () => { this.marketPage = Math.max(0, this.marketPage - 1); this.renderMarket(); });
    document.getElementById("marketNextBtn")?.addEventListener("click", () => { this.marketPage += 1; this.renderMarket(); });
    document.getElementById("openCategorySheetBtn")?.addEventListener("click", () => {
      const cat = document.getElementById("marketCatSelect")?.value || "ALL";
      const list = this.market.filter((i) => cat === "ALL" || i.category === cat);
      const sheet = document.getElementById("marketCategorySheet");
      const rows = list.slice(0, 100).map((i) =>
        `<tr><td>${this.esc(i.id)}</td><td>${this.esc(i.name)}</td><td>${this.esc(i.category)}</td><td>${this.esc(i.price)}</td></tr>`
      ).join("");
      sheet.innerHTML = `
        <div class="row" style="justify-content:space-between">
          <strong>${this.esc(cat)} মূল্য তালিকা (${list.length}টি)</strong>
          <button id="closeCatSheetBtn" type="button">বন্ধ</button>
        </div>
        <table><thead><tr><th>ID</th><th>নাম</th><th>মার্কেট</th><th>মূল্য</th></tr></thead><tbody>${rows}</tbody></table>
      `;
      sheet.style.display = "block";
      document.getElementById("closeCatSheetBtn")?.addEventListener("click", () => { sheet.style.display = "none"; });
    });

    document.getElementById("playStreamBtn")?.addEventListener("click", () => {
      const url = (document.getElementById("streamUrlInput")?.value || "").trim();
      const player = document.getElementById("radioAudioPlayer");
      if (!url || !player) return;
      player.src = url;
      player.play().catch(() => {});
    });

    document.getElementById("checkGpsBtn")?.addEventListener("click", () => {
      const out = document.getElementById("gpsMonitorOut");
      if (!navigator.geolocation) { out.textContent = "Geolocation সমর্থিত নয়।"; return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude, accuracy, speed } = pos.coords;
          const status = accuracy > 120 ? "HIGH_DRIFT_OR_JAMMING_SUSPECTED" : "NOMINAL";
          out.textContent = JSON.stringify({ latitude, longitude, accuracy, speed, status }, null, 2);
        },
        (err) => { out.textContent = JSON.stringify({ error: err.message, status: "SIGNAL_LOST" }, null, 2); },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });

    document.getElementById("fetchAlertsBtn")?.addEventListener("click", async () => {
      const mod = await safeImport("./ayna-alert-relay.js");
      const data = mod?.fetchNormalizedEarthAlerts ? await mod.fetchNormalizedEarthAlerts() : { error: "relay missing" };
      document.getElementById("alertsOut").textContent = JSON.stringify(data, null, 2);
      this.speak(`NOAA ${data.noaa?.length || 0} এবং USGS ${data.usgs?.length || 0} অ্যালার্ট`, true);
    });
  }

  async syncDailyMarket() {
    const today = new Date().toISOString().slice(0, 10);
    try {
      const res = await fetch(`./products.json?day=${today}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
        if (items.length) {
          this.market = items;
          this.marketSource = `live:${today}`;
          localStorage.setItem(DAILY_MARKET_KEY, JSON.stringify({ date: today, items }));
          this.renderMarket();
          this.renderAudit();
          return;
        }
      }
    } catch (_) {}

    const cached = JSON.parse(localStorage.getItem(DAILY_MARKET_KEY) || "null");
    if (cached?.items?.length) {
      this.market = cached.items;
      this.marketSource = `cache:${cached.date || today}`;
      this.renderMarket();
      this.renderAudit();
      return;
    }

    const cats = ["Agriculture", "Construction", "Grocery", "Fish", "Gold", "EV", "Medicine"];
    this.market = Array.from({ length: 5000 }, (_, i) => {
      const category = cats[i % cats.length];
      return { id: `mk-${i + 1}`, name: `${category} Item #${i + 1}`, category, price: `${150 + (i % 900) * 10} BDT`, updatedDate: today };
    });
    this.marketSource = `local-seed:${today}`;
    localStorage.setItem(DAILY_MARKET_KEY, JSON.stringify({ date: today, items: this.market }));
    this.renderMarket();
    this.renderAudit();
  }

  renderDm() {
    const box = document.getElementById("dmMessages");
    if (!box) return;
    const list = this.dmState.msgs[this.dmState.active] || [];
    box.innerHTML = list.map((m) => `<div class="muted">${this.esc(m.by)}: ${this.esc(m.text)}</div>`).join("");
  }

  renderMarket() {
    const cat = document.getElementById("marketCatSelect")?.value || "ALL";
    const q = (document.getElementById("marketSearch")?.value || "").trim().toLowerCase();
    const filtered = this.market.filter((m) =>
      (cat === "ALL" || m.category === cat) &&
      (!q || m.name.toLowerCase().includes(q) || String(m.price || "").toLowerCase().includes(q))
    );
    const totalPages = Math.max(1, Math.ceil(filtered.length / MARKET_PAGE_SIZE));
    this.marketPage = Math.min(this.marketPage, totalPages - 1);
    const slice = filtered.slice(this.marketPage * MARKET_PAGE_SIZE, (this.marketPage + 1) * MARKET_PAGE_SIZE);
    document.getElementById("marketMeta").textContent = `মোট পণ্য: ${filtered.length} | Page ${this.marketPage + 1} / ${totalPages} | ${this.marketSource}`;
    document.getElementById("marketGrid").innerHTML = slice.map((m) =>
      `<div class="card"><strong>${this.esc(m.name)}</strong><div class="muted">${this.esc(m.category)} • ${this.esc(m.price)}</div></div>`
    ).join("");
  }

  bindSwipe() {
    const stage = document.getElementById("stage");
    if (!stage) return;
    let sx = 0, sy = 0, axis = null;
    stage.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || e.target.closest("input,textarea,select,video,audio")) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; axis = null;
    }, { passive: true });
    stage.addEventListener("touchmove", (e) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (!axis && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? "x" : "y";
      if (axis === "x") e.preventDefault();
    }, { passive: false });
    stage.addEventListener("touchend", (e) => {
      const dx = (e.changedTouches[0]?.clientX ?? sx) - sx;
      if (axis === "x" && Math.abs(dx) > 65) this.goToPage(this.page + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }

  loadLocalPosts() {
    try { this.posts = JSON.parse(localStorage.getItem(LOCAL_POSTS_KEY) || "[]"); } catch { this.posts = []; }
    this.renderFeed();
  }

  subscribePosts() {
    onValue(query(dbRef(this.db, "posts"), limitToLast(25)), (snap) => {
      const val = snap.val() || {};
      const remote = Object.entries(val).map(([k, v]) => ({ ...v, postId: v?.postId || k })).reverse();
      if (remote.length) {
        this.posts = remote;
        this.renderFeed();
      }
    }, () => {});
  }

  renderFeed() {
    const el = document.getElementById("feedList");
    if (!el) return;
    el.innerHTML = this.posts.map((p) => {
      const media = p.mediaUrl
        ? (p.mediaType?.startsWith("video/")
            ? `<video controls src="${this.esc(p.mediaUrl)}"></video>`
            : p.mediaType?.startsWith("audio/")
              ? `<audio controls src="${this.esc(p.mediaUrl)}"></audio>`
              : `<img src="${this.esc(p.mediaUrl)}" alt="" style="width:100%;border-radius:12px;margin-top:8px" />`)
        : "";
      return `<article class="card"><strong>${this.esc(p.authorName || "Member")}</strong><p style="white-space:pre-line">${this.esc(p.text || "")}</p>${media}</article>`;
    }).join("");
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const core = new AynaBookCore();
  window.AynaBook = core;
  core.boot();
});