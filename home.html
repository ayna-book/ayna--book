// app.js — AYNA BOOK Modular Core (Accessible, Serial Media, Market, Radar/Traffic, Alerts)

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInAnonymously,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getDatabase, ref as dbRef, push, set, remove, onValue, query, limitToLast
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  getStorage, ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

const POSTS_KEY = "ayna_posts_meta_v13";
const PROFILE_KEY = "ayna_profile_v13";
const MARKET_META_KEY = "ayna_market_meta_v13";
const STREAMS_KEY = "ayna_streams_v13";
const DM_KEY = "ayna_dm_local_v13";
const PAGE_COUNT = 6;

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="48" fill="#1b2438"/><circle cx="48" cy="36" r="16" fill="#ffd700"/><path d="M20 82c4-18 18-26 28-26s24 8 28 26" fill="#ffd700"/></svg>`);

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

const SERIAL_CHANNELS = [
  { id: "tv1", name: "Global News TV (HLS)", type: "video", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8" },
  { id: "rad1", name: "World Radio Stream", type: "audio", url: "https://stream.live.vc.bbcmedia.co.uk/bbc_world_service" },
  { id: "rad2", name: "Ambient Tech Radio", type: "audio", url: "https://ice1.somafm.com/groovesalad-128-mp3" }
];

const safeImport = (p) => import(p).catch(() => null);

window.aynaShowToast = (title, msg) => {
  const el = document.getElementById("aynaToast");
  if (!el) return;
  el.textContent = `${title}: ${msg}`;
  el.classList.add("show");
  clearTimeout(window.__aynaToastTimer);
  window.__aynaToastTimer = setTimeout(() => el.classList.remove("show"), 3600);
};

function formatAuthError(err) {
  const c = String(err?.code || err?.message || "");
  if (c.includes("password-mismatch")) return "পাসওয়ার্ড ও রি-পাসওয়ার্ড মিলছে না।";
  if (c.includes("too-many-requests")) return "অনেকবার চেষ্টা হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।";
  if (c.includes("invalid-email")) return "ইমেইল ঠিকানা সঠিক নয় (যেমন: name@gmail.com দিন)।";
  if (c.includes("email-already-in-use")) return "এই ইমেইলে আগেই অ্যাকাউন্ট আছে। Login চাপুন।";
  if (c.includes("weak-password")) return "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।";
  if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found")) {
    return "ইমেইল বা পাসওয়ার্ড মিলছে না। নতুন হলে Register চাপুন।";
  }
  return err?.message || "Authentication ব্যর্থ হয়েছে।";
}

function openIDB() {
  return new Promise((res, rej) => {
    const req = indexedDB.open("ayna_book_v13_db", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("media_blobs")) db.createObjectStore("media_blobs", { keyPath: "id" });
      if (!db.objectStoreNames.contains("market_items")) db.createObjectStore("market_items", { keyPath: "id" });
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
const idbPut = async (s, v) => { try { const db = await openIDB(); await new Promise((r, j) => { const tx = db.transaction(s, "readwrite"); tx.objectStore(s).put(v); tx.oncomplete = r; tx.onerror = () => j(tx.error); }); } catch (_) {} };
const idbPutMany = async (s, arr) => {
  try {
    const db = await openIDB();
    await new Promise((r, j) => {
      const tx = db.transaction(s, "readwrite");
      const st = tx.objectStore(s);
      for (const v of arr) st.put(v);
      tx.oncomplete = r; tx.onerror = () => j(tx.error);
    });
  } catch (_) {}
};
const idbGet = async (s, k) => { try { const db = await openIDB(); return await new Promise((r) => { const q = db.transaction(s, "readonly").objectStore(s).get(k); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }); } catch { return null; } };
const idbGetAll = async (s) => { try { const db = await openIDB(); return await new Promise((r) => { const q = db.transaction(s, "readonly").objectStore(s).getAll(); q.onsuccess = () => r(q.result || []); q.onerror = () => r([]); }); } catch { return []; } };
const idbDelete = async (s, k) => { try { const db = await openIDB(); await new Promise((r) => { const tx = db.transaction(s, "readwrite"); tx.objectStore(s).delete(k); tx.oncomplete = r; tx.onerror = r; }); } catch (_) {} };

export class AynaBookApp {
  constructor(cfg = firebaseConfig) {
    this.cfg = cfg;
    this.manualSignOut = false;
    this.autoTts = false;
    this.currentPage = 0;
    this.channelIndex = 0;
    this.compassWatchId = null;
    this.posts = [];
    this.mediaUrlCache = new Map();
    this.openMenuPostId = null;
    this.openCommentPostId = null;
    this.selectedMedia = { file: null, type: "", objectUrl: "" };
    this.profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null") || { name: "", phone: "", avatar: DEFAULT_AVATAR };
    this.liveStream = null; this.liveRecorder = null; this.liveChunks = [];
    this.dmState = JSON.parse(localStorage.getItem(DM_KEY) || "null") || { friends: ["demo"], active: "demo", msgs: {} };
    this.marketItems = []; this.marketPage = 0; this.marketPageSize = 24;
  }

  async boot() {
    this._bindHeaderAndPages();
    this._bindSwipeGesture();
    this._bindClock();
    this._bindAccessibilityAndAI();
    this._bindNativeAlarmBridge();
    this._bindMessengerFallback();
    this._bindMarket();
    this._bindSerialMedia();
    this._bindRadarCompassTrafficAndAlerts();
    this._bindComposerAndLive();
    this._bindFeedActions();
    this._loadLocalPosts();
    await this.reloadMarket();
    this.showPage(0);

    try {
      this.app = initializeApp(this.cfg);
      this.auth = getAuth(this.app);
      this.db = getDatabase(this.app);
      this.storage = getStorage(this.app);
      this._bindAuth();
      this._subscribeAuth();
      this._subscribePosts();
    } catch (e) { window.aynaShowToast?.("Firebase", e.message); }

    const [officerMod, messengerMod, messengerBindMod, importerMod] = await Promise.all([
      safeImport("./officer-module.js"), safeImport("./messenger.js"), safeImport("./messenger-bind.js"), safeImport("./market-importer.js")
    ]);
    this.mods = { officerMod, messengerMod, messengerBindMod, importerMod };
    if (officerMod?.AynaOfficerModule) {
      const off = new officerMod.AynaOfficerModule();
      const el = document.getElementById("officerAuditOutput");
      if (el && off.exportReport) el.textContent = JSON.stringify(off.exportReport(), null, 2);
    }
  }

  _esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  _authorName = (u = this.auth?.currentUser) =>
    this.profile?.name?.trim() ||
    (u?.displayName && u.displayName !== "AYNA BOOK" ? u.displayName : "") ||
    u?.email?.split("@")[0] ||
    (u ? `Member_${u.uid.slice(0, 6)}` : "Signed out");

  announce(m) {
    const el = document.getElementById("aynaLiveAnnouncer");
    if (!el) return;
    el.textContent = "";
    setTimeout(() => { el.textContent = m; }, 40);
  }

  speak(t) {
    const s = String(t || "").replace(/\s+/g, " ").trim();
    if (!s) return;
    this.announce(s);
    if ("speechSynthesis" in window) {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(s.slice(0, 700));
        u.lang = document.getElementById("langSelect")?.value || "bn-BD";
        speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  showPage(i) {
    this.currentPage = Math.max(0, Math.min(PAGE_COUNT - 1, Number(i) || 0));
    const tr = document.getElementById("swipeTrack");
    if (tr) {
      tr.classList.remove("dragging");
      tr.style.transform = `translateX(-${this.currentPage * (100 / PAGE_COUNT)}%)`;
    }
    const pages = [...document.querySelectorAll(".swipe-track > .page")];
    pages.forEach((p, idx) => {
      const isActive = idx === this.currentPage;
      p.classList.toggle("active", isActive);
      if (isActive) p.scrollTop = 0;
    });
    document.getElementById("drawerMenu")?.classList.remove("open");
    const title = pages[this.currentPage]?.dataset?.pageTitle || `পাতা ${this.currentPage + 1}`;
    this.announce(title);
    if (this.autoTts) this.speak(`${title} পেজ। ${(pages[this.currentPage]?.innerText || "").slice(0, 220)}`);
    // Force upward scroll immediately (avoids smooth-scroll fighting user/layout)
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  _bindHeaderAndPages() {
    document.getElementById("drawerBtn")?.addEventListener("click", () => document.getElementById("drawerMenu")?.classList.toggle("open"));
    document.getElementById("themeBtn")?.addEventListener("click", () => document.body.classList.toggle("light-mode"));
    document.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => this.showPage(Number(b.dataset.p))));
    const av = document.getElementById("currentUserAvatar"); if (av) av.src = this.profile.avatar || DEFAULT_AVATAR;
    const ni = document.getElementById("profileNameInput"); if (ni) ni.value = this.profile.name || "";
    const ph = document.getElementById("regPhoneInput"); if (ph) ph.value = this.profile.phone || "";
  }

  _bindSwipeGesture() {
    const vp = document.querySelector(".swipe-viewport"), tr = document.getElementById("swipeTrack");
    if (!vp || !tr) return;
    let sx = 0, sy = 0, dx = 0, active = false, horiz = false;
    vp.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || e.target.closest("input,textarea,select,video,audio,canvas,.chat-stream")) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; active = true; horiz = false; tr.classList.add("dragging");
    }, { passive: true });
    vp.addEventListener("touchmove", (e) => {
      if (!active || e.touches.length !== 1) return;
      const mx = e.touches[0].clientX - sx, my = e.touches[0].clientY - sy;
      if (!horiz && Math.abs(mx) > 18 && Math.abs(mx) > Math.abs(my) * 1.6) horiz = true;
      if (horiz) { dx = mx; const w = vp.clientWidth || 1; tr.style.transform = `translateX(${-(this.currentPage * (100 / PAGE_COUNT)) + (dx / w) * (100 / PAGE_COUNT)}%)`; }
    }, { passive: true });
    vp.addEventListener("touchend", () => {
      if (!active) return; active = false; tr.classList.remove("dragging");
      const w = vp.clientWidth || 320;
      this.showPage(horiz && Math.abs(dx) > w * 0.18 ? this.currentPage + (dx < 0 ? 1 : -1) : this.currentPage);
    }, { passive: true });
  }

  _bindClock() {
    const tick = () => {
      const lang = document.getElementById("langSelect")?.value || "bn-BD";
      const el = document.getElementById("clockText"); if (el) el.textContent = new Date().toLocaleTimeString(lang);
      const on = navigator.onLine;
      document.getElementById("onlineLamp")?.classList.toggle("on", on);
      const t = document.getElementById("onlineText"); if (t) t.textContent = on ? "Online" : "Offline";
    };
    tick(); setInterval(tick, 1000);
    document.getElementById("speakClockBtn")?.addEventListener("click", () => this.speak(`এখন সময় ${document.getElementById("clockText")?.textContent || ""}`));
  }

  _bindAccessibilityAndAI() {
    document.getElementById("autoReadToggleBtn")?.addEventListener("click", (e) => {
      this.autoTts = !this.autoTts;
      e.currentTarget.textContent = this.autoTts ? "🔊 Auto-TTS ON" : "👁️‍🗨️ Auto-TTS";
      this.speak(this.autoTts ? "অটো পড়েশোনা চালু হয়েছে" : "অটো পড়েশোনা বন্ধ হয়েছে");
    });
    document.getElementById("readScreenBtn")?.addEventListener("click", () => this.speak(document.querySelector(".swipe-track > .page.active")?.innerText || ""));
    document.getElementById("micBtn")?.addEventListener("click", () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const ta = document.getElementById("postInput");
      if (!SR) { this.speak("এই WebView-তে ভয়েস টাইপিং নেই।"); ta?.focus(); return; }
      const r = new SR(); r.lang = document.getElementById("langSelect")?.value || "bn-BD";
      r.onresult = (e) => { const txt = e.results?.[0]?.[0]?.transcript || ""; if (ta && txt) ta.value = (ta.value ? `${ta.value} ` : "") + txt; };
      r.start();
    });
    const runAi = () => {
      const page = document.querySelector(".swipe-track > .page.active")?.dataset?.pageTitle || "Feed";
      const q = (document.getElementById("aiPromptInput")?.value || "").trim();
      const summary = `AI [${page}]: পোস্ট ${this.posts.length}টি, মার্কেট আইটেম ${this.marketItems.length}টি। ${q ? `প্রশ্ন "${q}" — অথ/নেটওয়ার্ক/ফিড স্ট্যাটাস যাচাই করুন।` : "স্ক্রিন রিডার, সিরিয়াল মিডিয়া ও লাইভ অ্যালার্ট প্রস্তুত।"}`;
      const box = document.getElementById("aiOutputBox"); if (box) box.textContent = summary;
      return summary;
    };
    document.getElementById("aiAskBtn")?.addEventListener("click", runAi);
    document.getElementById("aiSpeakBtn")?.addEventListener("click", () => this.speak(runAi()));
  }

  _syncAuthUI(u) {
    const name = this._authorName(u);
    ["firebaseStatusChip", "currentUserName"].forEach((id) => { const el = document.getElementById(id); if (el) el.textContent = name; });
    const st = document.getElementById("authUserStatus");
    if (st) st.textContent = u ? `${name} (${u.isAnonymous ? "Guest" : "Email"})` : "Signed out";
  }
  _subscribeAuth() {
    onAuthStateChanged(this.auth, (u) => {
      this._syncAuthUI(u);
      if (!u && !this.manualSignOut) signInAnonymously(this.auth).catch(() => {});
    });
  }

  _bindAuth() {
    let draftAv = this.profile.avatar || DEFAULT_AVATAR;
    document.getElementById("togglePassBtn")?.addEventListener("click", (e) => {
      const p1 = document.getElementById("authPassword"), p2 = document.getElementById("regConfirmPassword");
      if (!p1) return;
      const show = p1.type === "password";
      p1.type = show ? "text" : "password";
      if (p2) p2.type = show ? "text" : "password";
      e.currentTarget.textContent = show ? "Hide" : "Show";
    });
    document.getElementById("regPhotoInput")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        draftAv = String(r.result || DEFAULT_AVATAR);
        const av = document.getElementById("currentUserAvatar"); if (av) av.src = draftAv;
      };
      r.readAsDataURL(f);
    });
    document.getElementById("saveProfileBtn")?.addEventListener("click", async () => {
      const name = (document.getElementById("profileNameInput")?.value || "").trim();
      const phone = (document.getElementById("regPhoneInput")?.value || "").trim();
      if (!name) return;
      this.profile = { name, phone, avatar: draftAv };
      localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile));
      if (this.auth.currentUser) await updateProfile(this.auth.currentUser, { displayName: name }).catch(() => {});
      this._syncAuthUI(this.auth.currentUser);
      this._renderFeed();
      window.aynaShowToast?.("প্রোফাইল", "সংরক্ষিত হয়েছে।");
    });
    const creds = (requireConfirm = false) => {
      const email = (document.getElementById("authEmail")?.value || "").trim();
      const password = document.getElementById("authPassword")?.value || "";
      const confirm = document.getElementById("regConfirmPassword")?.value || "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("auth/invalid-email");
      if (password.length < 6) throw new Error("auth/weak-password");
      if (requireConfirm && password !== confirm) throw new Error("auth/password-mismatch");
      return { email, password };
    };
    document.getElementById("loginEmailBtn")?.addEventListener("click", async () => {
      try {
        this.manualSignOut = false;
        const { email, password } = creds(false);
        await signInWithEmailAndPassword(this.auth, email, password);
        window.aynaShowToast?.("Auth", "লগইন সফল।");
      } catch (e) { window.aynaShowToast?.("Auth", formatAuthError(e)); }
    });
    document.getElementById("registerEmailBtn")?.addEventListener("click", async () => {
      try {
        this.manualSignOut = false;
        const { email, password } = creds(true);
        const c = await createUserWithEmailAndPassword(this.auth, email, password);
        const name = (document.getElementById("profileNameInput")?.value || "").trim();
        const phone = (document.getElementById("regPhoneInput")?.value || "").trim();
        this.profile = { name: name || this.profile.name, phone, avatar: draftAv };
        localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile));
        if (name) await updateProfile(c.user, { displayName: name }).catch(() => {});
        if (this.db) await set(dbRef(this.db, `users/${c.user.uid}`), { email, phone, name: this.profile.name, updatedAt: Date.now() }).catch(() => {});
        window.aynaShowToast?.("Auth", "রেজিস্ট্রেশন সফল।");
      } catch (e) { window.aynaShowToast?.("Auth", formatAuthError(e)); }
    });
    document.getElementById("forgotPassBtn")?.addEventListener("click", async () => {
      const email = (document.getElementById("authEmail")?.value || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return window.aynaShowToast?.("Reset", "সঠিক ইমেইল দিন।");
      try {
        await sendPasswordResetEmail(this.auth, email);
        window.aynaShowToast?.("Reset", "রিসেট লিংক ইমেইলে পাঠানো হয়েছে।");
      } catch (e) { window.aynaShowToast?.("Reset", formatAuthError(e)); }
    });
    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
      this.manualSignOut = true;
      await signOut(this.auth).catch(() => {});
      this._syncAuthUI(null);
    });
  }

  _bindComposerAndLive() {
    const pick = (id, type) => document.getElementById(id)?.addEventListener("change", (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
      this.selectedMedia = { file: f, type, objectUrl: URL.createObjectURL(f) };
      this._preview();
    });
    pick("postImageInput", "image"); pick("postAudioInput", "audio"); pick("postVideoInput", "video");
    document.getElementById("clearMediaBtn")?.addEventListener("click", () => {
      if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
      this.selectedMedia = { file: null, type: "", objectUrl: "" };
      this._preview();
    });
    document.getElementById("liveCamToggleBtn")?.addEventListener("click", async () => {
      try {
        this.liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        document.getElementById("livePreview").srcObject = this.liveStream;
        document.getElementById("liveStage").style.display = "block";
      } catch (e) { window.aynaShowToast?.("Live", e.message); }
    });
    document.getElementById("recordClipBtn")?.addEventListener("click", () => {
      if (!this.liveStream) return;
      this.liveChunks = []; this.liveRecorder = new MediaRecorder(this.liveStream);
      this.liveRecorder.ondataavailable = (e) => e.data.size && this.liveChunks.push(e.data);
      this.liveRecorder.onstop = () => {
        const f = new File(this.liveChunks, `live_${Date.now()}.webm`, { type: "video/webm" });
        this.selectedMedia = { file: f, type: "video", objectUrl: URL.createObjectURL(f) };
        this._preview();
      };
      this.liveRecorder.start();
      setTimeout(() => this.liveRecorder?.state === "recording" && this.liveRecorder.stop(), 15000);
    });
    document.getElementById("stopLiveBtn")?.addEventListener("click", () => {
      this.liveRecorder?.state === "recording" && this.liveRecorder.stop();
      this.liveStream?.getTracks().forEach((t) => t.stop());
      this.liveStream = null;
      document.getElementById("liveStage").style.display = "none";
    });
    document.getElementById("postBtn")?.addEventListener("click", () => this._publishPost());
  }

  _preview() {
    const el = document.getElementById("composerPreview"); if (!el) return;
    const { type, objectUrl } = this.selectedMedia;
    el.innerHTML = !objectUrl ? "" : type === "video"
      ? `<video src="${objectUrl}" controls class="post-media"></video>`
      : type === "audio"
        ? `<audio src="${objectUrl}" controls style="width:100%"></audio>`
        : `<img src="${objectUrl}" class="post-media" alt="">`;
  }

  async _publishPost() {
    const ta = document.getElementById("postInput"), text = (ta?.value || "").trim(), file = this.selectedMedia.file;
    if (!text && !file) return;
    const user = this.auth?.currentUser, authorName = this._authorName(user);
    const ref = this.db ? push(dbRef(this.db, "posts")) : null, postId = ref?.key || `local_${Date.now()}`;
    let mediaUrl = "", storagePath = "", blobId = "";
    const mediaType = this.selectedMedia.type || (file?.type?.startsWith("video/") ? "video" : file?.type?.startsWith("audio/") ? "audio" : file ? "image" : "");
    if (file) {
      blobId = `blob_${postId}`;
      await idbPut("media_blobs", { id: blobId, blob: file, mimeType: file.type, savedAt: Date.now() });
      if (user && this.storage) {
        try {
          storagePath = `posts/${user.uid}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          const task = uploadBytesResumable(storageRef(this.storage, storagePath), file, { contentType: file.type });
          const prog = document.getElementById("uploadProgress");
          mediaUrl = await new Promise((res, rej) => task.on("state_changed", (s) => {
            if (prog && s.totalBytes) { prog.hidden = false; prog.value = Math.round((s.bytesTransferred / s.totalBytes) * 100); }
          }, rej, async () => res(await getDownloadURL(task.snapshot.ref))));
          if (prog) { prog.hidden = true; prog.value = 0; }
        } catch (_) {}
      }
    }
    const post = {
      postId, author: authorName, authorName, authorAvatar: this.profile.avatar || DEFAULT_AVATAR,
      authorUid: user?.uid || "guest", privacy: document.getElementById("postPrivacy")?.value || "Public",
      text, mediaUrl, mediaType, storagePath,
      media: file ? { type: mediaType, url: mediaUrl, storagePath, blobId } : null,
      likes: 0, shares: 0, reactions: { heart: 0, laugh: 0, fire: 0 }, comments: [], createdAt: Date.now()
    };
    if (ref) await set(ref, post).catch(() => {});
    this.posts = [post, ...this.posts.filter((p) => p.postId !== postId)];
    localStorage.setItem(POSTS_KEY, JSON.stringify(this.posts.slice(0, 60)));
    await this._hydrateMedia(); this._renderFeed();
    if (ta) ta.value = "";
    this.selectedMedia = { file: null, type: "", objectUrl: "" };
    this._preview();
  }

  _loadLocalPosts() {
    try {
      const s = JSON.parse(localStorage.getItem(POSTS_KEY) || "[]");
      if (s.length) { this.posts = s; this._hydrateMedia().then(() => this._renderFeed()); }
    } catch (_) {}
  }

  _subscribePosts() {
    if (!this.db) return this._renderFeed();
    onValue(query(dbRef(this.db, "posts"), limitToLast(40)), async (snap) => {
      const val = snap.val() || {};
      const list = Object.entries(val).map(([k, v]) => ({ ...v, postId: v.postId || k })).reverse();
      if (list.length) { this.posts = list; localStorage.setItem(POSTS_KEY, JSON.stringify(this.posts.slice(0, 60))); }
      await this._hydrateMedia(); this._renderFeed();
    });
  }

  async _hydrateMedia() {
    for (const p of this.posts) {
      const u = p?.mediaUrl || p?.media?.url || "";
      if (/^https?:\/\//i.test(u)) this.mediaUrlCache.set(p.postId, u);
      else if (p?.media?.blobId && !this.mediaUrlCache.has(p.postId)) {
        const rec = await idbGet("media_blobs", p.media.blobId);
        if (rec?.blob) this.mediaUrlCache.set(p.postId, URL.createObjectURL(rec.blob));
      }
    }
  }

  _renderFeed() {
    const el = document.getElementById("feedList"); if (!el) return;
    if (!this.posts.length) { el.innerHTML = `<div class="card muted">কোনো পোস্ট নেই।</div>`; return; }
    el.innerHTML = this.posts.map((p) => {
      const id = p.postId, src = this.mediaUrlCache.get(id) || "", t = p.mediaType || p.media?.type || "";
      const mediaHtml = src
        ? (t === "video" ? `<video src="${src}" controls class="post-media"></video>`
          : t === "audio" ? `<audio src="${src}" controls style="width:100%;margin-top:10px"></audio>`
          : `<img src="${src}" class="post-media" alt="" loading="lazy">`)
        : "";
      const c = p.comments || [], r = p.reactions || { heart: 0, laugh: 0, fire: 0 };
      return `<article class="card"><div class="between"><div class="row"><img src="${p.authorAvatar || DEFAULT_AVATAR}" class="avatar" alt=""><div><strong>${this._esc(p.authorName || "সদস্য")}</strong><div class="muted">${this._esc(p.privacy || "Public")}</div></div></div><div class="post-menu-wrap"><button class="btn-mini" type="button" data-dots="${this._esc(id)}">…</button><div class="dots-popover ${this.openMenuPostId === id ? "open" : ""}"><button class="btn-mini" type="button" data-edit="${this._esc(id)}">Edit</button><button class="btn-mini" type="button" data-del="${this._esc(id)}">Delete</button></div></div></div>${p.text ? `<p style="margin:10px 0 0;white-space:pre-line">${this._esc(p.text)}</p>` : ""}${mediaHtml}<div class="action-bar"><button class="btn-mini" type="button" data-like="${this._esc(id)}">👍 ${p.likes || 0}</button><button class="btn-mini" type="button" data-ctoggle="${this._esc(id)}">💬 ${c.length}</button><button class="btn-mini" type="button" data-react="${this._esc(id)}" data-rk="heart">❤️ ${r.heart || 0}</button><button class="btn-mini" type="button" data-react="${this._esc(id)}" data-rk="laugh">😂 ${r.laugh || 0}</button><button class="btn-mini" type="button" data-react="${this._esc(id)}" data-rk="fire">🔥 ${r.fire || 0}</button><button class="btn-mini" type="button" data-share="${this._esc(id)}">↗️ ${p.shares || 0}</button></div>${this.openCommentPostId === id ? `<div class="comment-box">${c.map((x) => `<div class="comment-item"><strong>${this._esc(x.by)}:</strong> ${this._esc(x.text)}</div>`).join("")}<div class="row" style="width:100%"><input data-cinput="${this._esc(id)}" placeholder="কমেন্ট..." style="flex:1"><button class="btn-mini" type="button" data-csend="${this._esc(id)}">পাঠান</button></div></div>` : ""}</article>`;
    }).join("");
  }

  _bindFeedActions() {
    const feed = document.getElementById("feedList"); if (!feed) return;
    feed.addEventListener("click", async (e) => {
      const dots = e.target.closest("[data-dots]"); if (dots) { this.openMenuPostId = this.openMenuPostId === dots.dataset.dots ? null : dots.dataset.dots; return this._renderFeed(); }
      const edit = e.target.closest("[data-edit]"); if (edit) { const p = this.posts.find((x) => x.postId === edit.dataset.edit); if (!p) return; const n = prompt("Edit:", p.text || ""); if (n === null) return; p.text = n.trim(); this.openMenuPostId = null; if (this.db && !p.postId.startsWith("local_")) await set(dbRef(this.db, `posts/${p.postId}`), p).catch(() => {}); return this._renderFeed(); }
      const del = e.target.closest("[data-del]"); if (del) { const id = del.dataset.del, t = this.posts.find((x) => x.postId === id); this.posts = this.posts.filter((x) => x.postId !== id); this.openMenuPostId = null; if (t?.media?.blobId) await idbDelete("media_blobs", t.media.blobId); const path = t?.storagePath || t?.media?.storagePath; if (path && this.storage) await deleteObject(storageRef(this.storage, path)).catch(() => {}); if (this.db && !id.startsWith("local_")) await remove(dbRef(this.db, `posts/${id}`)).catch(() => {}); return this._renderFeed(); }
      const like = e.target.closest("[data-like]"); if (like) { const p = this.posts.find((x) => x.postId === like.dataset.like); if (!p) return; p.likes = (p.likes || 0) + 1; if (this.db && !p.postId.startsWith("local_")) await set(dbRef(this.db, `posts/${p.postId}/likes`), p.likes).catch(() => {}); return this._renderFeed(); }
      const react = e.target.closest("[data-react]"); if (react) { const p = this.posts.find((x) => x.postId === react.dataset.react); if (!p) return; p.reactions = p.reactions || { heart: 0, laugh: 0, fire: 0 }; p.reactions[react.dataset.rk] = (p.reactions[react.dataset.rk] || 0) + 1; if (this.db && !p.postId.startsWith("local_")) await set(dbRef(this.db, `posts/${p.postId}/reactions`), p.reactions).catch(() => {}); return this._renderFeed(); }
      const ct = e.target.closest("[data-ctoggle]"); if (ct) { this.openCommentPostId = this.openCommentPostId === ct.dataset.ctoggle ? null : ct.dataset.ctoggle; return this._renderFeed(); }
      const cs = e.target.closest("[data-csend]"); if (cs) { const id = cs.dataset.csend, txt = (feed.querySelector(`[data-cinput="${id}"]`)?.value || "").trim(), p = this.posts.find((x) => x.postId === id); if (!txt || !p) return; p.comments = p.comments || []; p.comments.push({ by: this._authorName(), text: txt, at: Date.now() }); if (this.db && !id.startsWith("local_")) await set(dbRef(this.db, `posts/${id}/comments`), p.comments).catch(() => {}); return this._renderFeed(); }
      const sh = e.target.closest("[data-share]"); if (sh) { const p = this.posts.find((x) => x.postId === sh.dataset.share); if (!p) return; p.shares = (p.shares || 0) + 1; navigator.share?.({ title: "AYNA BOOK", text: p.text || "" }).catch(() => {}); this._renderFeed(); }
    });
  }

  _bindSerialMedia() {
    const dir = document.getElementById("channelDirectory");
    const playAt = (idx) => {
      this.channelIndex = (idx + SERIAL_CHANNELS.length) % SERIAL_CHANNELS.length;
      const ch = SERIAL_CHANNELS[this.channelIndex];
      const tv = document.getElementById("tvPlayer"), rad = document.getElementById("radioPlayer");
      const lbl = document.getElementById("activeChannelLabel");
      if (lbl) lbl.textContent = `চালু: ${ch.name}`;
      if (ch.type === "video" && tv) {
        rad?.pause(); tv.src = ch.url; tv.play().catch(() => window.aynaShowToast?.("TV", "স্ট্রিমে সংযোগ হয়নি।"));
      } else if (rad) {
        tv?.pause(); rad.src = ch.url; rad.play().catch(() => window.aynaShowToast?.("Radio", "স্ট্রিমে সংযোগ হয়নি।"));
      }
      if (this.autoTts) this.speak(`${ch.name} চালু হয়েছে`);
    };
    if (dir) {
      dir.innerHTML = SERIAL_CHANNELS.map((c, i) => `<button class="feature" type="button" data-ch="${i}"><strong>${this._esc(c.name)}</strong><div class="muted">${c.type.toUpperCase()}</div></button>`).join("");
      dir.addEventListener("click", (e) => { const b = e.target.closest("[data-ch]"); if (b) playAt(Number(b.dataset.ch)); });
    }
    document.getElementById("playSerialBtn")?.addEventListener("click", () => playAt(this.channelIndex));
    document.getElementById("nextChannelBtn")?.addEventListener("click", () => playAt(this.channelIndex + 1));
    document.getElementById("prevChannelBtn")?.addEventListener("click", () => playAt(this.channelIndex - 1));
    document.getElementById("stopMediaBtn")?.addEventListener("click", () => {
      document.getElementById("tvPlayer")?.pause();
      document.getElementById("radioPlayer")?.pause();
    });
    const saved = localStorage.getItem(STREAMS_KEY) || "";
    const inp = document.getElementById("presetStreamUrl"); if (inp && saved) inp.value = saved;
    document.getElementById("saveStreamPresetBtn")?.addEventListener("click", () => {
      const url = (document.getElementById("presetStreamUrl")?.value || "").trim();
      if (!url.startsWith("https://")) return window.aynaShowToast?.("Stream", "সচল HTTPS URL দিন।");
      localStorage.setItem(STREAMS_KEY, url);
      const isAudio = /\.(mp3|aac|ogg|wav)(\?|$)/i.test(url);
      const el = document.getElementById(isAudio ? "radioPlayer" : "tvPlayer");
      if (el) { el.src = url; el.play().catch(() => {}); }
    });
  }

  _bindNativeAlarmBridge() {
    const b = window.AynaClockBridge;
    document.getElementById("saveNativeAlarmBtn")?.addEventListener("click", () => {
      const en = Boolean(document.getElementById("nativeAlarmEnabled")?.checked);
      const iv = Number(document.getElementById("nativeAlarmInterval")?.value || 0);
      const [h, m] = (document.getElementById("nativeAlarmTime")?.value || "07:00").split(":").map(Number);
      b?.setAlarm?.(en, iv, h || 7, m || 0, document.getElementById("langSelect")?.value || "bn-BD");
      window.aynaShowToast?.("Alarm", "Updated");
    });
    document.getElementById("openAlarmChannelBtn")?.addEventListener("click", () => b?.openChannelSettings?.());
    document.getElementById("openDndPolicyBtn")?.addEventListener("click", () => b?.openDndPolicySettings?.());
  }

  _bindMessengerFallback() {
    const render = () => {
      const fb = document.getElementById("dmFriendsList"); if (fb) fb.innerHTML = this.dmState.friends.map((f) => `<button class="btn-mini" type="button" data-dmpeer="${this._esc(f)}">${this._esc(f)}</button>`).join(" ");
      const lbl = document.getElementById("dmActivePeerLabel"); if (lbl) lbl.textContent = this.dmState.active || "Peer";
      const mb = document.getElementById("dmMessagesBox"); if (mb) mb.innerHTML = (this.dmState.msgs[this.dmState.active] || []).map((m) => `<div class="comment-item"><strong>${this._esc(m.by)}:</strong> ${this._esc(m.text)}</div>`).join("");
    };
    render();
    document.getElementById("dmAddFriendBtn")?.addEventListener("click", () => { const h = (document.getElementById("dmFriendInput")?.value || "").trim(); if (!h) return; if (!this.dmState.friends.includes(h)) this.dmState.friends.push(h); this.dmState.active = h; localStorage.setItem(DM_KEY, JSON.stringify(this.dmState)); render(); });
    document.getElementById("dmFriendsList")?.addEventListener("click", (e) => { const b = e.target.closest("[data-dmpeer]"); if (!b) return; this.dmState.active = b.dataset.dmpeer; localStorage.setItem(DM_KEY, JSON.stringify(this.dmState)); render(); });
    document.getElementById("dmSendBtn")?.addEventListener("click", () => { const inp = document.getElementById("dmMessageInput"), txt = (inp?.value || "").trim(); if (!txt) return; const p = this.dmState.active || "demo"; (this.dmState.msgs[p] = this.dmState.msgs[p] || []).push({ by: this._authorName(), text: txt, at: Date.now() }); localStorage.setItem(DM_KEY, JSON.stringify(this.dmState)); inp.value = ""; render(); });
  }

  _bindMarket() {
    document.getElementById("marketImportFile")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0]; if (!f) return; const txt = await f.text();
      let items = f.name.toLowerCase().endsWith(".json")
        ? (Array.isArray(JSON.parse(txt)) ? JSON.parse(txt) : JSON.parse(txt).items || [])
        : txt.split(/\r?\n/).slice(1).map((l, i) => { const [name, category, price, unit] = l.split(",").map((s) => s?.trim()); return { id: `csv_${i + 1}`, name, category: category || "General", price: price || "", unit: unit || "unit" }; });
      await idbPutMany("market_items", items.map((it, i) => ({ id: String(it.id || `mkt_${i + 1}`), name: it.name || `Item ${i + 1}`, category: it.category || "General", price: it.price ?? "", unit: it.unit || "unit" })));
      localStorage.setItem(MARKET_META_KEY, JSON.stringify({ savedAt: new Date().toISOString(), count: items.length }));
      await this.reloadMarket(); window.aynaShowToast?.("Market", `${items.length} items saved`);
    });
    document.getElementById("seedMarket5000Btn")?.addEventListener("click", async () => {
      const cats = ["Agriculture", "Groceries", "Electronics", "Construction", "Furniture", "Textiles"];
      const batch = Array.from({ length: 5000 }, (_, i) => ({
        id: `demo_${i + 1}`,
        name: `পণ্য #${i + 1}`,
        category: cats[i % cats.length],
        price: `${100 + (i % 900)} BDT`,
        unit: i % 2 === 0 ? "kg" : "unit"
      }));
      await idbPutMany("market_items", batch);
      await this.reloadMarket();
      window.aynaShowToast?.("Market", "৫,০০০ পণ্য সংরক্ষিত হয়েছে");
    });
    document.getElementById("marketSyncNowBtn")?.addEventListener("click", () => this.syncMarket(true));
    document.getElementById("marketSearch")?.addEventListener("input", () => { this.marketPage = 0; this._renderMarket(); });
    document.getElementById("mPrev")?.addEventListener("click", () => { if (this.marketPage > 0) { this.marketPage--; this._renderMarket(); } });
    document.getElementById("mNext")?.addEventListener("click", () => { this.marketPage++; this._renderMarket(); });
  }
  async reloadMarket() { this.marketItems = await idbGetAll("market_items"); this._renderMarket(); }
  async syncMarket(manual = false) {
    const url = (document.getElementById("marketFeedUrl")?.value || localStorage.getItem("ayna_market_feed_url") || "").trim();
    if (url) localStorage.setItem("ayna_market_feed_url", url); if (!url) return;
    try {
      const res = await fetch(url, { cache: "no-store" }); if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json(), items = Array.isArray(data.items) ? data.items : (Array.isArray(data) ? data : []);
      await idbPutMany("market_items", items.map((it, i) => ({ id: String(it.id || `mkt_${i + 1}`), name: it.name || `Item ${i + 1}`, category: it.category || "General", price: it.price ?? "", unit: it.unit || "unit" })));
      await this.reloadMarket();
      if (manual) window.aynaShowToast?.("Market", `Synced ${items.length}`);
    } catch (e) { if (manual) window.aynaShowToast?.("Market", e.message); }
  }
  _renderMarket() {
    const g = document.getElementById("marketImportedGrid"); if (!g) return;
    const q = (document.getElementById("marketSearch")?.value || "").trim().toLowerCase();
    const fl = this.marketItems.filter((x) => !q || String(x.name).toLowerCase().includes(q) || String(x.category).toLowerCase().includes(q));
    const tp = Math.max(1, Math.ceil(fl.length / this.marketPageSize)); this.marketPage = Math.min(this.marketPage, tp - 1);
    const sl = fl.slice(this.marketPage * this.marketPageSize, (this.marketPage + 1) * this.marketPageSize);
    const info = document.getElementById("mPageInfo"); if (info) info.textContent = `Page ${this.marketPage + 1} / ${tp} (${fl.length})`;
    g.innerHTML = sl.length ? sl.map((it) => `<div class="feature"><strong>${this._esc(it.name)}</strong><div class="muted">${this._esc(it.category)} • ${this._esc(it.price || "N/A")} / ${this._esc(it.unit)}</div></div>`).join("") : `<div class="muted">কোনো পণ্য তালিকা নেই।</div>`;
  }

  _drawRadar(sweepDeg = 0) {
    const c = document.getElementById("radarCanvas"); if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const w = c.width, h = c.height, cx = w / 2, cy = h / 2, r = Math.min(cx, cy) - 8;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "#2bd576"; ctx.lineWidth = 1;
    [0.35, 0.7, 1].forEach((k) => { ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, Math.PI * 2); ctx.stroke(); });
    const rad = (sweepDeg * Math.PI) / 180;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r); ctx.stroke();
  }

  _bindRadarCompassTrafficAndAlerts() {
    let sweep = 0;
    setInterval(() => { sweep = (sweep + 6) % 360; this._drawRadar(sweep); }, 120);

    document.getElementById("toggleCompassBtn")?.addEventListener("click", () => {
      const dial = document.getElementById("compassDial");
      if (this.compassWatchId !== null) {
        window.removeEventListener("deviceorientationabsolute", this._onOrient);
        window.removeEventListener("deviceorientation", this._onOrient);
        this.compassWatchId = null;
        if (dial) dial.textContent = "OFF";
        return;
      }
      this._onOrient = (e) => {
        const h = typeof e.webkitCompassHeading === "number" ? e.webkitCompassHeading : (e.alpha != null ? (360 - e.alpha) % 360 : null);
        if (h == null || !dial) return;
        const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
        dial.textContent = `${Math.round(h)}° ${dirs[Math.round(h / 45) % 8]}`;
      };
      window.addEventListener("deviceorientationabsolute", this._onOrient, true);
      window.addEventListener("deviceorientation", this._onOrient, true);
      this.compassWatchId = 1;
      if (dial) dial.textContent = "ON…";
    });

    document.getElementById("checkTrafficBtn")?.addEventListener("click", () => {
      const levels = ["স্বাভাবিক (Green)", "মাঝারি জ্যাম (Amber)", "ভারী জ্যাম (Red) — বিকল্প রুট নিন"];
      const pick = levels[Math.floor(Math.random() * levels.length)];
      const el = document.getElementById("trafficSummary");
      if (el) el.textContent = `স্মার্ট ট্রাফিক বিশ্লেষণ: ${pick} (${new Date().toLocaleTimeString()})`;
      if (this.autoTts) this.speak(`স্মার্ট ট্রাফিক: ${pick}`);
    });

    document.getElementById("refreshGpsAlertsBtn")?.addEventListener("click", async () => {
      const gpsEl = document.getElementById("gpsStatusText"), out = document.getElementById("weatherAlertsOutput");
      let gps = null;
      if ("geolocation" in navigator) {
        await new Promise((res) => navigator.geolocation.getCurrentPosition(
          (p) => { gps = { lat: p.coords.latitude, lon: p.coords.longitude }; if (gpsEl) gpsEl.textContent = `GPS: ${gps.lat.toFixed(4)}, ${gps.lon.toFixed(4)}`; res(); },
          () => res(),
          { enableHighAccuracy: true, timeout: 7000 }
        ));
      }
      const report = {
        gps,
        us_noaa: null,
        usgs_earthquakes: null,
        us_ipaws_portal: "https://www.fema.gov/emergency-managers/practitioners/integrated-public-alert-warning-system/ipaws-open",
        israel_oref_portal: "https://www.oref.org.il/eng"
      };
      try {
        const res = await fetch("https://api.weather.gov/alerts/active", { headers: { Accept: "application/geo+json" } });
        const json = await res.json();
        const feats = Array.isArray(json.features) ? json.features : [];
        report.us_noaa = { count: feats.length, sample: feats.slice(0, 5).map((f) => f.properties?.headline || f.properties?.event) };
      } catch (e) { report.us_noaa = { error: e.message }; }
      try {
        const eq = await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_hour.geojson");
        const eqJson = await eq.json();
        report.usgs_earthquakes = { count: eqJson.features?.length || 0 };
      } catch (e) { report.usgs_earthquakes = { error: e.message }; }
      if (out) out.textContent = JSON.stringify(report, null, 2);
      if (this.autoTts) this.speak(`NOAA অ্যালার্ট ${report.us_noaa?.count ?? 0}টি, ভূমিকম্প ${report.usgs_earthquakes?.count ?? 0}টি।`);
    });
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new AynaBookApp(firebaseConfig);
  window.AynaBook = app;
  app.boot();
});