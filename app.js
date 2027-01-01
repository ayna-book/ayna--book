/* =========================================================
   AYNA BOOK — SMART DIGITAL APP CORE
   File: app.js | Version: 8.0.0
   Requires ./firebase-config.js (matching v8.0.0 exports).
   ========================================================= */

import {
  auth, database, storage,
  ref, set, get, update, push, remove, onValue,
  query, orderByChild, limitToLast, serverTimestamp,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile, sendPasswordResetEmail,
  storageRef, uploadBytesResumable, getDownloadURL, deleteObject
} from "./firebase-config.js";

/* -------------------- HELPERS -------------------- */

const $ = id => document.getElementById(id);

const on = (id, event, handler, options) => {
  const el = $(id);
  if (el) el.addEventListener(event, handler, options);
};

const state = {
  user: null,
  profile: null,
  posts: [],
  page: "home",
  online: navigator.onLine,
  touchX: 0,
  touchY: 0,
  busy: {
    auth: false,
    post: false,
    chat: false,
    profile: false
  },
  stops: {
    feed: null,
    chat: null,
    conn: null,
    requests: null,
    notifications: null
  }
};

const PAGES = [
  "home",
  "profile",
  "friends",
  "chat",
  "media",
  "explore",
  "notifications",
  "settings"
];

const MEDIA_LIMITS_MB = {
  image: 20,
  video: 100,
  audio: 30
};

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function safeUrl(url) {
  const raw = String(url ?? "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return (parsed.protocol === "https:" || parsed.protocol === "http:")
      ? parsed.href
      : "";
  } catch {
    return "";
  }
}

function val(id) {
  return $(id)?.value?.trim() || "";
}

function setText(id, text) {
  const el = $(id);
  if (el) el.textContent = text;
}

function toast(message, duration = 3200) {
  const el = $("toast");
  if (!el) return;

  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    el.classList.remove("show");
  }, duration);
}

function formatTime(timestamp) {
  if (!timestamp || typeof timestamp !== "number") return "";
  const diff = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diff < 60) return "এইমাত্র";
  if (diff < 3600) return `${Math.floor(diff / 60)} মিনিট আগে`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ঘণ্টা আগে`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} দিন আগে`;
  try {
    return new Date(timestamp).toLocaleDateString("bn-BD", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  } catch {
    return new Date(timestamp).toLocaleDateString();
  }
}

function bnError(error) {
  const code = error?.code || "";
  const map = {
    "auth/email-already-in-use": "এই ইমেইলটি আগে থেকেই নিবন্ধিত।",
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা লিখুন।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড ভুল।",
    "auth/wrong-password": "পাসওয়ার্ড ভুল হয়েছে।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/weak-password": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    "auth/too-many-requests": "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "storage/unauthorized": "মিডিয়া আপলোডের অনুমতি নেই। Storage Rules পরীক্ষা করুন।",
    "storage/canceled": "আপলোড বাতিল করা হয়েছে।",
    "storage/quota-exceeded": "Storage সীমা শেষ হয়ে গেছে।",
    "PERMISSION_DENIED": "অনুমতি নেই। Database Rules পরীক্ষা করুন।"
  };
  return map[code] || error?.message || "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

function setConnection(online) {
  state.online = !!online;
  const el = $("connectionLight");
  if (!el) return;
  el.style.background = online ? "#00f56a" : "#ff5252";
  el.setAttribute("aria-label", online ? "অনলাইন" : "সংযোগ নেই");
}

function authMessage(id, text) {
  setText(id, text);
}

function showAuthMode(mode) {
  const loginForm = $("loginForm");
  const registerForm = $("registerForm");
  if (loginForm) loginForm.hidden = mode !== "login";
  if (registerForm) registerForm.hidden = mode !== "register";
  authMessage("authMessage", "");
  authMessage("registerMessage", "");
}

function setAuthenticatedUI(user) {
  if ($("authArea")) $("authArea").hidden = !!user;
  if ($("appShell")) $("appShell").hidden = !user;
  if ($("bottomNav")) $("bottomNav").hidden = !user;

  if (user) {
    setText("currentUserName", user.displayName || user.email || "ব্যবহারকারী");
    showPage("home");
  }
}

function requireUser() {
  if (!state.user) {
    toast("প্রথমে লগইন করুন।");
    return false;
  }
  return true;
}

function stopListener(key) {
  if (typeof state.stops[key] === "function") {
    state.stops[key]();
    state.stops[key] = null;
  }
}

function stopAllListeners() {
  Object.keys(state.stops).forEach(stopListener);
}

/* -------------------- REAL-TIME CONNECTION -------------------- */

function subscribeConnection() {
  stopListener("conn");
  const connectedRef = ref(database, ".info/connected");
  state.stops.conn = onValue(connectedRef, snap => {
    setConnection(snap.val() === true);
  });
}

window.addEventListener("online", () => setConnection(true));
window.addEventListener("offline", () => setConnection(false));

/* -------------------- AUTHENTICATION -------------------- */

async function register(event) {
  event.preventDefault();
  if (state.busy.auth) return;

  const name = val("registerName");
  const email = val("registerEmail");
  const password = $("registerPassword")?.value || "";
  const confirm = $("registerConfirmPassword")?.value || "";

  if (!name || !email || !password) {
    return authMessage("registerMessage", "সব তথ্য পূরণ করুন।");
  }
  if (password.length < 6) {
    return authMessage("registerMessage", "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
  }
  if (password !== confirm) {
    return authMessage("registerMessage", "দুটি পাসওয়ার্ড এক নয়।");
  }

  state.busy.auth = true;
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);

    await updateProfile(credential.user, { displayName: name });

    await set(ref(database, `users/${credential.user.uid}`), {
      uid: credential.user.uid,
      name,
      email,
      bio: "",
      photoURL: "",
      createdAt: serverTimestamp()
    });

    toast("রেজিস্ট্রেশন সফল হয়েছে।");
  } catch (error) {
    console.error("Register error:", error);
    authMessage("registerMessage", bnError(error));
  } finally {
    state.busy.auth = false;
  }
}

async function login(event) {
  event.preventDefault();
  if (state.busy.auth) return;

  const email = val("loginEmail");
  const password = $("loginPassword")?.value || "";

  if (!email || !password) {
    return authMessage("authMessage", "ইমেইল ও পাসওয়ার্ড লিখুন।");
  }

  state.busy.auth = true;
  try {
    await signInWithEmailAndPassword(auth, email, password);
    toast("লগইন সফল হয়েছে।");
  } catch (error) {
    console.error("Login error:", error);
    authMessage("authMessage", bnError(error));
  } finally {
    state.busy.auth = false;
  }
}

async function logout() {
  try {
    stopAllListeners();
    await signOut(auth);
    toast("লগআউট হয়েছে।");
  } catch (error) {
    console.error("Logout error:", error);
    toast("লগআউট ব্যর্থ হয়েছে।");
  }
}

async function resetPassword() {
  const email = val("resetEmail") || val("loginEmail");
  if (!email) return toast("রিসেটের জন্য ইমেইল লিখুন।");

  try {
    await sendPasswordResetEmail(auth, email);
    toast("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    console.error("Reset error:", error);
    toast(bnError(error));
  }
}

function togglePassword(id, button) {
  const input = $(id);
  if (!input) return;
  input.type = input.type === "password" ? "text" : "password";
  button.textContent = input.type === "password" ? "দেখুন" : "লুকান";
}

/* -------------------- EIGHT PAGE NAVIGATION -------------------- */

function showPage(page) {
  if (!PAGES.includes(page) || !state.user) return;
  state.page = page;

  document.querySelectorAll(".page[data-page]").forEach(el => {
    const active = el.dataset.page === page;
    el.hidden = !active;
    el.classList.toggle("active-page", active);
  });

  document.querySelectorAll("[data-go]").forEach(el => {
    el.classList.toggle("active", el.dataset.go === page);
  });

  if (page === "chat") subscribeChat();
  if (page === "explore") renderExplore();
  if (page === "media") renderMediaGallery();
  if (page === "friends") subscribeFriendRequests();
  if (page === "notifications") subscribeNotifications();

  closeMenu();
}

function navigateBy(delta) {
  const index = PAGES.indexOf(state.page);
  const next = Math.max(0, Math.min(PAGES.length - 1, index + delta));
  if (next !== index) showPage(PAGES[next]);
}

function openMenu() {
  const menu = $("sideMenu");
  if (!menu) return;
  menu.classList.add("open");
  menu.setAttribute("aria-hidden", "false");
  if ($("menuScrim")) $("menuScrim").hidden = false;
  if ($("menuToggle")) $("menuToggle").setAttribute("aria-expanded", "true");
}

function closeMenu() {
  const menu = $("sideMenu");
  if (!menu) return;
  menu.classList.remove("open");
  menu.setAttribute("aria-hidden", "true");
  if ($("menuScrim")) $("menuScrim").hidden = true;
  if ($("menuToggle")) $("menuToggle").setAttribute("aria-expanded", "false");
}

/* -------------------- PROFILE -------------------- */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snap = await get(ref(database, `users/${state.user.uid}`));
    if (!snap.exists()) {
      await set(ref(database, `users/${state.user.uid}`), {
        uid: state.user.uid,
        name: state.user.displayName || "ব্যবহারকারী",
        email: state.user.email || "",
        bio: "",
        photoURL: state.user.photoURL || "",
        createdAt: serverTimestamp()
      });
      return;
    }

    const profile = snap.val();
    state.profile = profile;

    if ($("profileName")) $("profileName").value = profile.name || state.user.displayName || "";
    if ($("profileBio")) $("profileBio").value = profile.bio || "";
    setText("currentUserName", profile.name || state.user.displayName || state.user.email || "ব্যবহারকারী");
  } catch (error) {
    console.error("Load profile error:", error);
  }
}

async function saveProfile(event) {
  event.preventDefault();
  if (!requireUser() || state.busy.profile) return;

  const name = val("profileName");
  const bio = val("profileBio");

  if (!name) return toast("নাম খালি রাখা যাবে না।");

  state.busy.profile = true;
  try {
    await update(ref(database, `users/${state.user.uid}`), {
      name,
      bio,
      updatedAt: serverTimestamp()
    });

    await updateProfile(state.user, { displayName: name });
    setText("currentUserName", name);
    toast("প্রোফাইল সংরক্ষণ হয়েছে।");
  } catch (error) {
    console.error("Save profile error:", error);
    toast(bnError(error));
  } finally {
    state.busy.profile = false;
  }
}

/* -------------------- NOTIFICATIONS HELPER -------------------- */

async function pushNotification(targetUid, type, message, extra = {}) {
  if (!state.user || !targetUid || targetUid === state.user.uid) return;
  try {
    await push(ref(database, `notifications/${targetUid}`), {
      type,
      message,
      fromUid: state.user.uid,
      fromName: state.user.displayName || state.user.email || "ব্যবহারকারী",
      read: false,
      createdAt: serverTimestamp(),
      ...extra
    });
  } catch (error) {
    console.warn("Notification failed:", error);
  }
}

function subscribeNotifications() {
  const container = $("notificationsList") || $("notificationFeed");
  if (!container || !state.user) return;

  stopListener("notifications");
  const q = query(
    ref(database, `notifications/${state.user.uid}`),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  state.stops.notifications = onValue(
    q,
    snap => {
      const items = [];
      snap.forEach(child => items.push({ id: child.key, ...child.val() }));
      items.reverse();

      container.innerHTML = items.length
        ? items.map(item => `
            <div class="notification-item${item.read ? "" : " unread"}">
              <p>${safe(item.message || "")}</p>
              <small class="muted">${safe(formatTime(item.createdAt))}</small>
            </div>
          `).join("")
        : '<p class="muted">কোনো নতুন নোটিফিকেশন নেই।</p>';
    },
    error => {
      console.error("Notifications error:", error);
    }
  );
}

/* -------------------- POSTS AND FEED -------------------- */

function subscribeFeed() {
  stopListener("feed");

  const q = query(
    ref(database, "posts"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  state.stops.feed = onValue(
    q,
    snap => {
      const list = [];
      snap.forEach(child => {
        list.push({ id: child.key, ...child.val() });
      });
      list.reverse();
      state.posts = list;

      renderFeed();
      if (state.page === "explore") renderExplore();
      if (state.page === "media") renderMediaGallery();
    },
    error => {
      console.error("Feed error:", error);
      toast(bnError(error));
    }
  );
}

function renderMediaBlock(post) {
  const url = safeUrl(post.mediaURL);
  if (!url) return "";

  if (post.mediaType === "image") {
    return `<div class="post-media"><img src="${safe(url)}" alt="পোস্টের ছবি" loading="lazy"></div>`;
  }
  if (post.mediaType === "video") {
    return `<div class="post-media"><video controls playsinline preload="metadata" src="${safe(url)}"></video></div>`;
  }
  if (post.mediaType === "audio") {
    return `<div class="post-media"><audio controls preload="metadata" src="${safe(url)}"></audio></div>`;
  }
  return "";
}

function renderFeed() {
  const feed = $("postFeed");
  if (!feed) return;

  if (!state.posts.length) {
    feed.innerHTML = '<p class="muted">এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি করুন।</p>';
    return;
  }

  feed.innerHTML = state.posts.map(post => {
    const likesObj = post.likes || {};
    const likeCount = Object.keys(likesObj).length;
    const liked = !!likesObj[state.user?.uid];
    const comments = Object.values(post.comments || {}).sort(
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    );
    const timeLabel = formatTime(post.createdAt);

    return `
      <article class="post-card" data-post="${safe(post.id)}">
        <div class="post-head">
          <div>
            <strong>${safe(post.author || "AYNA BOOK ব্যবহারকারী")}</strong>
            ${timeLabel ? `<small class="muted post-time"> · ${safe(timeLabel)}</small>` : ""}
          </div>
          <button
            type="button"
            data-post-action="menu"
            data-id="${safe(post.id)}"
            aria-label="পোস্ট মেনু"
          >⋮</button>
        </div>

        ${post.text ? `<div class="post-text">${safe(post.text)}</div>` : ""}

        ${renderMediaBlock(post)}

        <div class="post-actions">
          <button type="button" data-post-action="like" data-id="${safe(post.id)}">
            ${liked ? "❤️ পছন্দ" : "♡ লাইক"}${likeCount ? ` (${likeCount})` : ""}
          </button>
          <button type="button" data-post-action="comment" data-id="${safe(post.id)}">
            💬 মন্তব্য (${comments.length})
          </button>
          <button type="button" data-post-action="share" data-id="${safe(post.id)}">
            ↗ শেয়ার
          </button>
        </div>

        ${comments.map(c => `
          <p class="post-comment">
            <strong>${safe(c.author || "ব্যবহারকারী")}:</strong>
            ${safe(c.text || "")}
          </p>
        `).join("")}
      </article>
    `;
  }).join("");
}

function renderMediaGallery() {
  const gallery = $("mediaGallery") || $("mediaFeed");
  if (!gallery) return;

  const mediaPosts = state.posts.filter(p => safeUrl(p.mediaURL));
  if (!mediaPosts.length) {
    gallery.innerHTML = '<p class="muted">এখনো কোনো ছবি, অডিও বা ভিডিও পোস্ট নেই।</p>';
    return;
  }

  gallery.innerHTML = mediaPosts.map(p => `
    <div class="media-card">
      ${renderMediaBlock(p)}
      <small class="muted">${safe(p.author || "ব্যবহারকারী")}</small>
    </div>
  `).join("");
}

async function createPost(event) {
  event.preventDefault();
  if (!requireUser() || state.busy.post) return;

  const text = val("postText");
  const fileInput = $("postMediaFile");
  const file = fileInput?.files?.[0] || null;

  if (!text && !file) {
    return toast("লেখা বা একটি মিডিয়া ফাইল যোগ করুন।");
  }

  state.busy.post = true;
  let media = null;

  try {
    if (file) {
      media = await uploadMedia(file);
      if (!media) return;
    }

    await push(ref(database, "posts"), {
      uid: state.user.uid,
      author: state.user.displayName || state.user.email || "ব্যবহারকারী",
      text,
      mediaURL: media?.url || "",
      mediaType: media?.type || "",
      mediaPath: media?.path || "",
      likes: {},
      comments: {},
      createdAt: serverTimestamp()
    });

    if ($("postText")) $("postText").value = "";
    if (fileInput) fileInput.value = "";
    if ($("uploadProgress")) $("uploadProgress").hidden = true;

    toast("পোস্ট প্রকাশ হয়েছে।");
  } catch (error) {
    console.error("Create post error:", error);
    toast(bnError(error));
  } finally {
    state.busy.post = false;
  }
}

async function findPost(id) {
  const local = state.posts.find(p => p.id === id);
  if (local) return local;
  const snap = await get(ref(database, `posts/${id}`));
  return snap.exists() ? { id, ...snap.val() } : null;
}

async function likePost(id) {
  if (!requireUser()) return;
  const likeRef = ref(database, `posts/${id}/likes/${state.user.uid}`);

  try {
    const snap = await get(likeRef);
    if (snap.exists()) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
      const post = await findPost(id);
      if (post?.uid) {
        const who = state.user.displayName || state.user.email || "কেউ একজন";
        pushNotification(post.uid, "like", `${who} আপনার পোস্টে লাইক দিয়েছেন।`, { postId: id });
      }
    }
  } catch (error) {
    console.error("Like error:", error);
    toast(bnError(error));
  }
}

async function commentPost(id) {
  if (!requireUser()) return;
  const text = prompt("মন্তব্য লিখুন:");
  if (!text?.trim()) return;

  try {
    await push(ref(database, `posts/${id}/comments`), {
      uid: state.user.uid,
      author: state.user.displayName || state.user.email || "ব্যবহারকারী",
      text: text.trim(),
      createdAt: serverTimestamp()
    });

    const post = await findPost(id);
    if (post?.uid) {
      const who = state.user.displayName || state.user.email || "কেউ একজন";
      pushNotification(post.uid, "comment", `${who} আপনার পোস্টে মন্তব্য করেছেন।`, { postId: id });
    }
  } catch (error) {
    console.error("Comment error:", error);
    toast(bnError(error));
  }
}

async function postMenu(id) {
  const post = await findPost(id);
  if (!post) return toast("পোস্ট পাওয়া যায়নি।");

  const own = post.uid === state.user.uid;
  const choice = prompt(
    own
      ? "পোস্ট অপশন লিখুন:\n1 = সম্পাদনা\n2 = শুধু লেখা কপি\n3 = সংরক্ষণ\n4 = মুছে ফেলুন"
      : "পোস্ট অপশন লিখুন:\n2 = শুধু লেখা কপি\n3 = সংরক্ষণ"
  );

  if (choice === "1" && own) {
    const text = prompt("পোস্ট সম্পাদনা করুন:", post.text || "");
    if (text === null) return;
    try {
      await update(ref(database, `posts/${id}`), {
        text: text.trim(),
        updatedAt: serverTimestamp()
      });
      toast("পোস্ট সম্পাদিত হয়েছে।");
    } catch (error) {
      console.error("Edit error:", error);
      toast(bnError(error));
    }
  } else if (choice === "2") {
    try {
      await navigator.clipboard.writeText(post.text || "");
      toast("শুধু পোস্টের লেখা কপি হয়েছে।");
    } catch {
      toast("কপি করতে ব্রাউজারের অনুমতি প্রয়োজন।");
    }
  } else if (choice === "3") {
    try {
      await set(ref(database, `savedPosts/${state.user.uid}/${id}`), {
        postId: id,
        savedAt: serverTimestamp()
      });
      toast("পোস্ট সংরক্ষিত হয়েছে।");
    } catch (error) {
      console.error("Save error:", error);
      toast(bnError(error));
    }
  } else if (choice === "4" && own && confirm("নিজের পোস্টটি মুছে ফেলবেন?")) {
    try {
      await remove(ref(database, `posts/${id}`));
      if (post.mediaPath) {
        deleteObject(storageRef(storage, post.mediaPath)).catch(() => {});
      }
      toast("পোস্ট মুছে ফেলা হয়েছে।");
    } catch (error) {
      console.error("Delete error:", error);
      toast(bnError(error));
    }
  }
}

async function sharePost(id) {
  const post = await findPost(id);
  if (!post) return;

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK",
        text: post.text || "",
        url: location.href
      });
    } else {
      await navigator.clipboard.writeText(`${post.text || ""}\n${location.href}`);
      toast("শেয়ার তথ্য কপি হয়েছে।");
    }
  } catch (error) {
    if (error?.name !== "AbortError") toast("শেয়ার করা যায়নি।");
  }
}

function renderExplore() {
  const el = $("exploreFeed");
  if (!el) return;

  el.innerHTML = state.posts.slice(0, 20).map(p => `
    <div class="explore-item">
      <strong>${safe(p.author || "ব্যবহারকারী")}:</strong>
      <span>${safe(p.text || "[মিডিয়া পোস্ট]")}</span>
      <small class="muted"> · ${safe(formatTime(p.createdAt))}</small>
    </div>
  `).join("") || '<p class="muted">এখনো কোনো পোস্ট নেই।</p>';
}

/* -------------------- MEDIA UPLOAD -------------------- */

async function uploadMedia(file) {
  if (!requireUser() || !file) return null;

  const kind =
    file.type.startsWith("image/") ? "image" :
    file.type.startsWith("video/") ? "video" :
    file.type.startsWith("audio/") ? "audio" : "";

  if (!kind) {
    toast("শুধু ছবি, অডিও বা ভিডিও ফাইল দিন।");
    return null;
  }

  const max = MEDIA_LIMITS_MB[kind];
  if (file.size > max * 1024 * 1024) {
    toast(`ফাইল ${max} MB-এর মধ্যে রাখুন।`);
    return null;
  }

  const progress = $("uploadProgress");
  if (progress) {
    progress.hidden = false;
    progress.value = 0;
  }

  try {
    const cleanName = file.name.replace(/[^a-z0-9._-]/gi, "_");
    const path = `media/${state.user.uid}/${Date.now()}_${cleanName}`;
    const refObj = storageRef(storage, path);
    const task = uploadBytesResumable(refObj, file, { contentType: file.type });

    return await new Promise((resolve, reject) => {
      task.on(
        "state_changed",
        snap => {
          if (progress && snap.totalBytes) {
            progress.value = Math.round((100 * snap.bytesTransferred) / snap.totalBytes);
          }
        },
        reject,
        async () => {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ url, type: kind, path });
        }
      );
    });
  } catch (error) {
    console.error("Storage upload failed:", error);
    toast(bnError(error));
    if (progress) progress.hidden = true;
    return null;
  }
}

/* -------------------- FRIENDS -------------------- */

async function searchFriends() {
  if (!requireUser()) return;

  const term = val("friendSearch").toLowerCase();
  if (!term) return toast("খোঁজার জন্য নাম বা ইমেইল লিখুন।");

  try {
    const snap = await get(ref(database, "users"));
    const found = [];

    snap.forEach(child => {
      const user = child.val() || {};
      const searchText = `${user.name || ""} ${user.email || ""}`.toLowerCase();
      if (child.key !== state.user.uid && searchText.includes(term)) {
        found.push({ uid: child.key, ...user });
      }
    });

    const container = $("friendResults");
    if (!container) return;

    container.innerHTML = found.length
      ? found.map(user => `
          <div class="friend-result">
            <span>${safe(user.name || user.email)}</span>
            <button type="button" data-friend-id="${safe(user.uid)}">অনুরোধ পাঠান</button>
          </div>
        `).join("")
      : "<p class='muted'>কাউকে পাওয়া যায়নি।</p>";
  } catch (error) {
    console.error("Search friends error:", error);
    toast(bnError(error));
  }
}

async function addFriend(uid) {
  if (!requireUser() || !uid || uid === state.user.uid) return;

  try {
    const myName = state.user.displayName || state.user.email || "ব্যবহারকারী";
    await set(ref(database, `friendRequests/${uid}/${state.user.uid}`), {
      uid: state.user.uid,
      name: myName,
      createdAt: serverTimestamp()
    });
    pushNotification(uid, "friend_request", `${myName} আপনাকে বন্ধু অনুরোধ পাঠিয়েছেন।`);
    toast("বন্ধু অনুরোধ পাঠানো হয়েছে।");
  } catch (error) {
    console.error("Add friend error:", error);
    toast(bnError(error));
  }
}

function subscribeFriendRequests() {
  const container = $("friendRequestsList");
  if (!container || !state.user) return;

  stopListener("requests");
  state.stops.requests = onValue(
    ref(database, `friendRequests/${state.user.uid}`),
    snap => {
      const reqs = [];
      snap.forEach(child => reqs.push({ uid: child.key, ...child.val() }));

      container.innerHTML = reqs.length
        ? reqs.map(r => `
            <div class="friend-result">
              <span>${safe(r.name || "ব্যবহারকারী")}</span>
              <div>
                <button type="button" data-friend-accept="${safe(r.uid)}" data-friend-name="${safe(r.name || "")}">গ্রহণ</button>
                <button type="button" data-friend-decline="${safe(r.uid)}">বাতিল</button>
              </div>
            </div>
          `).join("")
        : '<p class="muted">কোনো নতুন বন্ধু অনুরোধ নেই।</p>';
    },
    error => console.error("Friend requests error:", error)
  );
}

async function acceptFriend(uid, name) {
  if (!requireUser() || !uid) return;
  try {
    const myName = state.user.displayName || state.user.email || "ব্যবহারকারী";
    const updates = {};
    updates[`friends/${state.user.uid}/${uid}`] = { uid, name: name || "বন্ধু", since: serverTimestamp() };
    updates[`friends/${uid}/${state.user.uid}`] = { uid: state.user.uid, name: myName, since: serverTimestamp() };
    updates[`friendRequests/${state.user.uid}/${uid}`] = null;

    await update(ref(database), updates);
    pushNotification(uid, "friend_accept", `${myName} আপনার বন্ধু অনুরোধ গ্রহণ করেছেন।`);
    toast("বন্ধু অনুরোধ গ্রহণ করা হয়েছে।");
  } catch (error) {
    console.error("Accept friend error:", error);
    toast(bnError(error));
  }
}

async function declineFriend(uid) {
  if (!requireUser() || !uid) return;
  try {
    await remove(ref(database, `friendRequests/${state.user.uid}/${uid}`));
    toast("অনুরোধ বাতিল করা হয়েছে।");
  } catch (error) {
    console.error("Decline friend error:", error);
    toast(bnError(error));
  }
}

/* -------------------- GLOBAL CHAT -------------------- */

function subscribeChat() {
  const container = $("chatMessages");
  if (!container || !state.user) return;

  stopListener("chat");

  const q = query(
    ref(database, "chats/global/messages"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  state.stops.chat = onValue(
    q,
    snap => {
      const messages = [];
      snap.forEach(child => messages.push(child.val() || {}));

      container.innerHTML = messages.map(m => {
        const isOwn = m.uid === state.user?.uid;
        return `
          <div class="chat-message${isOwn ? " own" : ""}">
            <strong>${safe(m.author || "ব্যবহারকারী")}</strong>
            <p>${safe(m.text || "")}</p>
            ${m.createdAt ? `<small class="muted">${safe(formatTime(m.createdAt))}</small>` : ""}
          </div>
        `;
      }).join("");

      container.scrollTop = container.scrollHeight;
    },
    error => {
      console.error("Chat error:", error);
      toast(bnError(error));
    }
  );
}

async function sendChat(event) {
  event.preventDefault();
  if (!requireUser() || state.busy.chat) return;

  const text = val("chatMessage");
  if (!text) return;

  state.busy.chat = true;
  try {
    await push(ref(database, "chats/global/messages"), {
      uid: state.user.uid,
      author: state.user.displayName || state.user.email || "ব্যবহারকারী",
      text,
      createdAt: serverTimestamp()
    });
    if ($("chatMessage")) $("chatMessage").value = "";
  } catch (error) {
    console.error("Send chat error:", error);
    toast(bnError(error));
  } finally {
    state.busy.chat = false;
  }
}

/* -------------------- EVENT CONNECTIONS -------------------- */

on("showLoginButton", "click", () => showAuthMode("login"));
on("showRegisterButton", "click", () => showAuthMode("register"));
on("loginForm", "submit", login);
on("registerForm", "submit", register);
on("resetPasswordButton", "click", resetPassword);
on("postForm", "submit", createPost);
on("profileForm", "submit", saveProfile);
on("chatForm", "submit", sendChat);
on("searchFriendsButton", "click", searchFriends);
on("menuToggle", "click", openMenu);
on("closeMenu", "click", closeMenu);
on("menuScrim", "click", closeMenu);
on("logoutButton", "click", logout);
on("logoutMainButton", "click", logout);
on("logoutSettingsButton", "click", logout);
on("pickMediaButton", "click", () => $("postMediaFile")?.click());

on("mediaPickFromPage", "click", () => {
  showPage("home");
  $("postMediaFile")?.click();
});

on("postMediaFile", "change", event => {
  const file = event.target.files?.[0];
  if (file) toast(`নির্বাচিত: ${file.name}`);
});

on("themeSelect", "change", event => {
  const isContrast = event.target.value === "contrast";
  document.body.classList.toggle("high-contrast", isContrast);
  try {
    localStorage.setItem("aynabook_theme", event.target.value);
  } catch {}
});

document.addEventListener("click", event => {
  const nav = event.target.closest("[data-go]");
  if (nav) {
    event.preventDefault();
    showPage(nav.dataset.go);
    return;
  }

  const passwordButton = event.target.closest("[data-password-toggle]");
  if (passwordButton) {
    togglePassword(passwordButton.dataset.passwordToggle, passwordButton);
    return;
  }

  const post = event.target.closest("[data-post-action]");
  if (post) {
    const id = post.dataset.id;
    const actions = {
      like: likePost,
      comment: commentPost,
      menu: postMenu,
      share: sharePost
    };
    (actions[post.dataset.postAction] || (() => {}))(id);
    return;
  }

  const friend = event.target.closest("[data-friend-id]");
  if (friend) {
    addFriend(friend.dataset.friendId);
    return;
  }

  const acceptBtn = event.target.closest("[data-friend-accept]");
  if (acceptBtn) {
    acceptFriend(acceptBtn.dataset.friendAccept, acceptBtn.dataset.friendName);
    return;
  }

  const declineBtn = event.target.closest("[data-friend-decline]");
  if (declineBtn) {
    declineFriend(declineBtn.dataset.friendDecline);
  }
});

/* -------------------- SMART HORIZONTAL SWIPE -------------------- */
/* শুধু ডানে-বামে সোয়াইপ করলে পেজ পরিবর্তন হবে, যাতে স্বাভাবিক স্ক্রল নষ্ট না হয় */

const gestureArea = $("appShell");
if (gestureArea) {
  gestureArea.addEventListener(
    "touchstart",
    event => {
      if (event.target.closest("input,textarea,select,button,video,audio,a")) return;
      const touch = event.changedTouches[0];
      state.touchX = touch.clientX;
      state.touchY = touch.clientY;
    },
    { passive: true }
  );

  gestureArea.addEventListener(
    "touchend",
    event => {
      if (event.target.closest("input,textarea,select,button,video,audio,a")) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - state.touchX;
      const dy = touch.clientY - state.touchY;

      if (Math.abs(dx) < 95 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      navigateBy(dx < 0 ? 1 : -1);
    },
    { passive: true }
  );
}

/* -------------------- RESTORE SAVED THEME -------------------- */

try {
  const savedTheme = localStorage.getItem("aynabook_theme");
  if (savedTheme && $("themeSelect")) {
    $("themeSelect").value = savedTheme;
    document.body.classList.toggle("high-contrast", savedTheme === "contrast");
  }
} catch {}

/* -------------------- FIREBASE AUTH LIFECYCLE -------------------- */

onAuthStateChanged(auth, async user => {
  state.user = user || null;
  setAuthenticatedUI(user);

  if (user) {
    subscribeConnection();
    subscribeFeed();
    await loadProfile();
  } else {
    stopAllListeners();
    setConnection(false);
    state.posts = [];
    state.profile = null;
    if ($("postFeed")) $("postFeed").innerHTML = "";
    if ($("chatMessages")) $("chatMessages").innerHTML = "";
  }
});

setConnection(navigator.onLine);
showAuthMode("login");