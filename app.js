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
const safeImport = (p) => import(p).catch(() => null);

class AynaBookCore {
  constructor() {
    this.page = 0;
    this.fontScale = Number(localStorage.getItem("ayna_font_scale") || "1");
    this.blindReader = true;
    this.posts = [];
    this.market = [];
    this.marketPage = 0;
    this.draftAvatar = DEFAULT_AVATAR;
    this.recordedMedia = null;
    this.recorder = null;
    this.chunks = [];
    this.liveStream = null;
    this.mods = {};
  }

  esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));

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
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean.slice(0, 800));
      u.lang = document.getElementById("langSelect")?.value || "bn-BD";
      speechSynthesis.speak(u);
    }
  }

  goToPage(idx) {
    this.page = Math.max(0, Math.min(TOTAL_PAGES - 1, idx));
    const track = document.getElementById("pagesTrack");
    const pages = [...document.querySelectorAll("#pagesTrack > .page")];
    const btns = [...document.querySelectorAll("#bottomDock button")];
    if (track) track.style.transform = `translateX(-${this.page * (100 / TOTAL_PAGES)}%)`;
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
    this.subscribePosts();
    this.generateBulkMarket(5000);
    await this.loadModules();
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
    const out = document.getElementById("moduleAuditOut");
    if (out) {
      out.textContent = JSON.stringify({
        checkedAt: new Date().toISOString(),
        hasNativeClockBridge: Boolean(window.AynaClockBridge),
        marketCount: this.market.length,
        modules: this.mods
      }, null, 2);
    }
  }

  bindUI() {
    const drawer = document.getElementById("settingsDrawer");
    document.getElementById("menuBarBtn")?.addEventListener("click", () => drawer?.classList.toggle("open"));
    document.getElementById("closeDrawerBtn")?.addEventListener("click", () => drawer?.classList.remove("open"));
    document.querySelectorAll("#bottomDock button").forEach((b) => b.addEventListener("click", () => this.goToPage(Number(b.dataset.page))));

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
    document.getElementById("speakNowBtn")?.addEventListener("click", () => this.speak(`এখন সময় ${new Date().toLocaleTimeString("bn-BD")}`, true));

    // Registration Avatar Upload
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

    // Media Recording (Audio & Video) + Live Camera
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
          document.getElementById("mediaDraftStatus").textContent = `সংরক্ষিত: ${this.recordedMedia.name}`;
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

    document.getElementById("publishPostBtn")?.addEventListener("click", async () => {
      const text = (document.getElementById("postInput")?.value || "").trim();
      const file = document.getElementById("mediaFileInput")?.files?.[0] || this.recordedMedia;
      if (!text && !file) return;
      let mediaUrl = "", mediaType = "";
      if (file) {
        mediaType = file.type || "application/octet-stream";
        const ref = sRef(this.storage, `posts_media/${Date.now()}_${file.name}`);
        await uploadBytesResumable(ref, file);
        mediaUrl = await getDownloadURL(ref);
      }
      const ref = push(dbRef(this.db, "posts"));
      await set(ref, {
        postId: ref.key,
        authorName: this.authCtl.readProfile().name || "Member",
        text, mediaUrl, mediaType, createdAt: Date.now()
      });
      document.getElementById("postInput").value = "";
      document.getElementById("mediaFileInput").value = "";
      document.getElementById("mediaDraftStatus").textContent = "";
      this.recordedMedia = null;
      this.speak("পোস্ট প্রকাশিত হয়েছে", true);
    });

    // Market controls
    document.getElementById("loadBulkMarketBtn")?.addEventListener("click", () => { this.generateBulkMarket(5000); this.renderMarket(); });
    document.getElementById("marketCategorySelect")?.addEventListener("change", () => { this.marketPage = 0; this.renderMarket(); });
    document.getElementById("marketSearch")?.addEventListener("input", () => { this.marketPage = 0; this.renderMarket(); });
    document.getElementById("marketPrevBtn")?.addEventListener("click", () => { this.marketPage = Math.max(0, this.marketPage - 1); this.renderMarket(); });
    document.getElementById("marketNextBtn")?.addEventListener("click", () => { this.marketPage += 1; this.renderMarket(); });

    // Real NOAA + USGS Alerts
    document.getElementById("fetchAlertsBtn")?.addEventListener("click", async () => {
      const mod = await safeImport("./ayna-alert-relay.js");
      const data = mod?.fetchNormalizedEarthAlerts ? await mod.fetchNormalizedEarthAlerts() : { error: "relay missing" };
      document.getElementById("alertsOut").textContent = JSON.stringify(data, null, 2);
      this.speak(`NOAA ${data.noaa?.length || 0} এবং USGS ${data.usgs?.length || 0} অ্যালার্ট`, true);
    });
  }

  generateBulkMarket(count = 5000) {
    const cats = ["Agriculture", "Construction", "Grocery", "Fish", "Gold", "EV", "Medicine"];
    this.market = Array.from({ length: count }, (_, i) => {
      const category = cats[i % cats.length];
      return { id: `mk-${i + 1}`, name: `${category} Item #${i + 1}`, category, price: `${150 + (i % 900) * 10} BDT` };
    });
    this.marketPage = 0;
    this.renderMarket();
  }

  renderMarket() {
    const cat = document.getElementById("marketCategorySelect")?.value || "ALL";
    const q = (document.getElementById("marketSearch")?.value || "").trim().toLowerCase();
    const filtered = this.market.filter((m) =>
      (cat === "ALL" || m.category === cat) &&
      (!q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
    );
    const totalPages = Math.max(1, Math.ceil(filtered.length / MARKET_PAGE_SIZE));
    this.marketPage = Math.min(this.marketPage, totalPages - 1);
    const slice = filtered.slice(this.marketPage * MARKET_PAGE_SIZE, (this.marketPage + 1) * MARKET_PAGE_SIZE);
    document.getElementById("marketMeta").textContent = `মোট পণ্য: ${filtered.length} | Page ${this.marketPage + 1} / ${totalPages}`;
    document.getElementById("marketGrid").innerHTML = slice.map((m) =>
      `<div class="card"><strong>${this.esc(m.name)}</strong><div>${this.esc(m.category)} • ${this.esc(m.price)}</div></div>`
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

  subscribePosts() {
    onValue(query(dbRef(this.db, "posts"), limitToLast(25)), (snap) => {
      const val = snap.val() || {};
      this.posts = Object.entries(val).map(([k, v]) => ({ ...v, postId: v?.postId || k })).reverse();
      this.renderFeed();
    });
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
              : `<img src="${this.esc(p.mediaUrl)}" style="width:100%;border-radius:12px;margin-top:8px" alt="" />`)
        : "";
      return `<article class="card"><strong>${this.esc(p.authorName || "Member")}</strong><p>${this.esc(p.text || "")}</p>${media}</article>`;
    }).join("");
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const core = new AynaBookCore();
  window.AynaBook = core;
  core.boot();
});