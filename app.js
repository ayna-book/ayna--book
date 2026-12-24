// ==========================================
// AYNA BOOK — APP.JS
// Firebase Spark Free Plan
// ==========================================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile
} from
"https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  push,
  set,
  get,
  update,
  onValue,
  query,
  limitToLast
} from
"https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

// Firebase configuration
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// Global variables
const $ = id => document.getElementById(id);

let currentUser = null;
let feedUnsub = null;
let chatUnsub = null;
let mediaUnsub = null;
let notificationUnsub = null;

function clean(value) {
  return String(value ?? "").trim();
}

function say(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function validHttps(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function friendlyError(error) {
  return error.message || "একটি সমস্যা হয়েছে।";
}

// ==========================================
// PAGE NAVIGATION
// ==========================================

function showPage(name) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.toggle(
      "active",
      page.id === `page-${name}`
    );
  });

  closeDrawer();
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

function openDrawer() {
  $("drawer").classList.add("open");
  $("drawerBack").classList.add("open");
  $("drawer").setAttribute("aria-hidden", "false");
  $("menuBtn").setAttribute("aria-expanded", "true");
}

function closeDrawer() {
  $("drawer")?.classList.remove("open");
  $("drawerBack")?.classList.remove("open");
  $("drawer")?.setAttribute("aria-hidden", "true");
  $("menuBtn")?.setAttribute("aria-expanded", "false");
}

$("menuBtn")?.addEventListener("click", openDrawer);
$("closeMenu")?.addEventListener("click", closeDrawer);
$("drawerBack")?.addEventListener("click", closeDrawer);

$("brandHome")?.addEventListener("click", () => {
  showPage("feed");
});

// ==========================================
// FIREBASE CONNECTION LED
// ==========================================

onValue(ref(db, ".info/connected"), snapshot => {
  const online = snapshot.val() === true;
  const led = $("firebaseLed");

  if (led) {
    led.classList.toggle("online", online);
    led.classList.toggle("offline", !online);
  }

  say(
    "connectionText",
    online ? "Firebase connected" : "Firebase offline"
  );

  say(
    "serviceStatus",
    online ? "Firebase সংযুক্ত।" : "Firebase সংযোগ বিচ্ছিন্ন।"
  );
});

// ==========================================
// AUTHENTICATION
// ==========================================

onAuthStateChanged(auth, user => {
  currentUser = user;

  if (!user) {
    stopAllListeners();
    say("authStatus", "আপনি লগইন করেননি।");
    say("feedList", "পোস্ট দেখতে লগইন করুন।");
    return;
  }

  say("authStatus", `লগইন: ${user.email}`);

  loadProfile();
  listenFeed();
  listenMedia();
  listenNotifications();
});

$("registerBtn")?.addEventListener("click", async () => {
  const name = clean($("authName").value);
  const email = clean($("authEmail").value).toLowerCase();
  const password = $("authPassword").value;

  if (name.length < 2 || !email || password.length < 6) {
    return say(
      "authMessage",
      "সঠিক নাম, ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।"
    );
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
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
    );

    say("authMessage", "নিবন্ধন সম্পন্ন হয়েছে।");

  } catch (error) {
    say("authMessage", friendlyError(error));
  }
});

$("loginBtn")?.addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      clean($("authEmail").value).toLowerCase(),
      $("authPassword").value
    );

    say("authMessage", "লগইন সফল হয়েছে।");

  } catch (error) {
    say("authMessage", friendlyError(error));
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    say("authMessage", "লগআউট সম্পন্ন হয়েছে।");
  } catch (error) {
    say("authMessage", friendlyError(error));
  }
});

$("resetBtn")?.addEventListener("click", async () => {
  const email = clean($("authEmail").value);

  if (!email) {
    return say("authMessage", "আগে ইমেইল লিখুন।");
  }

  try {
    await sendPasswordResetEmail(auth, email);
    say("authMessage", "রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    say("authMessage", friendlyError(error));
  }
});

// ==========================================
// STOP FIREBASE LISTENERS
// ==========================================

function stopAllListeners() {
  if (feedUnsub) feedUnsub();
  if (chatUnsub) chatUnsub();
  if (mediaUnsub) mediaUnsub();
  if (notificationUnsub) notificationUnsub();

  feedUnsub = null;
  chatUnsub = null;
  mediaUnsub = null;
  notificationUnsub = null;
}

// ==========================================
// POSTS
// ==========================================

function listenFeed() {
  if (feedUnsub) feedUnsub();

  const postsQuery = query(
    ref(db, "posts"),
    limitToLast(60)
  );

  feedUnsub = onValue(postsQuery, snapshot => {
    const posts = [];

    snapshot.forEach(child => {
      posts.push({
        id: child.key,
        ...child.val()
      });
    });

    posts.reverse();

    $("feedList").innerHTML = posts.length
      ? posts.map(renderPost).join("")
      : "এখনো কোনো পোস্ট নেই।";

  }, error => {
    say("postStatus", friendlyError(error));
  });
}

function renderPost(post) {
  const image =
    post.imageURL && validHttps(post.imageURL)
      ? `<img class="post-media"
          src="${escapeHTML(post.imageURL)}"
          alt="${escapeHTML(post.imageAlt || "পোস্টের ছবি")}"
          loading="lazy">`
      : "";

  const video =
    post.videoURL && validHttps(post.videoURL)
      ? `<video class="post-media"
          controls playsinline preload="metadata">
          <source src="${escapeHTML(post.videoURL)}">
        </video>`
      : "";

  return `
    <article class="post">
      <strong>${escapeHTML(post.authorName)}</strong>
      <p>${escapeHTML(post.text)}</p>
      ${image}
      ${video}
      <div class="actions">
        <button class="action"
          data-like="${escapeHTML(post.id)}">
          ♥<span>LIKE</span>
        </button>
        <button class="action"
          data-comment="${escapeHTML(post.id)}">
          ✎<span>COMMENT</span>
        </button>
      </div>
    </article>
  `;
}

$("publishPost")?.addEventListener("click", async () => {
  if (!currentUser) {
    return say("postStatus", "আগে লগইন করুন।");
  }

  const text = clean($("postText").value);
  const imageURL = clean($("postImage").value);
  const videoURL = clean($("postVideo").value);

  if (!text && !imageURL && !videoURL) {
    return say("postStatus", "পোস্টের লেখা অথবা মিডিয়া URL দিন।");
  }

  if (imageURL && !validHttps(imageURL)) {
    return say("postStatus", "ছবির URL HTTPS হতে হবে।");
  }

  if (videoURL && !validHttps(videoURL)) {
    return say("postStatus", "ভিডিওর URL HTTPS হতে হবে।");
  }

  try {
    await set(push(ref(db, "posts")), {
      authorUid: currentUser.uid,
      authorName:
        currentUser.displayName || currentUser.email,
      text,
      imageURL,
      videoURL,
      imageAlt: "পোস্টের ছবি",
      likeCount: 0,
      status: "published",
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    $("postText").value = "";
    $("postImage").value = "";
    $("postVideo").value = "";

    say("postStatus", "পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    say("postStatus", friendlyError(error));
  }
});

$("clearPost")?.addEventListener("click", () => {
  $("postText").value = "";
  $("postImage").value = "";
  $("postVideo").value = "";

  say("postStatus", "লেখা মুছে ফেলা হয়েছে।");
});