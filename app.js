
/* =========================================================
   AYNA BOOK - MAIN APPLICATION
   File: app.js
   Firebase SDK: 11.6.0
   Database: Firebase Realtime Database
   Plan: Firebase Spark compatible (no Firebase Storage)
========================================================= */

/* -------------------- 1. FIREBASE IMPORTS -------------------- */

import { initializeApp, getApps }
from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  get,
  push,
  update,
  remove,
  onValue,
  onChildAdded,
  query,
  limitToLast,
  orderByChild,
  runTransaction
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";


/* -------------------- 2. FIREBASE CONFIG -------------------- */

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

const app = getApps().length
  ? getApps()[0]
  : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getDatabase(app);


/* -------------------- 3. APPLICATION STATE -------------------- */

const state = {
  user: null,
  page: "feed",
  listeners: [],
  feed: [],
  groups: [],
  messages: [],
  currentChatKey: null,
  currentChatUid: null,
  currentPost: null,
  rtc: null,
  incoming: null,
  fcm: null,
  fcmReady: false,
  incomingStarted: false,
  messageListener: null,
  speechRecognition: null,
  fontSize: 100,
  highContrast: false,
  speechEnabled: true
};

const $ = (id) => document.getElementById(id);

const PAGE_NAMES = [
  "feed",
  "profile",
  "friends",
  "chat",
  "media",
  "ai",
  "notifications",
  "settings"
];


/* -------------------- 4. SAFE HTML HELPERS -------------------- */

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function safeURL(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol !== "https:") return "";
    return url.href;
  } catch {
    return "";
  }
}

function safeImage(value) {
  const url = safeURL(value);
  return url || "";
}

function notify(message, type = "info") {
  const box = $("aynaPushNotification");

  if (box) {
    box.textContent = message;
    box.hidden = false;
    box.dataset.type = type;

    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => {
      box.hidden = true;
    }, 5000);
  } else {
    console.log("[AYNA BOOK]", message);
  }
}

function setText(id, message) {
  const el = $(id);
  if (el) el.textContent = message;
}

function setHTML(id, html) {
  const el = $(id);
  if (el) el.innerHTML = html;
}

function setDisabled(id, disabled) {
  const el = $(id);
  if (el) el.disabled = !!disabled;
}

function setStatus(id, message) {
  setText(id, message);
}

function errorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট খোলা হয়েছে।",
    "auth/invalid-email": "ইমেইল ঠিকানা সঠিক নয়।",
    "auth/weak-password": "পাসওয়ার্ড আরও শক্তিশালী করুন।",
    "auth/user-not-found": "এই অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",
    "PERMISSION_DENIED": "Firebase Database Rules অনুমতি দেয়নি।"
  };

  return messages[error?.code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

function trackListener(unsubscribe) {
  if (typeof unsubscribe === "function") {
    state.listeners.push(unsubscribe);
  }
  return unsubscribe;
}

function clearListeners() {
  state.listeners.forEach(unsubscribe => {
    try {
      unsubscribe();
    } catch (error) {
      console.warn("Listener cleanup:", error);
    }
  });

  state.listeners = [];
}

function requireLogin() {
  if (!state.user) {
    notify("এই সুবিধা ব্যবহার করতে আগে Login করুন।", "warning");
    return false;
  }
  return true;
}

function currentUserId() {
  return state.user?.uid || null;
}

function now() {
  return Date.now();
}


/* -------------------- 5. CONNECTION STATUS -------------------- */

function setupConnectionIndicator() {
  const connectionRef = ref(db, ".info/connected");

  const unsubscribe = onValue(connectionRef, snapshot => {
    const connected = snapshot.val() === true;
    const led = $("firebaseLed");

    if (led) {
      led.classList.toggle("connected", connected);
      led.classList.toggle("disconnected", !connected);
      led.setAttribute(
        "aria-label",
        connected ? "Firebase Connected" : "Firebase Disconnected"
      );
      led.title = connected
        ? "Firebase সংযুক্ত"
        : "Firebase সংযোগ বিচ্ছিন্ন";
    }

    setText(
      "connectionText",
      connected ? "Connected" : "Offline"
    );

    setText(
      "drawerConnection",
      connected ? "Firebase Connected" : "Firebase Offline"
    );
  });

  trackListener(unsubscribe);
}


/* -------------------- 6. PAGE NAVIGATION -------------------- */

function showPage(pageName) {
  if (!PAGE_NAMES.includes(pageName)) return;

  state.page = pageName;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
    page.setAttribute("aria-hidden", "true");
  });

  const page = $("page-" + pageName);

  if (page) {
    page.classList.add("active");
    page.setAttribute("aria-hidden", "false");
  }

  document.querySelectorAll("[data-page]").forEach(button => {
    const active = button.dataset.page === pageName;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });

  closeDrawer();

  if (pageName === "profile" && state.user) {
    loadProfile();
  }

  if (pageName === "feed" && state.user) {
    loadFeed();
  }

  if (pageName === "friends" && state.user) {
    loadFriends();
    loadGroups();
  }

  if (pageName === "notifications" && state.user) {
    loadNotifications();
  }

  window.dispatchEvent(
    new CustomEvent("ayna:pagechange", {
      detail: { page: pageName }
    })
  );
}

function setupNavigation() {
  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.page);
    });
  });

  const menuBtn = $("menuBtn");
  const closeBtn = $("closeMenu");
  const drawerBack = $("drawerBack");

  menuBtn?.addEventListener("click", openDrawer);
  closeBtn?.addEventListener("click", closeDrawer);
  drawerBack?.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeDrawer();
  });

  setupSwipeNavigation();
}

function openDrawer() {
  $("drawer")?.classList.add("open");
  $("drawerBack")?.classList.add("show");
  $("menuBtn")?.setAttribute("aria-expanded", "true");
}

function closeDrawer() {
  $("drawer")?.classList.remove("open");
  $("drawerBack")?.classList.remove("show");
  $("menuBtn")?.setAttribute("aria-expanded", "false");
}

function setupSwipeNavigation() {
  let startX = 0;
  let startY = 0;
  let startTime = 0;

  document.addEventListener("touchstart", event => {
    const touch = event.changedTouches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    startTime = Date.now();
  }, { passive: true });

  document.addEventListener("touchend", event => {
    const touch = event.changedTouches[0];

    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    const duration = Date.now() - startTime;

    if (duration > 700) return;
    if (Math.abs(dx) < 90) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.4) return;

    const index = PAGE_NAMES.indexOf(state.page);
    if (index < 0) return;

    const next = dx < 0 ? index + 1 : index - 1;

    if (next >= 0 && next < PAGE_NAMES.length) {
      showPage(PAGE_NAMES[next]);
    }
  }, { passive: true });
}


/* -------------------- 7. AUTHENTICATION -------------------- */

async function registerUser() {
  const name = $("authName")?.value.trim();
  const email = $("authEmail")?.value.trim();
  const password = $("authPassword")?.value;

  if (!name || !email || !password) {
    setStatus("authMessage", "সব তথ্য পূরণ করুন।");
    return;
  }

  if (name.length > 100 || password.length < 6) {
    setStatus(
      "authMessage",
      "নাম ১০০ অক্ষরের মধ্যে এবং পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।"
    );
    return;
  }

  setDisabled("registerBtn", true);

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(credential.user, {
      displayName: name
    });

    const uid = credential.user.uid;

    await set(ref(db, `users/${uid}`), {
      name,
      email,
      bio: "",
      photoURL: "",
      createdAt: now(),
      updatedAt: now()
    });

    setStatus("authMessage", "অ্যাকাউন্ট তৈরি হয়েছে।");
    notify("AYNA BOOK-এ স্বাগতম!");
  } catch (error) {
    setStatus("authMessage", errorMessage(error));
  } finally {
    setDisabled("registerBtn", false);
  }
}

async function loginUser() {
  const email = $("authEmail")?.value.trim();
  const password = $("authPassword")?.value;

  if (!email || !password) {
    setStatus("authMessage", "ইমেইল ও পাসওয়ার্ড দিন।");
    return;
  }

  setDisabled("loginBtn", true);

  try {
    await signInWithEmailAndPassword(auth, email, password);
    setStatus("authMessage", "Login সফল হয়েছে।");
    notify("স্বাগতম AYNA BOOK-এ।");
  } catch (error) {
    setStatus("authMessage", errorMessage(error));
  } finally {
    setDisabled("loginBtn", false);
  }
}

async function resetPassword() {
  const email = $("authEmail")?.value.trim();

  if (!email) {
    setStatus("authMessage", "প্রথমে ইমেইল লিখুন।");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    setStatus("authMessage", "Password Reset ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    setStatus("authMessage", errorMessage(error));
  }
}

async function logoutUser() {
  try {
    await stopRealtimeFeatures();

    if (state.rtc?.endCall) {
      await state.rtc.endCall();
    }

    if (state.incoming?.stopIncomingCallNotifications) {
      state.incoming.stopIncomingCallNotifications();
    }

    if (state.fcm?.stopAYNAFCMListener) {
      state.fcm.stopAYNAFCMListener();
    }

    clearListeners();
    await signOut(auth);

    notify("আপনি Logout করেছেন।");
    showPage("feed");
  } catch (error) {
    notify(errorMessage(error), "error");
  }
}

function setupAuthButtons() {
  $("registerBtn")?.addEventListener("click", registerUser);
  $("loginBtn")?.addEventListener("click", loginUser);
  $("resetBtn")?.addEventListener("click", resetPassword);
  $("logoutBtn")?.addEventListener("click", logoutUser);
}

async function handleAuthState(user) {
  state.user = user;

  setText(
    "authStatus",
    user ? `Login: ${user.displayName || user.email}` : "Not logged in"
  );

  if (user) {
    await ensureUserProfile(user);
    startUserFeatures();
    loadFeed();
    loadProfile();
  } else {
    await stopRealtimeFeatures();
    clearListeners();

    setHTML("feedList", "<p>পোস্ট দেখতে Login করুন।</p>");
    setHTML("messagesList", "");
    setHTML("friendsList", "");
    setHTML("groupsList", "");
  }

  setText(
    "serviceStatus",
    user ? "AYNA BOOK প্রস্তুত" : "Login প্রয়োজন"
  );
}

async function ensureUserProfile(user) {
  const userRef = ref(db, `users/${user.uid}`);

  try {
    const snapshot = await get(userRef);

    if (!snapshot.exists()) {
      await set(userRef, {
        name: user.displayName || "AYNA BOOK User",
        email: user.email || "",
        bio: "",
        photoURL: user.photoURL || "",
        createdAt: now(),
        updatedAt: now()
      });
    }
  } catch (error) {
    console.error("Profile initialization:", error);
  }
}


/* -------------------- 8. USER PROFILE -------------------- */

async function loadProfile() {
  if (!requireLogin()) return;

  try {
    const snapshot = await get(
      ref(db, `users/${state.user.uid}`)
    );

    const profile = snapshot.val() || {};

    if ($("profileName")) {
      $("profileName").value =
        profile.name || state.user.displayName || "";
    }

    if ($("profileBio")) {
      $("profileBio").value = profile.bio || "";
    }

    if ($("profilePhoto")) {
      $("profilePhoto").value = profile.photoURL || "";
    }

    setStatus("profileStatus", "প্রোফাইল লোড হয়েছে।");
  } catch (error) {
    setStatus("profileStatus", errorMessage(error));
  }
}

async function saveProfile() {
  if (!requireLogin()) return;

  const name = $("profileName")?.value.trim();
  const bio = $("profileBio")?.value.trim() || "";
  const photoURL = $("profilePhoto")?.value.trim() || "";

  if (!name || name.length > 100 || bio.length > 1000) {
    setStatus("profileStatus", "নাম অথবা Bio সঠিক নয়।");
    return;
  }

  if (photoURL && !safeURL(photoURL)) {
    setStatus("profileStatus", "ছবির লিংক অবশ্যই HTTPS হতে হবে।");
    return;
  }

  try {
    await update(ref(db, `users/${state.user.uid}`), {
      name,
      bio,
      photoURL,
      updatedAt: now()
    });

    await updateProfile(state.user, {
      displayName: name,
      photoURL: photoURL || null
    });

    setStatus("profileStatus", "প্রোফাইল আপডেট হয়েছে।");
    notify("প্রোফাইল সংরক্ষিত হয়েছে।");
  } catch (error) {
    setStatus("profileStatus", errorMessage(error));
  }
}

$("saveProfile")?.addEventListener("click", saveProfile);


/* -------------------- 9. POSTS / NEWS FEED -------------------- */

function loadFeed() {
  if (!state.user) return;

  const feedQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(60)
  );

  const unsubscribe = onValue(feedQuery, snapshot => {
    const posts = [];

    snapshot.forEach(child => {
      posts.push({
        id: child.key,
        ...child.val()
      });
    });

    posts.sort((a, b) =>
      (b.createdAt || 0) - (a.createdAt || 0)
    );

    state.feed = posts;
    renderFeed();
  }, error => {
    setHTML("feedList", `<p>${escapeHTML(errorMessage(error))}</p>`);
  });

  trackListener(unsubscribe);
}

function renderFeed() {
  const container = $("feedList");
  if (!container) return;

  if (!state.feed.length) {
    container.innerHTML = "<p>এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি করুন।</p>";
    return;
  }

  container.innerHTML = state.feed.map(post => {
    const isOwner = post.authorUid === currentUserId();

    const imageURL = safeImage(post.imageURL);
    const videoURL = safeURL(post.videoURL);

    return `
      <article class="post-card" data-post-id="${escapeHTML(post.id)}">

        <header class="post-header">
          <div class="post-author">
            <strong>${escapeHTML(post.authorName || "AYNA BOOK User")}</strong>
            <small>${formatDate(post.createdAt)}</small>
          </div>

          <button
            type="button"
            class="post-menu-button"
            data-action="menu"
            aria-label="পোস্টের মেনু"
            aria-haspopup="true"
          >⋮</button>
        </header>

        <div class="post-menu hide">
          ${isOwner ? `
            <button data-action="edit">Edit</button>
            <button data-action="save">Save</button>
            <button data-action="copy">Copy</button>
            <button data-action="delete">Delete</button>
          ` : `
            <button data-action="save">Save</button>
            <button data-action="copy">Copy</button>
            <button data-action="report">Report</button>
          `}
        </div>

        <div class="post-text">
          ${escapeHTML(post.text || "").replace(/\n/g, "<br>")}
        </div>

        ${imageURL ? `
          <img
            src="${escapeHTML(imageURL)}"
            alt="${escapeHTML(post.imageAlt || "Post image")}"
            loading="lazy"
            class="post-image"
          >
        ` : ""}

        ${videoURL ? `
          <video
            class="post-video"
            controls
            playsinline
            preload="metadata"
          >
            <source src="${escapeHTML(videoURL)}">
          </video>
        ` : ""}

        <div class="post-actions">
          <button data-action="like">
            👍 Like
          </button>
          <button data-action="comment">
            💬 Comment
          </button>
          <button data-action="share">
            ↗ Share
          </button>
        </div>

        <div class="comment-area">
          <div class="comment-list" id="comments-${escapeHTML(post.id)}">
            <button data-action="load-comments">মন্তব্য দেখুন</button>
          </div>

          <div class="comment-input-row">
            <input
              type="text"
              maxlength="3000"
              placeholder="মন্তব্য লিখুন..."
              aria-label="মন্তব্য লিখুন"
              class="comment-input"
            >
            <button data-action="send-comment">পাঠান</button>
          </div>
        </div>

      </article>
    `;
  }).join("");
}

function formatDate(timestamp) {
  if (!timestamp) return "";

  try {
    return new Date(timestamp).toLocaleString("bn-BD");
  } catch {
    return "";
  }
}

async function publishPost() {
  if (!requireLogin()) return;

  const text = $("postText")?.value.trim() || "";
  const imageURLInput = $("postImage")?.value.trim() || "";
  const videoURLInput = $("postVideo")?.value.trim() || "";

  const imageURL = imageURLInput ? safeURL(imageURLInput) : "";
  const videoURL = videoURLInput ? safeURL(videoURLInput) : "";

  if (!text && !imageURLInput && !videoURLInput) {
    setStatus("postStatus", "পোস্টের লেখা অথবা মিডিয়া লিংক দিন।");
    return;
  }

  if (imageURLInput && !imageURL) {
    setStatus("postStatus", "ছবির লিংক HTTPS হতে হবে।");
    return;
  }

  if (videoURLInput && !videoURL) {
    setStatus("postStatus", "ভিডিওর লিংক HTTPS হতে হবে।");
    return;
  }

  setDisabled("publishPost", true);

  try {
    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      authorUid: state.user.uid,
      authorName: state.user.displayName ||
        state.user.email ||
        "AYNA BOOK User",
      text,
      imageURL,
      videoURL,
      imageAlt: "",
      status: "published",
      createdAt: now(),
      updatedAt: now()
    });

    if ($("postText")) $("postText").value = "";
    if ($("postImage")) $("postImage").value = "";
    if ($("postVideo")) $("postVideo").value = "";

    setStatus("postStatus", "পোস্ট প্রকাশিত হয়েছে।");
    notify("আপনার পোস্ট প্রকাশিত হয়েছে।");
  } catch (error) {
    setStatus("postStatus", errorMessage(error));
  } finally {
    setDisabled("publishPost", false);
  }
}

$("publishPost")?.addEventListener("click", publishPost);

$("clearPost")?.addEventListener("click", () => {
  ["postText", "postImage", "postVideo"].forEach(id => {
    if ($(id)) $(id).value = "";
  });
  setStatus("postStatus", "লেখা পরিষ্কার করা হয়েছে।");
});


/* -------------------- 10. POST ACTION HANDLER -------------------- */

$("feedList")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const card = button.closest("[data-post-id]");
  if (!card) return;

  const postId = card.dataset.postId;
  const action = button.dataset.action;

  const post = state.feed.find(item => item.id === postId);
  if (!post) return;

  try {
    if (action === "menu") {
      card.querySelector(".post-menu")?.classList.toggle("hide");
      return;
    }

    if (action === "like") {
      await toggleLike(postId);
      return;
    }

    if (action === "comment") {
      card.querySelector(".comment-input")?.focus();
      return;
    }

    if (action === "send-comment") {
      const input = card.querySelector(".comment-input");
      await sendComment(postId, input?.value || "");
      if (input) input.value = "";
      return;
    }

    if (action === "load-comments") {
      await loadComments(postId);
      return;
    }

    if (action === "share") {
      await sharePost(postId, post);
      return;
    }

    if (action === "save") {
      await savePost(postId);
      return;
    }

    if (action === "copy") {
      await copyPost(post);
      return;
    }

    if (action === "edit") {
      await editPost(postId, post);
      return;
    }

    if (action === "delete") {
      await deletePost(postId, post);
      return;
    }

    if (action === "report") {
      await reportPost(postId);
      return;
    }
  } catch (error) {
    notify(errorMessage(error), "error");
  }
});


/* -------------------- 11. LIKE SYSTEM -------------------- */

async function toggleLike(postId) {
  if (!requireLogin()) return;

  const likeRef = ref(
    db,
    `posts/${postId}/likes/${state.user.uid}`
  );

  const result = await runTransaction(likeRef, current => {
    return current === true ? null : true;
  });

  notify(
    result.snapshot.val() === true
      ? "আপনি Like দিয়েছেন।"
      : "Like সরানো হয়েছে।"
  );
}


/* -------------------- 12. COMMENT SYSTEM -------------------- */

async function sendComment(postId, text) {
  if (!requireLogin()) return;

  text = text.trim();

  if (!text || text.length > 3000) {
    notify("মন্তব্য ১ থেকে ৩০০০ অক্ষরের মধ্যে লিখুন।");
    return;
  }

  const commentRef = push(ref(db, `comments/${postId}`));

  await set(commentRef, {
    uid: state.user.uid,
    name: state.user.displayName || "AYNA BOOK User",
    text,
    createdAt: now()
  });

  notify("মন্তব্য পাঠানো হয়েছে।");
}

async function loadComments(postId) {
  const container = $("comments-" + postId);
  if (!container) return;

  const snapshot = await get(
    query(
      ref(db, `comments/${postId}`),
      orderByChild("createdAt"),
      limitToLast(30)
    )
  );

  const comments = [];

  snapshot.forEach(child => {
    comments.push(child.val());
  });

  comments.sort((a, b) =>
    (a.createdAt || 0) - (b.createdAt || 0)
  );

  container.innerHTML = comments.length
    ? comments.map(comment => `
        <div class="comment-item">
          <strong>${escapeHTML(comment.name || "User")}</strong>
          <p>${escapeHTML(comment.text || "")}</p>
          <small>${formatDate(comment.createdAt)}</small>
        </div>
      `).join("")
    : "<p>এখনো কোনো মন্তব্য নেই।</p>";
}


/* -------------------- 13. SHARE / COPY / SAVE -------------------- */

async function sharePost(postId, post) {
  const shareText =
    `${post.authorName || "AYNA BOOK"}\n${post.text || ""}`;

  const shareURL =
    `${location.origin}${location.pathname}#post-${encodeURIComponent(postId)}`;

  if (navigator.share) {
    await navigator.share({
      title: "AYNA BOOK",
      text: shareText,
      url: shareURL
    });
  } else {
    await navigator.clipboard.writeText(
      `${shareText}\n${shareURL}`
    );
    notify("পোস্টের লিংক Copy হয়েছে।");
  }
}

async function copyPost(post) {
  const text = [
    post.authorName || "",
    post.text || "",
    post.imageURL || "",
    post.videoURL || ""
  ].filter(Boolean).join("\n");

  await navigator.clipboard.writeText(text);
  notify("পোস্ট Copy হয়েছে।");
}

async function savePost(postId) {
  if (!requireLogin()) return;

  await set(
    ref(db, `savedPosts/${state.user.uid}/${postId}`),
    {
      postId,
      savedAt: now()
    }
  );

  notify("পোস্ট Saved হয়েছে।");
}


/* -------------------- 14. EDIT / DELETE / REPORT -------------------- */

async function editPost(postId, post) {
  if (post.authorUid !== currentUserId()) {
    notify("শুধু নিজের পোস্ট Edit করতে পারবেন।");
    return;
  }

  const newText = prompt("পোস্টের নতুন লেখা লিখুন:", post.text || "");

  if (newText === null) return;

  if (newText.length > 10000) {
    notify("পোস্ট ১০,০০০ অক্ষরের বেশি হতে পারবে না।");
    return;
  }

  await update(ref(db, `posts/${postId}`), {
    text: newText.trim(),
    updatedAt: now()
  });

  notify("পোস্ট Edit হয়েছে।");
}

async function deletePost(postId, post) {
  if (post.authorUid !== currentUserId()) {
    notify("শুধু নিজের পোস্ট Delete করতে পারবেন।");
    return;
  }

  if (!confirm("আপনি কি এই পোস্টটি Delete করতে চান?")) return;

  await remove(ref(db, `posts/${postId}`));
  notify("পোস্ট Delete হয়েছে।");
}

async function reportPost(postId) {
  if (!requireLogin()) return;

  const reason = prompt("পোস্টটি Report করার কারণ লিখুন:");

  if (!reason?.trim()) return;

  const reportRef = push(ref(db, "reports"));

  await set(reportRef, {
    reporterUid: state.user.uid,
    postId,
    reason: reason.trim().slice(0, 1000),
    createdAt: now()
  });

  notify("Report জমা হয়েছে।");
}


/* -------------------- 15. FRIEND REQUESTS -------------------- */

async function sendFriendRequest() {
  if (!requireLogin()) return;

  const email = $("friendEmail")?.value.trim().toLowerCase();

  if (!email || !email.includes("@")) {
    notify("সঠিক ইমেইল দিন।");
    return;
  }

  if (email === state.user.email?.toLowerCase()) {
    notify("নিজেকে Friend Request পাঠানো যাবে না।");
    return;
  }

  try {
    const requestRef = push(
      ref(db, `friendRequests/${state.user.uid}`)
    );

    await set(requestRef, {
      fromUid: state.user.uid,
      toEmail: email,
      status: "pending",
      createdAt: now()
    });

    if ($("friendEmail")) $("friendEmail").value = "";

    setStatus(
      "friendsList",
      "Friend Request পাঠানো হয়েছে। প্রাপককে খুঁজে পেতে সার্ভার-সাইড ইনডেক্স প্রয়োজন।"
    );
  } catch (error) {
    notify(errorMessage(error), "error");
  }
}

$("addFriend")?.addEventListener("click", sendFriendRequest);

async function loadFriends() {
  if (!requireLogin()) return;

  try {
    const snapshot = await get(
      ref(db, `friendRequests/${state.user.uid}`)
    );

    const requests = [];

    snapshot.forEach(child => {
      requests.push({
        id: child.key,
        ...child.val()
      });
    });

    const container = $("friendsList");
    if (!container) return;

    container.innerHTML = requests.length
      ? requests.map(item => `
          <div class="friend-item">
            <p>${escapeHTML(item.toEmail || "")}</p>
            <small>${escapeHTML(item.status || "pending")}</small>
          </div>
        `).join("")
      : "<p>এখনো কোনো Friend Request পাঠানো হয়নি।</p>";

  } catch (error) {
    setText("friendsList", errorMessage(error));
  }
}


/* -------------------- 16. GROUP SYSTEM -------------------- */

async function createGroup() {
  if (!requireLogin()) return;

  const name = $("groupName")?.value.trim();

  if (!name || name.length > 100) {
    notify("গ্রুপের নাম সঠিকভাবে লিখুন।");
    return;
  }

  try {
    const groupRef = push(ref(db, "groups"));

    await set(groupRef, {
      name,
      ownerUid: state.user.uid,
      createdAt: now()
    });

    if ($("groupName")) $("groupName").value = "";

    notify("গ্রুপ তৈরি হয়েছে।");
  } catch (error) {
    notify(errorMessage(error), "error");
  }
}

$("createGroup")?.addEventListener("click", createGroup);

function loadGroups() {
  if (!requireLogin()) return;

  const unsubscribe = onValue(ref(db, "groups"), snapshot => {
    const groups = [];

    snapshot.forEach(child => {
      const group = child.val();

      if (
        group.ownerUid === state.user.uid ||
        group.members?.[state.user.uid] === true
      ) {
        groups.push({
          id: child.key,
          ...group
        });
      }
    });

    state.groups = groups;
    renderGroups();
  });

  trackListener(unsubscribe);
}

function renderGroups() {
  const container = $("groupsList");
  if (!container) return;

  container.innerHTML = state.groups.length
    ? state.groups.map(group => `
        <div class="group-item">
          <strong>${escapeHTML(group.name)}</strong>
          <small>Group</small>
        </div>
      `).join("")
    : "<p>আপনার কোনো গ্রুপ নেই।</p>";
}


/* -------------------- 17. MESSENGER -------------------- */

function makeChatKey(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

async function startChat() {
  if (!requireLogin()) return;

  const otherUid = $("chatUid")?.value.trim();

  if (!otherUid || otherUid === state.user.uid) {
    notify("অন্য ব্যবহারকারীর সঠিক UID দিন।");
    return;
  }

  const chatKey = makeChatKey(state.user.uid, otherUid);

  state.currentChatUid = otherUid;
  state.currentChatKey = chatKey;

  if (state.messageListener) {
    state.messageListener();
    state.messageListener = null;
  }

  const memberPath = `chatMembers/${chatKey}`;

  try {
    const membership = await get(
      ref(db, `${memberPath}/${state.user.uid}`)
    );

    if (!membership.exists() || membership.val() !== true) {
      setHTML(
        "messagesList",
        "<p>এই চ্যাটের সদস্যপদ এখনো তৈরি হয়নি। নিরাপত্তার জন্য সার্ভার থেকে উভয় সদস্যের অনুমতি তৈরি করতে হবে।</p>"
      );

      notify("Chat membership অনুমোদিত নয়।", "warning");
      return;
    }

    const unsubscribe = onValue(
      query(
        ref(db, `chats/${chatKey}/messages`),
        orderByChild("createdAt"),
        limitToLast(100)
      ),
      snapshot => {
        const messages = [];

        snapshot.forEach(child => {
          messages.push({
            id: child.key,
            ...child.val()
          });
        });

        state.messages = messages;
        renderMessages();
      },
      error => {
        notify(errorMessage(error), "error");
      }
    );

    state.messageListener = unsubscribe;
  } catch (error) {
    notify(errorMessage(error), "error");
  }
}

function renderMessages() {
  const container = $("messagesList");
  if (!container) return;

  container.innerHTML = state.messages.map(message => `
    <div class="message-item ${
      message.senderUid === state.user?.uid
        ? "message-own"
        : "message-other"
    }">
      <p>${escapeHTML(message.text || "")}</p>
      <small>${formatDate(message.createdAt)}</small>
    </div>
  `).join("");

  container.scrollTop = container.scrollHeight;
}

async function sendMessage() {
  if (!requireLogin()) return;

  if (!state.currentChatKey) {
    notify("প্রথমে একটি Chat খুলুন।");
    return;
  }

  const input = $("messageText");
  const text = input?.value.trim();

  if (!text || text.length > 10000) {
    notify("মেসেজ ১ থেকে ১০,০০০ অক্ষরের মধ্যে লিখুন।");
    return;
  }

  const messageRef = push(
    ref(db, `chats/${state.currentChatKey}/messages`)
  );

  try {
    await set(messageRef, {
      senderUid: state.user.uid,
      text,
      createdAt: now()
    });

    input.value = "";
  } catch (error) {
    notify(errorMessage(error), "error");
  }
}

$("sendMessage")?.addEventListener("click", sendMessage);

$("chatUid")?.addEventListener("change", startChat);


/* -------------------- 18. MEDIA LIBRARY -------------------- */

async function publishMedia() {
  if (!requireLogin()) return;

  const title = $("mediaTitle")?.value.trim();
  const urlInput = $("mediaUrl")?.value.trim();
  const url = safeURL(urlInput);

  if (!title || !url) {
    notify("মিডিয়ার নাম ও সঠিক HTTPS লিংক দিন।");
    return;
  }

  try {
    const mediaRef = push(ref(db, "media"));

    await set(mediaRef, {
      title,
      url,
      ownerUid: state.user.uid,
      createdAt: now()
    });

    $("mediaTitle").value = "";
    $("mediaUrl").value = "";

    notify("মিডিয়া যুক্ত হয়েছে।");
  } catch (error) {
    notify(errorMessage(error), "error");
  }
}

$("publishMedia")?.addEventListener("click", publishMedia);

function loadMedia() {
  const unsubscribe = onValue(
    query(
      ref(db, "media"),
      orderByChild("createdAt"),
      limitToLast(50)
    ),
    snapshot => {
      const items = [];

      snapshot.forEach(child => {
        items.push({
          id: child.key,
          ...child.val()
        });
      });

      items.reverse();

      setHTML(
        "mediaList",
        items.map(item => `
          <div class="media-item">
            <strong>${escapeHTML(item.title || "Media")}</strong>
            <button
              data-media-url="${escapeHTML(safeURL(item.url))}"
              type="button"
            >Play</button>
          </div>
        `).join("")
      );
    }
  );

  trackListener(unsubscribe);
}

$("mediaList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-media-url]");
  if (!button) return;

  playMediaUrl(button.dataset.mediaUrl);
});

function playMediaUrl(url) {
  url = safeURL(url);
  if (!url) return;

  const video = $("videoPlayer");
  const audio = $("audioPlayer");

  if (!video || !audio) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  const extension = url.split("?")[0].toLowerCase();

  const isAudio =
    /\.(mp3|wav|ogg|m4a|aac|opus)$/.test(extension);

  if (isAudio) {
    video.pause();
    video.removeAttribute("src");
    video.load();

    audio.src = url;
    audio.hidden = false;
    video.hidden = true;
    audio.play().catch(() => notify("Audio চালু করতে Play চাপুন।"));
  } else {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();

    video.src = url;
    video.hidden = false;
    audio.hidden = true;
    video.play().catch(() => notify("Video চালু করতে Play চাপুন।"));
  }
}

$("playMedia")?.addEventListener("click", () => {
  const url = $("mediaUrl")?.value.trim();
  if (url) playMediaUrl(url);
});


/* -------------------- 19. AI CONNECTION -------------------- */

async function runAI() {
  if (!requireLogin()) return;

  const endpoint = safeURL($("aiEndpoint")?.value.trim());
  const promptText = $("aiPrompt")?.value.trim();

  if (!endpoint || !promptText) {
    setText("aiOutput", "সঠিক HTTPS AI Endpoint ও প্রশ্ন লিখুন।");
    return;
  }

  setText("aiOutput", "AI উত্তর তৈরি করছে...");

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${await state.user.getIdToken()}`
      },
      body: JSON.stringify({
        prompt: promptText,
        uid: state.user.uid,
        language: "bn"
      })
    });

    if (!response.ok) {
      throw new Error(`AI Server Error: ${response.status}`);
    }

    const data = await response.json();

    setText(
      "aiOutput",
      data.answer || data.response || "AI কোনো উত্তর দেয়নি।"
    );
  } catch (error) {
    setText(
      "aiOutput",
      "AI সার্ভারে সংযোগ করা যায়নি। Endpoint ও Backend পরীক্ষা করুন।"
    );

    console.error("AI error:", error);
  }
}

$("runAI")?.addEventListener("click", runAI);

$("aiWrite")?.addEventListener("click", async () => {
  const promptText = $("postText")?.value.trim();

  if (!promptText) {
    notify("প্রথমে পোস্টের বিষয় লিখুন।");
    return;
  }

  if ($("aiPrompt")) $("aiPrompt").value = promptText;

  showPage("ai");
});


/* -------------------- 20. NOTIFICATIONS -------------------- */

function loadNotifications() {
  if (!requireLogin()) return;

  const unsubscribe = onValue(
    query(
      ref(db, `notifications/${state.user.uid}`),
      orderByChild("createdAt"),
      limitToLast(50)
    ),
    snapshot => {
      const items = [];

      snapshot.forEach(child => {
        items.push(child.val());
      });

      items.reverse();

      setHTML(
        "notificationList",
        items.length
          ? items.map(item => `
              <div class="notification-item">
                <strong>${escapeHTML(item.title || "Notification")}</strong>
                <p>${escapeHTML(item.body || "")}</p>
                <small>${formatDate(item.createdAt)}</small>
              </div>
            `).join("")
          : "<p>এখনো কোনো Notification নেই।</p>"
      );
    }
  );

  trackListener(unsubscribe);
}


/* -------------------- 21. WEBRTC MODULE -------------------- */

async function initializeWebRTC() {
  try {
    state.rtc = await import("./webrtc.js");

    console.log("AYNA BOOK WebRTC module loaded.");
  } catch (error) {
    console.error("WebRTC module load failed:", error);
    setText("callStatus", "WebRTC ফাইল পাওয়া যায়নি।");
  }
}

async function startOutgoingCall(videoEnabled) {
  if (!requireLogin()) return;

  const otherUid = $("chatUid")?.value.trim();

  if (!otherUid || otherUid === state.user.uid) {
    notify("যার সঙ্গে কল করবেন তার UID দিন।");
    return;
  }

  if (!state.rtc?.startCall) {
    notify("WebRTC এখনো প্রস্তুত নয়।");
    return;
  }

  try {
    setText("callStatus", "কল সংযোগ তৈরি হচ্ছে...");

    const callId = await state.rtc.startCall(
      otherUid,
      videoEnabled
    );

    if (!callId) {
      throw new Error("Call ID পাওয়া যায়নি।");
    }

    setText("callStatus", "কল করা হচ্ছে...");

    const backendURL =
      window.AYNA_CONFIG?.callNotificationEndpoint || "";

    if (backendURL) {
      await sendIncomingCallPush(callId, backendURL);
    }
  } catch (error) {
    setText("callStatus", errorMessage(error));
    notify(errorMessage(error), "error");
  }
}

async function sendIncomingCallPush(callId, endpoint) {
  if (!state.user) return;

  try {
    const idToken = await state.user.getIdToken();

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`
      },
      body: JSON.stringify({ callId })
    });

    if (!response.ok) {
      throw new Error("Push notification পাঠানো যায়নি।");
    }
  } catch (error) {
    console.warn("FCM push:", error);
  }
}

$("startAudioCall")?.addEventListener("click", () => {
  startOutgoingCall(false);
});

$("startVideoCall")?.addEventListener("click", () => {
  startOutgoingCall(true);
});

$("endCall")?.addEventListener("click", async () => {
  try {
    await state.rtc?.endCall?.();
    setText("callStatus", "কল শেষ হয়েছে।");
  } catch (error) {
    notify(errorMessage(error), "error");
  }
});

$("toggleMic")?.addEventListener("click", () => {
  state.rtc?.toggleMicrophone?.();
});

$("toggleCamera")?.addEventListener("click", () => {
  state.rtc?.toggleCamera?.();
});


/* -------------------- 22. INCOMING CALL MODULE -------------------- */

async function initializeIncomingCalls() {
  if (state.incomingStarted) return;

  try {
    state.incoming = await import("./incoming-call.js");

    if (state.incoming.startIncomingCallNotifications) {
      await state.incoming.startIncomingCallNotifications();
      state.incomingStarted = true;
    }
  } catch (error) {
    console.error("Incoming call module:", error);
  }
}


/* -------------------- 23. FCM PUSH NOTIFICATIONS -------------------- */

async function initializeFCM() {
  if (!requireLogin()) return;

  try {
    state.fcm = await import("./fcm.js");

    if (!state.fcm.initializeAYNAFCM) {
      throw new Error("FCM initialization function পাওয়া যায়নি।");
    }

    await state.fcm.initializeAYNAFCM();

    state.fcmReady = true;

    setText("fcmStatus", "Notification প্রস্তুত");
    notify("Call Notification চালু হয়েছে।");
  } catch (error) {
    state.fcmReady = false;
    setText("fcmStatus", errorMessage(error));
    notify(errorMessage(error), "error");
  }
}

$("enableCallNotifications")?.addEventListener(
  "click",
  initializeFCM
);

window.addEventListener("ayna:incoming-push", event => {
  const detail = event.detail || {};

  if (detail.type === "incoming_call") {
    notify(
      `Incoming Call: ${detail.callerName || "AYNA BOOK User"}`
    );
  }
});


/* -------------------- 24. ACCESSIBILITY -------------------- */

function setupAccessibility() {
  $("fontUp")?.addEventListener("click", () => {
    state.fontSize = Math.min(160, state.fontSize + 10);
    applyFontSize();
  });

  $("fontDown")?.addEventListener("click", () => {
    state.fontSize = Math.max(80, state.fontSize - 10);
    applyFontSize();
  });

  $("themeToggle")?.addEventListener("click", () => {
    document.body.classList.toggle("light-theme");
  });

  const highContrast = $("highContrast");

  highContrast?.addEventListener("change", event => {
    state.highContrast = event.target.checked;
    document.body.classList.toggle(
      "high-contrast",
      state.highContrast
    );
  });

  $("readPage")?.addEventListener("click", readCurrentPage);
  $("stopSpeech")?.addEventListener("click", stopSpeech);
}

function applyFontSize() {
  document.documentElement.style.fontSize =
    `${state.fontSize}%`;
}

function readCurrentPage() {
  if (!("speechSynthesis" in window)) {
    notify("এই ব্রাউজারে Text-to-Speech নেই।");
    return;
  }

  stopSpeech();

  const activePage = document.querySelector(".page.active");

  const text = activePage?.innerText || "";

  if (!text.trim()) return;

  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "bn-BD";
  speech.rate = 0.9;

  speechSynthesis.speak(speech);
}

function stopSpeech() {
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
  }
}


/* -------------------- 25. VOICE COMMAND -------------------- */

function setupVoiceCommand() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  const button = $("voiceCommand");

  if (!button) return;

  if (!SpeechRecognition) {
    button.title = "Voice Recognition এই ব্রাউজারে নেই।";
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "bn-BD";
  recognition.continuous = false;
  recognition.interimResults = false;

  state.speechRecognition = recognition;

  recognition.onresult = event => {
    const command =
      event.results[0][0].transcript.toLowerCase();

    processVoiceCommand(command);
  };

  recognition.onerror = event => {
    notify("Voice Command: " + event.error);
  };

  button.addEventListener("click", () => {
    try {
      recognition.start();
      notify("আপনার নির্দেশ বলুন।");
    } catch {
      notify("Voice Recognition চালু করা যায়নি।");
    }
  });
}

function processVoiceCommand(command) {
  const commands = [
    { words: ["হোম", "ফিড", "home"], page: "feed" },
    { words: ["প্রোফাইল", "profile"], page: "profile" },
    { words: ["বন্ধু", "friends"], page: "friends" },
    { words: ["মেসেঞ্জার", "চ্যাট", "chat"], page: "chat" },
    { words: ["মিডিয়া", "মিডিয়া", "media"], page: "media" },
    { words: ["এ আই", "এআই", "ai"], page: "ai" },
    { words: ["নোটিফিকেশন", "notifications"], page: "notifications" },
    { words: ["সেটিংস", "settings"], page: "settings" }
  ];

  const found = commands.find(item =>
    item.words.some(word => command.includes(word))
  );

  if (found) {
    showPage(found.page);
    notify(`আপনি ${found.page} পেজে এসেছেন।`);
  } else {
    notify("নির্দেশটি বুঝতে পারিনি।");
  }
}


/* -------------------- 26. REALTIME CLEANUP -------------------- */

async function stopRealtimeFeatures() {
  clearListeners();

  if (state.messageListener) {
    try {
      state.messageListener();
    } catch {}
    state.messageListener = null;
  }

  state.currentChatKey = null;
  state.currentChatUid = null;
  state.messages = [];

  if (state.incoming?.stopIncomingCallNotifications) {
    try {
      state.incoming.stopIncomingCallNotifications();
    } catch {}
  }

  state.incomingStarted = false;

  if (state.fcm?.stopAYNAFCMListener) {
    try {
      state.fcm.stopAYNAFCMListener();
    } catch {}
  }

  state.fcmReady = false;
}


/* -------------------- 27. USER FEATURES -------------------- */

async function startUserFeatures() {
  await initializeWebRTC();
  await initializeIncomingCalls();

  loadMedia();

  setText("serviceStatus", "সকল উপলব্ধ সার্ভিস প্রস্তুত");
}


/* -------------------- 28. GENERAL BUTTONS -------------------- */

$("readPost")?.addEventListener("click", () => {
  const text = $("postText")?.value || "";

  if (!text.trim()) {
    notify("পড়ার মতো লেখা নেই।");
    return;
  }

  if (!("speechSynthesis" in window)) {
    notify("Text-to-Speech সমর্থিত নয়।");
    return;
  }

  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "bn-BD";
  speechSynthesis.speak(speech);
});


/* -------------------- 29. GLOBAL APP API -------------------- */

window.AYNA_BOOK = {
  auth,
  db,

  getUser: () => state.user,
  getPage: () => state.page,

  navigate: showPage,
  loadFeed,
  loadProfile,
  loadFriends,
  loadGroups,
  loadMedia,
  loadNotifications,

  publishPost,
  toggleLike,
  sendComment,
  savePost,
  sharePost,

  startChat,
  sendMessage,

  startAudioCall: () => startOutgoingCall(false),
  startVideoCall: () => startOutgoingCall(true),

  initializeFCM,

  readCurrentPage,
  stopSpeech,

  getState: () => ({
    page: state.page,
    loggedIn: !!state.user,
    fcmReady: state.fcmReady,
    groupsCount: state.groups.length
  })
};


/* -------------------- 30. APPLICATION STARTUP -------------------- */

function initializeApplication() {
  setupConnectionIndicator();
  setupNavigation();
  setupAuthButtons();
  setupAccessibility();
  setupVoiceCommand();

  onAuthStateChanged(auth, async user => {
    try {
      await handleAuthState(user);
    } catch (error) {
      console.error("Authentication state error:", error);
      notify(errorMessage(error), "error");
    }
  });

  showPage("feed");

  console.log(
    "%c AYNA BOOK ",
    "background:#071b49;color:#ffffff;font-size:20px;font-weight:bold;padding:8px;"
  );

  console.log("AYNA BOOK Application Initialized.");
}

initializeApplication();


/* =========================================================
   END OF AYNA BOOK APP.JS
========================================================= */
