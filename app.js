// app.js — AYNA BOOK Standalone-Safe Core + Optional Module Integration

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile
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
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

const POSTS_LOCAL_KEY = "ayna_posts_meta_v12";
const PROFILE_LOCAL_KEY = "ayna_profile_v12";
const MARKET_META_KEY = "ayna_market_meta_v12";
const STREAMS_LOCAL_KEY = "ayna_streams_v12";
const DM_LOCAL_KEY = "ayna_dm_local_v1";
const PAGE_COUNT = 6;

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="48" fill="#1b2438"/><circle cx="48" cy="36" r="16" fill="#ffd700"/><path d="M20 82c4-18 18-26 28-26s24 8 28 26" fill="#ffd700"/></svg>`
  );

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

function formatAuthError(err) {
  const code = String(err?.code || err?.message || "");
  if (code.includes("invalid-email")) return "ইমেইল ঠিকানা সঠিক নয় (যেমন: name@gmail.com দিন)।";
  if (code.includes("email-already-in-use")) return "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট আছে। Login চাপুন।";
  if (code.includes("weak-password")) return "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return "ইমেইল বা পাসওয়ার্ড মিলছে না। (নতুন হলে Register চাপুন)";
  }
  if (code.includes("operation-not-allowed")) return "Firebase Console-এ Email/Password সাইন-ইন চালু করুন।";
  return err?.message || "Authentication ব্যর্থ হয়েছে।";
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// IndexedDB for media blobs & market catalog
const IDB_NAME = "ayna_book_v12_db";
function openIDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("media_blobs")) db.createObjectStore("media_blobs", { keyPath: "id" });
      if (!db.objectStoreNames.contains("market_items")) db.createObjectStore("market_items", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(storeName, value) {
  try {
    const db = await openIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(value);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (_) {}
}

async function idbGet(storeName, key) {
  try {
    const db = await openIDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbGetAll(storeName) {
  try {
    const db = await openIDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function idbDelete(storeName, key) {
  try {
    const db = await openIDB();
    await new Promise((resolve) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch (_) {}
}

async function safeImport(path) {
  try {
    return await import(path);
  } catch (_) {
    return null;
  }
}

export class AynaBookApp {
  constructor(cfg = firebaseConfig) {
    this.cfg = cfg;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.storage = null;
    this.manualSignOut = false;

    this.currentPage = 0;
    this.posts = [];
    this.mediaUrlCache = new Map();
    this.openMenuPostId = null;
    this.openCommentPostId = null;
    this.selectedMedia = { file: null, type: "", objectUrl: "" };
    this.profile = this._loadProfile();

    this.liveStream = null;
    this.liveRecorder = null;
    this.liveChunks = [];

    this.dmState = this._loadDmState();
    this.marketItems = [];
    this.marketPage = 0;
    this.marketPageSize = 24;
    this._toastTimer = null;
  }

  async boot() {
    // 1) Core UI + Swipe + Clock + Accessibility first (never blocked by Firebase/modules)
    this._bindHeaderAndPages();
    this._bindSwipeGesture();
    this._bindClockAndHeartbeat();
    this._bindAccessibility();
    this._bindNativeAlarmBridge();
    this._bindMessengerFallback();
    this._bindMarket();
    this._bindRadarStreamsAndAlerts();
    this._bindComposerAndLiveMedia();
    this._bindFeedActions();

    this._loadLocalPostsFallback();
    await this.reloadMarketFromStore();
    this.showPage(0);

    // 2) Firebase + Auth + RTDB
    this._initFirebase();
    this._bindProfileAndAuth();
    this._subscribeFirebaseAuth();
    this._subscribePosts();

    // 3) Optional external modules (best-effort)
    await this._attachOptionalModules();
  }

  _initFirebase() {
    try {
      this.app = initializeApp(this.cfg);
      this.auth = getAuth(this.app);
      this.db = getDatabase(this.app);
      this.storage = getStorage(this.app);
    } catch (err) {
      this.toast("Firebase", err?.message || "Init failed");
    }
  }

  async _attachOptionalModules() {
    const [officerMod, messengerMod, messengerBindMod] = await Promise.all([
      safeImport("./officer-module.js"),
      safeImport("./messenger.js"),
      safeImport("./messenger-bind.js")
    ]);
    if (officerMod?.AynaOfficerModule) {
      const off = new officerMod.AynaOfficerModule();
      const el = document.getElementById("officerAuditOutput");
      if (el && off.exportReport) el.textContent = JSON.stringify(off.exportReport(), null, 2);
    }
    if (messengerMod?.AynaMessengerEngine && messengerBindMod?.bindMessengerUI && this.db) {
      try {
        const engine = new messengerMod.AynaMessengerEngine({
          db: this.db,
          authManager: {
            getSessionSnapshot: () => ({
              uid: this.auth?.currentUser?.uid,
              email: this.auth?.currentUser?.email,
              displayName: this._resolveAuthorName()
            })
          },
          onToast: (t, b) => this.toast(t, b)
        });
        messengerBindMod.bindMessengerUI({ messenger: engine, esc: (v) => this._esc(v) });
      } catch (_) {}
    }
  }

  _loadProfile() {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_LOCAL_KEY) || "null") || { name: "", avatar: DEFAULT_AVATAR };
    } catch {
      return { name: "", avatar: DEFAULT_AVATAR };
    }
  }

  _resolveAuthorName(user = this.auth?.currentUser) {
    if (this.profile?.name?.trim()) return this.profile.name.trim();
    if (user?.displayName && user.displayName !== "AYNA BOOK") return user.displayName;
    if (user?.email) return user.email.split("@")[0];
    if (!user) return "Signed out";
    return user.uid ? `Member_${String(user.uid).slice(0, 6)}` : "সদস্য";
  }

  _esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  announce(msg) {
    const el = document.getElementById("aynaLiveAnnouncer");
    if (!el) return;
    el.textContent = "";
    setTimeout(() => { el.textContent = String(msg || ""); }, 40);
  }

  speak(text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    this.announce(clean);
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean.slice(0, 600));
      u.lang = document.getElementById("langSelect")?.value || "bn-BD";
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  toast(title, body) {
    if (typeof window.aynaShowToast === "function") return window.aynaShowToast(title, body);
  }

  showPage(idx) {
    this.currentPage = Math.max(0, Math.min(PAGE_COUNT - 1, Number(idx) || 0));
    const track = document.getElementById("swipeTrack");
    if (track) {
      track.classList.remove("dragging");
      track.style.transform = `translateX(-${this.currentPage * (100 / PAGE_COUNT)}%)`;
    }
    const pages = Array.from(document.querySelectorAll(".swipe-track > .page"));
    pages.forEach((p, i) => p.classList.toggle("active", i === this.currentPage));
    document.getElementById("drawerMenu")?.classList.remove("open");
    this.announce(pages[this.currentPage]?.dataset?.pageTitle || `পাতা ${this.currentPage + 1}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  _bindHeaderAndPages() {
    document.getElementById("drawerBtn")?.addEventListener("click", () => {
      const open = document.getElementById("drawerMenu")?.classList.toggle("open");
      this.announce(open ? "মেনু খোলা হয়েছে" : "মেনু বন্ধ হয়েছে");
    });
    document.getElementById("themeBtn")?.addEventListener("click", () => {
      document.body.classList.toggle("light-mode");
    });
    document.querySelectorAll("[data-p]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        this.showPage(Number(btn.dataset.p));
      });
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".post-menu-wrap") && this.openMenuPostId !== null) {
        this.openMenuPostId = null;
        this._renderFeed();
      }
    });
    const avatarEl = document.getElementById("currentUserAvatar");
    const nameInput = document.getElementById("profileNameInput");
    if (avatarEl) avatarEl.src = this.profile.avatar || DEFAULT_AVATAR;
    if (nameInput) nameInput.value = this.profile.name || "";
  }

  _bindSwipeGesture() {
    const viewport = document.querySelector(".swipe-viewport");
    const track = document.getElementById("swipeTrack");
    if (!viewport || !track) return;

    let startX = 0, startY = 0, deltaX = 0, tracking = false, locked = false;
    viewport.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest("input, textarea, select, video, audio, canvas, .chat-stream")) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      deltaX = 0;
      tracking = true;
      locked = false;
      track.classList.add("dragging");
    }, { passive: true });

    viewport.addEventListener("touchmove", (e) => {
      if (!tracking || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!locked && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.3) locked = true;
      if (locked) {
        deltaX = dx;
        const w = viewport.clientWidth || 1;
        const base = -(this.currentPage * (100 / PAGE_COUNT));
        track.style.transform = `translateX(${base + (deltaX / w) * (100 / PAGE_COUNT)}%)`;
      }
    }, { passive: true });

    viewport.addEventListener("touchend", () => {
      if (!tracking) return;
      tracking = false;
      track.classList.remove("dragging");
      const w = viewport.clientWidth || 320;
      if (locked && Math.abs(deltaX) > w * 0.16) {
        this.showPage(this.currentPage + (deltaX < 0 ? 1 : -1));
      } else {
        this.showPage(this.currentPage);
      }
    }, { passive: true });
  }

  _bindClockAndHeartbeat() {
    const tick = () => {
      const lang = document.getElementById("langSelect")?.value || "bn-BD";
      const el = document.getElementById("clockText");
      if (el) el.textContent = new Date().toLocaleTimeString(lang);
      const on = navigator.onLine;
      document.getElementById("onlineLamp")?.classList.toggle("on", on);
      const t = document.getElementById("onlineText");
      if (t) t.textContent = on ? "Online" : "Offline";
    };
    tick();
    setInterval(tick, 1000);

    document.getElementById("speakClockBtn")?.addEventListener("click", () => {
      const now = document.getElementById("clockText")?.textContent || new Date().toLocaleTimeString("bn-BD");
      this.speak(`এখন সময় ${now}`);
    });
  }

  _bindAccessibility() {
    document.getElementById("readScreenBtn")?.addEventListener("click", () => {
      const active = document.querySelector(".swipe-track > .page.active");
      this.speak(active?.innerText || "");
    });
    document.getElementById("micBtn")?.addEventListener("click", () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const ta = document.getElementById("postInput");
      if (!SR) {
        this.speak("এই WebView-তে সরাসরি ভয়েস টাইপিং নেই। কিবোর্ডের মাইক্রোফোন ব্যবহার করুন।");
        ta?.focus();
        return;
      }
      const rec = new SR();
      rec.lang = document.getElementById("langSelect")?.value || "bn-BD";
      rec.onstart = () => this.announce("কথা বলুন");
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript || "";
        if (ta && text) ta.value = (ta.value ? `${ta.value} ` : "") + text;
      };
      rec.onerror = () => this.speak("মাইক্রোফোন চালু করা যায়নি।");
      rec.start();
    });
  }

  _syncAuthUI(user) {
    const label = this._resolveAuthorName(user);
    const chip = document.getElementById("firebaseStatusChip");
    const status = document.getElementById("authUserStatus");
    const curName = document.getElementById("currentUserName");
    if (chip) chip.textContent = label;
    if (status) status.textContent = user ? `${label} (${user.isAnonymous ? "Guest" : "Email"})` : "Signed out";
    if (curName) curName.textContent = label;
  }

  _subscribeFirebaseAuth() {
    if (!this.auth) return;
    onAuthStateChanged(this.auth, (user) => {
      this._syncAuthUI(user);
      if (!user && !this.manualSignOut) {
        signInAnonymously(this.auth).catch(() => {});
      }
    });
  }

  _bindProfileAndAuth() {
    let draftAvatar = this.profile.avatar || DEFAULT_AVATAR;
    document.getElementById("profileAvatarInput")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        draftAvatar = String(r.result || DEFAULT_AVATAR);
        const av = document.getElementById("currentUserAvatar");
        if (av) av.src = draftAvatar;
      };
      r.readAsDataURL(f);
    });

    document.getElementById("saveProfileBtn")?.addEventListener("click", async () => {
      const name = (document.getElementById("profileNameInput")?.value || "").trim();
      if (!name) return this.toast("প্রোফাইল", "আগে নাম লিখুন।");
      this.profile = { name, avatar: draftAvatar };
      localStorage.setItem(PROFILE_LOCAL_KEY, JSON.stringify(this.profile));
      if (this.auth?.currentUser) {
        await updateProfile(this.auth.currentUser, { displayName: name }).catch(() => {});
        if (this.db) await set(dbRef(this.db, `users/${this.auth.currentUser.uid}/profile/displayName`), name).catch(() => {});
      }
      this._syncAuthUI(this.auth?.currentUser || null);
      this._renderFeed();
      this.toast("প্রোফাইল", "নাম ও ছবি সংরক্ষিত হয়েছে।");
    });

    const readAuthInputs = () => {
      const email = (document.getElementById("authEmail")?.value || "").trim();
      const password = document.getElementById("authPassword")?.value || "";
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("auth/invalid-email");
      if (password.length < 6) throw new Error("auth/weak-password");
      return { email, password };
    };

    document.getElementById("loginEmailBtn")?.addEventListener("click", async () => {
      try {
        this.manualSignOut = false;
        const { email, password } = readAuthInputs();
        await signInWithEmailAndPassword(this.auth, email, password);
        this.toast("Auth", "লগইন সফল হয়েছে।");
      } catch (e) { this.toast("Auth", formatAuthError(e)); }
    });

    document.getElementById("registerEmailBtn")?.addEventListener("click", async () => {
      try {
        this.manualSignOut = false;
        const { email, password } = readAuthInputs();
        const cred = await createUserWithEmailAndPassword(this.auth, email, password);
        const name = (document.getElementById("profileNameInput")?.value || "").trim();
        if (name) {
          this.profile = { ...this.profile, name };
          localStorage.setItem(PROFILE_LOCAL_KEY, JSON.stringify(this.profile));
          await updateProfile(cred.user, { displayName: name }).catch(() => {});
          if (this.db) await set(dbRef(this.db, `users/${cred.user.uid}/profile/displayName`), name).catch(() => {});
        }
        this.toast("Auth", "রেজিস্ট্রেশন সফল হয়েছে।");
      } catch (e) { this.toast("Auth", formatAuthError(e)); }
    });

    document.getElementById("logoutBtn")?.addEventListener("click", async () => {
      try {
        this.manualSignOut = true;
        await signOut(this.auth);
        this._syncAuthUI(null);
        this.toast("Auth", "লগআউট সম্পন্ন হয়েছে।");
      } catch (e) { this.toast("Auth", formatAuthError(e)); }
    });
  }

  _bindComposerAndLiveMedia() {
    const pick = (id, type) => document.getElementById(id)?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
      this.selectedMedia = { file, type, objectUrl: URL.createObjectURL(file) };
      this._renderComposerPreview();
    });
    pick("postImageInput", "image");
    pick("postAudioInput", "audio");
    pick("postVideoInput", "video");

    document.getElementById("clearMediaBtn")?.addEventListener("click", () => {
      if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
      this.selectedMedia = { file: null, type: "", objectUrl: "" };
      this._renderComposerPreview();
    });

    document.getElementById("liveCamToggleBtn")?.addEventListener("click", async () => {
      try {
        this.liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        const v = document.getElementById("livePreview");
        if (v) v.srcObject = this.liveStream;
        const s = document.getElementById("liveStage");
        if (s) s.style.display = "block";
      } catch (e) { this.toast("Live Cam", e.message); }
    });

    document.getElementById("recordClipBtn")?.addEventListener("click", () => {
      if (!this.liveStream) return this.toast("Live Cam", "আগে ক্যামেরা চালু করুন।");
      this.liveChunks = [];
      this.liveRecorder = new MediaRecorder(this.liveStream);
      this.liveRecorder.ondataavailable = (e) => { if (e.data.size) this.liveChunks.push(e.data); };
      this.liveRecorder.onstop = () => {
        const file = new File(this.liveChunks, `live_${Date.now()}.webm`, { type: "video/webm" });
        if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
        this.selectedMedia = { file, type: "video", objectUrl: URL.createObjectURL(file) };
        this._renderComposerPreview();
      };
      this.liveRecorder.start();
      setTimeout(() => { if (this.liveRecorder?.state === "recording") this.liveRecorder.stop(); }, 15000);
    });

    document.getElementById("stopLiveBtn")?.addEventListener("click", () => {
      if (this.liveRecorder?.state === "recording") this.liveRecorder.stop();
      this.liveStream?.getTracks().forEach((t) => t.stop());
      this.liveStream = null;
      const s = document.getElementById("liveStage");
      if (s) s.style.display = "none";
    });

    document.getElementById("postBtn")?.addEventListener("click", () => this._publishPost());
  }

  _renderComposerPreview() {
    const el = document.getElementById("composerPreview");
    if (!el) return;
    const { type, objectUrl } = this.selectedMedia;
    if (!objectUrl) { el.innerHTML = ""; return; }
    if (type === "video") el.innerHTML = `<video src="${objectUrl}" controls class="post-media"></video>`;
    else if (type === "audio") el.innerHTML = `<audio src="${objectUrl}" controls style="width:100%"></audio>`;
    else el.innerHTML = `<img src="${objectUrl}" class="post-media" alt="">`;
  }

  async _publishPost() {
    const ta = document.getElementById("postInput");
    const text = (ta?.value || "").trim();
    const file = this.selectedMedia.file;
    if (!text && !file) return this.toast("পোস্ট", "লেখা বা মিডিয়া দিন।");

    const user = this.auth?.currentUser;
    const authorName = this._resolveAuthorName(user);
    const privacy = document.getElementById("postPrivacy")?.value || "Public";
    const postRef = this.db ? push(dbRef(this.db, "posts")) : null;
    const postId = postRef?.key || `local_${Date.now()}`;

    let mediaUrl = "", storagePath = "", blobId = "";
    const mediaType = this.selectedMedia.type || (file?.type?.startsWith("video/") ? "video" : file?.type?.startsWith("audio/") ? "audio" : file ? "image" : "");

    if (file) {
      blobId = `blob_${postId}`;
      await idbPut("media_blobs", { id: blobId, blob: file, mimeType: file.type, savedAt: Date.now() });
      if (user && this.storage) {
        try {
          const safe = String(file.name || "media").replace(/[^a-zA-Z0-9._-]/g, "_");
          storagePath = `posts/${user.uid}/${Date.now()}_${safe}`;
          const task = uploadBytesResumable(storageRef(this.storage, storagePath), file, { contentType: file.type });
          const prog = document.getElementById("uploadProgress");
          mediaUrl = await new Promise((resolve, reject) => {
            task.on("state_changed", (s) => { if (prog && s.totalBytes) { prog.hidden = false; prog.value = Math.round((s.bytesTransferred / s.totalBytes) * 100); } }, reject, async () => resolve(await getDownloadURL(task.snapshot.ref)));
          });
          if (prog) { prog.hidden = true; prog.value = 0; }
        } catch (_) {}
      }
    }

    const payload = {
      postId, author: authorName, authorName, authorAvatar: this.profile.avatar || DEFAULT_AVATAR,
      authorUid: user?.uid || "guest", privacy, text, mediaUrl, mediaType, storagePath,
      media: file ? { type: mediaType, url: mediaUrl, storagePath, blobId } : null,
      likes: 0, shares: 0, reactions: { heart: 0, laugh: 0, fire: 0 }, comments: [], createdAt: Date.now()
    };

    if (postRef) await set(postRef, payload).catch(() => {});
    this.posts = [payload, ...this.posts.filter((p) => p.postId !== postId)];
    this._saveLocalPostsFallback();
    await this._hydrateMediaUrls(this.posts);
    this._renderFeed();

    if (ta) ta.value = "";
    if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
    this.selectedMedia = { file: null, type: "", objectUrl: "" };
    this._renderComposerPreview();
    this.toast("পোস্ট", "প্রকাশিত হয়েছে।");
  }

  _saveLocalPostsFallback() {
    try { localStorage.setItem(POSTS_LOCAL_KEY, JSON.stringify(this.posts.slice(0, 60))); } catch (_) {}
  }

  _loadLocalPostsFallback() {
    try {
      const saved = JSON.parse(localStorage.getItem(POSTS_LOCAL_KEY) || "[]");
      if (Array.isArray(saved) && saved.length) {
        this.posts = saved;
        this._hydrateMediaUrls(this.posts).then(() => this._renderFeed());
      }
    } catch (_) {}
  }

  _subscribePosts() {
    if (!this.db) return this._renderFeed();
    onValue(query(dbRef(this.db, "posts"), limitToLast(40)), async (snap) => {
      const val = snap.val() || {};
      const remote = Object.entries(val).map(([k, v]) => ({ ...v, postId: v.postId || k })).reverse();
      if (remote.length) {
        this.posts = remote;
        this._saveLocalPostsFallback();
      }
      await this._hydrateMediaUrls(this.posts);
      this._renderFeed();
    });
  }

  async _hydrateMediaUrls(list = []) {
    for (const p of list) {
      const m = p?.media;
      const directUrl = p?.mediaUrl || m?.url || "";
      if (directUrl && /^https?:\/\//i.test(directUrl)) this.mediaUrlCache.set(p.postId, directUrl);
      else if (m?.blobId && !this.mediaUrlCache.has(p.postId)) {
        const rec = await idbGet("media_blobs", m.blobId);
        if (rec?.blob) this.mediaUrlCache.set(p.postId, URL.createObjectURL(rec.blob));
      }
    }
  }

  _renderFeed() {
    const el = document.getElementById("feedList");
    if (!el) return;
    if (!this.posts.length) { el.innerHTML = `<div class="card muted">কোনো পোস্ট নেই।</div>`; return; }
    el.innerHTML = this.posts.map((p) => {
      const id = p.postId;
      const menuOpen = this.openMenuPostId === id ? "open" : "";
      const commentsOpen = this.openCommentPostId === id;
      const mType = p.mediaType || p.media?.type || "";
      const src = this.mediaUrlCache.get(id) || (p.mediaUrl && /^https?:\/\//i.test(p.mediaUrl) ? p.mediaUrl : "");
      const mediaHtml = src
        ? (mType === "video" ? `<video src="${src}" controls class="post-media"></video>`
          : mType === "audio" ? `<audio src="${src}" controls style="width:100%;margin-top:10px"></audio>`
          : `<img src="${src}" class="post-media" alt="" loading="lazy">`)
        : "";
      const comments = Array.isArray(p.comments) ? p.comments : [];
      const r = p.reactions || { heart: 0, laugh: 0, fire: 0 };
      return `
        <article class="card">
          <div class="between">
            <div class="row">
              <img src="${p.authorAvatar || DEFAULT_AVATAR}" class="avatar" alt="">
              <div><strong>${this._esc(p.authorName || p.author || "সদস্য")}</strong><div class="muted">${this._esc(p.privacy || "Public")}</div></div>
            </div>
            <div class="post-menu-wrap">
              <button class="btn-3d btn-mini" type="button" data-dots="${this._esc(id)}">…</button>
              <div class="dots-popover ${menuOpen}">
                <button class="btn-3d btn-mini" type="button" data-edit="${this._esc(id)}">Edit</button>
                <button class="btn-3d btn-mini" type="button" data-del="${this._esc(id)}">Delete</button>
              </div>
            </div>
          </div>
          ${p.text ? `<p style="margin:10px 0 0;white-space:pre-line">${this._esc(p.text)}</p>` : ""}
          ${mediaHtml}
          <div class="action-bar">
            <button class="btn-3d btn-mini" type="button" data-like="${this._esc(id)}">👍 ${p.likes || 0}</button>
            <button class="btn-3d btn-mini" type="button" data-ctoggle="${this._esc(id)}">💬 ${comments.length}</button>
            <button class="btn-3d btn-mini" type="button" data-react="${this._esc(id)}" data-rk="heart">❤️ ${r.heart || 0}</button>
            <button class="btn-3d btn-mini" type="button" data-react="${this._esc(id)}" data-rk="laugh">😂 ${r.laugh || 0}</button>
            <button class="btn-3d btn-mini" type="button" data-react="${this._esc(id)}" data-rk="fire">🔥 ${r.fire || 0}</button>
            <button class="btn-3d btn-mini" type="button" data-share="${this._esc(id)}">↗️ ${p.shares || 0}</button>
          </div>
          ${commentsOpen ? `
            <div class="comment-box">
              ${comments.map((c) => `<div class="comment-item"><strong>${this._esc(c.by || "সদস্য")}:</strong> ${this._esc(c.text || "")}</div>`).join("")}
              <div class="row" style="width:100%">
                <input data-cinput="${this._esc(id)}" placeholder="কমেন্ট..." style="flex:1">
                <button class="btn-3d btn-mini" type="button" data-csend="${this._esc(id)}">পাঠান</button>
              </div>
            </div>
          ` : ""}
        </article>
      `;
    }).join("");
  }

  _bindFeedActions() {
    const feed = document.getElementById("feedList");
    if (!feed) return;
    feed.addEventListener("click", async (e) => {
      const dots = e.target.closest("[data-dots]");
      if (dots) { this.openMenuPostId = this.openMenuPostId === dots.dataset.dots ? null : dots.dataset.dots; return this._renderFeed(); }
      const edit = e.target.closest("[data-edit]");
      if (edit) {
        const p = this.posts.find((x) => x.postId === edit.dataset.edit);
        if (!p) return;
        const next = prompt("Edit:", p.text || "");
        if (next === null) return;
        p.text = next.trim();
        this.openMenuPostId = null;
        this._saveLocalPostsFallback();
        if (this.db && !p.postId.startsWith("local_")) await set(dbRef(this.db, `posts/${p.postId}`), p).catch(() => {});
        return this._renderFeed();
      }
      const del = e.target.closest("[data-del]");
      if (del) {
        const id = del.dataset.del;
        const target = this.posts.find((x) => x.postId === id);
        this.posts = this.posts.filter((x) => x.postId !== id);
        this.openMenuPostId = null;
        this._saveLocalPostsFallback();
        if (target?.media?.blobId) await idbDelete("media_blobs", target.media.blobId);
        const path = target?.storagePath || target?.media?.storagePath;
        if (path && this.storage) await deleteObject(storageRef(this.storage, path)).catch(() => {});
        if (this.db && !id.startsWith("local_")) await remove(dbRef(this.db, `posts/${id}`)).catch(() => {});
        this.mediaUrlCache.delete(id);
        return this._renderFeed();
      }
      const like = e.target.closest("[data-like]");
      if (like) {
        const p = this.posts.find((x) => x.postId === like.dataset.like);
        if (!p) return;
        p.likes = (p.likes || 0) + 1;
        this._saveLocalPostsFallback();
        if (this.db && !p.postId.startsWith("local_")) await set(dbRef(this.db, `posts/${p.postId}/likes`), p.likes).catch(() => {});
        return this._renderFeed();
      }
      const react = e.target.closest("[data-react]");
      if (react) {
        const p = this.posts.find((x) => x.postId === react.dataset.react);
        if (!p) return;
        p.reactions = p.reactions || { heart: 0, laugh: 0, fire: 0 };
        p.reactions[react.dataset.rk] = (p.reactions[react.dataset.rk] || 0) + 1;
        this._saveLocalPostsFallback();
        if (this.db && !p.postId.startsWith("local_")) await set(dbRef(this.db, `posts/${p.postId}/reactions`), p.reactions).catch(() => {});
        return this._renderFeed();
      }
      const ctoggle = e.target.closest("[data-ctoggle]");
      if (ctoggle) { this.openCommentPostId = this.openCommentPostId === ctoggle.dataset.ctoggle ? null : ctoggle.dataset.ctoggle; return this._renderFeed(); }
      const csend = e.target.closest("[data-csend]");
      if (csend) {
        const id = csend.dataset.csend;
        const inp = feed.querySelector(`[data-cinput="${id}"]`);
        const text = (inp?.value || "").trim();
        const p = this.posts.find((x) => x.postId === id);
        if (!text || !p) return;
        p.comments = p.comments || [];
        p.comments.push({ by: this._resolveAuthorName(), text, at: Date.now() });
        this._saveLocalPostsFallback();
        if (this.db && !id.startsWith("local_")) await set(dbRef(this.db, `posts/${id}/comments`), p.comments).catch(() => {});
        return this._renderFeed();
      }
      const share = e.target.closest("[data-share]");
      if (share) {
        const p = this.posts.find((x) => x.postId === share.dataset.share);
        if (!p) return;
        p.shares = (p.shares || 0) + 1;
        this._saveLocalPostsFallback();
        if (navigator.share) await navigator.share({ title: "AYNA BOOK", text: p.text || "" }).catch(() => {});
        this._renderFeed();
      }
    });
  }

  _bindNativeAlarmBridge() {
    const b = window.AynaClockBridge;
    document.getElementById("saveNativeAlarmBtn")?.addEventListener("click", () => {
      const enabled = Boolean(document.getElementById("nativeAlarmEnabled")?.checked);
      const interval = Number(document.getElementById("nativeAlarmInterval")?.value || 0);
      const [h, m] = (document.getElementById("nativeAlarmTime")?.value || "07:00").split(":").map(Number);
      b?.setAlarm?.(enabled, interval, h || 7, m || 0, document.getElementById("langSelect")?.value || "bn-BD");
      this.toast("Alarm", "Updated");
    });
    document.getElementById("openAlarmChannelBtn")?.addEventListener("click", () => b?.openChannelSettings?.());
    document.getElementById("openDndPolicyBtn")?.addEventListener("click", () => b?.openDndPolicySettings?.());
  }

  _loadDmState() {
    try { return JSON.parse(localStorage.getItem(DM_LOCAL_KEY) || "null") || { friends: ["demo"], active: "demo", msgs: {} }; }
    catch { return { friends: ["demo"], active: "demo", msgs: {} }; }
  }

  _bindMessengerFallback() {
    const renderFriends = () => {
      const box = document.getElementById("dmFriendsList");
      if (!box) return;
      box.innerHTML = this.dmState.friends.map((f) => `<button class="btn-3d btn-mini" type="button" data-dmpeer="${this._esc(f)}">${this._esc(f)}</button>`).join(" ");
      const lbl = document.getElementById("dmActivePeerLabel");
      if (lbl) lbl.textContent = this.dmState.active || "Peer";
      const msgs = this.dmState.msgs[this.dmState.active] || [];
      const mbox = document.getElementById("dmMessagesBox");
      if (mbox) mbox.innerHTML = msgs.map((m) => `<div class="comment-item"><strong>${this._esc(m.by)}:</strong> ${this._esc(m.text)}</div>`).join("");
    };
    renderFriends();

    document.getElementById("dmAddFriendBtn")?.addEventListener("click", () => {
      const h = (document.getElementById("dmFriendInput")?.value || "").trim();
      if (!h) return;
      if (!this.dmState.friends.includes(h)) this.dmState.friends.push(h);
      this.dmState.active = h;
      localStorage.setItem(DM_LOCAL_KEY, JSON.stringify(this.dmState));
      renderFriends();
    });
    document.getElementById("dmFriendsList")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-dmpeer]");
      if (!b) return;
      this.dmState.active = b.dataset.dmpeer;
      localStorage.setItem(DM_LOCAL_KEY, JSON.stringify(this.dmState));
      renderFriends();
    });
    document.getElementById("dmSendBtn")?.addEventListener("click", () => {
      const inp = document.getElementById("dmMessageInput");
      const text = (inp?.value || "").trim();
      if (!text) return;
      const peer = this.dmState.active || "demo";
      this.dmState.msgs[peer] = this.dmState.msgs[peer] || [];
      this.dmState.msgs[peer].push({ by: this._resolveAuthorName(), text, at: Date.now() });
      localStorage.setItem(DM_LOCAL_KEY, JSON.stringify(this.dmState));
      if (inp) inp.value = "";
      renderFriends();
    });
  }

  _bindMarket() {
    document.getElementById("marketImportFile")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const text = await f.text();
      let items = [];
      if (f.name.toLowerCase().endsWith(".json")) {
        const j = JSON.parse(text);
        items = Array.isArray(j) ? j : (j.items || []);
      } else {
        const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        items = lines.slice(1).map((line, i) => {
          const [name, category, price, unit] = line.split(",").map((s) => s?.trim());
          return { id: `csv_${i + 1}`, name: name || `Item ${i + 1}`, category: category || "General", price: price || "", unit: unit || "unit" };
        });
      }
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        await idbPut("market_items", { id: String(it.id || `mkt_${i + 1}`), name: it.name || `Item ${i + 1}`, category: it.category || "General", price: it.price ?? "", unit: it.unit || "unit" });
      }
      localStorage.setItem(MARKET_META_KEY, JSON.stringify({ savedAt: new Date().toISOString(), count: items.length }));
      await this.reloadMarketFromStore();
      this.toast("Market", `${items.length} items saved`);
    });
    document.getElementById("marketSyncNowBtn")?.addEventListener("click", () => this.syncMarketFeed(true));
    document.getElementById("marketSearch")?.addEventListener("input", () => { this.marketPage = 0; this._renderMarket(); });
    document.getElementById("mPrev")?.addEventListener("click", () => { if (this.marketPage > 0) { this.marketPage--; this._renderMarket(); } });
    document.getElementById("mNext")?.addEventListener("click", () => { this.marketPage++; this._renderMarket(); });
  }

  async reloadMarketFromStore() {
    this.marketItems = await idbGetAll("market_items");
    this._renderMarket();
  }

  async syncMarketFeed(manual = false) {
    const url = (document.getElementById("marketFeedUrl")?.value || localStorage.getItem("ayna_market_feed_url") || "").trim();
    if (url) localStorage.setItem("ayna_market_feed_url", url);
    if (!url) return;
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : (Array.isArray(data) ? data : []);
      for (let i = 0; i < items.length; i += 1) {
        const it = items[i];
        await idbPut("market_items", { id: String(it.id || `mkt_${i + 1}`), name: it.name || `Item ${i + 1}`, category: it.category || "General", price: it.price ?? "", unit: it.unit || "unit" });
      }
      const badge = document.getElementById("badge_market");
      if (badge) badge.textContent = `MARKET: SYNCED (${items.length})`;
      await this.reloadMarketFromStore();
      if (manual) this.toast("Market", `Synced ${items.length} items`);
    } catch (err) {
      if (manual) this.toast("Market", `Cached fallback: ${err.message}`);
    }
  }

  _renderMarket() {
    const grid = document.getElementById("marketImportedGrid");
    if (!grid) return;
    const q = (document.getElementById("marketSearch")?.value || "").trim().toLowerCase();
    const filtered = this.marketItems.filter((x) => !q || String(x.name || "").toLowerCase().includes(q) || String(x.category || "").toLowerCase().includes(q));
    const totalPages = Math.max(1, Math.ceil(filtered.length / this.marketPageSize));
    this.marketPage = Math.min(this.marketPage, totalPages - 1);
    const slice = filtered.slice(this.marketPage * this.marketPageSize, (this.marketPage + 1) * this.marketPageSize);
    const info = document.getElementById("mPageInfo");
    if (info) info.textContent = `Page ${this.marketPage + 1} / ${totalPages} (${filtered.length})`;
    grid.innerHTML = slice.length
      ? slice.map((it) => `<div class="feature"><strong>${this._esc(it.name)}</strong><div class="muted">${this._esc(it.category)} • ${this._esc(it.price ?? "N/A")} / ${this._esc(it.unit)}</div></div>`).join("")
      : `<div class="muted">কোনো পণ্য তালিকা নেই।</div>`;
  }

  _bindRadarStreamsAndAlerts() {
    const savedStream = localStorage.getItem(STREAMS_LOCAL_KEY) || "";
    const streamInp = document.getElementById("presetStreamUrl");
    if (streamInp && savedStream) streamInp.value = savedStream;

    document.getElementById("saveStreamPresetBtn")?.addEventListener("click", () => {
      const url = (document.getElementById("presetStreamUrl")?.value || "").trim();
      if (!url.startsWith("https://")) return this.toast("Stream", "সচল HTTPS স্ট্রিম URL দিন।");
      localStorage.setItem(STREAMS_LOCAL_KEY, url);
      const p = document.getElementById("tvPlayer");
      if (p) { p.src = url; p.play().catch(() => {}); }
    });

    document.getElementById("refreshGpsAlertsBtn")?.addEventListener("click", () => {
      const gpsEl = document.getElementById("gpsStatusText");
      const out = document.getElementById("weatherAlertsOutput");
      if (!("geolocation" in navigator)) return;
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const gps = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        if (gpsEl) gpsEl.textContent = `GPS: ${gps.lat.toFixed(4)}, ${gps.lon.toFixed(4)}`;
        const url = (document.getElementById("alertsProxyUrl")?.value || "").trim();
        if (!url) { if (out) out.textContent = "Verified Alerts JSON URL দিন (150 km ফিল্টার প্রস্তুত)।"; return; }
        try {
          const res = await fetch(url, { cache: "no-store" });
          const text = await res.text();
          if (!res.ok || text.trim().startsWith("<!doctype html")) throw new Error(`HTTP ${res.status}`);
          const data = JSON.parse(text);
          const list = (data.alerts || []).filter((a) => {
            if (typeof a.lat !== "number" || typeof a.lon !== "number") return true;
            return haversineKm(gps.lat, gps.lon, a.lat, a.lon) <= 150;
          });
          if (out) out.textContent = JSON.stringify(list, null, 2);
        } catch (err) {
          if (out) out.textContent = `ALERTS_OFFLINE: ${err.message}`;
        }
      }, (err) => {
        if (gpsEl) gpsEl.textContent = `GPS Error: ${err.message}`;
      }, { enableHighAccuracy: true, timeout: 10000 });
    });

    const auditOut = document.getElementById("officerAuditOutput");
    if (auditOut) auditOut.textContent = JSON.stringify({ status: "READY", pages: PAGE_COUNT }, null, 2);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new AynaBookApp(firebaseConfig);
  window.AynaBook = app;
  app.boot();
});