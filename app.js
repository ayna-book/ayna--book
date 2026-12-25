/* =========================================================
   AYNA BOOK — Main Application Controller
   Firebase Spark: Authentication + Realtime Database
   Media: HTTPS external URLs (no Firebase Storage upload)
   ========================================================= */

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

/* 1. FIREBASE CONFIGURATION */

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

const app = getApps().length
  ? getApps()[0]
  : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getDatabase(app);

/* 2. GLOBAL STATE */

const $ = id => document.getElementById(id);
const clean = value => String(value ?? "").trim();
const now = () => Date.now();

const state = {
  user: null,
  listeners: new Map(),
  currentChatUid: "",
  currentMediaUrl: "",
  recognition: null,
  fontScale: 1
};

/* 3. COMMON UTILITIES */

function status(id, message) {
  const element = $(id);
  if (element) element.textContent = String(message ?? "");
}

function html(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function safeHttps(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function requireLogin(message = "এই কাজের জন্য আগে লগইন করুন।") {
  if (state.user) return true;

  status("authMessage", message);
  showPage("settings");
  return false;
}

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইলে আগে অ্যাকাউন্ট তৈরি হয়েছে।",
    "auth/invalid-email": "ইমেইল ঠিকানা সঠিক নয়।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "PERMISSION_DENIED": "Firebase Database Rules অনুমতি দেয়নি।"
  };

  return messages[error?.code] ||
    error?.message ||
    "একটি অপ্রত্যাশিত সমস্যা হয়েছে।";
}

/* 4. BUTTON SIZE AND FIREBASE LED */

const runtimeStyle = document.createElement("style");

runtimeStyle.id = "ayna-app-runtime-styles";

runtimeStyle.textContent = `
.action,
.actions .action,
.menu-trigger,
.post-more {
  width: 60px;
  height: 60px;
  min-width: 60px;
  min-height: 60px;
}

.firebase-led {
  width: 1px;
  height: 1px;
  position: relative;
  background: #00e676;
  box-shadow: 0 0 2px #00e676;
}

.firebase-led.online {
  background: #00e676;
  box-shadow: 0 0 2px #00e676;
}

.firebase-led.offline {
  background: #ff5252;
  box-shadow: 0 0 3px #ff5252;
}

.firebase-led::after {
  content: "";
  position: absolute;
  inset: -8px;
  background: radial-gradient(
    circle,
    #00e676 0%,
    #00e67666 28%,
    transparent 74%
  );
  animation: aynaFiveSecondPulse 5s infinite;
}

@keyframes aynaFiveSecondPulse {
  0%, 78%, 100% {
    opacity: .08;
    transform: scale(.55);
  }
  85%, 94% {
    opacity: 1;
    transform: scale(1.25);
  }
}

.post-head {
  display: flex;
  align-items: center;
  gap: 8px;
  position: relative;
  min-height: 60px;
}

.post-head strong {
  flex: 1;
}

.post-more {
  border: 0;
  border-radius: 50%;
  background: var(--panel2, #252525);
  color: inherit;
  font-size: 30px;
}

.post-menu {
  position: absolute;
  right: 4px;
  top: 56px;
  z-index: 20;
  min-width: 190px;
  padding: 8px;
  border-radius: 12px;
  background: var(--panel, #181818);
  border: 1px solid #777;
  box-shadow: 0 8px 24px #0009;
}

.post-menu button {
  display: block;
  width: 100%;
  min-height: 48px;
  text-align: left;
  padding: 8px 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
}

.post-menu button:focus-visible,
.post-more:focus-visible {
  outline: 3px solid #8ab4ff;
  outline-offset: 2px;
}
`;

document.head.appendChild(runtimeStyle);

/* 5. EIGHT MAIN PAGES */

const PAGE_NAMES = new Set([
  "feed",
  "profile",
  "friends",
  "chat",
  "media",
  "ai",
  "notifications",
  "settings"
]);

function showPage(name) {
  if (!PAGE_NAMES.has(name)) return;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.toggle(
      "active",
      page.id === `page-${name}`
    );
  });

  closeDrawer();

  const heading = document.querySelector(
    `#page-${name} h2`
  );

  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }

  document.querySelectorAll("[data-page]").forEach(button => {
    const active = button.dataset.page === name;

    button.setAttribute(
      "aria-current",
      active ? "page" : "false"
    );
  });
}

/* 6. DRAWER MENU */

function openDrawer() {
  $("drawer")?.classList.add("open");
  $("drawerBack")?.classList.add("open");

  $("drawer")?.setAttribute("aria-hidden", "false");
  $("menuBtn")?.setAttribute("aria-expanded", "true");

  $("closeMenu")?.focus();
}

function closeDrawer() {
  $("drawer")?.classList.remove("open");
  $("drawerBack")?.classList.remove("open");

  $("drawer")?.setAttribute("aria-hidden", "true");
  $("menuBtn")?.setAttribute("aria-expanded", "false");
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

$("menuBtn")?.addEventListener("click", openDrawer);

$("closeMenu")?.addEventListener("click", () => {
  closeDrawer();
  $("menuBtn")?.focus();
});

$("drawerBack")?.addEventListener("click", closeDrawer);

$("brandHome")?.addEventListener("click", () => {
  showPage("feed");
});

$("brandHome")?.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    showPage("feed");
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeDrawer();
});

/* 7. FIREBASE CONNECTION STATUS */

function setConnection(online) {
  const led = $("firebaseLed");

  led?.classList.toggle("online", online);
  led?.classList.toggle("offline", !online);

  led?.setAttribute(
    "aria-label",
    online ? "Firebase সংযুক্ত" : "Firebase বিচ্ছিন্ন"
  );

  status(
    "connectionText",
    online ? "Firebase connected" : "Firebase offline"
  );

  status(
    "drawerConnection",
    online
      ? "Firebase: Connected ✓"
      : "Firebase: Disconnected"
  );

  status(
    "serviceStatus",
    online
      ? "Realtime Database সংযুক্ত।"
      : "Database সংযোগ পাওয়া যাচ্ছে না।"
  );
}

onValue(
  ref(db, ".info/connected"),
  snapshot => setConnection(snapshot.val() === true),
  () => setConnection(false)
);

/* 8. REALTIME LISTENER MANAGEMENT */

function stopListener(key) {
  const unsubscribe = state.listeners.get(key);

  if (unsubscribe) unsubscribe();

  state.listeners.delete(key);
}

function listen(key, path, callback, errorId) {
  stopListener(key);

  const unsubscribe = onValue(
    ref(db, path),
    callback,
    error => {
      if (errorId) {
        status(errorId, friendlyError(error));
      }

      console.error(`[AYNA:${key}]`, error);
    }
  );

  state.listeners.set(key, unsubscribe);
}

function stopAllListeners() {
  for (const key of [...state.listeners.keys()]) {
    stopListener(key);
  }
}

/* 9. AUTHENTICATION */

$("registerBtn")?.addEventListener("click", async () => {
  const name = clean($("authName")?.value);
  const email = clean($("authEmail")?.value).toLowerCase();
  const password = $("authPassword")?.value || "";

  if (name.length < 2 || !email || password.length < 8) {
    status(
      "authMessage",
      "নাম, সঠিক ইমেইল ও অন্তত ৮ অক্ষরের পাসওয়ার্ড দিন।"
    );
    return;
  }

  try {
    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    await updateProfile(credential.user, {
      displayName: name
    });

    await set(
      ref(db, `users/${credential.user.uid}`),
      {
        uid: credential.user.uid,
        email,
        fullName: name,
        bio: "",
        photoURL: "",
        accountType: "personal",
        plan: "free",
        status: "active",
        emailVerified: false,
        profileLocked: false,
        createdAt: now(),
        updatedAt: now()
      }
    );

    status("authMessage", "নিবন্ধন সম্পন্ন হয়েছে।");

  } catch (error) {
    status("authMessage", friendlyError(error));
  }
});

$("loginBtn")?.addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      clean($("authEmail")?.value).toLowerCase(),
      $("authPassword")?.value || ""
    );
  } catch (error) {
    status("authMessage", friendlyError(error));
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    status("authMessage", "লগআউট সম্পন্ন হয়েছে।");
  } catch (error) {
    status("authMessage", friendlyError(error));
  }
});

$("resetBtn")?.addEventListener("click", async () => {
  const email = clean($("authEmail")?.value).toLowerCase();

  if (!email) {
    status("authMessage", "আগে ইমেইল লিখুন।");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    status(
      "authMessage",
      "পাসওয়ার্ড রিসেটের ইমেইল পাঠানো হয়েছে।"
    );
  } catch (error) {
    status("authMessage", friendlyError(error));
  }
});

/* 10. AUTH STATE */

onAuthStateChanged(auth, user => {
  state.user = user;

  if (!user) {
    stopAllListeners();

    status("authStatus", "আপনি লগইন করেননি।");
    status("feedList", "পোস্ট দেখতে লগইন করুন।");
    status("authMessage", "লগইন অথবা নিবন্ধন করুন।");
    status("friendsList", "বন্ধু দেখতে লগইন করুন।");
    status("groupsList", "গ্রুপ দেখতে লগইন করুন।");

    return;
  }

  status("authStatus", `লগইন: ${user.email || user.uid}`);
  status("authMessage", "সফলভাবে লগইন হয়েছে।");

  loadProfile();
  listenFeed();
  listenMedia();
  listenNotifications();
  listenFriendsAndGroups();
});

/* 11. PROFILE */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      ref(db, `users/${state.user.uid}`)
    );

    const profile = snapshot.val() || {};

    if ($("profileName")) {
      $("profileName").value =
        profile.fullName || state.user.displayName || "";
    }

    if ($("profileBio")) {
      $("profileBio").value = profile.bio || "";
    }

    if ($("profilePhoto")) {
      $("profilePhoto").value = profile.photoURL || "";
    }

  } catch (error) {
    status("profileStatus", friendlyError(error));
  }
}

$("saveProfile")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const fullName = clean($("profileName")?.value);
  const bio = clean($("profileBio")?.value);
  const photoURL = clean($("profilePhoto")?.value);

  if (fullName.length < 2 || fullName.length > 80) {
    status(
      "profileStatus",
      "নাম ২ থেকে ৮০ অক্ষরের মধ্যে দিন।"
    );
    return;
  }

  if (photoURL && !safeHttps(photoURL)) {
    status(
      "profileStatus",
      "প্রোফাইল ছবির URL HTTPS হতে হবে।"
    );
    return;
  }

  try {
    await update(
      ref(db, `users/${state.user.uid}`),
      {
        fullName,
        bio,
        photoURL,
        updatedAt: now()
      }
    );

    await updateProfile(state.user, {
      displayName: fullName,
      photoURL: photoURL || null
    });

    status("profileStatus", "প্রোফাইল সংরক্ষণ হয়েছে।");

  } catch (error) {
    status("profileStatus", friendlyError(error));
  }
});

/* 12. NEWS FEED */

function listenFeed() {
  listen("feed", "posts", snapshot => {
    const posts = [];

    snapshot.forEach(child => {
      posts.push({
        id: child.key,
        ...child.val()
      });
    });

    posts.sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );

    const list = $("feedList");

    if (list) {
      list.innerHTML = posts
        .slice(0, 60)
        .map(renderPost)
        .join("") || "এখনো কোনো পোস্ট নেই।";
    }

  }, "postStatus");
}

function renderPost(post) {
  const image =
    post.imageURL && safeHttps(post.imageURL)
      ? `<img class="post-media"
          src="${html(post.imageURL)}"
          alt="${html(post.imageAlt || "পোস্টের ছবি")}"
          loading="lazy">`
      : "";

  const video =
    post.videoURL && safeHttps(post.videoURL)
      ? `<video class="post-media"
          controls playsinline preload="metadata">
          <source src="${html(post.videoURL)}">
          ভিডিও চালানো যাচ্ছে না।
        </video>`
      : "";

  const likes = post.likes || {};
  const reactionCount = Object.keys(likes).length;

  const mine = state.user && likes[state.user.uid];
  const owner = state.user &&
    post.authorUid === state.user.uid;

  return `
    <article class="post"
      data-post-id="${html(post.id)}"
      aria-label="পোস্ট">

      <header class="post-head">
        <strong>
          ${html(post.authorName || "AYNA BOOK ব্যবহারকারী")}
        </strong>

        <button class="post-more"
          type="button"
          data-post-menu="${html(post.id)}"
          aria-label="পোস্টের আরও অপশন"
          aria-haspopup="menu">
          ⋯
        </button>

        <div class="post-menu hide"
          role="menu"
          data-menu-for="${html(post.id)}">

          <button type="button"
            data-save="${html(post.id)}"
            role="menuitem">
            🔖 Save
          </button>

          <button type="button"
            data-copy="${html(post.id)}"
            role="menuitem">
            🔗 Copy link
          </button>

          ${
            owner
              ? `<button type="button"
                  data-delete="${html(post.id)}"
                  role="menuitem">
                  🗑 Delete post
                </button>`
              : `<button type="button"
                  data-report="${html(post.id)}"
                  role="menuitem">
                  ⚑ Report
                </button>`
          }
        </div>
      </header>

      <p>${html(post.text || "")}</p>

      ${image}
      ${video}

      <p class="muted">
        ${reactionCount}টি প্রতিক্রিয়া ·
        ${html(post.commentCount || 0)}টি মন্তব্য
      </p>

      <div class="actions" aria-label="পোস্টের কার্যক্রম">

        <button class="action"
          type="button"
          data-react="${html(post.id)}"
          aria-pressed="${!!mine}"
          aria-label="প্রতিক্রিয়া দিন">
          ${mine ? "👍" : "♡"}
          <span>REACT</span>
        </button>

        <button class="action"
          type="button"
          data-comment="${html(post.id)}"
          aria-label="মন্তব্য করুন">
          💬
          <span>COMMENT</span>
        </button>

        <button class="action"
          type="button"
          data-share="${html(post.id)}"
          aria-label="শেয়ার করুন">
          ↗
          <span>SHARE</span>
        </button>

        <button class="action"
          type="button"
          data-save="${html(post.id)}"
          aria-label="সংরক্ষণ করুন">
          🔖
          <span>SAVE</span>
        </button>

      </div>
    </article>
  `;
}

/* 13. FEED BUTTON ACTIONS */

$("feedList")?.addEventListener("click", async event => {
  const button = event.target.closest("button");

  if (!button) return;

  const id =
    button.dataset.react ||
    button.dataset.comment ||
    button.dataset.share ||
    button.dataset.delete ||
    button.dataset.postMenu ||
    button.dataset.save ||
    button.dataset.copy ||
    button.dataset.report;

  if (!id) return;

  if (button.dataset.postMenu) {
    const menu = document.querySelector(
      `[data-menu-for="${CSS.escape(id)}"]`
    );

    menu?.classList.toggle("hide");
    return;
  }

  if (button.dataset.react) return toggleReaction(id);
  if (button.dataset.comment) return addComment(id);
  if (button.dataset.share) return sharePost(id);
  if (button.dataset.delete) return deletePost(id);
  if (button.dataset.save) return savePost(id);
  if (button.dataset.copy) return copyPostLink(id);
  if (button.dataset.report) return reportPost(id);
});

/* 14. CREATE POST */

$("publishPost")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const text = clean($("postText")?.value);
  const imageURL = clean($("postImage")?.value);
  const videoURL = clean($("postVideo")?.value);

  if (!text && !imageURL && !videoURL) {
    status(
      "postStatus",
      "লেখা অথবা মিডিয়ার HTTPS URL দিন।"
    );
    return;
  }

  if (imageURL && !safeHttps(imageURL)) {
    status("postStatus", "ছবির URL অবশ্যই HTTPS হতে হবে।");
    return;
  }

  if (videoURL && !safeHttps(videoURL)) {
    status("postStatus", "ভিডিওর URL অবশ্যই HTTPS হতে হবে।");
    return;
  }

  try {
    await set(push(ref(db, "posts")), {
      authorUid: state.user.uid,
      authorName:
        state.user.displayName ||
        state.user.email ||
        "AYNA User",

      text,
      imageURL,
      videoURL,
      imageAlt: "পোস্টের ছবি",
      likeCount: 0,
      status: "published",
      createdAt: now(),
      updatedAt: now()
    });

    ["postText", "postImage", "postVideo"].forEach(id => {
      if ($(id)) $(id).value = "";
    });

    status("postStatus", "পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    status("postStatus", friendlyError(error));
  }
});

$("clearPost")?.addEventListener("click", () => {
  ["postText", "postImage", "postVideo"].forEach(id => {
    if ($(id)) $(id).value = "";
  });

  status("postStatus", "পোস্টের লেখা মুছে ফেলা হয়েছে।");
});

/* 15. REACTIONS */

async function toggleReaction(id) {
  if (!requireLogin()) return;

  try {
    const reactionRef = ref(
      db,
      `posts/${id}/likes/${state.user.uid}`
    );

    const snapshot = await get(reactionRef);

    if (snapshot.exists()) {
      await remove(reactionRef);
    } else {
      await set(reactionRef, true);
    }

  } catch (error) {
    status("postStatus", friendlyError(error));
  }
}

/* 16. COMMENTS */

async function addComment(postId) {
  if (!requireLogin()) return;

  const text = clean(prompt("আপনার মন্তব্য লিখুন:"));

  if (!text) return;

  if (text.length > 2000) {
    status(
      "postStatus",
      "মন্তব্য সর্বোচ্চ ২০০০ অক্ষরের হতে পারে।"
    );
    return;
  }

  try {
    await set(
      push(ref(db, `comments/${postId}`)),
      {
        uid: state.user.uid,
        name:
          state.user.displayName ||
          state.user.email ||
          "AYNA User",
        text,
        createdAt: now()
      }
    );

    status("postStatus", "মন্তব্য প্রকাশিত হয়েছে।");

  } catch (error) {
    status("postStatus", friendlyError(error));
  }
}

/* 17. DELETE POST */

async function deletePost(id) {
  if (!requireLogin()) return;

  if (!confirm("আপনার পোস্টটি মুছে ফেলবেন?")) return;

  try {
    await remove(ref(db, `posts/${id}`));
    status("postStatus", "পোস্ট মুছে ফেলা হয়েছে।");
  } catch (error) {
    status("postStatus", friendlyError(error));
  }
}

/* 18. SHARE POST */

async function sharePost(id) {
  const url =
    `${location.origin}${location.pathname}` +
    `#post-${encodeURIComponent(id)}`;

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK",
        url
      });
    } else {
      await navigator.clipboard.writeText(url);
      status("postStatus", "পোস্টের লিংক কপি হয়েছে।");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      status(
        "postStatus",
        "শেয়ার করা যায়নি: " + friendlyError(error)
      );
    }
  }
}

async function copyPostLink(id) {
  try {
    const url =
      `${location.origin}${location.pathname}` +
      `#post-${encodeURIComponent(id)}`;

    await navigator.clipboard.writeText(url);

    status("postStatus", "লিংক কপি হয়েছে.");

  } catch {
    status(
      "postStatus",
      "এই ব্রাউজারে কপি অনুমতি পাওয়া যায়নি।"
    );
  }
}

/* 19. SAVE POST */

async function savePost(id) {
  if (!requireLogin()) return;

  try {
    await set(
      ref(db, `savedPosts/${state.user.uid}/${id}`),
      {
        postId: id,
        savedAt: now()
      }
    );

    status("postStatus", "পোস্ট সংরক্ষণ করা হয়েছে।");

  } catch (error) {
    status("postStatus", friendlyError(error));
  }
}

/* 20. REPORT POST */

async function reportPost(id) {
  if (!requireLogin()) return;

  const reason = clean(prompt("রিপোর্টের কারণ লিখুন:"));

  if (!reason) return;

  try {
    await set(push(ref(db, "reports")), {
      postId: id,
      reporterUid: state.user.uid,
      reason: reason.slice(0, 500),
      createdAt: now()
    });

    status("postStatus", "রিপোর্ট জমা হয়েছে।");

  } catch {
    status(
      "postStatus",
      "রিপোর্ট জমা হয়নি। Rules/Backend অনুমতি পরীক্ষা করুন।"
    );
  }
}

/* 21. FRIEND REQUEST */

$("addFriend")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const email = clean(
    $("friendEmail")?.value
  ).toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    status("friendsList", "সঠিক ইমেইল লিখুন।");
    return;
  }

  if (email === state.user.email?.toLowerCase()) {
    status(
      "friendsList",
      "নিজেকে বন্ধু অনুরোধ পাঠানো যাবে না।"
    );
    return;
  }

  try {
    await set(
      push(ref(db, `friendRequests/${state.user.uid}`)),
      {
        fromUid: state.user.uid,
        toEmail: email,
        status: "pending",
        createdAt: now()
      }
    );

    status(
      "friendsList",
      "বন্ধু অনুরোধ জমা হয়েছে। প্রাপকের কাছে পৌঁছাতে server-side notification workflow প্রয়োজন।"
    );

  } catch (error) {
    status("friendsList", friendlyError(error));
  }
});

/* 22. FRIENDS AND GROUPS */

function listenFriendsAndGroups() {
  listen(
    "friends",
    `friendRequests/${state.user.uid}`,
    snapshot => {
      const items = [];

      snapshot.forEach(child => {
        items.push(child.val());
      });

      status(
        "friendsList",
        items.length
          ? items.map(item =>
              `${item.toEmail} — ${item.status}`
            ).join("\n")
          : "এখনো কোনো পাঠানো অনুরোধ নেই।"
      );
    },
    "friendsList"
  );

  listen(
    "groups",
    "groups",
    snapshot => {
      const groups = [];

      snapshot.forEach(child => {
        const group = child.val() || {};

        if (
          group.ownerUid === state.user.uid ||
          group.members?.[state.user.uid]
        ) {
          groups.push({
            id: child.key,
            ...group
          });
        }
      });

      const element = $("groupsList");

      if (element) {
        element.textContent = groups.length
          ? groups.map(group =>
              group.name || "নামহীন গ্রুপ"
            ).join("\n")
          : "আপনার কোনো গ্রুপ নেই।";
      }
    },
    "groupsList"
  );
}

/* 23. CREATE GROUP */

$("createGroup")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const name = clean($("groupName")?.value);

  if (name.length < 2 || name.length > 100) {
    status(
      "groupsList",
      "গ্রুপের নাম ২–১০০ অক্ষরের মধ্যে দিন।"
    );
    return;
  }

  try {
    await set(push(ref(db, "groups")), {
      name,
      ownerUid: state.user.uid,
      members: {
        [state.user.uid]: true
      },
      createdAt: now()
    });

    $("groupName").value = "";

    status("groupsList", "গ্রুপ তৈরি হয়েছে।");

  } catch (error) {
    status("groupsList", friendlyError(error));
  }
});

/* 24. MESSENGER */

function chatKey(uidA, uidB) {
  return [uidA, uidB].sort().join("_");
}

function listenChat(otherUid) {
  if (!state.user || !otherUid) return;

  state.currentChatUid = otherUid;

  const key = chatKey(state.user.uid, otherUid);

  listen(
    "chat",
    `chats/${key}/messages`,
    snapshot => {
      const messages = [];

      snapshot.forEach(child => {
        messages.push(child.val());
      });

      const element = $("messagesList");

      if (element) {
        element.textContent = messages
          .sort((a, b) =>
            (a.createdAt || 0) - (b.createdAt || 0)
          )
          .map(message =>
            `${message.senderName || "ব্যবহারকারী"}: ${message.text || ""}`
          )
          .join("\n") || "এখনো কোনো বার্তা নেই।";
      }
    },
    "messagesList"
  );
}

$("chatUid")?.addEventListener("change", () => {
  if (!requireLogin()) return;

  const uid = clean($("chatUid")?.value);

  if (uid && uid !== state.user.uid) {
    listenChat(uid);
  } else {
    status("messagesList", "অন্য ব্যবহারকারীর UID দিন।");
  }
});

$("sendMessage")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const otherUid = clean($("chatUid")?.value);
  const text = clean($("messageText")?.value);

  if (!otherUid || otherUid === state.user.uid || !text) {
    status(
      "messagesList",
      "প্রাপকের UID ও বার্তা লিখুন।"
    );
    return;
  }

  const key = chatKey(state.user.uid, otherUid);

  try {
    await set(
      push(ref(db, `chats/${key}/messages`)),
      {
        senderUid: state.user.uid,
        senderName:
          state.user.displayName ||
          state.user.email ||
          "AYNA User",
        text,
        createdAt: now()
      }
    );

    $("messageText").value = "";

    status(
      "messagesList",
      "বার্তা পাঠানোর অনুরোধ সম্পন্ন। উভয় সদস্যের chatMembers অনুমতি আগে server থেকে সেট থাকতে হবে।"
    );

  } catch (error) {
    status("messagesList", friendlyError(error));
  }
});

/* 25. MEDIA LIBRARY */

function listenMedia() {
  listen(
    "media",
    "media",
    snapshot => {
      const items = [];

      snapshot.forEach(child => {
        items.push({
          id: child.key,
          ...child.val()
        });
      });

      items.sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );

      const element = $("mediaList");

      if (element) {
        element.innerHTML = items
          .slice(0, 40)
          .map(item => `
            <div class="list-item">
              <strong>${html(item.title || "মিডিয়া")}</strong>
              <br>
              <a href="${html(item.url)}"
                target="_blank"
                rel="noopener noreferrer">
                মিডিয়া খুলুন
              </a>
            </div>
          `)
          .join("") || "এখনো কোনো মিডিয়া নেই।";
      }
    },
    "mediaList"
  );
}

$("publishMedia")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const title = clean($("mediaTitle")?.value);
  const url = clean($("mediaUrl")?.value);

  if (!title || !safeHttps(url)) {
    status(
      "mediaList",
      "মিডিয়ার নাম ও সঠিক HTTPS URL দিন।"
    );
    return;
  }

  try {
    await set(push(ref(db, "media")), {
      title: title.slice(0, 150),
      url,
      ownerUid: state.user.uid,
      createdAt: now()
    });

    status("mediaList", "মিডিয়া লিংক প্রকাশিত হয়েছে।");

  } catch (error) {
    status("mediaList", friendlyError(error));
  }
});

/* 26. VIDEO AND AUDIO PLAYER */

function playMediaUrl(url) {
  if (!safeHttps(url)) {
    status("mediaList", "সঠিক HTTPS মিডিয়া URL দিন।");
    return;
  }

  const video = $("videoPlayer");
  const audio = $("audioPlayer");

  const looksAudio =
    /\.(mp3|m4a|aac|ogg|opus|flac)(\?|$)/i.test(url);

  const player = looksAudio ? audio : video;
  const other = looksAudio ? video : audio;

  if (!player) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  if (other) {
    other.pause();
    other.classList.add("hide");
  }

  player.src = url;
  player.classList.remove("hide");

  player.play().catch(() => {
    status(
      "mediaList",
      "প্লে করতে Play বাটন চাপুন অথবা মিডিয়া URL/কোডেক পরীক্ষা করুন।"
    );
  });
}

$("playMedia")?.addEventListener("click", () => {
  playMediaUrl(clean($("mediaUrl")?.value));
});

/* 27. AI ASSISTANT */

async function askAI(promptText, moduleName = "general") {
  const endpoint = clean($("aiEndpoint")?.value);

  if (!safeHttps(endpoint)) {
    throw new Error(
      "AI চালাতে আপনার নিরাপদ HTTPS backend endpoint দিন।"
    );
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      module: moduleName,
      prompt: promptText,
      locale: "bn"
    })
  });

  if (!response.ok) {
    throw new Error(
      `AI সার্ভার সমস্যা: HTTP ${response.status}`
    );
  }

  const data = await response.json();

  return String(
    data.reply ||
    data.text ||
    data.answer ||
    "AI কোনো উত্তর দেয়নি।"
  );
}

$("runAI")?.addEventListener("click", async () => {
  const promptText = clean($("aiPrompt")?.value);

  if (!promptText) {
    status("aiOutput", "AI-কে একটি নির্দেশনা লিখুন।");
    return;
  }

  status("aiOutput", "AI উত্তর তৈরি করছে…");

  try {
    status(
      "aiOutput",
      await askAI(promptText, "assistant")
    );
  } catch (error) {
    status("aiOutput", friendlyError(error));
  }
});

$("aiWrite")?.addEventListener("click", async () => {
  const field = $("postText");

  if (!field) return;

  const promptText =
    clean(field.value) ||
    "বাংলায় একটি সুন্দর সামাজিক যোগাযোগমাধ্যমের পোস্টের খসড়া লিখুন।";

  status("postStatus", "AI পোস্টের খসড়া তৈরি করছে…");

  try {
    field.value = await askAI(
      promptText,
      "post-writing"
    );

    status(
      "postStatus",
      "AI খসড়া তৈরি হয়েছে। প্রকাশের আগে পড়ে নিন।"
    );

  } catch (error) {
    status("postStatus", friendlyError(error));
  }
});

/* 28. NOTIFICATIONS */

function listenNotifications() {
  listen(
    "notifications",
    `notifications/${state.user.uid}`,
    snapshot => {
      const items = [];

      snapshot.forEach(child => {
        items.push({
          id: child.key,
          ...child.val()
        });
      });

      items.sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );

      const element = $("notificationList");

      if (element) {
        element.textContent = items.length
          ? items.map(item =>
              item.message ||
              item.text ||
              "নতুন নোটিফিকেশন"
            ).join("\n")
          : "নতুন কোনো নোটিফিকেশন নেই।";
      }
    },
    "notificationList"
  );
}

/* 29. ACCESSIBILITY AND THEME */

$("themeToggle")?.addEventListener("click", () => {
  const light = document.body.dataset.theme !== "light";

  document.body.dataset.theme =
    light ? "light" : "dark";

  status(
    "accessStatus",
    light
      ? "Light Mode চালু হয়েছে।"
      : "Dark Mode চালু হয়েছে।"
  );
});

$("fontUp")?.addEventListener("click", () => {
  state.fontScale = Math.min(
    1.5,
    state.fontScale + 0.1
  );

  document.documentElement.style.setProperty(
    "--font-scale",
    state.fontScale
  );

  status("accessStatus", "লেখার আকার বড় করা হয়েছে।");
});

$("fontDown")?.addEventListener("click", () => {
  state.fontScale = Math.max(
    0.85,
    state.fontScale - 0.1
  );

  document.documentElement.style.setProperty(
    "--font-scale",
    state.fontScale
  );

  status("accessStatus", "লেখার আকার ছোট করা হয়েছে।");
});

/* 30. TEXT TO SPEECH */

function speak(text) {
  if (!("speechSynthesis" in window)) {
    status(
      "accessStatus",
      "এই ব্রাউজারে Text-to-Speech নেই।"
    );
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang = "bn-BD";

  window.speechSynthesis.speak(utterance);
}

$("readPost")?.addEventListener("click", () => {
  speak(
    clean($("postText")?.value) ||
    $("feedList")?.innerText ||
    "কোনো পোস্ট নেই।"
  );
});

$("readPage")?.addEventListener("click", () => {
  const active = document.querySelector(".page.active");

  speak(
    active?.innerText ||
    document.body.innerText
  );
});

$("stopSpeech")?.addEventListener("click", () => {
  window.speechSynthesis?.cancel();
  state.recognition?.stop();

  status(
    "accessStatus",
    "ভয়েস আউটপুট বন্ধ করা হয়েছে।"
  );
});

/* 31. VOICE COMMAND */

$("voiceCommand")?.addEventListener("click", () => {
  const Recognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!Recognition) {
    status(
      "accessStatus",
      "এই ব্রাউজারে Voice Recognition সমর্থিত নয়।"
    );
    return;
  }

  if (state.recognition) {
    state.recognition.stop();
  }

  const recognition = new Recognition();

  state.recognition = recognition;
  recognition.lang = "bn-BD";
  recognition.interimResults = false;

  recognition.onresult = event => {
    const phrase =
      event.results[0][0].transcript.toLowerCase();

    const routes = [
      ["হোম", "feed"],
      ["প্রোফাইল", "profile"],
      ["বন্ধু", "friends"],
      ["বার্তা", "chat"],
      ["মিডিয়া", "media"],
      ["এআই", "ai"],
      ["নোটিফিকেশন", "notifications"],
      ["সেটিংস", "settings"]
    ];

    const match = routes.find(([word]) =>
      phrase.includes(word)
    );

    if (match) {
      showPage(match[1]);

      status(
        "accessStatus",
        `ভয়েস কমান্ড: ${match[0]}`
      );
    } else {
      status(
        "accessStatus",
        `শোনা হয়েছে: ${phrase}। পেজের নাম বলুন।`
      );
    }
  };

  recognition.onerror = event => {
    status(
      "accessStatus",
      `ভয়েস সমস্যা: ${event.error}`
    );
  };

  recognition.start();

  status(
    "accessStatus",
    "শুনছি… পেজের নাম বলুন।"
  );
});

/* 32. OPTIONAL GOOGLE LOCATION CONNECTOR */

if (
  window.aynaGoogle &&
  typeof window.aynaGoogle.getCurrentLocation === "function"
) {
  console.info(
    "AYNA Google connector detected; location remains permission-based."
  );
}

/* 33. PUBLIC APP API */

window.AYNA_BOOK = Object.freeze({
  app,
  auth,
  db,
  showPage,
  askAI,

  get currentUser() {
    return state.user;
  },

  get connectionReady() {
    return !!$("firebaseLed")?.classList.contains("online");
  }
});

console.info(
  "AYNA BOOK app.js loaded. Eight-page controller initialized."
);