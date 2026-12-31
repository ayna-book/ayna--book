/* ============================================================
   AYNA BOOK — SMART SOCIAL PLATFORM
   File: app.js
   Version: 4.3.0 (Quantum-Ready + Profile Photo/Cover Sync)
   Firebase SDK: 12.6.0
   ============================================================ */

import {
  auth,
  authReady,
  database,
  storage,
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  runTransaction,
  storageRef,
  uploadBytesResumable,
  getDownloadURL
} from "./firebase-config.js";

import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


/* ============================================================
   1. CONFIGURATION
   ============================================================ */

const AYNA = Object.freeze({
  name: "AYNA BOOK",
  version: "4.3.0",

  feedLimit: 50,
  messageLimit: 100,

  mediaLimit: 100 * 1024 * 1024,
  imageLimit: 10 * 1024 * 1024,

  aiEndpoint: "/api/ai/assistant",

  allowedImages: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif"
  ],

  allowedAudio: [
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/ogg",
    "audio/aac",
    "audio/mp4"
  ],

  allowedVideo: [
    "video/mp4",
    "video/webm",
    "video/ogg"
  ]
});


/* ============================================================
   2. APPLICATION STATE
   ============================================================ */

const state = {
  user: null,
  profile: null,

  currentPage: "login",
  currentConversation: null,

  feed: [],
  friends: [],
  products: [],
  cart: {},
  savedPosts: {},
  media: [],

  pendingAvatarFile: null,
  pendingCoverFile: null,

  quantum: {
    ready: false,
    sessionKeyFingerprint: "",
    diagnostics: {}
  },

  listeners: new Map(),
  initialized: false
};


/* ============================================================
   3. DOM HELPERS
   ============================================================ */

const $ = id => document.getElementById(id);

const $$ = selector =>
  Array.from(document.querySelectorAll(selector));

function textValue(id) {
  return $(id)?.value?.trim() || "";
}

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]
  );
}

function db(path) {
  return ref(database, path);
}

function notify(message, type = "info") {
  let box = $("aynaToast");

  if (!box) {
    box = document.createElement("div");
    box.id = "aynaToast";
    document.body.appendChild(box);
  }

  box.textContent = message;
  box.dataset.type = type;
  box.classList.add("show");

  clearTimeout(box._timer);

  box._timer = setTimeout(() => {
    box.classList.remove("show");
  }, 3500);
}

function showLoading(show, message = "লোড হচ্ছে...") {
  const loader = $("aynaLoading");

  if (!loader) return;

  loader.textContent = message;
  loader.hidden = !show;
}

function setStatus(connected) {
  const light = $("connectionLight");

  if (!light) return;

  light.classList.toggle("online", Boolean(connected));
  light.classList.toggle("offline", !connected);
  light.style.background = connected ? "#00e676" : "#ffffff";
  light.title = connected ? "Firebase Connected" : "Disconnected";
  light.setAttribute("aria-label", connected ? "সংযুক্ত" : "সংযোগ বিচ্ছিন্ন");
}

function requireLogin() {
  if (!state.user) {
    notify("প্রথমে লগইন করুন।", "warning");
    openPage("login");
    return false;
  }

  return true;
}

function formatDate(timestamp) {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleString("bn-BD");
}

function firebaseError(error) {
  const errors = {
    "auth/email-already-in-use": "এই ইমেইল আগে থেকেই ব্যবহৃত হচ্ছে।",
    "auth/invalid-email": "ইমেইল ঠিকানা সঠিক নয়।",
    "auth/weak-password": "পাসওয়ার্ড আরও শক্তিশালী করুন।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/invalid-credential": "লগইন তথ্য সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। পরে চেষ্টা করুন।",
    "PERMISSION_DENIED": "Firebase Database Rules অনুমতি দেয়নি।",
    "storage/unauthorized": "Firebase Storage Rules অনুমতি দেয়নি।",
    "storage/canceled": "আপলোড বাতিল হয়েছে।"
  };

  return errors[error?.code] || error?.message || "একটি সমস্যা হয়েছে।";
}


/* ============================================================
   3B. QUANTUM-READY 4 SMART MODULES (CLIENT-SIDE)
   ============================================================ */

const QuantumCryptoModule = (() => {
  const encoder = new TextEncoder();

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest("SHA-256", encoder.encode(String(text)));
    return Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, "0"))
      .join("");
  }

  async function deriveSessionKey(seed) {
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(seed));
    return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  }

  async function encryptText(plainText, seed = "ayna-quantum") {
    const key = await deriveSessionKey(seed);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipherBuf = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      encoder.encode(plainText)
    );
    return {
      v: "q-aes-gcm-1",
      iv: Array.from(iv),
      data: Array.from(new Uint8Array(cipherBuf))
    };
  }

  async function decryptText(payload, seed = "ayna-quantum") {
    if (!payload?.iv || !payload?.data) return "";
    const key = await deriveSessionKey(seed);
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(payload.iv) },
      key,
      new Uint8Array(payload.data)
    );
    return new TextDecoder().decode(plainBuf);
  }

  return { sha256Hex, encryptText, decryptText };
})();

const QuantumVaultModule = {
  async saveSecureNote(uid, keyName, secretText) {
    if (!uid) return null;
    const seed = `${uid}:${AYNA.version}`;
    const encrypted = await QuantumCryptoModule.encryptText(secretText, seed);
    const fingerprint = (await QuantumCryptoModule.sha256Hex(secretText)).slice(0, 16);
    await set(db(`quantum_vault/${uid}/${keyName}`), {
      encrypted,
      fingerprint,
      updatedAt: Date.now()
    });
    return fingerprint;
  },

  async readSecureNote(uid, keyName) {
    if (!uid) return null;
    const snap = await get(db(`quantum_vault/${uid}/${keyName}`));
    const val = snap.val();
    if (!val?.encrypted) return null;
    const seed = `${uid}:${AYNA.version}`;
    return QuantumCryptoModule.decryptText(val.encrypted, seed);
  }
};

const QuantumRankerModule = {
  scorePost(post, now = Date.now()) {
    const reactions = Object.keys(post.reactions || {}).length;
    const comments = Number(post.commentCount || 0);
    const ageHours = Math.max(1, (now - (post.createdAt || now)) / 3600000);
    const amplitude = 1 + Math.log2(1 + reactions * 2 + comments * 3);
    return amplitude / Math.pow(ageHours, 0.35);
  },

  rankFeed(posts) {
    const now = Date.now();
    return [...posts].sort((a, b) => this.scorePost(b, now) - this.scorePost(a, now));
  }
};

const QuantumTelemetryModule = {
  async runDiagnostics() {
    const entropy = crypto.getRandomValues(new Uint8Array(16));
    const seedHex = Array.from(entropy).map(b => b.toString(16).padStart(2, "0")).join("");
    const fingerprint = (await QuantumCryptoModule.sha256Hex(seedHex)).slice(0, 20);

    state.quantum = {
      ready: true,
      sessionKeyFingerprint: fingerprint,
      diagnostics: {
        webCrypto: Boolean(crypto?.subtle),
        online: navigator.onLine,
        checkedAt: Date.now()
      }
    };

    if (state.user) {
      await update(db(`users/${state.user.uid}/quantum`), {
        fingerprint,
        lastCheck: Date.now()
      }).catch(() => {});
    }

    return state.quantum;
  }
};

window.AYNA_QUANTUM_MODULES = Object.freeze({
  crypto: QuantumCryptoModule,
  vault: QuantumVaultModule,
  ranker: QuantumRankerModule,
  telemetry: QuantumTelemetryModule
});


/* ============================================================
   4. FIREBASE LISTENER MANAGEMENT
   ============================================================ */

function stopListener(key) {
  const unsubscribe = state.listeners.get(key);
  if (unsubscribe) {
    unsubscribe();
    state.listeners.delete(key);
  }
}

function stopAllListeners() {
  for (const unsubscribe of state.listeners.values()) {
    try {
      unsubscribe();
    } catch (error) {
      console.warn(error);
    }
  }
  state.listeners.clear();
}

function listen(key, path, callback, options = {}) {
  stopListener(key);

  const unsubscribe = onValue(
    db(path),
    snapshot => callback(snapshot.val(), snapshot),
    error => {
      console.error("Firebase listener:", error);
      if (!options.silent) notify(firebaseError(error));
    }
  );

  state.listeners.set(key, unsubscribe);
  return unsubscribe;
}


/* ============================================================
   5. AUTHENTICATION
   ============================================================ */

async function registerUser(event) {
  event?.preventDefault();

  const name = textValue("registerName");
  const email = textValue("registerEmail");
  const password = textValue("registerPassword");

  if (!name || !email || !password) return notify("সব তথ্য পূরণ করুন।");
  if (password.length < 6) return notify("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
  if ($("acceptTerms") && !$("acceptTerms").checked) return notify("শর্তাবলিতে সম্মতি দিন।");

  showLoading(true, "অ্যাকাউন্ট তৈরি হচ্ছে...");

  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });

    await set(db(`users/${result.user.uid}`), {
      uid: result.user.uid,
      name,
      email,
      photoURL: "",
      coverURL: "",
      bio: "",
      createdAt: Date.now(),
      status: "active"
    });

    try {
      await sendEmailVerification(result.user);
    } catch (error) {
      console.warn("Verification email:", error);
    }

    notify("রেজিস্ট্রেশন সফল হয়েছে।", "success");
  } catch (error) {
    console.error(error);
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}

async function loginUser(event) {
  event?.preventDefault();

  const email = textValue("loginEmail");
  const password = textValue("loginPassword");

  if (!email || !password) return notify("ইমেইল ও পাসওয়ার্ড লিখুন।");

  showLoading(true, "লগইন হচ্ছে...");

  try {
    await signInWithEmailAndPassword(auth, email, password);
    notify("লগইন সফল হয়েছে।", "success");
  } catch (error) {
    console.error(error);
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}

async function logoutUser() {
  try {
    stopAllListeners();
    await signOut(auth);

    state.user = null;
    state.profile = null;
    state.feed = [];
    state.friends = [];
    state.cart = {};

    openPage("login");
    notify("লগআউট সম্পন্ন হয়েছে।");
  } catch (error) {
    notify(firebaseError(error));
  }
}

async function resetPassword(event) {
  event?.preventDefault();

  const email = textValue("resetEmail") || textValue("loginEmail");
  if (!email) return notify("আপনার ইমেইল লিখুন।");

  try {
    await sendPasswordResetEmail(auth, email);
    notify("পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।");
  } catch (error) {
    notify(firebaseError(error));
  }
}


/* ============================================================
   6. PASSWORD SHOW / HIDE
   ============================================================ */

function setupPasswordToggle() {
  $$('input[type="password"]').forEach(input => {
    if (input.dataset.toggleReady) return;
    input.dataset.toggleReady = "true";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";

    checkbox.addEventListener("change", () => {
      input.type = checkbox.checked ? "text" : "password";
    });

    label.appendChild(checkbox);
    label.append(" পাসওয়ার্ড দেখান");
    input.insertAdjacentElement("afterend", label);
  });
}


/* ============================================================
   7. PROFILE + PHOTO / COVER UPLOAD SYNC
   ============================================================ */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snapshot = await get(db(`users/${state.user.uid}`));
    state.profile = snapshot.val() || {
      uid: state.user.uid,
      name: state.user.displayName || "",
      email: state.user.email || "",
      bio: "",
      photoURL: "",
      coverURL: ""
    };

    renderProfile();
  } catch (error) {
    console.error(error);
    notify(firebaseError(error));
  }
}

function renderProfile() {
  const container = $("profileContent");
  if (!container || !state.profile) return;

  container.innerHTML = `
    <div class="profile-card">
      <h2>${escapeHTML(state.profile.name)}</h2>
      <p>${escapeHTML(state.profile.email)}</p>
      <p>${escapeHTML(state.profile.bio || "")}</p>
    </div>
  `;

  const avatarImg = $("avatarPreviewImg");
  if (avatarImg && state.profile.photoURL) {
    avatarImg.src = state.profile.photoURL;
    avatarImg.hidden = false;
  }

  const coverImg = $("coverPreviewImg");
  if (coverImg && state.profile.coverURL) {
    coverImg.src = state.profile.coverURL;
    coverImg.hidden = false;
  }
}

async function saveProfilePhotos() {
  if (!requireLogin()) return;

  const avatarFile = state.pendingAvatarFile || $("profilePhotoInput")?.files?.[0] || null;
  const coverFile = state.pendingCoverFile || $("coverInput")?.files?.[0] || null;

  if (!avatarFile && !coverFile) {
    return notify("আগে প্রোফাইল বা কভার ছবি নির্বাচন করুন।");
  }

  showLoading(true, "ছবি Firebase-এ সংরক্ষণ হচ্ছে...");
  const updatesObj = { updatedAt: Date.now() };

  try {
    if (avatarFile) {
      const up = await uploadFile(avatarFile, "profile_photos", "profileUploadProgress");
      if (up?.url) {
        updatesObj.photoURL = up.url;
        await updateProfile(state.user, { photoURL: up.url });
      }
    }

    if (coverFile) {
      const up = await uploadFile(coverFile, "cover_photos", "profileUploadProgress");
      if (up?.url) {
        updatesObj.coverURL = up.url;
      }
    }

    await update(db(`users/${state.user.uid}`), updatesObj);
    state.pendingAvatarFile = null;
    state.pendingCoverFile = null;

    if ($("profilePhotoStatus")) {
      $("profilePhotoStatus").textContent = "ছবি Firebase-এ সংরক্ষিত হয়েছে।";
    }

    await loadProfile();
    notify("প্রোফাইল ছবি সংরক্ষিত হয়েছে।", "success");
  } catch (error) {
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}

async function editProfile() {
  if (!requireLogin()) return;

  const name = prompt("আপনার নাম:", state.profile?.name || "");
  if (name === null) return;

  const bio = prompt("আপনার পরিচিতি:", state.profile?.bio || "");
  if (bio === null) return;

  if (!name.trim()) return notify("নাম খালি রাখা যাবে না।");

  try {
    await update(db(`users/${state.user.uid}`), {
      name: name.trim(),
      bio: bio.trim(),
      updatedAt: Date.now()
    });

    await updateProfile(state.user, { displayName: name.trim() });
    await loadProfile();
    notify("প্রোফাইল আপডেট হয়েছে।", "success");
  } catch (error) {
    notify(firebaseError(error));
  }
}


/* ============================================================
   8. MEDIA UPLOAD
   ============================================================ */

async function uploadFile(file, folder = "media", progressId = "uploadProgress") {
  if (!requireLogin() || !file) return null;

  if (file.size > AYNA.mediaLimit) {
    notify("ফাইল ১০০ MB-এর বেশি হতে পারবে না।");
    return null;
  }

  const allowed = [...AYNA.allowedImages, ...AYNA.allowedAudio, ...AYNA.allowedVideo];
  if (!allowed.includes(file.type)) {
    notify("এই ফাইলের ধরন অনুমোদিত নয়।");
    return null;
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${folder}/${state.user.uid}/${Date.now()}_${safeName}`;
  const target = storageRef(storage, path);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(target, file);

    task.on(
      "state_changed",
      snapshot => {
        const progress = $(progressId);
        if (progress && snapshot.totalBytes) {
          progress.value = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        }
      },
      error => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ url, path, name: file.name, type: file.type, size: file.size });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}


/* ============================================================
   9. CREATE POST
   ============================================================ */

async function createPost(event) {
  event?.preventDefault();
  if (!requireLogin()) return;

  const content = textValue("postText");
  const file = $("postMedia")?.files?.[0] || null;

  if (!content && !file) return notify("লেখা অথবা মিডিয়া যোগ করুন।");

  showLoading(true, "পোস্ট প্রকাশ হচ্ছে...");

  try {
    let media = null;
    if (file) {
      media = await uploadFile(file, "posts");
      if (!media) throw new Error("Media upload failed");
    }

    const postRef = push(db("posts"));
    await set(postRef, {
      id: postRef.key,
      uid: state.user.uid,
      author: state.profile?.name || state.user.displayName || "AYNA BOOK User",
      photoURL: state.profile?.photoURL || "",
      text: content,
      media,
      audience: $("postAudience")?.value || "public",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      reactions: {},
      commentCount: 0,
      status: "active"
    });

    $("postText").value = "";
    if ($("postMedia")) $("postMedia").value = "";
    notify("পোস্ট প্রকাশিত হয়েছে।", "success");
  } catch (error) {
    console.error(error);
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}


/* ============================================================
   10. POST FEED (QUANTUM-INSPIRED RANKING)
   ============================================================ */

function loadFeed() {
  if (!state.user) return;

  const postsQuery = query(db("posts"), orderByChild("createdAt"), limitToLast(AYNA.feedLimit));
  stopListener("feed");

  const unsubscribe = onValue(
    postsQuery,
    snapshot => {
      const data = snapshot.val() || {};
      const visible = Object.values(data).filter(post => {
        if (post.status === "deleted") return false;
        return post.audience === "public" || post.uid === state.user.uid;
      });

      state.feed = QuantumRankerModule.rankFeed(visible);
      renderFeed();
    },
    error => notify(firebaseError(error))
  );

  state.listeners.set("feed", unsubscribe);
}

function renderFeed() {
  const container = $("postsContainer");
  if (!container) return;

  if (!state.feed.length) {
    container.innerHTML = "<p>এখনো কোনো পোস্ট নেই।</p>";
    return;
  }

  container.innerHTML = state.feed.map(renderPost).join("");
}

function renderPost(post) {
  const owner = post.uid === state.user?.uid;
  let mediaHTML = "";

  if (post.media?.url) {
    const url = escapeHTML(post.media.url);
    if (post.media.type?.startsWith("image/")) mediaHTML = `<img class="post-media" src="${url}" alt="Post image" loading="lazy">`;
    if (post.media.type?.startsWith("video/")) mediaHTML = `<video class="post-media" controls preload="metadata"><source src="${url}"></video>`;
    if (post.media.type?.startsWith("audio/")) mediaHTML = `<audio controls preload="metadata"><source src="${url}"></audio>`;
  }

  const liked = post.reactions?.[state.user?.uid] === "like";
  const saved = !!state.savedPosts?.[post.id];

  return `
    <article class="post-card" id="post-${escapeHTML(post.id)}">
      <header class="post-header">
        <strong>${escapeHTML(post.author)}</strong>
        <time>${escapeHTML(formatDate(post.createdAt))}</time>
        <button type="button" data-post-menu="${escapeHTML(post.id)}">⋮</button>
      </header>
      <div class="post-content">${escapeHTML(post.text || "").replace(/\n/g, "<br>")}</div>
      ${mediaHTML}
      <div class="post-actions">
        <button data-action="like" data-id="${escapeHTML(post.id)}">${liked ? "❤️ Like" : "👍 Like"}</button>
        <button data-action="comment" data-id="${escapeHTML(post.id)}">💬 Comment</button>
        <button data-action="share" data-id="${escapeHTML(post.id)}">↗ Share</button>
        <button data-action="save" data-id="${escapeHTML(post.id)}">${saved ? "★ Saved" : "☆ Save"}</button>
      </div>
      <div class="post-menu" id="post-menu-${escapeHTML(post.id)}" hidden>
        ${owner ? `<button data-action="edit" data-id="${escapeHTML(post.id)}">Edit</button><button data-action="delete" data-id="${escapeHTML(post.id)}">Delete</button>` : ""}
        <button data-action="copy" data-id="${escapeHTML(post.id)}">Copy Text</button>
      </div>
      <div class="comment-area">
        <input id="comment-${escapeHTML(post.id)}" placeholder="মন্তব্য লিখুন...">
        <button data-action="send-comment" data-id="${escapeHTML(post.id)}">পাঠান</button>
      </div>
    </article>
  `;
}


/* ============================================================
   11–20. ACTIONS, FRIENDS, CHAT, MEDIA, MARKET, AI, SETTINGS
   ============================================================ */

async function toggleLike(postId) {
  if (!requireLogin()) return;
  await runTransaction(db(`posts/${postId}/reactions/${state.user.uid}`), cur => cur === "like" ? null : "like");
}

async function toggleSavePost(postId) {
  if (!requireLogin()) return;
  const target = db(`saved_posts/${state.user.uid}/${postId}`);
  const snap = await get(target);
  if (snap.exists()) { await remove(target); notify("Saved Post থেকে সরানো হয়েছে।"); }
  else { await set(target, { postId, savedAt: Date.now() }); notify("পোস্ট সেভ হয়েছে।", "success"); }
  await loadSavedPosts();
  renderFeed();
}

async function loadSavedPosts() {
  if (!state.user) return;
  const snap = await get(db(`saved_posts/${state.user.uid}`));
  state.savedPosts = snap.val() || {};
}

async function copyPost(postId) {
  const post = state.feed.find(i => i.id === postId);
  if (!post) return;
  try { await navigator.clipboard.writeText(post.text || ""); notify("শুধু পোস্টের লেখা কপি হয়েছে।", "success"); }
  catch { notify("কপি করা যায়নি।"); }
}

async function editPost(postId) {
  const post = state.feed.find(i => i.id === postId);
  if (!post || post.uid !== state.user?.uid) return;
  const text = prompt("পোস্ট সম্পাদনা করুন:", post.text || "");
  if (text === null) return;
  await update(db(`posts/${postId}`), { text: text.trim(), updatedAt: Date.now() });
  notify("পোস্ট আপডেট হয়েছে।", "success");
}

async function deletePost(postId) {
  const post = state.feed.find(i => i.id === postId);
  if (!post || post.uid !== state.user?.uid) return;
  if (!confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) return;
  await update(db(`posts/${postId}`), { status: "deleted", deletedAt: Date.now() });
  notify("পোস্ট মুছে ফেলা হয়েছে।");
}

async function addComment(postId) {
  if (!requireLogin()) return;
  const input = $(`comment-${postId}`);
  const text = input?.value.trim();
  if (!text) return;
  const cRef = push(db(`post_comments/${postId}`));
  await set(cRef, { id: cRef.key, uid: state.user.uid, author: state.profile?.name || state.user.displayName, text, createdAt: Date.now() });
  input.value = "";
  await runTransaction(db(`posts/${postId}/commentCount`), c => (c || 0) + 1);
  notify("মন্তব্য পাঠানো হয়েছে।");
}

async function sharePost(postId) {
  const post = state.feed.find(i => i.id === postId);
  if (!post) return;
  const url = `${location.origin}${location.pathname}#post-${postId}`;
  try {
    if (navigator.share) await navigator.share({ title: "AYNA BOOK", text: post.text || "", url });
    else { await navigator.clipboard.writeText(url); notify("পোস্ট লিংক কপি হয়েছে।"); }
  } catch {}
}

async function searchUsers(event) {
  event?.preventDefault();
  if (!requireLogin()) return;
  const term = (textValue("friendSearchInput") || textValue("friendSearch")).toLowerCase();
  if (!term) return notify("নাম অথবা ইমেইল লিখুন।");
  const snap = await get(db("users"));
  const users = Object.values(snap.val() || {}).filter(u => u.uid !== state.user.uid && (`${u.name || ""} ${u.email || ""}`).toLowerCase().includes(term)).slice(0, 30);
  if ($("friendResults")) {
    $("friendResults").innerHTML = users.map(u => `<div class="friend-card"><strong>${escapeHTML(u.name)}</strong><p>${escapeHTML(u.email)}</p><button data-friend-action="request" data-uid="${escapeHTML(u.uid)}">Add Friend</button></div>`).join("");
  }
}

async function sendFriendRequest(uid) {
  if (!requireLogin() || uid === state.user.uid) return;
  await set(db(`friend_requests/${uid}/${state.user.uid}`), { from: state.user.uid, to: uid, status: "pending", createdAt: Date.now() });
  notify("Friend Request পাঠানো হয়েছে।");
}

async function acceptFriendRequest(uid) {
  if (!requireLogin()) return;
  await update(db(""), {
    [`friends/${state.user.uid}/${uid}`]: true,
    [`friends/${uid}/${state.user.uid}`]: true,
    [`friend_requests/${state.user.uid}/${uid}/status`]: "accepted"
  });
  notify("Friend Request গ্রহণ করা হয়েছে।");
}

function loadFriends() {
  if (!state.user) return;
  listen("friends", `friends/${state.user.uid}`, async data => {
    const ids = Object.keys(data || {});
    if (!ids.length) { state.friends = []; renderFriends(); return; }
    const snap = await get(db("users"));
    const users = snap.val() || {};
    state.friends = ids.map(uid => users[uid]).filter(Boolean);
    renderFriends();
  });
}

function renderFriends() {
  if (!$("friendsList")) return;
  $("friendsList").innerHTML = state.friends.map(f => `<div class="friend-card"><strong>${escapeHTML(f.name)}</strong><button data-chat-user="${escapeHTML(f.uid)}">Message</button></div>`).join("");
}

function conversationId(a, b) { return [a, b].sort().join("_"); }

function openConversation(uid) {
  if (!requireLogin()) return;
  const id = conversationId(state.user.uid, uid);
  state.currentConversation = { id, uid };
  openPage("chat");
  loadMessages(id);
}

function loadMessages(id) {
  stopListener("messages");
  const unsub = onValue(query(db(`messages/${id}`), orderByChild("createdAt"), limitToLast(AYNA.messageLimit)), snap => {
    const msgs = Object.values(snap.val() || {}).sort((a, b) => a.createdAt - b.createdAt);
    if (!$("messagesContainer")) return;
    $("messagesContainer").innerHTML = msgs.map(m => `<div class="message ${m.uid === state.user?.uid ? "mine" : "theirs"}"><p>${escapeHTML(m.text || "")}</p><small>${escapeHTML(formatDate(m.createdAt))}</small></div>`).join("");
    $("messagesContainer").scrollTop = $("messagesContainer").scrollHeight;
  });
  state.listeners.set("messages", unsub);
}

async function sendMessage(event) {
  event?.preventDefault();
  if (!requireLogin() || !state.currentConversation) return;
  const input = $("messageInput");
  const text = input?.value.trim();
  if (!text) return;
  const { id, uid: otherUid } = state.currentConversation;
  const mRef = push(db(`messages/${id}`));
  await set(mRef, { id: mRef.key, uid: state.user.uid, text, createdAt: Date.now() });
  input.value = "";
  const conv = { id, lastMessage: text, updatedAt: Date.now(), participants: { [state.user.uid]: true, [otherUid]: true } };
  await update(db(""), { [`conversations/${state.user.uid}/${id}`]: conv, [`conversations/${otherUid}/${id}`]: conv });
}

async function uploadMedia(event) {
  event?.preventDefault();
  if (!requireLogin()) return;
  const file = $("mediaUpload")?.files?.[0];
  if (!file) return notify("মিডিয়া নির্বাচন করুন।");
  showLoading(true, "মিডিয়া আপলোড হচ্ছে...");
  try {
    const up = await uploadFile(file, "media");
    if (!up) return;
    const itemRef = push(db("media"));
    await set(itemRef, { id: itemRef.key, uid: state.user.uid, ...up, createdAt: Date.now() });
    $("mediaUpload").value = "";
    notify("মিডিয়া আপলোড সম্পন্ন হয়েছে।", "success");
  } finally { showLoading(false); }
}

function loadMedia() {
  if (!state.user) return;
  listen("media", "media", data => {
    state.media = Object.values(data || {}).filter(i => i.uid === state.user.uid).sort((a, b) => b.createdAt - a.createdAt);
    if (!$("mediaGallery")) return;
    $("mediaGallery").innerHTML = state.media.map(i => i.type?.startsWith("image/") ? `<img src="${escapeHTML(i.url)}" alt="">` : i.type?.startsWith("video/") ? `<video controls><source src="${escapeHTML(i.url)}"></video>` : `<audio controls><source src="${escapeHTML(i.url)}"></audio>`).join("");
  });
}

function loadMarketplace() {
  stopListener("marketplace");
  const unsub = onValue(query(db("products"), orderByChild("createdAt"), limitToLast(100)), snap => {
    state.products = Object.values(snap.val() || {}).filter(p => p.status !== "deleted").sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    renderMarketplace();
    renderCart();
  });
  state.listeners.set("marketplace", unsub);
}

function renderMarketplace() {
  if (!$("marketplaceProducts")) return;
  $("marketplaceProducts").innerHTML = state.products.length ? state.products.map(p => `<article class="product-card"><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(p.description || "")}</p><strong>${escapeHTML(p.currency || "BDT")} ${escapeHTML(p.price)}</strong><button data-cart-add="${escapeHTML(p.id)}">Add to Cart</button></article>`).join("") : "<p>এখনো কোনো পণ্য প্রকাশিত হয়নি।</p>";
}

async function addProduct(event) {
  event?.preventDefault();
  if (!requireLogin()) return;
  const name = textValue("productName");
  const price = Number(textValue("productPrice"));
  const description = textValue("productDescription");
  if (!name || !Number.isFinite(price) || price < 0) return notify("সঠিক পণ্যের নাম ও দাম দিন।");
  const pRef = push(db("products"));
  await set(pRef, { id: pRef.key, ownerUid: state.user.uid, name, price, currency: "BDT", description, status: "active", createdAt: Date.now() });
  $("productName").value = ""; $("productPrice").value = ""; $("productDescription").value = "";
  notify("পণ্য প্রকাশিত হয়েছে।", "success");
}

async function addToCart(productId) {
  if (!requireLogin()) return;
  await runTransaction(db(`shopping_carts/${state.user.uid}/${productId}`), cur => ({ quantity: (cur?.quantity || 0) + 1, updatedAt: Date.now() }));
  notify("কার্টে যোগ হয়েছে।");
}

function loadCart() {
  if (!state.user) return;
  listen("cart", `shopping_carts/${state.user.uid}`, data => { state.cart = data || {}; renderCart(); });
}

function renderCart() {
  if (!$("shoppingCart")) return;
  const items = Object.entries(state.cart);
  $("shoppingCart").innerHTML = items.length ? items.map(([id, item]) => `<div class="cart-item"><span>${escapeHTML(state.products.find(p => p.id === id)?.name || id)}</span><span>Quantity: ${Number(item.quantity || 0)}</span><button data-cart-remove="${escapeHTML(id)}">Remove</button></div>`).join("") : "<p>আপনার কার্ট খালি।</p>";
}

async function removeCartItem(productId) {
  if (!requireLogin()) return;
  await remove(db(`shopping_carts/${state.user.uid}/${productId}`));
  notify("কার্ট থেকে সরানো হয়েছে।");
}

function initializeMarketplaceSearch() {
  const form = $("productSearchForm");
  const input = $("productSearchInput");
  if (!form || !input) return;
  form.addEventListener("submit", e => {
    e.preventDefault();
    const term = input.value.trim().toLowerCase();
    const filtered = state.products.filter(p => `${p.name || ""} ${p.description || ""}`.toLowerCase().includes(term));
    if ($("marketplaceProducts")) {
      $("marketplaceProducts").innerHTML = filtered.length ? filtered.map(p => `<article class="product-card"><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(p.description || "")}</p><strong>${escapeHTML(p.currency || "BDT")} ${escapeHTML(p.price)}</strong><button data-cart-add="${escapeHTML(p.id)}">Add to Cart</button></article>`).join("") : "<p>কোনো পণ্য পাওয়া যায়নি।</p>";
    }
  });
}

async function askAI(question) {
  if (!question?.trim()) return null;
  if ($("aiResponse")) $("aiResponse").textContent = "AI উত্তর তৈরি করছে...";
  try {
    const res = await fetch(AYNA.aiEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question, language: "bn", userId: state.user?.uid || null })
    });
    if (!res.ok) throw new Error(`AI backend error: ${res.status}`);
    const result = await res.json();
    const answer = result.answer || result.response || result.message || "AI উত্তর পাওয়া যায়নি।";
    if ($("aiResponse")) $("aiResponse").textContent = answer;
    return answer;
  } catch {
    if ($("aiResponse")) $("aiResponse").textContent = "AI সার্ভার বর্তমানে সংযুক্ত নয়।";
    notify("AI Backend সংযুক্ত নেই।");
    return null;
  }
}

async function submitAI(event) {
  event?.preventDefault();
  const input = $("aiQuestion");
  if (!input?.value.trim()) return;
  await askAI(input.value.trim());
  input.value = "";
}

async function saveSettings(event) {
  event?.preventDefault();
  if (!requireLogin()) return;
  const theme = $("themeSelect")?.value || "dark";
  const language = $("languageSelect")?.value || "bn";
  await set(db(`user_settings/${state.user.uid}`), { theme, language, updatedAt: Date.now() });
  document.documentElement.dataset.theme = theme;
  notify("সেটিংস সংরক্ষণ হয়েছে।", "success");
}

function initializeBroadcast() {
  if (window.AYNA_BROADCAST?.init) return window.AYNA_BROADCAST.init();
  if (typeof window.AYNA_BROADCAST_INIT === "function") return window.AYNA_BROADCAST_INIT();
}

function openPage(page) {
  const target = $(`page-${page}`);
  if (!target) return;
  state.currentPage = page;
  $$(".app-page").forEach(el => { el.hidden = el.id !== `page-${page}`; });
  if (page === "home") loadFeed();
  if (page === "profile") loadProfile();
  if (page === "friends") loadFriends();
  if (page === "media") loadMedia();
  if (page === "marketplace") loadMarketplace();
  window.scrollTo({ top: 0, behavior: "smooth" });
}


/* ============================================================
   21–29. EVENTS, AUTH, TELEMETRY, SW & GLOBAL API
   ============================================================ */

document.addEventListener("click", async event => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) return openPage(pageButton.dataset.page);

  const postMenuButton = event.target.closest("[data-post-menu]");
  if (postMenuButton) {
    const menu = $(`post-menu-${postMenuButton.dataset.postMenu}`);
    if (menu) menu.hidden = !menu.hidden;
    return;
  }

  const postAction = event.target.closest("[data-action]");
  if (postAction) {
    const { action, id } = postAction.dataset;
    const map = { like: toggleLike, save: toggleSavePost, copy: copyPost, edit: editPost, delete: deletePost, share: sharePost, "send-comment": addComment };
    if (map[action]) return map[action](id);
    if (action === "comment") $(`comment-${id}`)?.focus();
    return;
  }

  const cartAdd = event.target.closest("[data-cart-add]");
  if (cartAdd) return addToCart(cartAdd.dataset.cartAdd);

  const cartRemove = event.target.closest("[data-cart-remove]");
  if (cartRemove) return removeCartItem(cartRemove.dataset.cartRemove);

  const friendReq = event.target.closest("[data-friend-action='request']");
  if (friendReq) return sendFriendRequest(friendReq.dataset.uid);

  const chatUser = event.target.closest("[data-chat-user]");
  if (chatUser) openConversation(chatUser.dataset.chatUser);
});

function initializeForms() {
  $("registerForm")?.addEventListener("submit", registerUser);
  $("loginForm")?.addEventListener("submit", loginUser);
  $("resetPasswordForm")?.addEventListener("submit", resetPassword);
  $("postForm")?.addEventListener("submit", createPost);
  $("friendSearchForm")?.addEventListener("submit", searchUsers);
  $("messageForm")?.addEventListener("submit", sendMessage);
  $("mediaUploadForm")?.addEventListener("submit", uploadMedia);
  $("productForm")?.addEventListener("submit", addProduct);
  $("aiForm")?.addEventListener("submit", submitAI);
  $("settingsForm")?.addEventListener("submit", saveSettings);
  $("logoutButton")?.addEventListener("click", logoutUser);
  $("editProfileButton")?.addEventListener("click", editProfile);
  $("saveProfilePhotosBtn")?.addEventListener("click", saveProfilePhotos);

  $("profilePhotoInput")?.addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.pendingAvatarFile = file;
    const img = $("avatarPreviewImg");
    if (img) { img.src = URL.createObjectURL(file); img.hidden = false; }
  });

  $("coverInput")?.addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (!file) return;
    state.pendingCoverFile = file;
    const img = $("coverPreviewImg");
    if (img) { img.src = URL.createObjectURL(file); img.hidden = false; }
  });

  initializeMarketplaceSearch();
  setupPasswordToggle();
}

function initializeAuth() {
  onAuthStateChanged(auth, async user => {
    stopAllListeners();
    state.user = user;
    if (!user) {
      state.profile = null; state.feed = []; state.friends = []; state.cart = {};
      return openPage("login");
    }
    await loadProfile();
    await loadSavedPosts();
    await QuantumTelemetryModule.runDiagnostics();
    openPage("home");
    loadFriends();
    loadCart();
  });
}

function initializeConnection() {
  onValue(db(".info/connected"), snap => setStatus(snap.val() === true), () => setStatus(false));
}

async function initializeServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register("./service-worker.js");
    await reg.update();
  } catch {}
}

async function initializeAYNA() {
  if (state.initialized) return;
  state.initialized = true;
  showLoading(true, "AYNA BOOK চালু হচ্ছে...");
  try {
    await authReady;
    initializeForms();
    initializeConnection();
    initializeBroadcast();
    await initializeServiceWorker();
    initializeAuth();
  } catch (error) {
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}

window.AYNA_BOOK = Object.freeze({
  version: AYNA.version,
  openPage,
  login: loginUser,
  register: registerUser,
  logout: logoutUser,
  createPost,
  editPost,
  deletePost,
  copyPost,
  sharePost,
  toggleLike,
  toggleSavePost,
  addComment,
  searchUsers,
  sendFriendRequest,
  acceptFriendRequest,
  sendMessage,
  uploadMedia,
  addProduct,
  addToCart,
  removeCartItem,
  askAI,
  saveSettings,
  saveProfilePhotos,
  quantum: window.AYNA_QUANTUM_MODULES
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeAYNA, { once: true });
} else {
  initializeAYNA();
}