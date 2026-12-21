// app.js — AYNA BOOK Unified Application (Storage + RTDB + IndexedDB v12 + Pages 0..5)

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

import { AynaAuthManager } from "./auth.js";
import { AynaOfficerModule } from "./officer-module.js";
import { AynaMessengerEngine } from "./messenger.js";
import { bindMessengerUI } from "./messenger-bind.js";
import { importMarketFile } from "./market-importer.js";
import { renderTelemetryBadge } from "./telemetry-status-ui.js";
import {
  saveMediaBlob,
  getMediaObjectUrl,
  deleteMediaBlob,
  saveMarketBulk,
  getMarketAll,
  getDeviceGps,
  filterVerifiedAlerts
} from "./ayna-modules-v12.js";

const POSTS_LOCAL_KEY = "ayna_posts_meta_v12";
const PROFILE_LOCAL_KEY = "ayna_profile_v12";
const MARKET_META_KEY = "ayna_market_meta_v12";
const STREAMS_LOCAL_KEY = "ayna_streams_v12";
const TRANSLATE_PROXY_KEY = "ayna_translate_proxy";
const PAGE_COUNT = 6;

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="48" fill="#1b2438"/><circle cx="48" cy="36" r="16" fill="#ffd700"/><path d="M20 82c4-18 18-26 28-26s24 8 28 26" fill="#ffd700"/></svg>`
  );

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

export class AynaBookUnifiedV12 {
  constructor(cfg = firebaseConfig) {
    this.cfg = cfg;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.storage = null;

    this.authManager = null;
    this.officer = new AynaOfficerModule();
    this.messenger = null;

    this.currentPage = 0;
    this.posts = [];
    this.mediaUrlCache = new Map();
    this.openMenuPostId = null;
    this.openCommentPostId = null;
    this.reactedMap = new Map();
    this.selectedMedia = { file: null, type: "", objectUrl: "" };
    this.profile = this._loadProfile();

    this.liveStream = null;
    this.liveRecorder = null;
    this.liveChunks = [];

    this.marketItems = [];
    this.marketPage = 0;
    this.marketPageSize = 24;
    this.marketSyncTimer = null;
    this.clockTimer = null;
    this.heartbeatTimer = null;
    this._toastTimer = null;
  }

  async boot() {
    this._initFirebase();
    this._applyNativeTurnServers();
    this._bindHeaderAndPages();
    this._bindClockAndHeartbeat();
    this._bindProfileAndAuth();
    this._bindComposerAndLiveMedia();
    this._bindFeedActions();
    this._bindNativeAlarmBridge();
    this._bindMessenger();
    this._bindMarket();
    this._bindRadarStreamsAndAlerts();

    await this.authManager.init({ onAuthStateChanged, signInAnonymously, dbRef, onValue });
    this._loadLocalPostsFallback();
    this._subscribePosts();
    await this.reloadMarketFromStore();
    this._startMarketAutoSync();
  }

  _initFirebase() {
    try {
      this.app = initializeApp(this.cfg);
      this.auth = getAuth(this.app);
      this.db = getDatabase(this.app);
      this.storage = getStorage(this.app);
    } catch (err) {
      console.error("Firebase init error:", err);
    }

    this.authManager = new AynaAuthManager({
      auth: this.auth,
      db: this.db,
      onAuthChange: (snap) => {
        const name = this._resolveAuthorName(snap);
        const chip = document.getElementById("firebaseStatusChip");
        const status = document.getElementById("authUserStatus");
        const curName = document.getElementById("currentUserName");
        if (chip) chip.textContent = name;
        if (status) status.textContent = name;
        if (curName) curName.textContent = name;
      }
    });
  }

  _loadProfile() {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_LOCAL_KEY) || "null") || { name: "", avatar: DEFAULT_AVATAR };
    } catch {
      return { name: "", avatar: DEFAULT_AVATAR };
    }
  }

  _resolveAuthorName(snap = {}) {
    if (this.profile?.name?.trim()) return this.profile.name.trim();
    if (snap.displayName && snap.displayName !== "AYNA BOOK") return snap.displayName;
    if (snap.email) return snap.email.split("@")[0];
    return snap.uid ? `Member_${String(snap.uid).slice(0, 6)}` : "সদস্য";
  }

  _applyNativeTurnServers() {
    try {
      const raw = window.AynaTurnConfig?.getIceServersJson?.();
      if (raw && this.messenger) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.length) this.messenger.setIceServers(list);
      }
    } catch (_) {}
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

  showPage(idx) {
    this.currentPage = Math.max(0, Math.min(PAGE_COUNT - 1, Number(idx) || 0));
    const track = document.getElementById("swipeTrack");
    if (track) track.style.transform = `translateX(-${this.currentPage * (100 / PAGE_COUNT)}%)`;
    document.querySelectorAll(".swipe-track > .page").forEach((p, i) => {
      p.classList.toggle("active", i === this.currentPage);
    });
    const drawer = document.getElementById("drawerMenu");
    if (drawer) drawer.classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  _bindHeaderAndPages() {
    document.getElementById("drawerBtn")?.addEventListener("click", () => {
      document.getElementById("drawerMenu")?.classList.toggle("open");
    });
    document.getElementById("themeBtn")?.addEventListener("click", () => {
      document.body.classList.toggle("light-mode");
    });
    document.querySelectorAll("[data-p]").forEach((btn) => {
      btn.addEventListener("click", () => this.showPage(Number(btn.dataset.p)));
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

  _bindClockAndHeartbeat() {
    const tick = () => {
      const lang = document.getElementById("langSelect")?.value || "bn-BD";
      const el = document.getElementById("clockText");
      if (el) el.textContent = new Date().toLocaleTimeString(lang);
    };
    tick();
    this.clockTimer = setInterval(tick, 1000);

    document.getElementById("speakClockBtn")?.addEventListener("click", () => {
      if (!("speechSynthesis" in window)) return;
      const u = new SpeechSynthesisUtterance(new Date().toLocaleTimeString("bn-BD"));
      u.lang = document.getElementById("langSelect")?.value || "bn-BD";
      speechSynthesis.speak(u);
    });

    const pulse = () => {
      const on = navigator.onLine;
      document.getElementById("onlineLamp")?.classList.toggle("on", on);
      const t = document.getElementById("onlineText");
      if (t) t.textContent = on ? "Online" : "Offline";
    };
    pulse();
    this.heartbeatTimer = setInterval(pulse, 30000);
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
        if (this.db) {
          await set(dbRef(this.db, `users/${this.auth.currentUser.uid}/profile/displayName`), name).catch(() => {});
        }
      }
      this.authManager._emit?.();
      this._renderFeed();
      this.toast("প্রোফাইল", "নাম ও ছবি সংরক্ষিত হয়েছে।");
    });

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

  _bindComposerAndLiveMedia() {
    const pick = (id, type) => document.getElementById(id)?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
      const objectUrl = URL.createObjectURL(file);
      this.selectedMedia = { file, type, objectUrl };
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

    document.getElementById("micBtn")?.addEventListener("click", () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return this.toast("Voice", "SpeechRecognition নেই।");
      const rec = new SR();
      rec.lang = document.getElementById("langSelect")?.value || "bn-BD";
      rec.onresult = (e) => {
        const ta = document.getElementById("postInput");
        if (ta) ta.value += (ta.value ? " " : "") + (e.results?.[0]?.[0]?.transcript || "");
      };
      rec.start();
    });

    document.getElementById("liveCamToggleBtn")?.addEventListener("click", async () => {
      try {
        this.liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        const vid = document.getElementById("livePreview");
        if (vid) vid.srcObject = this.liveStream;
        const stage = document.getElementById("liveStage");
        if (stage) stage.style.display = "block";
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
        this.toast("Live Clip", "ক্লিপ প্রস্তুত — Post চাপুন।");
      };
      this.liveRecorder.start();
      setTimeout(() => { if (this.liveRecorder?.state === "recording") this.liveRecorder.stop(); }, 15000);
    });

    document.getElementById("stopLiveBtn")?.addEventListener("click", () => {
      if (this.liveRecorder?.state === "recording") this.liveRecorder.stop();
      this.liveStream?.getTracks().forEach((t) => t.stop());
      this.liveStream = null;
      const stage = document.getElementById("liveStage");
      if (stage) stage.style.display = "none";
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
    const authorName = this._resolveAuthorName(this.authManager.getSessionSnapshot());
    const postRef = this.db ? push(dbRef(this.db, "posts")) : null;
    const postId = postRef?.key || `local_${Date.now()}`;

    let mediaUrl = "";
    let storagePath = "";
    let blobId = "";
    const mediaType = this.selectedMedia.type || (file?.type?.startsWith("video/") ? "video" : file?.type?.startsWith("audio/") ? "audio" : file ? "image" : "");

    if (file) {
      blobId = `blob_${postId}`;
      await saveMediaBlob(blobId, file, file.type).catch(() => {});

      if (user && !user.isAnonymous && this.storage) {
        try {
          const safe = String(file.name || "media").replace(/[^a-zA-Z0-9._-]/g, "_");
          storagePath = `posts/${user.uid}/${Date.now()}_${safe}`;
          const ref = storageRef(this.storage, storagePath);
          const task = uploadBytesResumable(ref, file, { contentType: file.type });
          const prog = document.getElementById("uploadProgress");
          mediaUrl = await new Promise((resolve, reject) => {
            task.on(
              "state_changed",
              (s) => { if (prog && s.totalBytes) { prog.hidden = false; prog.value = Math.round((s.bytesTransferred / s.totalBytes) * 100); } },
              reject,
              async () => resolve(await getDownloadURL(task.snapshot.ref))
            );
          });
          if (prog) { prog.hidden = true; prog.value = 0; }
        } catch (_) {}
      }
    }

    const payload = {
      postId,
      authorName,
      authorAvatar: this.profile.avatar || DEFAULT_AVATAR,
      authorUid: user?.uid || "guest",
      privacy: document.getElementById("postPrivacy")?.value || "Public",
      text,
      media: file ? { type: mediaType, url: mediaUrl, storagePath, blobId } : null,
      likes: 0,
      shares: 0,
      reactions: { heart: 0, laugh: 0, fire: 0 },
      comments: [],
      createdAt: Date.now()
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
      if (!m) continue;
      if (m.url && /^https?:\/\//i.test(m.url)) {
        this.mediaUrlCache.set(p.postId, m.url);
      } else if (m.blobId && !this.mediaUrlCache.has(p.postId)) {
        const objUrl = await getMediaObjectUrl(m.blobId);
        if (objUrl) this.mediaUrlCache.set(p.postId, objUrl);
      }
    }
  }

  _renderFeed() {
    const el = document.getElementById("feedList");
    if (!el) return;
    if (!this.posts.length) {
      el.innerHTML = `<div class="card muted">কোনো পোস্ট নেই।</div>`;
      return;
    }

    el.innerHTML = this.posts.map((p) => {
      const id = p.postId;
      const menuOpen = this.openMenuPostId === id ? "open" : "";
      const commentsOpen = this.openCommentPostId === id;
      const src = (p.media?.url && /^https?:\/\//i.test(p.media.url)) ? p.media.url : (this.mediaUrlCache.get(id) || "");
      const mediaHtml = src
        ? (p.media?.type === "video" ? `<video src="${src}" controls class="post-media"></video>`
          : p.media?.type === "audio" ? `<audio src="${src}" controls style="width:100%;margin-top:10px"></audio>`
          : `<img src="${src}" class="post-media" alt="" loading="lazy">`)
        : "";
      const comments = Array.isArray(p.comments) ? p.comments : [];
      const r = p.reactions || { heart: 0, laugh: 0, fire: 0 };

      return `
        <article class="card">
          <div class="between">
            <div class="row">
              <img src="${p.authorAvatar || DEFAULT_AVATAR}" class="avatar" alt="">
              <div>
                <strong>${this._esc(p.authorName || "সদস্য")}</strong>
                <div class="muted">${this._esc(p.privacy || "Public")} • ${new Date(p.createdAt || Date.now()).toLocaleTimeString()}</div>
              </div>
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
            <button class="btn-3d btn-mini" type="button" data-like="${this._esc(id)}">👍 Like (${p.likes || 0})</button>
            <button class="btn-3d btn-mini" type="button" data-ctoggle="${this._esc(id)}">💬 Comment (${comments.length})</button>
            <button class="btn-3d btn-mini" type="button" data-react="${this._esc(id)}" data-rk="heart">❤️ ${r.heart || 0}</button>
            <button class="btn-3d btn-mini" type="button" data-react="${this._esc(id)}" data-rk="laugh">😂 ${r.laugh || 0}</button>
            <button class="btn-3d btn-mini" type="button" data-react="${this._esc(id)}" data-rk="fire">🔥 ${r.fire || 0}</button>
            <button class="btn-3d btn-mini" type="button" data-share="${this._esc(id)}">↗️ Share (${p.shares || 0})</button>
          </div>
          ${commentsOpen ? `
            <div class="comment-box">
              ${comments.map((c) => `<div class="comment-item"><strong>${this._esc(c.by || "সদস্য")}:</strong> ${this._esc(c.text || "")}</div>`).join("")}
              <div class="row">
                <input data-cinput="${this._esc(id)}" placeholder="কমেন্ট লিখুন..." style="flex:1">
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
        if (target?.media?.blobId) await deleteMediaBlob(target.media.blobId);
        if (target?.media?.storagePath && this.storage) await deleteObject(storageRef(this.storage, target.media.storagePath)).catch(() => {});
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
        p.comments.push({ by: this._resolveAuthorName(this.authManager.getSessionSnapshot()), text, at: Date.now() });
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
        if (navigator.share) await navigator.share({ title: "AYNA BOOK", text: `${p.authorName}: ${p.text || ""}` }).catch(() => {});
        else if (navigator.clipboard) await navigator.clipboard.writeText(`${p.authorName}: ${p.text || ""}`).catch(() => {});
        this.toast("Share", "শেয়ার/কপি হয়েছে।");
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

  _bindMessenger() {
    this.messenger = new AynaMessengerEngine({
      db: this.db,
      authManager: this.authManager,
      onToast: (t, b) => this.toast(t, b),
      onStateChange: (st) => {
        const el = document.getElementById("dmCallState");
        if (el && (st.callState || st.qualityProfile)) el.textContent = st.callState || `Profile: ${st.qualityProfile}`;
      }
    });
    this._applyNativeTurnServers();

    const translateFn = async (text, target) => {
      const proxy = localStorage.getItem(TRANSLATE_PROXY_KEY);
      if (!proxy) return "";
      const r = await fetch(proxy, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, target }) });
      if (!r.ok) return "";
      const j = await r.json();
      return j.translatedText || "";
    };
    bindMessengerUI({ messenger: this.messenger, translateFn, esc: (v) => this._esc(v) });
  }

  _bindMarket() {
    document.getElementById("marketImportFile")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const items = await importMarketFile(f);
      await saveMarketBulk(items, { replace: true });
      localStorage.setItem(MARKET_META_KEY, JSON.stringify({ savedAt: new Date().toISOString(), count: items.length }));
      await this.reloadMarketFromStore();
      this.toast("Market", `${items.length} items saved in IndexedDB`);
    });
    document.getElementById("marketSyncNowBtn")?.addEventListener("click", () => this.syncMarketFeed(true));
    document.getElementById("marketSearch")?.addEventListener("input", () => { this.marketPage = 0; this._renderMarket(); });
    document.getElementById("mPrev")?.addEventListener("click", () => { if (this.marketPage > 0) { this.marketPage--; this._renderMarket(); } });
    document.getElementById("mNext")?.addEventListener("click", () => { this.marketPage++; this._renderMarket(); });
  }

  async reloadMarketFromStore() {
    this.marketItems = await getMarketAll();
    this._renderMarket();
  }

  async syncMarketFeed(manual = false) {
    const url = (document.getElementById("marketFeedUrl")?.value || localStorage.getItem("ayna_market_feed_url") || "").trim();
    if (url) localStorage.setItem("ayna_market_feed_url", url);
    const meta = (() => { try { return JSON.parse(localStorage.getItem(MARKET_META_KEY) || "{}"); } catch { return {}; } })();
    const badge = document.getElementById("badge_market");
    renderTelemetryBadge(badge, { connected: false, savedAt: meta.savedAt || null, label: "MARKET" });
    if (!url) return;

    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : (Array.isArray(data) ? data : []);
      await saveMarketBulk(items, { replace: true });
      const nextMeta = { savedAt: new Date().toISOString(), count: items.length };
      localStorage.setItem(MARKET_META_KEY, JSON.stringify(nextMeta));
      renderTelemetryBadge(badge, { connected: true, savedAt: nextMeta.savedAt, label: "MARKET" });
      await this.reloadMarketFromStore();
      if (manual) this.toast("Market", `Synced ${items.length} items`);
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
    const filtered = this.marketItems.filter((x) => !q || String(x.name || "").toLowerCase().includes(q) || String(x.category || "").toLowerCase().includes(q));
    const totalPages = Math.max(1, Math.ceil(filtered.length / this.marketPageSize));
    this.marketPage = Math.min(this.marketPage, totalPages - 1);
    const slice = filtered.slice(this.marketPage * this.marketPageSize, (this.marketPage + 1) * this.marketPageSize);

    const info = document.getElementById("mPageInfo");
    if (info) info.textContent = `Page ${this.marketPage + 1} / ${totalPages} (${filtered.length})`;
    if (!slice.length) {
      grid.innerHTML = `<div class="muted">কোনো যাচাইকৃত পণ্য তালিকা নেই।</div>`;
      return;
    }
    grid.innerHTML = slice.map((it) => `
      <div class="feature" style="min-height:auto">
        <strong>${this._esc(it.name)}</strong>
        <small>${this._esc(it.category)} • ${this._esc(it.price ?? "N/A")} / ${this._esc(it.unit)}</small>
      </div>
    `).join("");
  }

  _bindRadarStreamsAndAlerts() {
    document.getElementById("saveStreamPresetBtn")?.addEventListener("click", () => {
      const url = (document.getElementById("presetStreamUrl")?.value || "").trim();
      if (!url.startsWith("https://")) return this.toast("Stream", "সচল HTTPS স্ট্রিম URL দিন।");
      localStorage.setItem(STREAMS_LOCAL_KEY, url);
      const p = document.getElementById("tvPlayer");
      if (p) { p.src = url; p.play().catch(() => {}); }
      this.toast("Stream", "সংরক্ষিত ও চালু হয়েছে।");
    });

    document.getElementById("refreshGpsAlertsBtn")?.addEventListener("click", async () => {
      const gpsEl = document.getElementById("gpsStatusText");
      const out = document.getElementById("weatherAlertsOutput");
      try {
        const gps = await getDeviceGps();
        if (gpsEl) gpsEl.textContent = `GPS: ${gps.lat.toFixed(4)}, ${gps.lon.toFixed(4)} (±${gps.accuracyM}m)`;
        const alertsUrl = (document.getElementById("alertsProxyUrl")?.value || "").trim();
        if (!alertsUrl) {
          if (out) out.textContent = "Verified Alerts Proxy URL দিন (150 km ফিল্টার প্রস্তুত)।";
          return;
        }
        const res = await fetch(alertsUrl, { cache: "no-store" });
        const data = await res.json();
        const filtered = filterVerifiedAlerts(data.alerts || [], gps, 150);
        if (out) out.textContent = JSON.stringify(filtered, null, 2);
      } catch (err) {
        if (gpsEl) gpsEl.textContent = `GPS Error: ${err.message}`;
      }
    });

    const auditOut = document.getElementById("officerAuditOutput");
    if (auditOut) auditOut.textContent = JSON.stringify(this.officer.exportReport(), null, 2);
  }

  destroy() {
    clearInterval(this.clockTimer);
    clearInterval(this.heartbeatTimer);
    clearInterval(this.marketSyncTimer);
    clearTimeout(this._toastTimer);
    if (this.liveRecorder?.state === "recording") this.liveRecorder.stop();
    this.liveStream?.getTracks().forEach((t) => t.stop());
    if (this.selectedMedia.objectUrl) URL.revokeObjectURL(this.selectedMedia.objectUrl);
    for (const u of this.mediaUrlCache.values()) URL.revokeObjectURL(u);
    this.messenger?.destroy();
    this.authManager?.destroy();
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const app = new AynaBookUnifiedV12(firebaseConfig);
  window.AynaBook = app;
  app.boot();
});