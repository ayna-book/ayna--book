import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getDatabase, ref as dbRef, push, set, update, remove, onValue, query, limitToLast } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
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
const LOCAL_POSTS_KEY = "ayna_posts_fallback_v3";
const DAILY_MARKET_KEY = "ayna_daily_market_v2";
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
    this.openComments = new Set();
    this.dmState = JSON.parse(localStorage.getItem(DM_KEY) || "null") || { active: "demo", msgs: {} };
    this.mods = {};
    this.manifestStatus = "optional-skipped";
  }

  esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));

  setPostStatus(msg) {
    const el = document.getElementById("postStatus");
    if (el) el.textContent = msg;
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
        u.lang = "bn-BD";
        speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  goToPage(idx) {
    this.page = Math.max(0, Math.min(TOTAL_PAGES - 1, Number(idx) || 0));
    const track = document.getElementById("pagesTrack");
    const pages = [...document.querySelectorAll("#pagesTrack > .page")];
    const btns = [...document.querySelectorAll("#bottomDock button")];
    if (track) track.style.transform = `translateX(-${this.page * (100 / TOTAL_PAGES)}%)`;
    btns.forEach((b, i) => b.classList.toggle("active", i === this.page));
    if (pages[this.page]) pages[this.page].scrollTop = 0;
  }

  async boot() {
    document.documentElement.style.setProperty("--font-scale", String(this.fontScale));
    this.app = initializeApp(firebaseConfig);
    this.db = getDatabase(this.app);
    this.storage = getStorage(this.app);
    this.authCtl = initAuthController(this.app, (u) => {
      const p = this.authCtl.readProfile();
      this.draftAvatar = p.avatar || DEFAULT_AVATAR;
      document.getElementById("currentUserName").textContent = p.name || u?.email || "Member";
      document.getElementById("authStatusText").textContent = u ? (u.isAnonymous ? "Guest" : u.email) : "Signed out";
    });

    this.bindUI();
    this.bindFeedActions();
    this.bindSwipe();
    this.loadLocalPosts();
    this.subscribePosts();
    this.renderDm();
    await this.syncDailyMarket(false);
    await this.loadModules();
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

  renderAudit() {
    const out = document.getElementById("moduleAuditOut");
    if (!out) return;
    out.textContent = JSON.stringify({
      checkedAt: new Date().toISOString(),
      hasNativeClockBridge: Boolean(window.AynaClockBridge),
      marketCount: this.market.length,
      marketSource: this.marketSource,
      manifest: this.manifestStatus,
      coreModules: this.mods
    }, null, 2);
  }

  toDataUrlSafe(file) {
    return new Promise((resolve) => {
      if (!file || file.size > 6 * 1024 * 1024) return resolve("");
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ""));
      r.onerror = () => resolve("");
      r.readAsDataURL(file);
    });
  }

  bindUI() {
    const drawer = document.getElementById("settingsDrawer");
    document.getElementById("menuBarBtn")?.addEventListener("click", () => drawer?.classList.toggle("open"));
    document.getElementById("closeDrawerBtn")?.addEventListener("click", () => drawer?.classList.remove("open"));
    document.querySelectorAll("#bottomDock button").forEach((b) => b.addEventListener("click", () => this.goToPage(Number(b.dataset.page))));

    document.getElementById("fontSmallerBtn")?.addEventListener("click", () => { this.fontScale = Math.max(0.85, this.fontScale - 0.1); document.documentElement.style.setProperty("--font-scale", String(this.fontScale)); });
    document.getElementById("fontResetBtn")?.addEventListener("click", () => { this.fontScale = 1; document.documentElement.style.setProperty("--font-scale", "1"); });
    document.getElementById("fontLargerBtn")?.addEventListener("click", () => { this.fontScale = Math.min(1.5, this.fontScale + 0.1); document.documentElement.style.setProperty("--font-scale", String(this.fontScale)); });
    document.getElementById("blindReaderBtn")?.addEventListener("click", (e) => { this.blindReader = !this.blindReader; e.currentTarget.textContent = this.blindReader ? "অন্ধ রিডার: ON" : "অন্ধ রিডার: OFF"; });
    document.getElementById("readScreenBtn")?.addEventListener("click", () => this.speak(document.querySelectorAll("#pagesTrack > .page")[this.page]?.innerText || "", true));
    document.getElementById("speakNowBtn")?.addEventListener("click", () => this.speak(`এখন সময় ${new Date().toLocaleTimeString("bn-BD")}`, true));

    document.getElementById("drawerSaveProfileBtn")?.addEventListener("click", async () => {
      await this.authCtl.saveProfile({ name: document.getElementById("drawerProfileName")?.value.trim() || "", phone: document.getElementById("drawerPhone")?.value.trim() || "", avatar: this.draftAvatar });
      this.speak("প্রোফাইল সেভ হয়েছে", true);
    });
    document.getElementById("loginBtn")?.addEventListener("click", async () => {
      try { await this.authCtl.login(document.getElementById("loginEmail")?.value.trim() || "", document.getElementById("loginPass")?.value || ""); }
      catch (err) { this.speak(formatAuthError(err), true); }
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
          this.setPostStatus(`${file.name || "মিডিয়া"} আপলোড হচ্ছে...`);
          try {
            const ref = sRef(this.storage, `posts_media/${Date.now()}_${file.name || "media.webm"}`);
            const task = uploadBytesResumable(ref, file);
            await new Promise((res, rej) => task.on("state_changed", null, rej, res));
            mediaUrl = await getDownloadURL(task.snapshot.ref);
          } catch (err) {
            mediaUrl = (await this.toDataUrlSafe(file)) || URL.createObjectURL(file);
            this.setPostStatus(`Storage ব্লক (${err.code || err.message}) — লোকাল মিডিয়া যুক্ত হয়েছে।`);
          }
        }

        const ref = push(dbRef(this.db, "posts"));
        const post = {
          postId: ref.key || String(Date.now()),
          authorName: this.authCtl.readProfile().name || "Member",
          text, mediaUrl, mediaType,
          likes: 0, reactions: { "👍": 0, "❤️": 0, "😂": 0, "😮": 0 },
          comments: [], shares: 0, createdAt: Date.now()
        };

        try {
          await set(ref, post);
          this.setPostStatus("পোস্ট প্রকাশিত হয়েছে।");
        } catch (err) {
          this.posts = [post, ...this.posts].slice(0, 60);
          localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(this.posts));
          this.renderFeed();
          this.setPostStatus(`RTDB ব্লক (${err.code || err.message}) — লোকাল ফিডে সংরক্ষিত।`);
        }

        if (textarea) textarea.value = "";
        if (fileInput) fileInput.value = "";
        this.recordedMedia = null;
      } finally { this.postingLock = false; }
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

    document.getElementById("loadBulkMarketBtn")?.addEventListener("click", () => this.syncDailyMarket(true));
    document.getElementById("marketCatSelect")?.addEventListener("change", () => { this.marketPage = 0; this.renderMarket(); });
    document.getElementById("marketSearch")?.addEventListener("input", () => { this.marketPage = 0; this.renderMarket(); });
    document.getElementById("marketPrevBtn")?.addEventListener("click", () => { this.marketPage = Math.max(0, this.marketPage - 1); this.renderMarket(); });
    document.getElementById("marketNextBtn")?.addEventListener("click", () => { this.marketPage += 1; this.renderMarket(); });
    document.getElementById("openCategorySheetBtn")?.addEventListener("click", () => {
      const cat = document.getElementById("marketCatSelect")?.value || "ALL";
      const list = this.market.filter((i) => cat === "ALL" || i.category === cat);
      const sheet = document.getElementById("marketCategorySheet");
      const rows = list.slice(0, 100).map((i) => `<tr><td>${this.esc(i.id)}</td><td>${this.esc(i.name)}</td><td>${this.esc(i.category)}</td><td>${this.esc(i.price)}</td></tr>`).join("");
      sheet.innerHTML = `<div class="post-head"><strong>${this.esc(cat)} (${list.length})</strong><button type="button" onclick="this.parentElement.parentElement.style.display='none'">বন্ধ</button></div><table><thead><tr><th>ID</th><th>নাম</th><th>মার্কেট</th><th>মূল্য</th></tr></thead><tbody>${rows}</tbody></table>`;
      sheet.style.display = "block";
    });

    document.getElementById("playStreamBtn")?.addEventListener("click", () => {
      const player = document.getElementById("radioAudioPlayer");
      const url = (document.getElementById("streamUrlInput")?.value || "").trim();
      if (url && player) { player.src = url; player.play().catch(() => {}); }
    });
    document.getElementById("checkGpsBtn")?.addEventListener("click", () => {
      const out = document.getElementById("gpsMonitorOut");
      navigator.geolocation?.getCurrentPosition(
        (pos) => { out.textContent = JSON.stringify({ lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy }, null, 2); },
        (err) => { out.textContent = JSON.stringify({ error: err.message }, null, 2); }
      );
    });
    document.getElementById("fetchAlertsBtn")?.addEventListener("click", async () => {
      const mod = await safeImport("./ayna-alert-relay.js");
      const data = mod?.fetchNormalizedEarthAlerts ? await mod.fetchNormalizedEarthAlerts() : { error: "relay missing" };
      document.getElementById("alertsOut").textContent = JSON.stringify(data, null, 2);
    });
  }

  bindFeedActions() {
    const feed = document.getElementById("feedList");
    if (!feed) return;
    feed.addEventListener("click", async (e) => {
      const card = e.target.closest("article[data-id]");
      if (!card) return;
      const id = card.dataset.id;
      const post = this.posts.find((p) => String(p.postId) === id);
      if (!post) return;

      if (e.target.closest(".dots3-btn")) {
        document.querySelectorAll(".dots3-menu.open").forEach((m) => { if (m !== card.querySelector(".dots3-menu")) m.classList.remove("open"); });
        card.querySelector(".dots3-menu")?.classList.toggle("open");
        return;
      }
      if (e.target.matches("[data-act='edit']")) {
        const nextText = prompt("পোস্ট সংশোধন করুন:", post.text || "");
        if (nextText === null) return;
        post.text = nextText;
        await this.persistPostUpdate(post);
      } else if (e.target.matches("[data-act='delete']")) {
        this.posts = this.posts.filter((p) => String(p.postId) !== id);
        localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(this.posts));
        remove(dbRef(this.db, `posts/${id}`)).catch(() => {});
        this.renderFeed();
      } else if (e.target.matches("[data-act='like']")) {
        post.likes = (post.likes || 0) + 1;
        await this.persistPostUpdate(post);
      } else if (e.target.matches("[data-act='react']")) {
        const em = e.target.dataset.em || "👍";
        post.reactions = { ...(post.reactions || {}), [em]: ((post.reactions || {})[em] || 0) + 1 };
        await this.persistPostUpdate(post);
      } else if (e.target.matches("[data-act='comment-toggle']")) {
        if (this.openComments.has(id)) this.openComments.delete(id); else this.openComments.add(id);
        this.renderFeed();
      } else if (e.target.matches("[data-act='comment-add']")) {
        const inp = card.querySelector(".comment-input");
        const txt = (inp?.value || "").trim();
        if (!txt) return;
        post.comments = [...(post.comments || []), { by: this.authCtl.readProfile().name || "Member", text: txt }];
        await this.persistPostUpdate(post);
      } else if (e.target.matches("[data-act='share']")) {
        post.shares = (post.shares || 0) + 1;
        navigator.clipboard?.writeText(post.mediaUrl || post.text || location.href).catch(() => {});
        await this.persistPostUpdate(post);
      }
    });
  }

  async persistPostUpdate(post) {
    localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(this.posts));
    update(dbRef(this.db, `posts/${post.postId}`), {
      text: post.text, likes: post.likes || 0, reactions: post.reactions || {}, comments: post.comments || [], shares: post.shares || 0
    }).catch(() => {});
    this.renderFeed();
  }

  async syncDailyMarket(includeBulk5000 = false) {
    const today = new Date().toISOString().slice(0, 10);
    let liveItems = [];
    try {
      const res = await fetch(`./products.json?day=${today}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        liveItems = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
      }
    } catch (_) {}

    const cats = ["Agriculture", "Construction", "Grocery", "Fish", "Gold", "EV", "Medicine"];
    const bulk5000 = Array.from({ length: 5000 }, (_, i) => {
      const category = cats[i % cats.length];
      return { id: `mk-${i + 1}`, name: `${category} Item #${i + 1}`, category, price: `${150 + (i % 900) * 10} BDT`, updatedDate: today };
    });

    if (includeBulk5000) {
      this.market = [...liveItems, ...bulk5000];
      this.marketSource = `live+5000:${today}`;
    } else if (liveItems.length) {
      this.market = liveItems;
      this.marketSource = `live:${today}`;
    } else {
      const cached = JSON.parse(localStorage.getItem(DAILY_MARKET_KEY) || "null");
      this.market = cached?.items?.length ? cached.items : bulk5000;
      this.marketSource = cached?.items?.length ? `cache:${cached.date}` : `local-5000:${today}`;
    }
    localStorage.setItem(DAILY_MARKET_KEY, JSON.stringify({ date: today, items: this.market }));
    this.renderMarket();
    this.renderAudit();
  }

  renderMarket() {
    const cat = document.getElementById("marketCatSelect")?.value || "ALL";
    const q = (document.getElementById("marketSearch")?.value || "").trim().toLowerCase();
    const filtered = this.market.filter((m) => (cat === "ALL" || m.category === cat) && (!q || m.name.toLowerCase().includes(q) || String(m.price || "").toLowerCase().includes(q)));
    const totalPages = Math.max(1, Math.ceil(filtered.length / MARKET_PAGE_SIZE));
    this.marketPage = Math.min(this.marketPage, totalPages - 1);
    const slice = filtered.slice(this.marketPage * MARKET_PAGE_SIZE, (this.marketPage + 1) * MARKET_PAGE_SIZE);
    document.getElementById("marketMeta").textContent = `মোট পণ্য: ${filtered.length} | Page ${this.marketPage + 1} / ${totalPages} | ${this.marketSource}`;
    document.getElementById("marketGrid").innerHTML = slice.map((m) => `<div class="card"><strong>${this.esc(m.name)}</strong><div class="muted">${this.esc(m.category)} • ${this.esc(m.price)}</div></div>`).join("");
  }

  renderDm() {
    const box = document.getElementById("dmMessages");
    if (!box) return;
    const list = this.dmState.msgs[this.dmState.active] || [];
    box.innerHTML = list.map((m) => `<div class="muted">${this.esc(m.by)}: ${this.esc(m.text)}</div>`).join("");
  }

  bindSwipe() {
    const stage = document.getElementById("stage");
    if (!stage) return;
    let sx = 0, sy = 0, axis = null;
    stage.addEventListener("touchstart", (e) => { if (e.touches.length === 1 && !e.target.closest("input,textarea,select,video,audio,.dots3-menu")) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; axis = null; } }, { passive: true });
    stage.addEventListener("touchmove", (e) => { if (e.touches.length === 1) { const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy; if (!axis && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) axis = Math.abs(dx) > Math.abs(dy) * 1.4 ? "x" : "y"; if (axis === "x") e.preventDefault(); } }, { passive: false });
    stage.addEventListener("touchend", (e) => { const dx = (e.changedTouches[0]?.clientX ?? sx) - sx; if (axis === "x" && Math.abs(dx) > 65) this.goToPage(this.page + (dx < 0 ? 1 : -1)); }, { passive: true });
  }

  loadLocalPosts() {
    try { this.posts = JSON.parse(localStorage.getItem(LOCAL_POSTS_KEY) || "[]"); } catch { this.posts = []; }
    this.renderFeed();
  }

  subscribePosts() {
    onValue(query(dbRef(this.db, "posts"), limitToLast(30)), (snap) => {
      const val = snap.val() || {};
      const remote = Object.entries(val).map(([k, v]) => ({ ...v, postId: v?.postId || k })).reverse();
      if (remote.length) { this.posts = remote; this.renderFeed(); }
    }, () => {});
  }

  renderFeed() {
    const el = document.getElementById("feedList");
    if (!el) return;
    el.innerHTML = this.posts.map((p) => {
      const id = this.esc(p.postId);
      const media = p.mediaUrl
        ? (p.mediaType?.startsWith("video/")
            ? `<video controls preload="metadata" src="${this.esc(p.mediaUrl)}" onerror="this.outerHTML='<div class=muted>ভিডিও লোড হয়নি — পুনরায় আপলোড/Storage রুলস চেক করুন।</div>'"></video>`
            : p.mediaType?.startsWith("audio/")
              ? `<audio controls preload="metadata" src="${this.esc(p.mediaUrl)}"></audio>`
              : `<img src="${this.esc(p.mediaUrl)}" alt="" style="width:100%;border-radius:12px;margin-top:8px" />`)
        : "";
      const r = p.reactions || {};
      const comments = (p.comments || []).map((c) => `<div class="muted"><strong>${this.esc(c.by)}:</strong> ${this.esc(c.text)}</div>`).join("");
      const showC = this.openComments.has(String(p.postId));
      return `
        <article class="card" data-id="${id}">
          <div class="post-head">
            <strong>${this.esc(p.authorName || "Member")}</strong>
            <button type="button" class="dots3-btn" aria-label="পোস্ট অপশন">⋮</button>
          </div>
          <div class="dots3-menu">
            <button type="button" data-act="edit">✏️ Edit / সংশোধন</button>
            <button type="button" data-act="delete">🗑️ Delete / মুছুন</button>
          </div>
          <p style="white-space:pre-line;margin:8px 0 0">${this.esc(p.text || "")}</p>
          ${media}
          <div class="emoji-row">
            ${["👍","❤️","😂","😮"].map((em) => `<button type="button" data-act="react" data-em="${em}">${em} ${r[em] || 0}</button>`).join("")}
          </div>
          <div class="react-bar">
            <button type="button" data-act="like">Like (${p.likes || 0})</button>
            <button type="button" data-act="react" data-em="❤️">React</button>
            <button type="button" data-act="comment-toggle">Comment (${(p.comments || []).length})</button>
            <button type="button" data-act="share">Share (${p.shares || 0})</button>
          </div>
          <div class="comment-box" style="display:${showC ? "block" : "none"}">
            ${comments}
            <div class="row" style="margin-top:6px">
              <input class="comment-input" style="flex:1" placeholder="কমেন্ট লিখুন..." />
              <button type="button" class="gold" data-act="comment-add">দিন</button>
            </div>
          </div>
        </article>
      `;
    }).join("");
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const core = new AynaBookCore();
  window.AynaBook = core;
  core.boot();
});