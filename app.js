import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signInAnonymously, signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getDatabase, ref as dbRef, push, set, update, remove, onValue, query, limitToLast
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  getStorage, ref as sRef, uploadBytesResumable, getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { DEFAULT_AVATAR, formatAuthError } from "./auth.js";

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

const TOTAL_PAGES = 5;
const LOCAL_POSTS_KEY = "ayna_local_posts_v1";
const LOCAL_DM_KEY = "ayna_local_dm_v1";
const safeImport = (p) => import(p).catch(() => null);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

function speakBn(text, lang = "bn-BD") {
  if (!("speechSynthesis" in window) || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text).slice(0, 600));
    u.lang = lang;
    speechSynthesis.speak(u);
  } catch (_) {}
}

function formatBnTime(d = new Date()) {
  const h = d.getHours();
  const m = d.getMinutes();
  const period = h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const bn = (n) => String(n).replace(/\d/g, (x) => "০১২৩৪৫৬৭৮৯"[x]);
  return `এখন ${period} ${bn(h12)}টা ${bn(m)} মিনিট`;
}

async function translateText(text, target = "en") {
  const clean = String(text || "").trim();
  if (!clean || target === "bn") return clean;
  try {
    const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=bn|${encodeURIComponent(target)}`);
    if (res.ok) {
      const json = await res.json();
      const out = json?.responseData?.translatedText;
      if (out && !/MYMEMORY WARNING/i.test(out)) return out;
    }
  } catch (_) {}
  return clean;
}

class AynaBookApp {
  constructor() {
    this.page = 0;
    this.blindReader = true;
    this.posts = [];
    this.messages = [];
    this.market = [];
    this.marketMetaText = "";
    this.recordedAudio = null;
    this.recorder = null;
    this.recChunks = [];
    this.hourlyCfg = { enabled: true, intervalHours: 1, lastSlot: "" };
    this.mods = {};
    this.authReady = false;
    this.authErrorCode = "";
    this.dbUnsubPosts = null;
    this.dbUnsubMessages = null;
  }

  async boot() {
    this.app = initializeApp(firebaseConfig);
    this.auth = getAuth(this.app);
    this.db = getDatabase(this.app);
    this.storage = getStorage(this.app);
    window.AynaBook = this;

    document.getElementById("drawerAvatarPreview").src = DEFAULT_AVATAR;
    this.loadLocalCache();
    this.renderFeed();
    this.renderMessages();

    this.bindNavigation();
    this.bindAuth();
    this.bindFeed();
    this.bindClock();
    this.bindMessenger();
    this.bindMarket();
    this.bindStreamAndAlerts();

    await this.loadOptionalModules();
    await this.ensureAuthReady();
    this.subscribePosts();
    this.subscribeMessages();
    await this.loadVerifiedMarket();
    this.goToPage(0);
  }

  loadLocalCache() {
    try { this.posts = JSON.parse(localStorage.getItem(LOCAL_POSTS_KEY) || "[]"); } catch { this.posts = []; }
    try { this.messages = JSON.parse(localStorage.getItem(LOCAL_DM_KEY) || "[]"); } catch { this.messages = []; }
  }

  saveLocalCache() {
    try { localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(this.posts.slice(0, 40))); } catch (_) {}
    try { localStorage.setItem(LOCAL_DM_KEY, JSON.stringify(this.messages.slice(-60))); } catch (_) {}
  }

  async loadOptionalModules() {
    const names = ["ayna-alert-relay.js", "ayna-media-cache-guard.js", "ayna-token-refresh-client.js"];
    const loaded = await Promise.all(names.map((n) => safeImport(`./${n}`)));
    names.forEach((n, i) => { this.mods[n] = Boolean(loaded[i]); });
  }

  ensureAuthReady() {
    return new Promise((resolve) => {
      let settled = false;
      const done = () => { if (!settled) { settled = true; resolve(); } };

      onAuthStateChanged(this.auth, (user) => {
        const nameInput = document.getElementById("drawerProfileName");
        const name = (nameInput?.value || "").trim() || user?.email?.split("@")[0] || "Member";
        document.getElementById("currentUserName").textContent = name;
        document.getElementById("authStatusText").textContent = user
          ? (user.isAnonymous ? "Guest (Firebase)" : user.email)
          : (this.authErrorCode ? `Auth blocked: ${this.authErrorCode}` : "Signed out");
        this.authReady = Boolean(user);
        this.updateAuditBox();
        done();
      });

      if (!this.auth.currentUser) {
        signInAnonymously(this.auth).catch((err) => {
          this.authErrorCode = err?.code || "anon_disabled";
          document.getElementById("authStatusText").textContent = `Auth blocked: ${this.authErrorCode}`;
          done();
        });
      }
      setTimeout(done, 1800);
    });
  }

  goToPage(idx) {
    this.page = Math.max(0, Math.min(TOTAL_PAGES - 1, Number(idx) || 0));
    document.getElementById("pagesTrack").style.transform = `translateX(-${this.page * (100 / TOTAL_PAGES)}%)`;
    document.querySelectorAll("#bottomDock button").forEach((b, i) => b.classList.toggle("active", i === this.page));
    if (this.blindReader) {
      const title = document.querySelectorAll("#pagesTrack > .page")[this.page]?.dataset.title || "";
      speakBn(`${title} পেজ`);
    }
  }

  bindNavigation() {
    const drawer = document.getElementById("settingsDrawer");
    document.getElementById("menuBarBtn").onclick = () => drawer.classList.toggle("open");
    document.getElementById("closeDrawerBtn").onclick = () => drawer.classList.remove("open");
    document.querySelectorAll("#bottomDock button").forEach((b) =>
      b.addEventListener("click", () => this.goToPage(Number(b.dataset.page)))
    );
    document.getElementById("blindReaderBtn").onclick = (e) => {
      this.blindReader = !this.blindReader;
      e.currentTarget.textContent = this.blindReader ? "অন্ধ রিডার: ON" : "অন্ধ রিডার: OFF";
    };
    document.getElementById("readScreenBtn").onclick = () => {
      const txt = document.querySelectorAll("#pagesTrack > .page")[this.page]?.innerText || "";
      speakBn(txt);
    };
    document.getElementById("toggleOfficerDiagBtn").onclick = () => {
      const box = document.getElementById("officerAuditBox");
      const open = box.style.display !== "none";
      box.style.display = open ? "none" : "block";
      if (!open) this.updateAuditBox();
    };
  }

  updateAuditBox() {
    const box = document.getElementById("officerAuditBox");
    if (!box || box.style.display === "none") return;
    box.textContent = JSON.stringify({
      checkedAt: new Date().toISOString(),
      uid: this.auth.currentUser?.uid || null,
      authErrorCode: this.authErrorCode || null,
      online: navigator.onLine,
      postsLoaded: this.posts.length,
      messagesLoaded: this.messages.length,
      marketLoaded: this.market.length,
      modules: this.mods
    }, null, 2);
  }

  bindAuth() {
    const emailEl = document.getElementById("authEmail");
    const passEl = document.getElementById("authPassword");
    document.getElementById("authLoginBtn").onclick = async () => {
      try {
        this.authErrorCode = "";
        await signInWithEmailAndPassword(this.auth, emailEl.value.trim(), passEl.value);
        this.subscribePosts();
        this.subscribeMessages();
      } catch (e) { alert(formatAuthError(e)); }
    };
    document.getElementById("authRegisterBtn").onclick = async () => {
      try {
        this.authErrorCode = "";
        await createUserWithEmailAndPassword(this.auth, emailEl.value.trim(), passEl.value);
        this.subscribePosts();
        this.subscribeMessages();
      } catch (e) { alert(formatAuthError(e)); }
    };
    document.getElementById("authLogoutBtn").onclick = async () => {
      await signOut(this.auth).catch(() => {});
      await signInAnonymously(this.auth).catch(() => {});
    };
  }

  bindFeed() {
    const statusEl = document.getElementById("postStatus");
    document.getElementById("recordAudioBtn").onclick = async (e) => {
      const btn = e.currentTarget;
      if (!this.recorder || this.recorder.state === "inactive") {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.recChunks = [];
        this.recorder = new MediaRecorder(stream);
        this.recorder.ondataavailable = (ev) => { if (ev.data.size) this.recChunks.push(ev.data); };
        this.recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          this.recordedAudio = new File([new Blob(this.recChunks, { type: "audio/webm" })], `voice_${Date.now()}.webm`, { type: "audio/webm" });
          statusEl.textContent = "ভয়েস রেকর্ড প্রস্তুত";
        };
        this.recorder.start();
        btn.textContent = "⏹️ থামুন";
      } else {
        this.recorder.stop();
        btn.textContent = "🎙️ অডিও";
      }
    };

    document.getElementById("publishPostBtn").onclick = async () => {
      const input = document.getElementById("postInput");
      const fileInput = document.getElementById("mediaFileInput");
      const text = (input.value || "").trim();
      const file = fileInput.files?.[0] || this.recordedAudio;
      if (!text && !file) { statusEl.textContent = "লেখা বা ফাইল দিন।"; return; }

      let mediaUrl = "", mediaType = file?.type || "";
      if (file) {
        try {
          statusEl.textContent = "Firebase Storage-এ আপলোড হচ্ছে...";
          const ref = sRef(this.storage, `posts_media/${Date.now()}_${file.name || "media.webm"}`);
          const task = uploadBytesResumable(ref, file);
          await new Promise((res, rej) => task.on("state_changed", null, rej, res));
          mediaUrl = await getDownloadURL(task.snapshot.ref);
        } catch (err) {
          mediaUrl = URL.createObjectURL(file);
          statusEl.textContent = `Storage ব্লক (${err.code || "err"}) — লোকাল প্রিভিউ রাখা হয়েছে।`;
        }
      }

      const author = (document.getElementById("drawerProfileName").value || "").trim() || this.auth.currentUser?.email || "Member";
      const localPost = {
        postId: `local_${Date.now()}`,
        author,
        uid: this.auth.currentUser?.uid || null,
        text, mediaUrl, mediaType,
        likes: 0, reactions: { "👍": 0, "❤️": 0 }, shares: 0,
        createdAt: Date.now(), syncState: "local-only"
      };

      try {
        const nodeRef = push(dbRef(this.db, "posts"));
        await set(nodeRef, { ...localPost, postId: nodeRef.key, syncState: "firebase" });
        statusEl.textContent = "সরাসরি Firebase-এ সংরক্ষিত হয়েছে।";
      } catch (err) {
        this.posts = [localPost, ...this.posts].slice(0, 40);
        this.saveLocalCache();
        this.renderFeed();
        statusEl.textContent = `RTDB ${err.code || "PERMISSION_DENIED"} — স্থানীয় ব্যাকআপে সংরক্ষিত (Firebase Rules ঠিক করলে সিঙ্ক হবে)।`;
      }

      input.value = "";
      fileInput.value = "";
      this.recordedAudio = null;
    };

    document.getElementById("feedList").addEventListener("click", async (e) => {
      const article = e.target.closest("article[data-id]");
      if (!article) return;
      const id = article.dataset.id;
      const post = this.posts.find((p) => p.postId === id);
      if (!post) return;

      const act = e.target.dataset.act;
      if (act === "like") {
        post.likes = (post.likes || 0) + 1;
        update(dbRef(this.db, `posts/${id}`), { likes: post.likes }).catch(() => {});
      } else if (act === "react") {
        const em = e.target.dataset.em || "👍";
        post.reactions = { ...(post.reactions || {}), [em]: ((post.reactions || {})[em] || 0) + 1 };
        update(dbRef(this.db, `posts/${id}`), { reactions: post.reactions }).catch(() => {});
      } else if (act === "share") {
        post.shares = (post.shares || 0) + 1;
        update(dbRef(this.db, `posts/${id}`), { shares: post.shares }).catch(() => {});
        navigator.clipboard?.writeText(post.text || location.href).catch(() => {});
      } else if (act === "delete") {
        this.posts = this.posts.filter((p) => p.postId !== id);
        remove(dbRef(this.db, `posts/${id}`)).catch(() => {});
      }
      this.saveLocalCache();
      this.renderFeed();
    });
  }

  subscribePosts() {
    if (typeof this.dbUnsubPosts === "function") this.dbUnsubPosts();
    this.dbUnsubPosts = onValue(query(dbRef(this.db, "posts"), limitToLast(30)), (snap) => {
      const raw = snap.val() || {};
      const remote = Object.entries(raw).map(([k, v]) => ({ ...v, postId: k })).reverse();
      if (remote.length) {
        this.posts = remote;
        this.saveLocalCache();
        this.renderFeed();
      }
      this.updateAuditBox();
    }, (err) => {
      document.getElementById("postStatus").textContent = `RTDB Rules ব্লক (${err.code || "permission_denied"}) — স্থানীয় ব্যাকআপ সক্রিয়।`;
    });
  }

  renderFeed() {
    const el = document.getElementById("feedList");
    el.innerHTML = this.posts.map((p) => {
      const media = p.mediaUrl
        ? (p.mediaType?.startsWith("video/")
            ? `<video controls preload="metadata" src="${esc(p.mediaUrl)}"></video>`
            : p.mediaType?.startsWith("audio/")
              ? `<audio controls preload="metadata" src="${esc(p.mediaUrl)}"></audio>`
              : `<img src="${esc(p.mediaUrl)}" alt="" style="width:100%;border-radius:12px;margin-top:8px" />`)
        : "";
      const r = p.reactions || {};
      return `
        <article class="card" data-id="${esc(p.postId)}">
          <div class="post-head">
            <strong>${esc(p.author || "Member")}</strong>
            <button type="button" data-act="delete">মুছুন</button>
          </div>
          <p style="white-space:pre-line;margin:8px 0 0">${esc(p.text || "")}</p>
          ${media}
          <div class="react-bar">
            <button type="button" data-act="like">Like (${p.likes || 0})</button>
            <button type="button" data-act="react" data-em="👍">👍 ${r["👍"] || 0}</button>
            <button type="button" data-act="react" data-em="❤️">❤️ ${r["❤️"] || 0}</button>
            <button type="button" data-act="share">Share (${p.shares || 0})</button>
          </div>
        </article>
      `;
    }).join("");
  }

  bindClock() {
    const statusEl = document.getElementById("hourlyStatus");
    const syncStatus = () => {
      statusEl.textContent = this.hourlyCfg.enabled
        ? `সক্রিয়: প্রতি ${this.hourlyCfg.intervalHours} ঘণ্টা পর পর সময় বলবে`
        : "বন্ধ আছে";
    };
    document.getElementById("hourlyIntervalSelect").onchange = (e) => {
      this.hourlyCfg.intervalHours = Number(e.target.value) === 2 ? 2 : 1;
      syncStatus();
    };
    document.getElementById("hourlyToggleBtn").onclick = (e) => {
      this.hourlyCfg.enabled = !this.hourlyCfg.enabled;
      e.currentTarget.textContent = this.hourlyCfg.enabled ? "চালু (ON)" : "বন্ধ (OFF)";
      syncStatus();
    };
    document.getElementById("speakNowBtn").onclick = () => {
      const phrase = formatBnTime(new Date());
      speakBn(phrase);
      statusEl.textContent = `ঘোষণা: ${phrase}`;
    };
    syncStatus();
    setInterval(() => {
      if (!this.hourlyCfg.enabled) return;
      const now = new Date();
      const slot = `${now.toISOString().slice(0, 10)}_${now.getHours()}`;
      if (now.getHours() % this.hourlyCfg.intervalHours === 0 && now.getMinutes() === 0 && this.hourlyCfg.lastSlot !== slot) {
        this.hourlyCfg.lastSlot = slot;
        const phrase = formatBnTime(now);
        speakBn(phrase);
        statusEl.textContent = `সর্বশেষ ঘোষণা: ${phrase}`;
      }
    }, 20000);
  }

  bindMessenger() {
    const roomEl = document.getElementById("dmRoomInput");
    const statusEl = document.getElementById("dmStatus");
    const sendMsg = async (text, speakTranslated = false) => {
      const clean = String(text || "").trim();
      if (!clean) return;
      const room = (roomEl.value || "global-room").trim();
      const targetLang = document.getElementById("dmTargetLang").value || "en";
      const translated = await translateText(clean, targetLang);
      const author = (document.getElementById("drawerProfileName").value || "").trim() || "Member";
      const msg = { id: `dm_${Date.now()}`, room, by: author, text: clean, translated, targetLang, createdAt: Date.now() };

      try {
        const ref = push(dbRef(this.db, `messenger/${room}`));
        await set(ref, { ...msg, id: ref.key });
        statusEl.textContent = "Firebase-এ পাঠানো হয়েছে।";
      } catch (err) {
        this.messages = [...this.messages, msg].slice(-60);
        this.saveLocalCache();
        this.renderMessages();
        statusEl.textContent = `RTDB ${err.code || "PERMISSION_DENIED"} — স্থানীয় ব্যাকআপে সংরক্ষিত।`;
      }
      if (speakTranslated && translated) speakBn(translated, targetLang);
    };

    document.getElementById("dmSendBtn").onclick = async () => {
      const inp = document.getElementById("dmInput");
      await sendMsg(inp.value, false);
      inp.value = "";
    };
    document.getElementById("dmVoiceTranslateBtn").onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { statusEl.textContent = "এই ব্রাউজারে SpeechRecognition নেই।"; return; }
      const rec = new SR();
      rec.lang = "bn-BD";
      rec.onresult = async (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || "";
        if (spoken) await sendMsg(spoken, true);
      };
      rec.start();
    };
    roomEl.onchange = () => { this.subscribeMessages(); this.renderMessages(); };
  }

  subscribeMessages() {
    if (typeof this.dbUnsubMessages === "function") this.dbUnsubMessages();
    const room = (document.getElementById("dmRoomInput")?.value || "global-room").trim();
    this.dbUnsubMessages = onValue(query(dbRef(this.db, `messenger/${room}`), limitToLast(30)), (snap) => {
      const raw = snap.val() || {};
      const remote = Object.entries(raw).map(([k, v]) => ({ ...v, id: k, room }));
      if (remote.length) {
        const others = this.messages.filter((m) => m.room !== room);
        this.messages = [...others, ...remote];
        this.saveLocalCache();
        this.renderMessages();
      }
    }, () => {});
  }

  renderMessages() {
    const room = (document.getElementById("dmRoomInput")?.value || "global-room").trim();
    const items = this.messages.filter((m) => (m.room || "global-room") === room);
    document.getElementById("dmMessages").innerHTML = items.map((m) => `
      <div class="card" style="padding:10px;background:#050505">
        <strong>${esc(m.by || "Member")}</strong>
        <div style="margin-top:4px">${esc(m.text || "")}</div>
        ${m.translated ? `<div class="muted" style="color:#ffffff">🌐 ${esc(m.translated)}</div>` : ""}
      </div>
    `).join("");
  }

  bindMarket() {
    document.getElementById("marketSearch").oninput = () => this.renderMarket();
    document.getElementById("reloadMarketBtn").onclick = () => this.loadVerifiedMarket();
  }

  async loadVerifiedMarket() {
    const meta = document.getElementById("marketMeta");
    try {
      const res = await fetch("./products.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this.market = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
      this.marketMetaText = `সোর্স: ${data?.source || "products.json"} | আপডেট: ${data?.updatedAt || "N/A"}`;
    } catch (err) {
      this.market = [];
      this.marketMetaText = `যাচাইকৃত বাজার সোর্স লোড হয়নি (${err.message})`;
    }
    this.renderMarket();
    this.updateAuditBox();
  }

  renderMarket() {
    const q = (document.getElementById("marketSearch").value || "").trim().toLowerCase();
    const list = this.market.filter((i) => !q || String(i.name || "").toLowerCase().includes(q));
    document.getElementById("marketMeta").textContent = `${this.marketMetaText} | মোট: ${list.length}`;
    document.getElementById("marketGrid").innerHTML = list.length
      ? list.map((i) => `<div class="card"><strong>${esc(i.name)}</strong><div class="muted">${esc(i.category || "")} • ${esc(i.price || "মূল্য নেই")}</div></div>`).join("")
      : `<div class="card muted">কোনো যাচাইকৃত পণ্য নেই। কোনো বানোয়াট দাম দেখানো হচ্ছে না।</div>`;
  }

  bindStreamAndAlerts() {
    document.getElementById("playStreamBtn").onclick = () => {
      const url = (document.getElementById("streamUrlInput").value || "").trim();
      const player = document.getElementById("radioAudioPlayer");
      const status = document.getElementById("streamStatus");
      if (!url) { status.textContent = "আগে বৈধ স্ট্রিম URL দিন।"; return; }
      player.src = url;
      player.play().then(() => { status.textContent = "স্ট্রিম চলছে"; })
        .catch((e) => { status.textContent = `প্লে হয়নি (CORS/লিংক সমস্যা): ${e.message}`; });
    };
    document.getElementById("fetchAlertsBtn").onclick = async () => {
      const out = document.getElementById("alertsOut");
      out.textContent = "লোড হচ্ছে...";
      const mod = await safeImport("./ayna-alert-relay.js");
      if (mod?.fetchNormalizedEarthAlerts) {
        const res = await mod.fetchNormalizedEarthAlerts().catch((e) => ({ error: e.message }));
        out.textContent = JSON.stringify(res, null, 2);
      } else {
        out.textContent = "ayna-alert-relay.js পাওয়া যায়নি।";
      }
    };
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new AynaBookApp().boot();
});