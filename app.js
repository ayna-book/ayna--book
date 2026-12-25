/* =========================================================
   AYNA BOOK — COMPLETE MAIN APPLICATION
   File: app.js

   Firebase SDK: 11.6.0
   Database: Firebase Realtime Database
   Storage: NOT USED (Spark-plan friendly)

   Required companion files:
   - index.html
   - styles.css
   - traffic.js

   IMPORTANT:
   - Keep Firebase API configuration public only as intended
     for Firebase client apps, and secure data with Rules.
   - Never put private AI API keys in this file.
========================================================= */

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  get,
  set,
  push,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";


/* =========================================================
   1. FIREBASE CONFIGURATION
========================================================= */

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

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getDatabase(firebaseApp);


/* =========================================================
   2. APPLICATION STATE
========================================================= */

const APP = {
  user: null,
  currentPage: "feed",
  feedUnsubscribe: null,
  profileUnsubscribe: null,
  friendsUnsubscribe: null,
  groupsUnsubscribe: null,
  messagesUnsubscribe: null,
  notificationsUnsubscribe: null,
  connected: false,
  selectedMedia: null,
  selectedPost: null,
  speechRecognition: null,
  voiceActive: false,
  currentChatId: null,
  currentChatUid: null,
  posts: {},
  media: {},
  groups: {},
  friends: {},
  messages: {},
  notifications: {},
  pageOrder: [
    "feed",
    "profile",
    "community",
    "messenger",
    "media",
    "ai",
    "traffic",
    "settings"
  ],
  fontScale: 1
};

const $ = (id) => document.getElementById(id);

const on = (id, event, callback) => {
  const element = $(id);
  if (element) element.addEventListener(event, callback);
};

const setText = (id, value) => {
  const element = $(id);
  if (element) element.textContent = value ?? "";
};

const setHTML = (id, value) => {
  const element = $(id);
  if (element) element.innerHTML = value ?? "";
};

const show = (element, display = "") => {
  if (element) element.style.display = display;
};

const hide = (element) => {
  if (element) element.style.display = "none";
};


/* =========================================================
   3. SAFE HELPERS
========================================================= */

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function safeURL(value) {
  try {
    const url = new URL(String(value).trim());
    if (url.protocol !== "https:") return "";
    return url.href;
  } catch {
    return "";
  }
}

function currentUser() {
  return APP.user;
}

function requireLogin() {
  if (APP.user) return true;

  announce("এই সুবিধা ব্যবহার করতে আগে লগইন করুন।");
  setText("authMessage", "এই সুবিধা ব্যবহার করতে লগইন করুন।");
  $("authSection")?.scrollIntoView({ behavior: "smooth" });

  return false;
}

function announce(message) {
  const region = $("accessibilityLiveRegion");
  if (region) {
    region.textContent = "";
    window.setTimeout(() => {
      region.textContent = String(message);
    }, 30);
  }
}

function setStatus(id, message, type = "info") {
  const element = $(id);
  if (!element) return;

  element.textContent = message;
  element.dataset.status = type;
}

function formatDate(timestamp) {
  const date = typeof timestamp === "number"
    ? new Date(timestamp)
    : new Date();

  return new Intl.DateTimeFormat("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function getInitial(name = "") {
  return String(name).trim().charAt(0).toUpperCase() || "U";
}

function makeChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

function setButtonBusy(button, busy, busyText = "অপেক্ষা করুন...") {
  if (!button) return;

  if (busy) {
    button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.textContent = busyText;
  } else {
    button.disabled = false;
    if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
      delete button.dataset.originalText;
    }
  }
}

function firebaseErrorMessage(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use": "এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা দিন।",
    "auth/weak-password": "পাসওয়ার্ড আরও শক্তিশালী করুন।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড সঠিক নয়।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।",
    "PERMISSION_DENIED": "Firebase Rules এই কাজের অনুমতি দেয়নি।"
  };

  return messages[code] ||
    error?.message ||
    "দুঃখিত, কাজটি সম্পন্ন করা যায়নি।";
}


/* =========================================================
   4. FIREBASE CONNECTION INDICATOR
========================================================= */

function setupConnectionIndicator() {
  const connectionRef = ref(db, ".info/connected");

  onValue(connectionRef, (snapshot) => {
    APP.connected = snapshot.val() === true;

    const led = $("firebaseLed");
    const drawerStatus = $("drawerConnection");
    const connectionStatus = $("connectionStatus");

    if (led) {
      led.classList.toggle("connected", APP.connected);
      led.classList.toggle("disconnected", !APP.connected);
      led.setAttribute(
        "aria-label",
        APP.connected ? "Firebase connected" : "Firebase disconnected"
      );
      led.title = APP.connected
        ? "Firebase সংযুক্ত"
        : "Firebase সংযোগ বিচ্ছিন্ন";
    }

    if (drawerStatus) {
      drawerStatus.textContent = APP.connected
        ? "● সংযুক্ত"
        : "● সংযোগ নেই";
    }

    if (connectionStatus) {
      connectionStatus.textContent = APP.connected
        ? "Firebase সংযোগ সক্রিয়।"
        : "ইন্টারনেট অথবা Firebase সংযোগ পরীক্ষা করুন।";
    }

    setText(
      "serviceStatus",
      APP.connected
        ? "Firebase Realtime Database সংযুক্ত।"
        : "Firebase সংযোগ পাওয়া যাচ্ছে না।"
    );
  }, (error) => {
    console.error("Connection listener:", error);
    setStatus("serviceStatus", "সংযোগ পরীক্ষা করা যায়নি।", "error");
  });

  // পাঁচ সেকেন্ড অন্তর LED-এর দৃশ্যমান blink
  window.setInterval(() => {
    const led = $("firebaseLed");
    if (led && APP.connected) {
      led.classList.toggle("blink");
    }
  }, 5000);
}


/* =========================================================
   5. PAGE NAVIGATION
========================================================= */

function openPage(pageId) {
  if (!APP.pageOrder.includes(pageId)) return;

  APP.currentPage = pageId;

  document.querySelectorAll(".page").forEach((page) => {
    const active = page.id === pageId;
    page.classList.toggle("active", active);
    page.setAttribute("aria-hidden", String(!active));
  });

  document.querySelectorAll("[data-page]").forEach((button) => {
    const active = button.dataset.page === pageId;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });

  closeDrawer();

  announce(
    document.querySelector(`#${pageId} .page-heading h1`)?.textContent ||
    pageId
  );

  window.scrollTo({ top: 0, behavior: "smooth" });

  if (pageId === "messenger" && APP.currentChatUid) {
    loadChat(APP.currentChatUid);
  }
}

function setupNavigation() {
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.addEventListener("click", () => {
      openPage(button.dataset.page);
    });
  });

  const menuBtn = $("menuBtn");
  const closeMenu = $("closeMenu");
  const drawerBack = $("drawerBack");

  menuBtn?.addEventListener("click", openDrawer);
  closeMenu?.addEventListener("click", closeDrawer);
  drawerBack?.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeDrawer();
  });
}

function openDrawer() {
  $("drawer")?.classList.add("open");
  $("drawerBack")?.classList.add("visible");
  $("menuBtn")?.setAttribute("aria-expanded", "true");
  $("closeMenu")?.focus();
}

function closeDrawer() {
  $("drawer")?.classList.remove("open");
  $("drawerBack")?.classList.remove("visible");
  $("menuBtn")?.setAttribute("aria-expanded", "false");
}


/* =========================================================
   6. SWIPE NAVIGATION
   Vertical scrolling remains available.
   Horizontal swipe changes pages.
========================================================= */

function setupSwipeNavigation() {
  let startX = 0;
  let startY = 0;
  let startTime = 0;

  document.addEventListener("touchstart", (event) => {
    if (event.touches.length !== 1) return;

    const target = event.target;
    if (target.closest("input, textarea, select, video, audio, button")) {
      return;
    }

    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
    startTime = Date.now();
  }, { passive: true });

  document.addEventListener("touchend", (event) => {
    if (!startTime || !event.changedTouches.length) return;

    const endX = event.changedTouches[0].clientX;
    const endY = event.changedTouches[0].clientY;

    const dx = endX - startX;
    const dy = endY - startY;
    const elapsed = Date.now() - startTime;

    startTime = 0;

    if (elapsed > 700 || Math.abs(dx) < 85) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.25) return;

    const currentIndex = APP.pageOrder.indexOf(APP.currentPage);
    if (currentIndex < 0) return;

    const nextIndex = dx < 0
      ? Math.min(currentIndex + 1, APP.pageOrder.length - 1)
      : Math.max(currentIndex - 1, 0);

    if (nextIndex !== currentIndex) {
      openPage(APP.pageOrder[nextIndex]);
    }
  }, { passive: true });
}


/* =========================================================
   7. AUTHENTICATION
========================================================= */

async function registerAccount() {
  const name = $("authNameInput")?.value.trim() || "";
  const email = $("authEmail")?.value.trim() || "";
  const password = $("authPassword")?.value || "";

  if (!name || !email || !password) {
    setStatus("authMessage", "নাম, ইমেইল ও পাসওয়ার্ড পূরণ করুন।", "error");
    return;
  }

  if (password.length < 6) {
    setStatus("authMessage", "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "error");
    return;
  }

  const button = $("registerBtn");
  setButtonBusy(button, true);

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(credential.user, {
      displayName: name
    });

    await set(ref(db, `users/${credential.user.uid}`), {
      uid: credential.user.uid,
      name,
      email,
      bio: "",
      photoURL: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    setStatus("authMessage", "অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।", "success");
    announce("অ্যাকাউন্ট তৈরি হয়েছে।");
  } catch (error) {
    console.error("Registration error:", error);
    setStatus("authMessage", firebaseErrorMessage(error), "error");
  } finally {
    setButtonBusy(button, false);
  }
}

async function loginAccount() {
  const email = $("authEmail")?.value.trim() || "";
  const password = $("authPassword")?.value || "";

  if (!email || !password) {
    setStatus("authMessage", "ইমেইল ও পাসওয়ার্ড লিখুন।", "error");
    return;
  }

  const button = $("loginBtn");
  setButtonBusy(button, true);

  try {
    await signInWithEmailAndPassword(auth, email, password);
    setStatus("authMessage", "লগইন সফল হয়েছে।", "success");
    announce("লগইন সফল হয়েছে।");
  } catch (error) {
    console.error("Login error:", error);
    setStatus("authMessage", firebaseErrorMessage(error), "error");
  } finally {
    setButtonBusy(button, false);
  }
}

async function resetPassword() {
  const email = $("authEmail")?.value.trim() || "";

  if (!email) {
    setStatus("authMessage", "প্রথমে ইমেইল লিখুন।", "error");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    setStatus(
      "authMessage",
      "পাসওয়ার্ড রিসেটের নির্দেশনা ইমেইলে পাঠানো হয়েছে।",
      "success"
    );
  } catch (error) {
    setStatus("authMessage", firebaseErrorMessage(error), "error");
  }
}

async function logoutAccount() {
  try {
    await signOut(auth);
    announce("আপনি লগআউট করেছেন।");
  } catch (error) {
    console.error("Logout error:", error);
    alert(firebaseErrorMessage(error));
  }
}

function setupAuthentication() {
  on("registerBtn", "click", registerAccount);
  on("loginBtn", "click", loginAccount);
  on("resetBtn", "click", resetPassword);
  on("logoutBtn", "click", logoutAccount);

  onAuthStateChanged(auth, async (user) => {
    APP.user = user || null;

    const authSection = $("authSection");
    const mainContent = $("mainContent");
    const bottomNav = document.querySelector(".bottom-nav");
    const header = document.querySelector(".top-header");

    if (user) {
      show(authSection, "none");
      show(mainContent, "block");
      show(bottomNav, "flex");
      show(header, "flex");

      setText("authName", user.displayName || user.email || "ব্যবহারকারী");
      setStatus("authStatus", "আপনি লগইন করেছেন।", "success");

      await loadProfile();
      startAuthenticatedListeners();
      loadFeed();
      loadMedia();
      loadFriends();
      loadGroups();
      loadNotifications();

      announce("স্বাগতম " + (user.displayName || "ব্যবহারকারী"));
    } else {
      show(authSection, "block");
      show(mainContent, "none");
      show(bottomNav, "none");
      show(header, "flex");

      stopAuthenticatedListeners();

      setText("authName", "অতিথি ব্যবহারকারী");
      setStatus("authStatus", "লগইন করলে অ্যাপের ফিচার ব্যবহার করতে পারবেন।");

      APP.posts = {};
      APP.media = {};
      APP.groups = {};
      APP.friends = {};
      APP.messages = {};
      APP.notifications = {};
    }
  });
}


/* =========================================================
   8. REALTIME LISTENER CLEANUP
========================================================= */

function stopListener(name) {
  if (typeof APP[name] === "function") {
    APP[name]();
    APP[name] = null;
  }
}

function stopAuthenticatedListeners() {
  [
    "feedUnsubscribe",
    "profileUnsubscribe",
    "friendsUnsubscribe",
    "groupsUnsubscribe",
    "messagesUnsubscribe",
    "notificationsUnsubscribe"
  ].forEach(stopListener);
}

function startAuthenticatedListeners() {
  // Data-specific listeners are started by their own functions.
}


/* =========================================================
   9. NEWS FEED
========================================================= */

function loadFeed() {
  if (!requireLogin()) return;

  stopListener("feedUnsubscribe");

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(60)
  );

  APP.feedUnsubscribe = onValue(postsQuery, (snapshot) => {
    APP.posts = snapshot.val() || {};
    renderFeed();
  }, (error) => {
    console.error("Feed error:", error);
    setHTML(
      "feedList",
      `<p class="empty-state">ফিড লোড করা যায়নি: ${escapeHTML(error.message)}</p>`
    );
  });
}

function renderFeed() {
  const container = $("feedList");
  if (!container) return;

  const posts = Object.entries(APP.posts || {})
    .map(([id, post]) => ({ id, ...post }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  if (!posts.length) {
    container.innerHTML = `<div class="empty-state"><p>এখনো কোনো পোস্ট নেই।</p></div>`;
    return;
  }

  container.innerHTML = posts.map(renderPost).join("");
}

function renderPost(post) {
  const uid = APP.user?.uid || "";
  const liked = post.likes?.[uid] === true;
  const likeCount = Object.values(post.likes || {})
    .filter((value) => value === true).length;

  const commentCount = Object.keys(post.comments || {}).length;
  const owner = post.uid === uid;

  const imageURL = safeURL(post.imageURL || "");
  const videoURL = safeURL(post.videoURL || "");

  let mediaHTML = "";

  if (imageURL) {
    mediaHTML += `
      <div class="post-image-wrap">
        <img
          src="${escapeHTML(imageURL)}"
          alt="পোস্টের ছবি"
          loading="lazy"
          referrerpolicy="no-referrer"
        >
      </div>
    `;
  }

  if (videoURL) {
    mediaHTML += `
      <video
        class="post-video"
        controls
        playsinline
        preload="metadata"
        src="${escapeHTML(videoURL)}"
      ></video>
    `;
  }

  const commentsHTML = Object.entries(post.comments || {})
    .slice(-3)
    .map(([commentId, comment]) => `
      <div class="post-comment" data-comment-id="${escapeHTML(commentId)}">
        <strong>${escapeHTML(comment.name || "ব্যবহারকারী")}</strong>
        <p>${escapeHTML(comment.text || "")}</p>
      </div>
    `).join("");

  return `
    <article class="post-card" data-post-id="${escapeHTML(post.id)}">

      <div class="post-header">

        <div class="post-author">
          <div class="post-avatar">
            ${escapeHTML(getInitial(post.name || "U"))}
          </div>

          <div>
            <strong>${escapeHTML(post.name || "AYNA BOOK User")}</strong>
            <small>${escapeHTML(formatDate(post.createdAt))}</small>
          </div>
        </div>

        <div class="post-menu-wrapper">

          <button
            type="button"
            class="post-menu-trigger"
            aria-label="পোস্টের অপশন"
            aria-haspopup="true"
            aria-expanded="false"
          >⋮</button>

          <div class="post-menu-panel" hidden>
            ${owner ? `<button type="button" data-action="edit">✏️ সম্পাদনা</button>` : ""}
            <button type="button" data-action="copy">📋 কপি</button>
            <button type="button" data-action="save">🔖 সংরক্ষণ</button>
            ${owner ? `<button type="button" data-action="correction">🪄 AI সংশোধন</button>` : ""}
            ${owner ? `<button type="button" data-action="delete">🗑️ মুছে ফেলুন</button>` : ""}
            <button type="button" data-action="report">🚩 রিপোর্ট</button>
          </div>

        </div>

      </div>

      <div class="post-body">
        <p class="post-text">${escapeHTML(post.text || "")}</p>
        ${mediaHTML}
      </div>

      <div class="post-statistics">
        <span>👍 ${likeCount} লাইক</span>
        <span>💬 ${commentCount} মন্তব্য</span>
      </div>

      <div class="post-actions">

        <button
          type="button"
          class="post-action-btn ${liked ? "liked" : ""}"
          data-action="like"
          aria-label="${liked ? "লাইক সরান" : "লাইক দিন"}"
        >
          ${liked ? "❤️" : "👍"} লাইক
        </button>

        <button
          type="button"
          class="post-action-btn"
          data-action="comment"
          aria-label="মন্তব্য করুন"
        >
          💬 মন্তব্য
        </button>

        <button
          type="button"
          class="post-action-btn"
          data-action="share"
          aria-label="পোস্ট শেয়ার করুন"
        >
          ↗ শেয়ার
        </button>

      </div>

      <div class="post-comments">
        ${commentsHTML}

        <button type="button" data-action="all-comments">
          সব মন্তব্য দেখুন
        </button>
      </div>

    </article>
  `;
}

async function createPost() {
  if (!requireLogin()) return;

  const text = $("postText")?.value.trim() || "";
  const imageURL = safeURL($("postImage")?.value || "");
  const videoURL = safeURL($("postVideo")?.value || "");

  if (!text && !imageURL && !videoURL) {
    setStatus("postStatus", "লেখা, ছবি বা ভিডিওর HTTPS লিংক দিন।", "error");
    return;
  }

  if ($("postImage")?.value.trim() && !imageURL) {
    setStatus("postStatus", "ছবির লিংকটি বৈধ HTTPS URL নয়।", "error");
    return;
  }

  if ($("postVideo")?.value.trim() && !videoURL) {
    setStatus("postStatus", "ভিডিওর লিংকটি বৈধ HTTPS URL নয়।", "error");
    return;
  }

  const button = $("publishPost");
  setButtonBusy(button, true, "প্রকাশ হচ্ছে...");

  try {
    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      uid: APP.user.uid,
      name: APP.user.displayName || APP.user.email || "ব্যবহারকারী",
      text,
      imageURL,
      videoURL,
      createdAt: Date.now(),
      likes: {}
    });

    $("postText").value = "";
    $("postImage").value = "";
    $("postVideo").value = "";

    setStatus("postStatus", "পোস্ট প্রকাশ হয়েছে।", "success");
    announce("আপনার পোস্ট প্রকাশ হয়েছে।");
  } catch (error) {
    console.error("Create post:", error);
    setStatus("postStatus", firebaseErrorMessage(error), "error");
  } finally {
    setButtonBusy(button, false);
  }
}

async function toggleLike(postId) {
  if (!requireLogin()) return;

  const likeRef = ref(db, `posts/${postId}/likes/${APP.user.uid}`);
  const currentlyLiked = APP.posts?.[postId]?.likes?.[APP.user.uid] === true;

  try {
    await set(likeRef, currentlyLiked ? null : true);
  } catch (error) {
    console.error("Like error:", error);
    announce(firebaseErrorMessage(error));
  }
}

async function addComment(postId) {
  if (!requireLogin()) return;

  const text = window.prompt("আপনার মন্তব্য লিখুন:");
  if (!text || !text.trim()) return;

  try {
    const commentRef = push(ref(db, `posts/${postId}/comments`));

    await set(commentRef, {
      uid: APP.user.uid,
      name: APP.user.displayName || APP.user.email || "ব্যবহারকারী",
      text: text.trim(),
      createdAt: Date.now()
    });

    announce("মন্তব্য প্রকাশ হয়েছে।");
  } catch (error) {
    console.error("Comment error:", error);
    alert(firebaseErrorMessage(error));
  }
}

async function deletePost(postId) {
  if (!requireLogin()) return;

  const post = APP.posts[postId];

  if (!post || post.uid !== APP.user.uid) {
    announce("শুধু নিজের পোস্ট মুছতে পারবেন।");
    return;
  }

  if (!window.confirm("আপনি কি এই পোস্টটি মুছে ফেলতে চান?")) return;

  try {
    await remove(ref(db, `posts/${postId}`));
    announce("পোস্ট মুছে ফেলা হয়েছে।");
  } catch (error) {
    console.error("Delete post:", error);
    alert(firebaseErrorMessage(error));
  }
}

async function editPost(postId) {
  if (!requireLogin()) return;

  const post = APP.posts[postId];
  if (!post || post.uid !== APP.user.uid) return;

  const updatedText = window.prompt("পোস্ট সম্পাদনা করুন:", post.text || "");
  if (updatedText === null) return;

  try {
    await update(ref(db, `posts/${postId}`), {
      text: updatedText.trim(),
      updatedAt: Date.now()
    });

    announce("পোস্ট সম্পাদনা হয়েছে।");
  } catch (error) {
    console.error("Edit post:", error);
    alert(firebaseErrorMessage(error));
  }
}

async function savePost(postId) {
  if (!requireLogin()) return;

  try {
    await set(ref(db, `savedPosts/${APP.user.uid}/${postId}`), {
      postId,
      savedAt: Date.now()
    });

    announce("পোস্ট সংরক্ষণ করা হয়েছে।");
  } catch (error) {
    console.error("Save post:", error);
    announce(firebaseErrorMessage(error));
  }
}

async function copyPost(postId) {
  const post = APP.posts[postId];
  if (!post) return;

  const content = post.text || "";

  try {
    await navigator.clipboard.writeText(content);
    announce("পোস্টের লেখা কপি হয়েছে।");
  } catch {
    window.prompt("লেখাটি কপি করুন:", content);
  }
}

async function sharePost(postId) {
  const post = APP.posts[postId];
  if (!post) return;

  const shareData = {
    title: "AYNA BOOK",
    text: post.text || "AYNA BOOK পোস্ট"
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else {
      await navigator.clipboard.writeText(shareData.text);
      announce("পোস্টের লেখা কপি হয়েছে।");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      announce("শেয়ার করা যায়নি।");
    }
  }
}

async function reportPost(postId) {
  if (!requireLogin()) return;

  const reason = window.prompt("রিপোর্টের কারণ লিখুন:");
  if (!reason?.trim()) return;

  try {
    const reportRef = push(ref(db, "reports"));

    await set(reportRef, {
      postId,
      reporterUid: APP.user.uid,
      reason: reason.trim(),
      createdAt: Date.now()
    });

    announce("রিপোর্ট জমা হয়েছে।");
  } catch (error) {
    console.error("Report error:", error);
    alert(firebaseErrorMessage(error));
  }
}

function handlePostAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const postCard = button.closest("[data-post-id]");
  if (!postCard) return;

  const postId = postCard.dataset.postId;
  const action = button.dataset.action;

  if (action === "like") toggleLike(postId);
  if (action === "comment") addComment(postId);
  if (action === "share") sharePost(postId);
  if (action === "delete") deletePost(postId);
  if (action === "edit") editPost(postId);
  if (action === "copy") copyPost(postId);
  if (action === "save") savePost(postId);
  if (action === "report") reportPost(postId);

  if (action === "correction") {
    correctPostWithAI(postId);
  }

  if (action === "all-comments") {
    const comments = APP.posts[postId]?.comments || {};
    const list = Object.values(comments)
      .map((comment) => `${comment.name || "ব্যবহারকারী"}: ${comment.text}`)
      .join("\n");

    window.alert(list || "এখনো কোনো মন্তব্য নেই।");
  }
}

function setupFeed() {
  on("publishPost", "click", createPost);

  on("clearPost", "click", () => {
    if ($("postText")) $("postText").value = "";
    if ($("postImage")) $("postImage").value = "";
    if ($("postVideo")) $("postVideo").value = "";
    setStatus("postStatus", "লেখা মুছে ফেলা হয়েছে।");
  });

  on("refreshFeed", "click", loadFeed);
  on("feedList", "click", handlePostAction);

  // Post three-dot menus
  on("feedList", "click", (event) => {
    const trigger = event.target.closest(".post-menu-trigger");
    if (!trigger) return;

    const wrapper = trigger.closest(".post-menu-wrapper");
    const panel = wrapper?.querySelector(".post-menu-panel");
    if (!panel) return;

    const willOpen = panel.hidden;

    document.querySelectorAll(".post-menu-panel").forEach((menu) => {
      menu.hidden = true;
    });

    document.querySelectorAll(".post-menu-trigger").forEach((item) => {
      item.setAttribute("aria-expanded", "false");
    });

    panel.hidden = !willOpen;
    trigger.setAttribute("aria-expanded", String(willOpen));
  });

  on("aiWrite", "click", async () => {
    const text = $("postText")?.value || "";
    if (!text.trim()) {
      announce("প্রথমে পোস্টের বিষয় লিখুন।");
      return;
    }

    const result = await callAI({
      task: "improve_writing",
      prompt: text
    });

    if (result) $("postText").value = result;
  });

  on("readPost", "click", () => {
    const text = $("feedList")?.innerText || "";
    speak(text || "এখনো কোনো পোস্ট নেই।");
  });
}


/* =========================================================
   10. AI POST CORRECTION
========================================================= */

async function correctPostWithAI(postId) {
  const post = APP.posts[postId];
  if (!post || post.uid !== APP.user.uid) return;

  const corrected = await callAI({
    task: "correct_writing",
    prompt: post.text || ""
  });

  if (!corrected) return;

  if (!window.confirm("AI সংশোধিত লেখা পোস্টে বসাবেন?")) return;

  try {
    await update(ref(db, `posts/${postId}`), {
      text: corrected,
      updatedAt: Date.now()
    });

    announce("AI সংশোধিত লেখা সংরক্ষণ হয়েছে।");
  } catch (error) {
    alert(firebaseErrorMessage(error));
  }
}


/* =========================================================
   11. PROFILE
========================================================= */

async function loadProfile() {
  if (!APP.user) return;

  try {
    const snapshot = await get(ref(db, `users/${APP.user.uid}`));
    const profile = snapshot.val() || {};

    const name = profile.name || APP.user.displayName || "";
    const bio = profile.bio || "";
    const photoURL = safeURL(profile.photoURL || "");

    if ($("profileName")) $("profileName").value = name;
    if ($("profileBio")) $("profileBio").value = bio;
    if ($("profilePhoto")) $("profilePhoto").value = photoURL;

    setText("profileDisplayName", name || "ব্যবহারকারী");
    setText("profileDisplayBio", bio || "আপনার পরিচিতি এখানে দেখা যাবে।");

    const avatar = $("profileAvatar");

    if (avatar) {
      if (photoURL) {
        avatar.innerHTML = `<img src="${escapeHTML(photoURL)}" alt="প্রোফাইল ছবি">`;
      } else {
        avatar.textContent = getInitial(name);
      }
    }
  } catch (error) {
    console.error("Load profile:", error);
    setStatus("profileStatus", firebaseErrorMessage(error), "error");
  }
}

async function saveProfile() {
  if (!requireLogin()) return;

  const name = $("profileName")?.value.trim() || "";
  const bio = $("profileBio")?.value.trim() || "";
  const photoInput = $("profilePhoto")?.value.trim() || "";
  const photoURL = photoInput ? safeURL(photoInput) : "";

  if (!name) {
    setStatus("profileStatus", "নাম লিখুন।", "error");
    return;
  }

  if (photoInput && !photoURL) {
    setStatus("profileStatus", "ছবির লিংকটি বৈধ HTTPS URL নয়।", "error");
    return;
  }

  try {
    await update(ref(db, `users/${APP.user.uid}`), {
      name,
      bio,
      photoURL,
      email: APP.user.email || "",
      uid: APP.user.uid,
      updatedAt: Date.now()
    });

    await updateProfile(APP.user, { displayName: name });

    setText("authName", name);
    setText("profileDisplayName", name);
    setText("profileDisplayBio", bio || "আপনার পরিচিতি এখানে দেখা যাবে।");

    const avatar = $("profileAvatar");
    if (avatar) {
      if (photoURL) {
        avatar.innerHTML = `<img src="${escapeHTML(photoURL)}" alt="প্রোফাইল ছবি">`;
      } else {
        avatar.textContent = getInitial(name);
      }
    }

    setStatus("profileStatus", "প্রোফাইল সংরক্ষণ হয়েছে।", "success");
    announce("প্রোফাইল আপডেট হয়েছে।");
  } catch (error) {
    console.error("Save profile:", error);
    setStatus("profileStatus", firebaseErrorMessage(error), "error");
  }
}

function setupProfile() {
  on("saveProfile", "click", saveProfile);
}


/* =========================================================
   12. FRIEND REQUESTS
========================================================= */

async function addFriend() {
  if (!requireLogin()) return;

  const email = $("friendEmail")?.value.trim().toLowerCase() || "";

  if (!email || !email.includes("@")) {
    announce("সঠিক ইমেইল লিখুন।");
    return;
  }

  if (email === APP.user.email?.toLowerCase()) {
    announce("নিজেকেই বন্ধু অনুরোধ পাঠানো যাবে না।");
    return;
  }

  try {
    const requestRef = push(
      ref(db, `friendRequests/${APP.user.uid}`)
    );

    await set(requestRef, {
      fromUid: APP.user.uid,
      fromEmail: APP.user.email || "",
      fromName: APP.user.displayName || "",
      toEmail: email,
      status: "pending",
      createdAt: Date.now()
    });

    $("friendEmail").value = "";
    announce("বন্ধু অনুরোধ জমা হয়েছে।");
  } catch (error) {
    console.error("Friend request:", error);
    announce(firebaseErrorMessage(error));
  }
}

function loadFriends() {
  if (!APP.user) return;

  stopListener("friendsUnsubscribe");

  const friendsRef = ref(db, `friends/${APP.user.uid}`);

  APP.friendsUnsubscribe = onValue(friendsRef, (snapshot) => {
    APP.friends = snapshot.val() || {};
    renderFriends();
  }, (error) => {
    console.error("Friends listener:", error);
    setHTML(
      "friendsList",
      `<p class="empty-state">${escapeHTML(firebaseErrorMessage(error))}</p>`
    );
  });
}

function renderFriends() {
  const container = $("friendsList");
  if (!container) return;

  const entries = Object.entries(APP.friends || {});

  if (!entries.length) {
    container.innerHTML =
      `<p class="empty-state">এখনো কোনো বন্ধু যুক্ত হয়নি।</p>`;
    return;
  }

  container.innerHTML = entries.map(([uid, friend]) => `
    <div class="list-item">
      <strong>${escapeHTML(friend.name || friend.email || uid)}</strong>
      <button type="button" data-chat-uid="${escapeHTML(uid)}">
        মেসেজ
      </button>
    </div>
  `).join("");
}

function setupFriends() {
  on("addFriend", "click", addFriend);

  on("friendsList", "click", (event) => {
    const button = event.target.closest("[data-chat-uid]");
    if (!button) return;

    const uid = button.dataset.chatUid;
    if ($("chatUid")) $("chatUid").value = uid;

    openPage("messenger");
    loadChat(uid);
  });
}


/* =========================================================
   13. GROUPS
========================================================= */

async function createGroup() {
  if (!requireLogin()) return;

  const name = $("groupName")?.value.trim() || "";

  if (!name) {
    announce("গ্রুপের নাম লিখুন।");
    return;
  }

  try {
    const groupRef = push(ref(db, "groups"));

    await set(groupRef, {
      name,
      ownerUid: APP.user.uid,
      ownerName: APP.user.displayName || "",
      createdAt: Date.now(),
      members: {
        [APP.user.uid]: true
      }
    });

    $("groupName").value = "";
    announce("গ্রুপ তৈরি হয়েছে।");
  } catch (error) {
    console.error("Create group:", error);
    announce(firebaseErrorMessage(error));
  }
}

function loadGroups() {
  if (!APP.user) return;

  stopListener("groupsUnsubscribe");

  APP.groupsUnsubscribe = onValue(ref(db, "groups"), (snapshot) => {
    const allGroups = snapshot.val() || {};

    APP.groups = Object.fromEntries(
      Object.entries(allGroups).filter(([, group]) =>
        group.ownerUid === APP.user.uid ||
        group.members?.[APP.user.uid] === true
      )
    );

    renderGroups();
  }, (error) => {
    console.error("Groups listener:", error);
    setHTML(
      "groupsList",
      `<p class="empty-state">${escapeHTML(firebaseErrorMessage(error))}</p>`
    );
  });
}

function renderGroups() {
  const container = $("groupsList");
  if (!container) return;

  const entries = Object.entries(APP.groups || {});

  if (!entries.length) {
    container.innerHTML =
      `<p class="empty-state">আপনার কোনো গ্রুপ নেই।</p>`;
    return;
  }

  container.innerHTML = entries.map(([id, group]) => `
    <div class="list-item">
      <strong>${escapeHTML(group.name || "নামহীন গ্রুপ")}</strong>
      <small>গ্রুপ ID: ${escapeHTML(id)}</small>
    </div>
  `).join("");
}

function setupGroups() {
  on("createGroup", "click", createGroup);
}


/* =========================================================
   14. MESSENGER
========================================================= */

function loadChat(otherUid) {
  if (!requireLogin()) return;

  const uid = String(otherUid || "").trim();

  if (!uid || uid === APP.user.uid) {
    setHTML(
      "messagesList",
      `<p class="empty-state">অন্য ব্যবহারকারীর সঠিক User ID দিন।</p>`
    );
    return;
  }

  stopListener("messagesUnsubscribe");

  const chatId = makeChatId(APP.user.uid, uid);

  APP.currentChatId = chatId;
  APP.currentChatUid = uid;

  const messagesRef = query(
    ref(db, `chats/${chatId}/messages`),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  APP.messagesUnsubscribe = onValue(messagesRef, (snapshot) => {
    APP.messages = snapshot.val() || {};
    renderMessages();
  }, (error) => {
    console.error("Chat read:", error);

    setHTML(
      "messagesList",
      `<p class="empty-state">
        বার্তা লোড করা যায়নি। Firebase Rules-এ এই চ্যাটের সদস্যপদ
        অনুমোদিত কি না পরীক্ষা করুন।
      </p>`
    );
  });
}

function renderMessages() {
  const container = $("messagesList");
  if (!container) return;

  const messages = Object.entries(APP.messages || {})
    .map(([id, message]) => ({ id, ...message }))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

  if (!messages.length) {
    container.innerHTML =
      `<p class="empty-state">এই কথোপকথনে এখনো কোনো বার্তা নেই।</p>`;
    return;
  }

  container.innerHTML = messages.map((message) => {
    const own = message.senderUid === APP.user?.uid;

    return `
      <div class="message-bubble ${own ? "own-message" : "other-message"}">
        <p>${escapeHTML(message.text || "")}</p>
        <small>${escapeHTML(formatDate(message.createdAt))}</small>
      </div>
    `;
  }).join("");

  container.scrollTop = container.scrollHeight;
}

async function sendMessage() {
  if (!requireLogin()) return;

  const otherUid = $("chatUid")?.value.trim() || "";
  const text = $("messageText")?.value.trim() || "";

  if (!otherUid) {
    announce("প্রথমে বন্ধুর User ID লিখুন।");
    return;
  }

  if (!text) {
    announce("বার্তা লিখুন।");
    return;
  }

  if (otherUid === APP.user.uid) {
    announce("নিজেকে বার্তা পাঠানো যাবে না।");
    return;
  }

  const chatId = makeChatId(APP.user.uid, otherUid);

  try {
    const messageRef = push(ref(db, `chats/${chatId}/messages`));

    await set(messageRef, {
      senderUid: APP.user.uid,
      senderName: APP.user.displayName || APP.user.email || "",
      text,
      createdAt: Date.now()
    });

    $("messageText").value = "";
    announce("বার্তা পাঠানো হয়েছে।");
  } catch (error) {
    console.error("Send message:", error);

    announce(
      "বার্তা পাঠানো যায়নি। চ্যাটের সদস্যপদ ও Firebase Rules পরীক্ষা করুন।"
    );
  }
}

function setupMessenger() {
  on("chatUid", "change", () => {
    const uid = $("chatUid")?.value.trim();
    if (uid && APP.user) loadChat(uid);
  });

  on("sendMessage", "click", sendMessage);

  on("messageText", "keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  on("voiceMessage", "click", () => {
    startSpeechToText((text) => {
      if ($("messageText")) $("messageText").value += text;
    });
  });

  on("audioCallBtn", "click", () => {
    announce("অডিও কল চালু করতে WebRTC signaling ও TURN সার্ভার সংযুক্ত করতে হবে।");
  });

  on("videoCallBtn", "click", () => {
    announce("ভিডিও কল চালু করতে WebRTC signaling ও TURN সার্ভার সংযুক্ত করতে হবে।");
  });

  on("endCallBtn", "click", () => {
    announce("এখন কোনো সক্রিয় কল সংযুক্ত নেই।");
  });
}


/* =========================================================
   15. MEDIA LIBRARY
========================================================= */

async function publishMedia() {
  if (!requireLogin()) return;

  const title = $("mediaTitle")?.value.trim() || "";
  const rawURL = $("mediaUrl")?.value.trim() || "";
  const url = safeURL(rawURL);

  if (!title || !rawURL) {
    announce("মিডিয়ার নাম ও HTTPS লিংক দিন।");
    return;
  }

  if (!url) {
    announce("মিডিয়া লিংকটি বৈধ HTTPS URL নয়।");
    return;
  }

  try {
    const mediaRef = push(ref(db, "media"));

    await set(mediaRef, {
      title,
      url,
      uid: APP.user.uid,
      ownerName: APP.user.displayName || "",
      createdAt: Date.now()
    });

    $("mediaTitle").value = "";
    $("mediaUrl").value = "";

    announce("মিডিয়া প্রকাশ হয়েছে।");
  } catch (error) {
    console.error("Publish media:", error);
    announce(firebaseErrorMessage(error));
  }
}

function loadMedia() {
  if (!APP.user) return;

  onValue(query(
    ref(db, "media"),
    orderByChild("createdAt"),
    limitToLast(100)
  ), (snapshot) => {
    APP.media = snapshot.val() || {};
    renderMedia();
  }, (error) => {
    console.error("Media listener:", error);
    setHTML(
      "mediaList",
      `<p class="empty-state">${escapeHTML(firebaseErrorMessage(error))}</p>`
    );
  });
}

function renderMedia() {
  const container = $("mediaList");
  if (!container) return;

  const entries = Object.entries(APP.media || {})
    .sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));

  if (!entries.length) {
    container.innerHTML =
      `<p class="empty-state">এখনো কোনো মিডিয়া প্রকাশ হয়নি।</p>`;
    return;
  }

  container.innerHTML = entries.map(([id, item]) => `
    <div class="list-item">
      <div>
        <strong>${escapeHTML(item.title || "মিডিয়া")}</strong>
        <small>${escapeHTML(item.ownerName || "")}</small>
      </div>

      <button type="button" data-play-media="${escapeHTML(id)}">
        নির্বাচন
      </button>
    </div>
  `).join("");
}

function playSelectedMedia() {
  if (!APP.selectedMedia) {
    announce("প্রথমে মিডিয়া তালিকা থেকে একটি মিডিয়া নির্বাচন করুন।");
    return;
  }

  const url = safeURL(APP.selectedMedia.url);
  if (!url) {
    announce("মিডিয়া লিংকটি সঠিক নয়।");
    return;
  }

  const isAudio = /\.(mp3|wav|ogg|m4a|aac)(\?.*)?$/i.test(url);
  const isVideo = /\.(mp4|webm|ogv|mov|m4v)(\?.*)?$/i.test(url);

  const audio = $("audioPlayer");
  const video = $("videoPlayer");

  if (isAudio && audio) {
    video?.pause();
    if (video) video.removeAttribute("src");

    audio.src = url;
    audio.load();
    audio.play().catch(() => announce("অডিও চালাতে প্লে বাটন চাপুন।"));
    return;
  }

  if ((isVideo || !isAudio) && video) {
    audio?.pause();
    if (audio) audio.removeAttribute("src");

    video.src = url;
    video.load();
    video.play().catch(() => announce("ভিডিও চালাতে প্লে বাটন চাপুন।"));
  }
}

function setupMedia() {
  on("publishMedia", "click", publishMedia);
  on("playMedia", "click", playSelectedMedia);

  on("mediaList", "click", (event) => {
    const button = event.target.closest("[data-play-media]");
    if (!button) return;

    const item = APP.media[button.dataset.playMedia];
    if (!item) return;

    APP.selectedMedia = item;

    announce(`${item.title || "মিডিয়া"} নির্বাচন করা হয়েছে।`);
    playSelectedMedia();
  });

  on("playBroadcast", "click", () => {
    const url = safeURL($("broadcastUrl")?.value || "");

    if (!url) {
      announce("বৈধ HTTPS স্ট্রিম লিংক দিন।");
      return;
    }

    const isAudio = /\.(mp3|aac|ogg|wav|m3u8)(\?.*)?$/i.test(url);
    const player = isAudio ? $("broadcastAudio") : $("broadcastVideo");

    if (!player) return;

    const other = isAudio ? $("broadcastVideo") : $("broadcastAudio");
    other?.pause();

    player.src = url;
    player.load();
    player.play().catch(() => announce("স্ট্রিম চালাতে প্লে চাপুন।"));
  });
}


/* =========================================================
   16. AI API CONNECTION
========================================================= */

/*
  Expected secure server request:

  POST https://your-server.example/api

  JSON:
  {
    "task": "ask | translate | improve_writing | correct_writing",
    "prompt": "..."
  }

  Example response:
  {
    "text": "AI response"
  }

  Your server must authenticate requests and protect API keys.
*/

async function callAI(payload) {
  const endpoint = safeURL($("aiEndpoint")?.value || "");

  if (!endpoint) {
    announce("AI ব্যবহারের আগে নিরাপদ HTTPS API Endpoint যুক্ত করুন।");
    return "";
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`AI সার্ভার সমস্যা: ${response.status}`);
    }

    const data = await response.json();

    const result =
      data.text ||
      data.output ||
      data.answer ||
      data.result ||
      "";

    if (!result) {
      throw new Error("AI সার্ভার থেকে উত্তর পাওয়া যায়নি।");
    }

    return String(result);
  } catch (error) {
    console.error("AI request:", error);
    announce(error.message || "AI সংযোগ করা যায়নি।");
    return "";
  }
}

async function runAI() {
  if (!requireLogin()) return;

  const prompt = $("aiPrompt")?.value.trim() || "";

  if (!prompt) {
    setHTML("aiOutput", "প্রথমে আপনার প্রশ্ন লিখুন।");
    return;
  }

  setHTML("aiOutput", "AI উত্তর তৈরি করছে...");

  const result = await callAI({
    task: "ask",
    prompt
  });

  if (result) {
    setHTML("aiOutput", escapeHTML(result).replace(/\n/g, "<br>"));
  } else {
    setHTML("aiOutput", "AI উত্তর পাওয়া যায়নি। API সংযোগ পরীক্ষা করুন।");
  }
}

async function translateText() {
  if (!requireLogin()) return;

  const text = $("translationInput")?.value.trim() || "";
  const language = $("translationLanguage")?.value || "bn";

  if (!text) {
    announce("অনুবাদের জন্য লেখা দিন।");
    return;
  }

  setText("translationOutput", "অনুবাদ করা হচ্ছে...");

  const result = await callAI({
    task: "translate",
    prompt: text,
    targetLanguage: language
  });

  setText(
    "translationOutput",
    result || "অনুবাদ পাওয়া যায়নি। AI Endpoint পরীক্ষা করুন।"
  );
}

function setupAI() {
  on("runAI", "click", runAI);
  on("translateBtn", "click", translateText);

  on("aiVoiceInput", "click", () => {
    startSpeechToText((text) => {
      if ($("aiPrompt")) $("aiPrompt").value += text;
    });
  });

  on("aiReadOutput", "click", () => {
    speak($("aiOutput")?.innerText || "কোনো উত্তর নেই।");
  });

  on("aiWritingTool", "click", () => openPage("feed"));
  on("aiTranslateTool", "click", () => openPage("media"));

  on("aiSummaryTool", "click", async () => {
    const prompt = $("aiPrompt")?.value.trim() || "";
    if (!prompt) {
      announce("সারাংশ তৈরির জন্য লেখা দিন।");
      return;
    }

    const result = await callAI({
      task: "summarize",
      prompt
    });

    if (result) setText("aiOutput", result);
  });

  on("aiAccessibilityTool", "click", () => {
    openPage("settings");
    announce("অ্যাক্সেসিবিলিটি সেটিংস খুলেছে।");
  });
}


/* =========================================================
   17. SPEECH SYNTHESIS
========================================================= */

function speak(text) {
  if (!("speechSynthesis" in window)) {
    announce("এই ব্রাউজারে লেখা পড়ে শোনানোর সুবিধা নেই।");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(
    String(text || "").slice(0, 12000)
  );

  utterance.lang = "bn-BD";
  utterance.rate = 0.92;
  utterance.pitch = 1;

  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function speakCurrentPage() {
  const page = $(`${APP.currentPage}`);
  const text = page?.innerText || document.body.innerText;
  speak(text);
}


/* =========================================================
   18. SPEECH RECOGNITION
========================================================= */

function startSpeechToText(callback) {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    announce("আপনার ব্রাউজারে ভয়েস টাইপিং সমর্থিত নয়।");
    return;
  }

  try {
    const recognition = new SpeechRecognition();

    recognition.lang = "bn-BD";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      APP.voiceActive = true;
      announce("বলুন, আপনার কথা শোনা হচ্ছে।");
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript && typeof callback === "function") {
        callback(transcript);
      }
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition:", event.error);
      announce("কণ্ঠস্বর শনাক্ত করা যায়নি।");
    };

    recognition.onend = () => {
      APP.voiceActive = false;
    };

    APP.speechRecognition = recognition;
    recognition.start();
  } catch (error) {
    console.error(error);
    announce("মাইক্রোফোন চালু করা যায়নি।");
  }
}


/* =========================================================
   19. VOICE COMMANDS
========================================================= */

function setupVoiceCommands() {
  on("voiceCommand", "click", () => {
    startSpeechToText(handleVoiceCommand);
  });
}

function handleVoiceCommand(rawCommand) {
  const command = String(rawCommand).toLowerCase().trim();

  const commands = [
    { words: ["হোম", "home"], page: "feed" },
    { words: ["প্রোফাইল", "profile"], page: "profile" },
    { words: ["বন্ধু", "গ্রুপ", "community"], page: "community" },
    { words: ["মেসেজ", "মেসেঞ্জার", "message"], page: "messenger" },
    { words: ["মিডিয়া", "ভিডিও", "অডিও", "media"], page: "media" },
    { words: ["এআই", "ai", "সহকারী"], page: "ai" },
    { words: ["ট্রাফিক", "মানচিত্র", "traffic"], page: "traffic" },
    { words: ["সেটিংস", "settings"], page: "settings" }
  ];

  for (const item of commands) {
    if (item.words.some((word) => command.includes(word))) {
      openPage(item.page);
      announce(`${item.page} পেজ খোলা হয়েছে।`);
      return;
    }
  }

  if (command.includes("পড়ে শোনাও") || command.includes("read")) {
    speakCurrentPage();
    return;
  }

  if (command.includes("বন্ধ কর") || command.includes("stop")) {
    stopSpeaking();
    return;
  }

  announce("কমান্ড বুঝতে পারিনি। আবার বলুন।");
}


/* =========================================================
   20. NOTIFICATIONS
========================================================= */

function loadNotifications() {
  if (!APP.user) return;

  stopListener("notificationsUnsubscribe");

  APP.notificationsUnsubscribe = onValue(
    ref(db, `notifications/${APP.user.uid}`),
    (snapshot) => {
      APP.notifications = snapshot.val() || {};
      renderNotifications();
    },
    (error) => {
      console.error("Notifications:", error);
      setHTML(
        "notificationList",
        `<p class="empty-state">${escapeHTML(firebaseErrorMessage(error))}</p>`
      );
    }
  );
}

function renderNotifications() {
  const container = $("notificationList");
  if (!container) return;

  const entries = Object.entries(APP.notifications || {})
    .sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));

  if (!entries.length) {
    container.innerHTML =
      `<p class="empty-state">এখনো কোনো নোটিফিকেশন নেই।</p>`;
    return;
  }

  container.innerHTML = entries.map(([id, notification]) => `
    <div class="notification-item">
      <strong>${escapeHTML(notification.title || "নোটিফিকেশন")}</strong>
      <p>${escapeHTML(notification.message || "")}</p>
      <small>${escapeHTML(formatDate(notification.createdAt))}</small>
    </div>
  `).join("");
}


/* =========================================================
   21. THEME AND DISPLAY SETTINGS
========================================================= */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.body.classList.toggle("light-theme", theme === "light");

  try {
    localStorage.setItem("ayna-theme", theme);
  } catch {
    // Storage may be disabled by browser settings.
  }
}

function toggleTheme() {
  const current = document.documentElement.dataset.theme || "dark";
  applyTheme(current === "dark" ? "light" : "dark");
}

function setFontScale(scale) {
  APP.fontScale = Math.max(0.8, Math.min(1.6, scale));

  document.documentElement.style.setProperty(
    "--user-font-scale",
    String(APP.fontScale)
  );

  try {
    localStorage.setItem("ayna-font-scale", String(APP.fontScale));
  } catch {
    // Ignore unavailable local storage.
  }
}

function setupDisplaySettings() {
  let savedTheme = "dark";
  let savedScale = 1;

  try {
    savedTheme = localStorage.getItem("ayna-theme") || "dark";
    savedScale = Number(localStorage.getItem("ayna-font-scale") || "1");
  } catch {
    // Use defaults.
  }

  applyTheme(savedTheme);
  setFontScale(Number.isFinite(savedScale) ? savedScale : 1);

  on("themeToggle", "click", toggleTheme);

  on("fontUp", "click", () => {
    setFontScale(APP.fontScale + 0.1);
  });

  on("fontDown", "click", () => {
    setFontScale(APP.fontScale - 0.1);
  });

  on("highContrast", "change", (event) => {
    document.body.classList.toggle(
      "high-contrast",
      event.target.checked
    );

    try {
      localStorage.setItem(
        "ayna-high-contrast",
        String(event.target.checked)
      );
    } catch {}
  });

  on("reducedMotion", "change", (event) => {
    document.body.classList.toggle(
      "reduced-motion",
      event.target.checked
    );

    try {
      localStorage.setItem(
        "ayna-reduced-motion",
        String(event.target.checked)
      );
    } catch {}
  });

  try {
    const contrast = localStorage.getItem("ayna-high-contrast") === "true";
    const motion = localStorage.getItem("ayna-reduced-motion") === "true";

    if ($("highContrast")) $("highContrast").checked = contrast;
    if ($("reducedMotion")) $("reducedMotion").checked = motion;

    document.body.classList.toggle("high-contrast", contrast);
    document.body.classList.toggle("reduced-motion", motion);
  } catch {}
}


/* =========================================================
   22. READ PAGE AND SPEECH BUTTONS
========================================================= */

function setupReadingControls() {
  on("readPage", "click", speakCurrentPage);
  on("readSettingsPage", "click", speakCurrentPage);
  on("stopSpeech", "click", stopSpeaking);
}


/* =========================================================
   23. KEYBOARD ACCESSIBILITY
========================================================= */

function setupKeyboardAccessibility() {
  document.addEventListener("keydown", (event) => {
    if (event.altKey && event.key === "ArrowRight") {
      const index = APP.pageOrder.indexOf(APP.currentPage);
      const next = Math.min(index + 1, APP.pageOrder.length - 1);
      openPage(APP.pageOrder[next]);
    }

    if (event.altKey && event.key === "ArrowLeft") {
      const index = APP.pageOrder.indexOf(APP.currentPage);
      const previous = Math.max(index - 1, 0);
      openPage(APP.pageOrder[previous]);
    }
  });

  // Close post menus when clicking outside
  document.addEventListener("click", (event) => {
    if (event.target.closest(".post-menu-wrapper")) return;

    document.querySelectorAll(".post-menu-panel").forEach((panel) => {
      panel.hidden = true;
    });

    document.querySelectorAll(".post-menu-trigger").forEach((button) => {
      button.setAttribute("aria-expanded", "false");
    });
  });
}


/* =========================================================
   24. ONLINE / OFFLINE STATUS
========================================================= */

function setupOnlineStatus() {
  const updateStatus = () => {
    const online = navigator.onLine;

    if (!online) {
      setText("serviceStatus", "ইন্টারনেট সংযোগ নেই।");
      announce("ইন্টারনেট সংযোগ বিচ্ছিন্ন।");
    } else {
      setText("serviceStatus", "ইন্টারনেট সংযোগ পাওয়া গেছে।");
    }
  };

  window.addEventListener("online", updateStatus);
  window.addEventListener("offline", updateStatus);

  updateStatus();
}


/* =========================================================
   25. POST / FEED DATA HELPERS
========================================================= */

function setupPageInitialState() {
  document.querySelectorAll(".page").forEach((page) => {
    const active = page.id === "feed";
    page.classList.toggle("active", active);
    page.setAttribute("aria-hidden", String(!active));
  });

  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.page === "feed"
    );
  });
}


/* =========================================================
   26. ERROR HANDLING
========================================================= */

window.addEventListener("unhandledrejection", (event) => {
  console.error("Unhandled promise rejection:", event.reason);
});

window.addEventListener("error", (event) => {
  console.error("Application error:", event.error || event.message);
});


/* =========================================================
   27. INITIALIZE APPLICATION
========================================================= */

function initializeAYNABook() {
  console.info("AYNA BOOK initializing...");

  setupPageInitialState();
  setupConnectionIndicator();

  setupNavigation();
  setupSwipeNavigation();

  setupAuthentication();

  setupFeed();
  setupProfile();
  setupFriends();
  setupGroups();
  setupMessenger();
  setupMedia();
  setupAI();

  setupVoiceCommands();
  setupDisplaySettings();
  setupReadingControls();
  setupKeyboardAccessibility();
  setupOnlineStatus();

  console.info("AYNA BOOK initialization completed.");
}

initializeAYNABook();


/* =========================================================
   28. DEBUG HELPER
   Remove this block before production if not needed.
========================================================= */

window.AYNA_BOOK = {
  getCurrentUser: () => APP.user,
  getCurrentPage: () => APP.currentPage,
  openPage,
  reloadFeed: loadFeed,
  reloadProfile: loadProfile,
  reloadMedia: loadMedia,
  stopSpeech: stopSpeaking
};