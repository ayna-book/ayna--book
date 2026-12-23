
/* =========================================================
   AYNA BOOK — MAIN APPLICATION
   Version: 1.0.0
   Theme: Black + White 3D + 24K Gold
   Pages: 8 | Settings: 4
========================================================= */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

/* =========================================================
   01. FIREBASE CONFIGURATION
   Firebase Console থেকে নিজের Web App Config বসান।
========================================================= */

const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_WEB_API_KEY",
  authDomain: "ayna-book.firebaseapp.com",
  projectId: "ayna-book",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_WEB_APP_ID"
};

/* =========================================================
   02. FIREBASE INITIALIZATION
========================================================= */

let app;
let auth;
let db;

const firebaseReady = (() => {
  try {
    const existing = getApps();

    app = existing.length
      ? getApp()
      : initializeApp(firebaseConfig);

    auth = getAuth(app);
    db = getFirestore(app);

    return true;
  } catch (error) {
    console.error("Firebase initialization:", error);
    return false;
  }
})();

/* =========================================================
   03. GLOBAL APP STATE
========================================================= */

const AYNA = {
  version: "1.0.0",
  name: "AYNA BOOK",
  user: null,
  currentPage: "home",
  currentSettings: null,
  unsubscribeFeed: null,
  unsubscribeAuth: null,
  initialized: false
};

window.AYNA = AYNA;

/* =========================================================
   04. HELPERS
========================================================= */

const $ = (selector, root = document) =>
  root.querySelector(selector);

const $$ = (selector, root = document) =>
  [...root.querySelectorAll(selector)];

const byId = id => document.getElementById(id);

function showStatus(message, type = "info") {
  const element =
    byId("status") ||
    byId("statusMessage") ||
    byId("appStatus");

  if (!element) {
    console.log(message);
    return;
  }

  element.textContent = message;
  element.dataset.type = type;
  element.setAttribute("role", "status");
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function readableError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/network-request-failed":
      "Firebase সার্ভারে সংযোগ হচ্ছে না। ইন্টারনেট, VPN, DNS এবং API restriction পরীক্ষা করুন।",

    "auth/api-key-not-valid":
      "Firebase Web API Key ভুল। সঠিক Configuration বসান।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/email-already-in-use":
      "এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট রয়েছে।",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড দিন।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Authentication চালু করুন।",

    "permission-denied":
      "Firebase Security Rules অনুমতি দেয়নি।",

    "unavailable":
      "Firebase সার্ভার সাময়িকভাবে পাওয়া যাচ্ছে না।"
  };

  console.error("AYNA BOOK Error:", {
    code,
    message: error?.message
  });

  return messages[code] ||
    `সমস্যা: ${code || error?.message || "অজানা ত্রুটি"}`;
}

function requireFirebase() {
  if (!firebaseReady) {
    throw new Error("Firebase configuration is not ready.");
  }
}

/* =========================================================
   05. PAGE NAVIGATION — 8 PAGES
========================================================= */

const PAGES = [
  "home",
  "profile",
  "friends",
  "messages",
  "video",
  "ai",
  "notifications",
  "settings"
];

function openPage(pageName) {
  if (!PAGES.includes(pageName)) {
    showStatus("এই পেজ পাওয়া যায়নি।", "error");
    return;
  }

  AYNA.currentPage = pageName;

  $$("[data-page]").forEach(section => {
    const active = section.dataset.page === pageName;

    section.hidden = !active;
    section.classList.toggle("active", active);
  });

  $$("[data-page-target]").forEach(button => {
    const active =
      button.dataset.pageTarget === pageName;

    button.classList.toggle("active", active);
    button.setAttribute(
      "aria-current",
      active ? "page" : "false"
    );
  });

  window.dispatchEvent(
    new CustomEvent("ayna:pagechange", {
      detail: { page: pageName }
    })
  );

  if (pageName === "home") {
    loadFeed();
  }

  if (pageName === "profile") {
    renderProfile();
  }
}

document.addEventListener("click", event => {
  const navigation = event.target.closest(
    "[data-page-target]"
  );

  if (navigation) {
    event.preventDefault();
    openPage(navigation.dataset.pageTarget);
  }
});

/* =========================================================
   06. FOUR SETTINGS BARS
========================================================= */

const SETTINGS = [
  "account",
  "display",
  "privacy",
  "accessibility"
];

function openSettings(setting) {
  if (!SETTINGS.includes(setting)) {
    showStatus("সেটিংস পাওয়া যায়নি।", "error");
    return;
  }

  AYNA.currentSettings = setting;

  $$("[data-setting-panel]").forEach(panel => {
    const active =
      panel.dataset.settingPanel === setting;

    panel.hidden = !active;
    panel.classList.toggle("active", active);
  });

  $$("[data-setting]").forEach(button => {
    const active = button.dataset.setting === setting;

    button.classList.toggle("active", active);
    button.setAttribute(
      "aria-pressed",
      String(active)
    );
  });

  window.dispatchEvent(
    new CustomEvent("ayna:settingchange", {
      detail: { setting }
    })
  );
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-setting]");

  if (button) {
    openSettings(button.dataset.setting);
  }
});

/* =========================================================
   07. AUTHENTICATION — LOGIN
========================================================= */

async function login(email, password) {
  requireFirebase();

  if (!email || !password) {
    throw new Error("ইমেইল ও পাসওয়ার্ড লিখুন।");
  }

  const result = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );

  showStatus("সফলভাবে লগইন হয়েছে।", "success");

  return result.user;
}

/* =========================================================
   08. REGISTRATION
========================================================= */

async function register(name, email, password) {
  requireFirebase();

  name = name.trim();
  email = email.trim();

  if (name.length < 2) {
    throw new Error("নাম কমপক্ষে ২ অক্ষরের হতে হবে।");
  }

  if (password.length < 6) {
    throw new Error("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।");
  }

  const result = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );

  await updateProfile(result.user, {
    displayName: name
  });

  showStatus(
    "অভিনন্দন! আপনার অ্যাকাউন্ট তৈরি হয়েছে।",
    "success"
  );

  return result.user;
}

/* =========================================================
   09. LOGOUT
========================================================= */

async function logout() {
  requireFirebase();

  await signOut(auth);

  showStatus("আপনি লগআউট করেছেন।", "success");
}

/* =========================================================
   10. PASSWORD RESET
========================================================= */

async function resetPassword(email) {
  requireFirebase();

  if (!email) {
    throw new Error("আপনার ইমেইল লিখুন।");
  }

  await sendPasswordResetEmail(auth, email.trim());

  showStatus(
    "পাসওয়ার্ড পরিবর্তনের নির্দেশনা ইমেইলে পাঠানো হয়েছে।",
    "success"
  );
}

/* =========================================================
   11. AUTH FORM CONNECTION
   HTML forms:
   #loginForm, #registerForm, #resetPasswordForm
========================================================= */

document.addEventListener("submit", async event => {
  const form = event.target;

  if (form.id === "loginForm") {
    event.preventDefault();

    try {
      const email =
        form.querySelector('[name="email"]')?.value ||
        byId("emailInput")?.value;

      const password =
        form.querySelector('[name="password"]')?.value ||
        byId("passwordInput")?.value;

      await login(email, password);
    } catch (error) {
      showStatus(readableError(error), "error");
    }
  }

  if (form.id === "registerForm") {
    event.preventDefault();

    try {
      const name =
        form.querySelector('[name="name"]')?.value ||
        byId("nameInput")?.value;

      const email =
        form.querySelector('[name="email"]')?.value ||
        byId("emailInput")?.value;

      const password =
        form.querySelector('[name="password"]')?.value ||
        byId("passwordInput")?.value;

      await register(name, email, password);
    } catch (error) {
      showStatus(readableError(error), "error");
    }
  }

  if (form.id === "resetPasswordForm") {
    event.preventDefault();

    try {
      const email =
        form.querySelector('[name="email"]')?.value;

      await resetPassword(email);
    } catch (error) {
      showStatus(readableError(error), "error");
    }
  }

  if (form.id === "postForm") {
    event.preventDefault();

    try {
      const content =
        form.querySelector('[name="text"]')?.value ||
        byId("postText")?.value;

      await createPost(content);
      form.reset();
    } catch (error) {
      showStatus(readableError(error), "error");
    }
  }
});

/* =========================================================
   12. AUTH BUTTONS
========================================================= */

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");

  if (!button) return;

  const action = button.dataset.action;

  if (action === "logout") {
    try {
      await logout();
    } catch (error) {
      showStatus(readableError(error), "error");
    }
  }

  if (action === "home") {
    openPage("home");
  }

  if (action === "profile") {
    openPage("profile");
  }
});

/* =========================================================
   13. AUTH STATE LISTENER
========================================================= */

function watchAuthentication() {
  requireFirebase();

  if (AYNA.unsubscribeAuth) {
    AYNA.unsubscribeAuth();
  }

  AYNA.unsubscribeAuth = onAuthStateChanged(
    auth,
    user => {
      AYNA.user = user;

      $$("[data-auth-required]").forEach(element => {
        element.hidden = !user;
      });

      $$("[data-auth-guest]").forEach(element => {
        element.hidden = !!user;
      });

      renderProfile();

      window.dispatchEvent(
        new CustomEvent("ayna:authchange", {
          detail: { user }
        })
      );
    },
    error => {
      showStatus(readableError(error), "error");
    }
  );
}

/* =========================================================
   14. CREATE POST
   Firestore collection: posts
========================================================= */

async function createPost(content) {
  requireFirebase();

  if (!AYNA.user) {
    throw new Error("পোস্ট করতে প্রথমে লগইন করুন।");
  }

  content = String(content || "").trim();

  if (!content) {
    throw new Error("পোস্টের লেখা লিখুন।");
  }

  if (content.length > 5000) {
    throw new Error("পোস্ট ৫০০০ অক্ষরের মধ্যে রাখুন।");
  }

  const post = {
    uid: AYNA.user.uid,
    authorName:
      AYNA.user.displayName || "AYNA BOOK সদস্য",
    text: content,
    likes: [],
    createdAt: serverTimestamp()
  };

  const result = await addDoc(
    collection(db, "posts"),
    post
  );

  showStatus("পোস্ট প্রকাশিত হয়েছে।", "success");

  return result.id;
}

/* =========================================================
   15. LIVE NEWS FEED
========================================================= */

function loadFeed() {
  if (!firebaseReady) return;

  if (AYNA.unsubscribeFeed) {
    AYNA.unsubscribeFeed();
    AYNA.unsubscribeFeed = null;
  }

  const feedElement =
    byId("feed") ||
    byId("postFeed") ||
    $("[data-post-feed]");

  if (!feedElement) return;

  const feedQuery = query(
    collection(db, "posts"),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  AYNA.unsubscribeFeed = onSnapshot(
    feedQuery,
    snapshot => {
      feedElement.replaceChildren();

      if (snapshot.empty) {
        feedElement.textContent = "এখনো কোনো পোস্ট নেই।";
        return;
      }

      snapshot.forEach(postSnapshot => {
        const post = postSnapshot.data();

        const article = document.createElement("article");
        article.className = "ayna-post";
        article.dataset.postId = postSnapshot.id;

        const author = document.createElement("strong");
        author.textContent =
          post.authorName || "AYNA BOOK সদস্য";

        const text = document.createElement("p");
        text.textContent = post.text || "";

        const date = document.createElement("small");
        date.textContent = post.createdAt?.toDate
          ? post.createdAt.toDate().toLocaleString("bn-BD")
          : "এইমাত্র";

        const actions = document.createElement("div");
        actions.className = "post-actions";

        const likes = Array.isArray(post.likes)
          ? post.likes
          : [];

        const likeButton = document.createElement("button");
        likeButton.type = "button";
        likeButton.dataset.action = "like";
        likeButton.dataset.postId = postSnapshot.id;
        likeButton.textContent =
          `${likes.length} লাইক`;

        const commentButton = document.createElement("button");
        commentButton.type = "button";
        commentButton.dataset.action = "comment";
        commentButton.dataset.postId = postSnapshot.id;
        commentButton.textContent = "কমেন্ট";

        actions.append(likeButton, commentButton);

        if (
          AYNA.user &&
          AYNA.user.uid === post.uid
        ) {
          const deleteButton = document.createElement("button");
          deleteButton.type = "button";
          deleteButton.dataset.action = "delete-post";
          deleteButton.dataset.postId = postSnapshot.id;
          deleteButton.textContent = "মুছুন";

          actions.appendChild(deleteButton);
        }

        article.append(author, text, date, actions);
        feedElement.appendChild(article);
      });
    },
    error => {
      showStatus(readableError(error), "error");
    }
  );
}

/* =========================================================
   16. LIKE SYSTEM
========================================================= */

async function toggleLike(postId) {
  requireFirebase();

  if (!AYNA.user) {
    throw new Error("লাইক দিতে লগইন করুন।");
  }

  const postRef = doc(db, "posts", postId);

  const snapshot = await import(
    "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js"
  ).then(module => module.getDoc(postRef));

  if (!snapshot.exists()) {
    throw new Error("পোস্ট পাওয়া যায়নি।");
  }

  const likes = snapshot.data().likes || [];
  const uid = AYNA.user.uid;

  if (likes.includes(uid)) {
    await updateDoc(postRef, {
      likes: arrayRemove(uid)
    });
  } else {
    await updateDoc(postRef, {
      likes: arrayUnion(uid)
    });
  }
}

/* =========================================================
   17. COMMENT SYSTEM
   Subcollection: posts/{postId}/comments
========================================================= */

async function addComment(postId, text) {
  requireFirebase();

  if (!AYNA.user) {
    throw new Error("কমেন্ট করতে লগইন করুন।");
  }

  text = String(text || "").trim();

  if (!text) {
    throw new Error("কমেন্ট লিখুন।");
  }

  if (text.length > 2000) {
    throw new Error("কমেন্ট ২০০০ অক্ষরের মধ্যে রাখুন।");
  }

  await addDoc(
    collection(db, "posts", postId, "comments"),
    {
      uid: AYNA.user.uid,
      authorName:
        AYNA.user.displayName || "সদস্য",
      text,
      createdAt: serverTimestamp()
    }
  );

  showStatus("কমেন্ট প্রকাশিত হয়েছে।", "success");
}

/* =========================================================
   18. DELETE OWN POST
========================================================= */

async function deletePost(postId) {
  requireFirebase();

  if (!AYNA.user) {
    throw new Error("লগইন করুন।");
  }

  const confirmed = window.confirm(
    "আপনি কি নিজের পোস্টটি মুছে ফেলতে চান?"
  );

  if (!confirmed) return;

  await deleteDoc(doc(db, "posts", postId));

  showStatus("পোস্ট মুছে ফেলা হয়েছে।", "success");
}

/* =========================================================
   19. POST ACTION HANDLER
========================================================= */

document.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");

  if (!button) return;

  const postId = button.dataset.postId;
  const action = button.dataset.action;

  try {
    if (action === "like") {
      await toggleLike(postId);
    }

    if (action === "delete-post") {
      await deletePost(postId);
    }

    if (action === "comment") {
      const text = window.prompt("আপনার কমেন্ট লিখুন:");

      if (text) {
        await addComment(postId, text);
      }
    }
  } catch (error) {
    showStatus(readableError(error), "error");
  }
});

/* =========================================================
   20. MEMBER PROFILE
========================================================= */

function renderProfile() {
  const user = AYNA.user;

  const nameElements = $$("[data-user-name]");
  const emailElements = $$("[data-user-email]");
  const photoElements = $$("[data-user-photo]");

  nameElements.forEach(element => {
    element.textContent =
      user?.displayName || "AYNA BOOK সদস্য";
  });

  emailElements.forEach(element => {
    element.textContent = user?.email || "";
  });

  photoElements.forEach(element => {
    if (user?.photoURL) {
      element.src = user.photoURL;
      element.hidden = false;
    } else {
      element.hidden = true;
    }
  });
}

/* =========================================================
   21. DISPLAY SETTINGS
========================================================= */

function setTheme(theme) {
  const themes = ["dark", "light", "gold"];

  if (!themes.includes(theme)) return;

  document.documentElement.dataset.theme = theme;

  window.dispatchEvent(
    new CustomEvent("ayna:themechange", {
      detail: { theme }
    })
  );
}

document.addEventListener("change", event => {
  if (event.target.matches("[data-theme-select]")) {
    setTheme(event.target.value);
  }
});

/* =========================================================
   22. FONT SIZE / ACCESSIBILITY
========================================================= */

function setFontSize(size) {
  const value = Number(size);

  if (!Number.isFinite(value)) return;

  const safeSize = Math.min(24, Math.max(12, value));

  document.documentElement.style.setProperty(
    "--ayna-font-size",
    `${safeSize}px`
  );
}

document.addEventListener("input", event => {
  if (event.target.matches("[data-font-size]")) {
    setFontSize(event.target.value);
  }
});

/* =========================================================
   23. VOICE ANNOUNCEMENT
========================================================= */

function speak(text) {
  if (!("speechSynthesis" in window)) {
    showStatus("এই ব্রাউজারে Voice সুবিধা নেই।");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "bn-BD";

  window.speechSynthesis.speak(utterance);
}

document.addEventListener("click", event => {
  const voiceButton = event.target.closest("[data-voice-text]");

  if (voiceButton) {
    speak(voiceButton.dataset.voiceText);
  }
});

/* =========================================================
   24. SEARCH
========================================================= */

function searchContent(value) {
  const term = String(value || "").trim().toLowerCase();

  $$("[data-searchable]").forEach(item => {
    const content = item.textContent.toLowerCase();

    item.hidden = term.length > 0 &&
      !content.includes(term);
  });
}

document.addEventListener("input", event => {
  if (event.target.matches("[data-search-input]")) {
    searchContent(event.target.value);
  }
});

/* =========================================================
   25. NETWORK STATUS
========================================================= */

function updateNetworkStatus() {
  const online = navigator.onLine;

  $$("[data-network-status]").forEach(element => {
    element.textContent = online
      ? "অনলাইন"
      : "অফলাইন";

    element.dataset.online = String(online);
  });
}

window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);

/* =========================================================
   26. KEYBOARD NAVIGATION
========================================================= */

document.addEventListener("keydown", event => {
  if (event.altKey && event.key === "ArrowRight") {
    const index = PAGES.indexOf(AYNA.currentPage);
    openPage(PAGES[(index + 1) % PAGES.length]);
  }

  if (event.altKey && event.key === "ArrowLeft") {
    const index = PAGES.indexOf(AYNA.currentPage);
    openPage(PAGES[
      (index - 1 + PAGES.length) % PAGES.length
    ]);
  }

  if (event.key === "Escape") {
    window.dispatchEvent(
      new CustomEvent("ayna:close-overlays")
    );
  }
});

/* =========================================================
   27. MOBILE SWIPE NAVIGATION
========================================================= */

let touchStartX = 0;
let touchStartY = 0;

document.addEventListener("touchstart", event => {
  const touch = event.changedTouches[0];

  touchStartX = touch.screenX;
  touchStartY = touch.screenY;
}, { passive: true });

document.addEventListener("touchend", event => {
  const touch = event.changedTouches[0];

  const dx = touch.screenX - touchStartX;
  const dy = touch.screenY - touchStartY;

  if (Math.abs(dx) < 100 ||
      Math.abs(dx) < Math.abs(dy)) {
    return;
  }

  const index = PAGES.indexOf(AYNA.currentPage);

  if (dx < 0) {
    openPage(PAGES[(index + 1) % PAGES.length]);
  } else {
    openPage(PAGES[
      (index - 1 + PAGES.length) % PAGES.length
    ]);
  }
}, { passive: true });

/* =========================================================
   28. NOTIFICATION EVENT
========================================================= */

function notify(message) {
  window.dispatchEvent(
    new CustomEvent("ayna:notification", {
      detail: {
        message,
        createdAt: Date.now()
      }
    })
  );

  showStatus(message, "info");
}

/* =========================================================
   29. PAGE INITIALIZATION
========================================================= */

function initializeNavigation() {
  openPage("home");

  const firstSetting = SETTINGS.find(setting =>
    $(`[data-setting="${setting}"]`)
  );

  if (firstSetting) {
    openSettings(firstSetting);
  }
}

function initializeApp() {
  if (AYNA.initialized) return;

  AYNA.initialized = true;

  initializeNavigation();
  updateNetworkStatus();

  if (firebaseReady) {
    watchAuthentication();
    loadFeed();

    showStatus("AYNA BOOK প্রস্তুত।", "success");
  } else {
    showStatus(
      "Firebase Configuration পরীক্ষা করুন।",
      "error"
    );
  }

  console.log(
    `AYNA BOOK v${AYNA.version} initialized.`
  );
}

/* =========================================================
   30. PUBLIC APP API
========================================================= */

AYNA.openPage = openPage;
AYNA.openSettings = openSettings;
AYNA.login = login;
AYNA.register = register;
AYNA.logout = logout;
AYNA.resetPassword = resetPassword;
AYNA.createPost = createPost;
AYNA.loadFeed = loadFeed;
AYNA.toggleLike = toggleLike;
AYNA.addComment = addComment;
AYNA.deletePost = deletePost;
AYNA.setTheme = setTheme;
AYNA.setFontSize = setFontSize;
AYNA.speak = speak;
AYNA.notify = notify;
AYNA.readableError = readableError;

/* =========================================================
   31. START APPLICATION
========================================================= */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeApp,
    { once: true }
  );
} else {
  initializeApp();
}

/* =========================================================
   END — AYNA BOOK MAIN APP
========================================================= */
