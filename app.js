
/* =========================================================
   AYNA BOOK — MAIN APPLICATION
   Firebase SDK 11.6.0
   Firebase Spark compatible frontend
   ========================================================= */

import { initializeApp, getApps } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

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
  onValue,
  query,
  orderByChild,
  limitToLast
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

const $ = id => document.getElementById(id);
const clean = value => String(value ?? "").trim();
const now = () => Date.now();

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

const state = {
  user: null,
  listeners: new Map(),
  currentChatUid: "",
  currentPage: "feed",
  fontScale: 1,
  recognition: null,
  rtc: null,
  fcm: null,
  incoming: null
};

/* 2. SECURITY AND UTILITIES */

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

function status(id, message) {
  const element = $(id);
  if (element) element.textContent = String(message ?? "");
}

function requireLogin() {
  if (state.user) return true;

  status("authMessage", "এই কাজের জন্য আগে লগইন করুন।");
  showPage("settings");
  return false;
}

function friendlyError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইলে আগে অ্যাকাউন্ট তৈরি হয়েছে।",

    "auth/invalid-email":
      "ইমেইল ঠিকানা সঠিক নয়।",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড দিন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "PERMISSION_DENIED":
      "Firebase Rules এই কাজের অনুমতি দেয়নি।"
  };

  return messages[code] || error?.message ||
    "একটি অপ্রত্যাশিত সমস্যা হয়েছে।";
}

function listen(key, path, callback, errorId) {
  stopListener(key);

  const unsubscribe = onValue(
    ref(db, path),
    callback,
    error => {
      console.error("AYNA listener:", key, error);

      if (errorId) {
        status(errorId, friendlyError(error));
      }
    }
  );

  state.listeners.set(key, unsubscribe);
}

function stopListener(key) {
  const unsubscribe = state.listeners.get(key);

  if (unsubscribe) unsubscribe();

  state.listeners.delete(key);
}

function stopAllListeners() {
  for (const key of [...state.listeners.keys()]) {
    stopListener(key);
  }
}

/* 3. EIGHT-PAGE NAVIGATION */

function showPage(name) {
  if (!PAGE_NAMES.includes(name)) return;

  state.currentPage = name;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.toggle(
      "active",
      page.id === `page-${name}`
    );
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    const active = button.dataset.page === name;

    button.setAttribute(
      "aria-current",
      active ? "page" : "false"
    );
  });

  closeDrawer();

  const heading = $(`page-${name}`)?.querySelector("h2");

  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

/* Drawer */

function openDrawer() {
  $("drawer")?.classList.add("open");
  $("drawerBack")?.classList.add("open");
  $("drawerBack")?.removeAttribute("hidden");

  $("drawer")?.setAttribute("aria-hidden", "false");
  $("menuBtn")?.setAttribute("aria-expanded", "true");

  $("closeMenu")?.focus();
}

function closeDrawer() {
  $("drawer")?.classList.remove("open");
  $("drawerBack")?.classList.remove("open");

  $("drawer")?.setAttribute("aria-hidden", "true");
  $("menuBtn")?.setAttribute("aria-expanded", "false");

  $("drawerBack")?.setAttribute("hidden", "");
}

$("menuBtn")?.addEventListener("click", openDrawer);
$("closeMenu")?.addEventListener("click", closeDrawer);
$("drawerBack")?.addEventListener("click", closeDrawer);

$("brandHome")?.addEventListener("click", event => {
  event.preventDefault();
  showPage("feed");
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeDrawer();
});

/* Horizontal swipe page navigation.
   Vertical scrolling remains available for page content. */

let touchStartX = 0;
let touchStartY = 0;

document.addEventListener("touchstart", event => {
  const touch = event.changedTouches[0];

  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
}, { passive: true });

document.addEventListener("touchend", event => {
  const touch = event.changedTouches[0];

  const dx = touch.clientX - touchStartX;
  const dy = touch.clientY - touchStartY;

  if (Math.abs(dx) < 90 || Math.abs(dx) < Math.abs(dy) * 1.4) {
    return;
  }

  const index = PAGE_NAMES.indexOf(state.currentPage);

  if (dx < 0 && index < PAGE_NAMES.length - 1) {
    showPage(PAGE_NAMES[index + 1]);
  } else if (dx > 0 && index > 0) {
    showPage(PAGE_NAMES[index - 1]);
  }
}, { passive: true });

/* 4. FIREBASE CONNECTION INDICATOR */

onValue(
  ref(db, ".info/connected"),
  snapshot => {
    const connected = snapshot.val() === true;

    $("firebaseLed")?.classList.toggle("online", connected);
    $("firebaseLed")?.classList.toggle("offline", !connected);

    status(
      "connectionText",
      connected ? "Firebase connected" : "Firebase offline"
    );

    status(
      "drawerConnection",
      connected ? "Firebase: Connected ✓" : "Firebase: Disconnected"
    );

    status(
      "serviceStatus",
      connected
        ? "Realtime Database সংযুক্ত।"
        : "Database সংযোগ পাওয়া যাচ্ছে না।"
    );
  },
  () => {
    $("firebaseLed")?.classList.add("offline");
  }
);

/* 5. AUTHENTICATION */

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
    const credential = await createUserWithEmailAndPassword(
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
  const email = clean($("authEmail")?.value).toLowerCase();
  const password = $("authPassword")?.value || "";

  if (!email || !password) {
    status("authMessage", "ইমেইল ও পাসওয়ার্ড লিখুন।");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    status("authMessage", "লগইন সফল হয়েছে।");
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
    status("authMessage", "পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    status("authMessage", friendlyError(error));
  }
});

async function cleanupCallAndPush() {
  try {
    if (state.incoming?.stopIncomingCallNotifications) {
      state.incoming.stopIncomingCallNotifications();
    }
  } catch (error) {
    console.warn("Incoming call cleanup:", error);
  }

  try {
    if (state.fcm?.stopAYNAFCMListener) {
      state.fcm.stopAYNAFCMListener();
    }
  } catch (error) {
    console.warn("FCM listener cleanup:", error);
  }

  try {
    if (state.fcm?.removeAYNAFCMToken) {
      await state.fcm.removeAYNAFCMToken();
    }
  } catch (error) {
    console.warn("FCM token cleanup:", error);
  }

  try {
    if (state.rtc?.endCall) {
      await state.rtc.endCall();
    }
  } catch (error) {
    console.warn("Call cleanup:", error);
  }
}

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await cleanupCallAndPush();
    stopAllListeners();
    await signOut(auth);

    status("authMessage", "লগআউট সম্পন্ন হয়েছে।");
  } catch (error) {
    status("authMessage", friendlyError(error));
  }
});

/* 6. AUTH STATE */

onAuthStateChanged(auth, async user => {
  state.user = user;

  if (!user) {
    stopAllListeners();

    status("authStatus", "আপনি লগইন করেননি।");
    status("feedList", "পোস্ট দেখতে লগইন করুন।");
    status("friendsList", "বন্ধু দেখতে লগইন করুন।");
    status("groupsList", "গ্রুপ দেখতে লগইন করুন।");
    status("messagesList", "বার্তা দেখতে লগইন করুন।");
    return;
  }

  status("authStatus", `লগইন: ${user.email || user.uid}`);
  status("authMessage", "সফলভাবে লগইন হয়েছে।");

  loadProfile();
  listenFeed();
  listenMedia();
  listenNotifications();
  listenFriendsAndGroups();

  await loadCallModules();
});

/* 7. PROFILE */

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
    status("profileStatus", "নাম ২–৮০ অক্ষরের মধ্যে দিন।");
    return;
  }

  if (photoURL && !safeHttps(photoURL)) {
    status("profileStatus", "ছবির URL HTTPS হতে হবে।");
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

/* 8. POSTS AND FEED */

function listenFeed() {
  const feedQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(60)
  );

  stopListener("feed");

  const unsubscribe = onValue(
    feedQuery,
    snapshot => {
      const posts = [];

      snapshot.forEach(child => {
        posts.push({
          id: child.key,
          ...child.val()
        });
      });

      posts.reverse();

      const list = $("feedList");

      if (list) {
        list.innerHTML = posts.map(renderPost).join("") ||
          "এখনো কোনো পোস্ট নেই।";
      }
    },
    error => status("postStatus", friendlyError(error))
  );

  state.listeners.set("feed", unsubscribe);
}

function renderPost(post) {
  const image = post.imageURL && safeHttps(post.imageURL)
    ? `<img class="post-media" src="${html(post.imageURL)}" alt="${html(post.imageAlt || "পোস্টের ছবি")}" loading="lazy">`
    : "";

  const video = post.videoURL && safeHttps(post.videoURL)
    ? `<video class="post-media" controls playsinline preload="metadata"><source src="${html(post.videoURL)}"></video>`
    : "";

  const likes = post.likes || {};
  const count = Object.keys(likes).length;
  const mine = !!(state.user && likes[state.user.uid]);
  const owner = !!(state.user && post.authorUid === state.user.uid);

  return `
    <article class="post" data-post-id="${html(post.id)}">
      <header class="post-head">
        <strong>${html(post.authorName || "AYNA BOOK ব্যবহারকারী")}</strong>

        <button class="post-more"
          type="button"
          data-post-menu="${html(post.id)}"
          aria-label="পোস্টের আরও অপশন"
          aria-haspopup="menu">⋯</button>

        <div class="post-menu hide"
          role="menu"
          data-menu-for="${html(post.id)}">

          <button type="button" data-save="${html(post.id)}" role="menuitem">
            🔖 Save
          </button>

          <button type="button" data-copy="${html(post.id)}" role="menuitem">
            🔗 Copy link
          </button>

          ${owner
            ? `<button type="button" data-delete="${html(post.id)}" role="menuitem">🗑 Delete</button>`
            : `<button type="button" data-report="${html(post.id)}" role="menuitem">⚑ Report</button>`
          }
        </div>
      </header>

      <p>${html(post.text || "")}</p>
      ${image}
      ${video}

      <p class="muted">${count}টি প্রতিক্রিয়া</p>

      <div class="actions">
        <button class="action"
          data-react="${html(post.id)}"
          aria-pressed="${mine}"
          aria-label="প্রতিক্রিয়া দিন">
          ${mine ? "👍" : "♡"}
        </button>

        <button class="action"
          data-comment="${html(post.id)}"
          aria-label="মন্তব্য করুন">💬</button>

        <button class="action"
          data-share="${html(post.id)}"
          aria-label="শেয়ার করুন">↗</button>
      </div>
    </article>
  `;
}

$("feedList")?.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;

  const id = button.dataset.react ||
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

$("publishPost")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const text = clean($("postText")?.value);
  const imageURL = clean($("postImage")?.value);
  const videoURL = clean($("postVideo")?.value);

  if (!text && !imageURL && !videoURL) {
    status("postStatus", "লেখা অথবা মিডিয়া দিন।");
    return;
  }

  if (imageURL && !safeHttps(imageURL)) {
    status("postStatus", "ছবির URL HTTPS হতে হবে।");
    return;
  }

  if (videoURL && !safeHttps(videoURL)) {
    status("postStatus", "ভিডিওর URL HTTPS হতে হবে।");
    return;
  }

  try {
    await set(push(ref(db, "posts")), {
      authorUid: state.user.uid,
      authorName: state.user.displayName ||
        state.user.email || "AYNA User",
      text,
      imageURL,
      videoURL,
      imageAlt: "পোস্টের ছবি",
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

  status("postStatus", "লেখা পরিষ্কার হয়েছে।");
});

async function toggleReaction(postId) {
  if (!requireLogin()) return;

  const reactionRef = ref(
    db,
    `posts/${postId}/likes/${state.user.uid}`
  );

  try {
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

async function addComment(postId) {
  if (!requireLogin()) return;

  const text = clean(prompt("আপনার মন্তব্য লিখুন:"));

  if (!text || text.length > 2000) return;

  try {
    await set(push(ref(db, `comments/${postId}`)), {
      uid: state.user.uid,
      name: state.user.displayName || "AYNA User",
      text,
      createdAt: now()
    });

    status("postStatus", "মন্তব্য প্রকাশিত হয়েছে।");

  } catch (error) {
    status("postStatus", friendlyError(error));
  }
}

async function deletePost(postId) {
  if (!requireLogin()) return;

  if (!confirm("আপনার পোস্ট মুছে ফেলবেন?")) return;

  try {
    await remove(ref(db, `posts/${postId}`));
    status("postStatus", "পোস্ট মুছে ফেলা হয়েছে।");
  } catch (error) {
    status("postStatus", friendlyError(error));
  }
}

async function savePost(postId) {
  if (!requireLogin()) return;

  try {
    await set(
      ref(db, `savedPosts/${state.user.uid}/${postId}`),
      {
        postId,
        savedAt: now()
      }
    );

    status("postStatus", "পোস্ট সংরক্ষণ হয়েছে।");

  } catch (error) {
    status("postStatus", friendlyError(error));
  }
}

async function copyPostLink(postId) {
  const url =
    `${location.origin}${location.pathname}#post-${encodeURIComponent(postId)}`;

  try {
    await navigator.clipboard.writeText(url);
    status("postStatus", "পোস্ট লিংক কপি হয়েছে।");
  } catch {
    status("postStatus", "কপি করা যায়নি।");
  }
}

async function sharePost(postId) {
  const url =
    `${location.origin}${location.pathname}#post-${encodeURIComponent(postId)}`;

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK",
        url
      });
    } else {
      await navigator.clipboard.writeText(url);
      status("postStatus", "শেয়ার লিংক কপি হয়েছে।");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      status("postStatus", friendlyError(error));
    }
  }
}

async function reportPost(postId) {
  if (!requireLogin()) return;

  const reason = clean(prompt("রিপোর্টের কারণ লিখুন:"));
  if (!reason) return;

  try {
    await set(push(ref(db, "reports")), {
      postId,
      reporterUid: state.user.uid,
      reason: reason.slice(0, 500),
      createdAt: now()
    });

    status("postStatus", "রিপোর্ট জমা হয়েছে।");

  } catch (error) {
    status("postStatus", friendlyError(error));
  }
}

/* 9. FRIENDS AND GROUPS */

$("addFriend")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const email = clean($("friendEmail")?.value).toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    status("friendsList", "সঠিক ইমেইল লিখুন।");
    return;
  }

  if (email === state.user.email?.toLowerCase()) {
    status("friendsList", "নিজেকে বন্ধু অনুরোধ পাঠানো যাবে না।");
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
      "অনুরোধ সংরক্ষিত হয়েছে। প্রাপককে পৌঁছাতে Backend workflow প্রয়োজন।"
    );

  } catch (error) {
    status("friendsList", friendlyError(error));
  }
});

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
          ? items.map(item => `${item.toEmail} — ${item.status}`).join("\n")
          : "এখনো কোনো পাঠানো অনুরোধ নেই।"
      );
    },
    "friendsList"
  );

  listen("groups", "groups", snapshot => {
    const groups = [];

    snapshot.forEach(child => {
      const group = child.val() || {};

      if (
        group.ownerUid === state.user.uid ||
        group.members?.[state.user.uid]
      ) {
        groups.push(group);
      }
    });

    status(
      "groupsList",
      groups.length
        ? groups.map(group => group.name).join("\n")
        : "আপনার কোনো গ্রুপ নেই।"
    );
  }, "groupsList");
}

$("createGroup")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const name = clean($("groupName")?.value);

  if (name.length < 2 || name.length > 100) {
    status("groupsList", "গ্রুপের নাম ২–১০০ অক্ষরের মধ্যে দিন।");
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

/* 10. MESSENGER */

function chatKey(uidA, uidB) {
  return [uidA, uidB].sort().join("_");
}

function listenChat(otherUid) {
  if (!state.user || !otherUid) return;

  state.currentChatUid = otherUid;

  const key = chatKey(state.user.uid, otherUid);

  listen("chat", `chats/${key}/messages`, snapshot => {
    const messages = [];

    snapshot.forEach(child => {
      messages.push(child.val());
    });

    messages.sort(
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    );

    status(
      "messagesList",
      messages.length
        ? messages.map(message =>
            `${message.senderName || "ব্যবহারকারী"}: ${message.text || ""}`
          ).join("\n")
        : "এখনো কোনো বার্তা নেই।"
    );

  }, "messagesList");
}

$("chatUid")?.addEventListener("change", () => {
  if (!requireLogin()) return;

  const uid = clean($("chatUid")?.value);

  if (!uid || uid === state.user.uid) {
    status("messagesList", "অন্য ব্যবহারকারীর সঠিক UID দিন।");
    return;
  }

  listenChat(uid);
});

$("sendMessage")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const otherUid = clean($("chatUid")?.value);
  const text = clean($("messageText")?.value);

  if (!otherUid || otherUid === state.user.uid || !text) {
    status("messagesList", "প্রাপকের UID ও বার্তা লিখুন।");
    return;
  }

  const key = chatKey(state.user.uid, otherUid);

  try {
    await set(push(ref(db, `chats/${key}/messages`)), {
      senderUid: state.user.uid,
      senderName: state.user.displayName || "AYNA User",
      text,
      createdAt: now()
    });

    $("messageText").value = "";
    status("messagesList", "বার্তা পাঠানো হয়েছে।");

  } catch (error) {
    status(
      "messagesList",
      "চ্যাট সদস্যপদ অনুমোদিত নয়। Backend-এ chatMembers তৈরি করতে হবে।"
    );
    console.error(error);
  }
});

/* 11. MEDIA */

function listenMedia() {
  listen("media", "media", snapshot => {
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
      element.innerHTML = items.map(item => `
        <div class="card">
          <strong>${html(item.title || "মিডিয়া")}</strong>
          <p>
            <a href="${html(item.url)}"
              target="_blank"
              rel="noopener noreferrer">মিডিয়া খুলুন</a>
          </p>
        </div>
      `).join("") || "এখনো কোনো মিডিয়া নেই।";
    }

  }, "mediaList");
}

$("publishMedia")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const title = clean($("mediaTitle")?.value);
  const url = clean($("mediaUrl")?.value);

  if (!title || !safeHttps(url)) {
    status("mediaList", "মিডিয়ার নাম ও সঠিক HTTPS URL দিন।");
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

function playMediaUrl(url) {
  if (!safeHttps(url)) {
    status("mediaList", "সঠিক HTTPS URL দিন।");
    return;
  }

  const video = $("videoPlayer");
  const audio = $("audioPlayer");

  const isAudio =
    /\.(mp3|m4a|aac|ogg|opus|flac)(\?|$)/i.test(url);

  const player = isAudio ? audio : video;
  const other = isAudio ? video : audio;

  if (!player) return;

  if (other) {
    other.pause();
    other.classList.add("hide");
  }

  player.src = url;
  player.classList.remove("hide");

  player.play().catch(() => {
    status("mediaList", "Play বাটন চাপুন অথবা মিডিয়া URL পরীক্ষা করুন।");
  });
}

$("playMedia")?.addEventListener("click", () => {
  playMediaUrl(clean($("mediaUrl")?.value));
});

/* 12. AI ASSISTANT */

async function askAI(promptText, moduleName = "general") {
  const endpoint = clean($("aiEndpoint")?.value);

  if (!safeHttps(endpoint)) {
    throw new Error("AI চালাতে HTTPS Backend endpoint দিন।");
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
    throw new Error(`AI server error: ${response.status}`);
  }

  const data = await response.json();

  return String(
    data.reply || data.text || data.answer || "AI উত্তর দেয়নি।"
  );
}

$("runAI")?.addEventListener("click", async () => {
  const promptText = clean($("aiPrompt")?.value);

  if (!promptText) {
    status("aiOutput", "AI-কে নির্দেশনা লিখুন।");
    return;
  }

  status("aiOutput", "AI উত্তর তৈরি করছে…");

  try {
    status("aiOutput", await askAI(promptText, "assistant"));
  } catch (error) {
    status("aiOutput", friendlyError(error));
  }
});

$("aiWrite")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const field = $("postText");

  const promptText = clean(field?.value) ||
    "বাংলায় একটি সুন্দর সামাজিক পোস্ট লিখুন।";

  status("postStatus", "AI খসড়া তৈরি করছে…");

  try {
    field.value = await askAI(promptText, "post-writing");
    status("postStatus", "AI খসড়া তৈরি হয়েছে। প্রকাশের আগে যাচাই করুন।");
  } catch (error) {
    status("postStatus", friendlyError(error));
  }
});

/* 13. NOTIFICATIONS */

function listenNotifications() {
  listen(
    "notifications",
    `notifications/${state.user.uid}`,
    snapshot => {
      const items = [];

      snapshot.forEach(child => {
        items.push(child.val());
      });

      items.sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );

      status(
        "notificationList",
        items.length
          ? items.map(item => item.message || item.text || "নতুন নোটিফিকেশন").join("\n")
          : "নতুন কোনো নোটিফিকেশন নেই।"
      );
    },
    "notificationList"
  );
}

/* 14. FCM PUSH NOTIFICATIONS */

async function loadCallModules() {
  if (!state.user) return;

  try {
    state.rtc = await import("./webrtc.js");
  } catch (error) {
    console.warn("WebRTC module unavailable:", error);
  }

  try {
    state.incoming = await import("./incoming-call.js");

    if (state.incoming.startIncomingCallNotifications) {
      state.incoming.startIncomingCallNotifications();
    }
  } catch (error) {
    console.warn("Incoming call module unavailable:", error);
  }

  try {
    state.fcm = await import("./fcm.js");
  } catch (error) {
    console.warn("FCM module unavailable:", error);
  }
}

$("enableCallNotifications")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  try {
    if (!state.fcm) {
      state.fcm = await import("./fcm.js");
    }

    if (!state.fcm.initializeAYNAFCM) {
      throw new Error("fcm.js-এ initializeAYNAFCM পাওয়া যায়নি।");
    }

    await state.fcm.initializeAYNAFCM();

    status("fcmStatus", "FCM চালু করার অনুরোধ সম্পন্ন হয়েছে।");

  } catch (error) {
    status("fcmStatus", friendlyError(error));
  }
});

/* Foreground push event from fcm.js */

window.addEventListener("ayna:incoming-push", event => {
  const data = event.detail || {};

  status(
    "aynaPushNotification",
    `${data.callerName || "কেউ একজন"} আপনাকে কল করছেন।`
  );

  $("aynaPushNotification")?.removeAttribute("hidden");

  showPage("chat");
});

/* 15. WEBRTC CALL CONTROL */

async function sendIncomingCallPush(callId) {
  const backendURL = "https://YOUR-AYNA-BOOK-BACKEND";

  if (backendURL.includes("YOUR-AYNA-BOOK-BACKEND")) {
    status(
      "callStatus",
      "FCM Backend URL বসানো হয়নি। কলের জন্য Push পাঠানো যাবে না।"
    );
    return;
  }

  const token = await state.user.getIdToken();

  const response = await fetch(
    `${backendURL}/api/send-incoming-call`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ callId })
    }
  );

  if (!response.ok) {
    throw new Error(`FCM Backend error: ${response.status}`);
  }
}

async function beginCall(videoEnabled) {
  if (!requireLogin()) return;

  const otherUid = clean($("chatUid")?.value);

  if (!otherUid || otherUid === state.user.uid) {
    status("callStatus", "প্রাপকের সঠিক Firebase UID দিন।");
    return;
  }

  if (!state.rtc?.startCall) {
    status("callStatus", "WebRTC module পাওয়া যায়নি।");
    return;
  }

  try {
    status("callStatus", "কল তৈরি হচ্ছে…");

    const result = await state.rtc.startCall(
      otherUid,
      videoEnabled
    );

    const callId =
      typeof result === "string"
        ? result
        : result?.callId || result?.id;

    if (!callId) {
      throw new Error(
        "WebRTC startCall থেকে callId পাওয়া যায়নি।"
      );
    }

    $("videoCallPanel")?.classList.remove("hide");

    status(
      "callStatus",
      videoEnabled
        ? "ভিডিও কল করা হচ্ছে…"
        : "অডিও কল করা হচ্ছে…"
    );

    await sendIncomingCallPush(callId);

  } catch (error) {
    status("callStatus", friendlyError(error));
    console.error("Call start error:", error);
  }
}

$("startAudioCall")?.addEventListener("click", () => {
  beginCall(false);
});

$("startVideoCall")?.addEventListener("click", () => {
  beginCall(true);
});

$("endCall")?.addEventListener("click", async () => {
  try {
    await state.rtc?.endCall?.();

    $("videoCallPanel")?.classList.add("hide");
    status("callStatus", "কল শেষ হয়েছে।");

  } catch (error) {
    status("callStatus", friendlyError(error));
  }
});

$("toggleMic")?.addEventListener("click", () => {
  try {
    state.rtc?.toggleMicrophone?.();
  } catch (error) {
    status("callStatus", friendlyError(error));
  }
});

$("toggleCamera")?.addEventListener("click", () => {
  try {
    state.rtc?.toggleCamera?.();
  } catch (error) {
    status("callStatus", friendlyError(error));
  }
});

/* 16. ACCESSIBILITY */

$("themeToggle")?.addEventListener("click", () => {
  const light = document.body.dataset.theme !== "light";

  document.body.dataset.theme = light ? "light" : "dark";

  status(
    "accessStatus",
    light ? "Light mode চালু হয়েছে।" : "Dark mode চালু হয়েছে।"
  );
});

$("fontUp")?.addEventListener("click", () => {
  state.fontScale = Math.min(1.6, state.fontScale + 0.1);

  document.documentElement.style.fontSize =
    `${state.fontScale * 100}%`;

  status("accessStatus", "লেখার আকার বড় হয়েছে।");
});

$("fontDown")?.addEventListener("click", () => {
  state.fontScale = Math.max(0.8, state.fontScale - 0.1);

  document.documentElement.style.fontSize =
    `${state.fontScale * 100}%`;

  status("accessStatus", "লেখার আকার ছোট হয়েছে।");
});

function speak(text) {
  if (!("speechSynthesis" in window)) {
    status("accessStatus", "এই ব্রাউজারে Text-to-Speech নেই।");
    return;
  }

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "bn-BD";

  speechSynthesis.speak(utterance);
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
  speak(active?.innerText || document.body.innerText);
});

$("stopSpeech")?.addEventListener("click", () => {
  speechSynthesis?.cancel();
  state.recognition?.stop();

  status("accessStatus", "ভয়েস বন্ধ করা হয়েছে।");
});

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

  state.recognition?.stop();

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
      status("accessStatus", `ভয়েস কমান্ড: ${match[0]}`);
    } else {
      status("accessStatus", `শোনা হয়েছে: ${phrase}`);
    }
  };

  recognition.onerror = event => {
    status("accessStatus", `ভয়েস সমস্যা: ${event.error}`);
  };

  recognition.start();

  status("accessStatus", "শুনছি… পেজের নাম বলুন।");
});

/* 17. PUBLIC API */

window.AYNA_BOOK = Object.freeze({
  app,
  auth,
  db,
  showPage,
  askAI,

  get currentUser() {
    return state.user;
  },

  get currentPage() {
    return state.currentPage;
  },

  get firebaseConnected() {
    return $("firebaseLed")?.classList.contains("online") || false;
  }
});

/* INITIAL PAGE */

showPage("feed");

console.info(
  "AYNA BOOK initialized. Firebase, eight-page navigation and optional call modules loaded."
);
