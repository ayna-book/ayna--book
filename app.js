
import {
  initializeApp,
  getApps
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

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

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const $ = id => document.getElementById(id);
const clean = value => String(value ?? "").trim();
const now = () => Date.now();

const state = {
  user: null,
  unsub: {},
  fontScale: 1,
  recognition: null
};

function msg(id, value) {
  const element = $(id);
  if (element) element.textContent = String(value ?? "");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

function isHttps(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function errorText(error) {
  const known = {
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আগে থেকেই আছে।",
    "auth/invalid-email": "ইমেইল ঠিকানা সঠিক নয়।",
    "auth/weak-password": "কমপক্ষে ৮ অক্ষরের শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "PERMISSION_DENIED": "Firebase Rules এই কাজের অনুমতি দেয়নি।"
  };

  return known[error?.code] || error?.message || "একটি সমস্যা হয়েছে।";
}

function requireUser() {
  if (state.user) return true;

  msg("authMessage", "এই কাজের জন্য আগে লগইন করুন।");
  showPage("feed");
  return false;
}

function listen(key, path, callback, errorId) {
  state.unsub[key]?.();

  state.unsub[key] = onValue(
    ref(db, path),
    callback,
    error => {
      if (errorId) msg(errorId, errorText(error));
      console.error("AYNA BOOK:", key, error);
    }
  );
}

function stopAll() {
  Object.values(state.unsub).forEach(unsubscribe => unsubscribe?.());
  state.unsub = {};
}

/* Drawer and navigation */

const pageNames = [
  "feed",
  "profile",
  "friends",
  "chat",
  "media",
  "ai",
  "notifications"
];

function openDrawer() {
  $("drawer")?.classList.add("open");
  $("drawerBack").hidden = false;
  $("menuBtn")?.setAttribute("aria-expanded", "true");

  document.body.classList.add("drawer-open");
  $("drawer")?.setAttribute("aria-hidden", "false");

  $("closeMenu")?.focus();
}

function closeDrawer() {
  $("drawer")?.classList.remove("open");
  $("drawerBack").hidden = true;
  $("menuBtn")?.setAttribute("aria-expanded", "false");

  document.body.classList.remove("drawer-open");
  $("drawer")?.setAttribute("aria-hidden", "true");
}

function showPage(name) {
  if (!pageNames.includes(name)) return;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.toggle("active", page.id === `page-${name}`);
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    button.setAttribute(
      "aria-current",
      button.dataset.page === name ? "page" : "false"
    );
  });

  closeDrawer();

  const heading = $(`page-${name}`)?.querySelector("h1");
  heading?.setAttribute("tabindex", "-1");
  heading?.focus({ preventScroll: true });
}

$("menuBtn")?.addEventListener("click", openDrawer);

$("closeMenu")?.addEventListener("click", () => {
  closeDrawer();
  $("menuBtn")?.focus();
});

$("drawerBack")?.addEventListener("click", closeDrawer);

$("brandHome")?.addEventListener("click", () => showPage("feed"));

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeDrawer();
});

/* Firebase connection indicator */

onValue(ref(db, ".info/connected"), snapshot => {
  const online = snapshot.val() === true;

  $("firebaseLed")?.classList.toggle("online", online);
  $("firebaseLed")?.classList.toggle("offline", !online);

  $("firebaseLed")?.setAttribute(
    "aria-label",
    online ? "Firebase সংযুক্ত" : "Firebase বিচ্ছিন্ন"
  );

  msg("connectionText", online ? "Online" : "Offline");
  msg("drawerConnection", online ? "Firebase: Connected ✓" : "Firebase: Disconnected");
  msg("serviceStatus", online
    ? "Realtime Database সংযুক্ত।"
    : "Database সংযোগ পাওয়া যাচ্ছে না।"
  );
}, () => {
  msg("connectionText", "Offline");
});

/* Authentication */

$("registerBtn")?.addEventListener("click", async () => {
  const name = clean($("authName")?.value);
  const email = clean($("authEmail")?.value).toLowerCase();
  const password = $("authPassword")?.value || "";

  if (
    name.length < 2 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 8
  ) {
    msg("authMessage", "নাম, সঠিক ইমেইল এবং অন্তত ৮ অক্ষরের পাসওয়ার্ড দিন।");
    return;
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);

    await updateProfile(credential.user, { displayName: name });

    await set(ref(db, `users/${credential.user.uid}`), {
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
    });

    msg("authMessage", "নিবন্ধন সম্পন্ন হয়েছে।");
  } catch (error) {
    msg("authMessage", errorText(error));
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
    msg("authMessage", errorText(error));
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    closeDrawer();
    msg("authMessage", "লগআউট সম্পন্ন হয়েছে।");
  } catch (error) {
    msg("authMessage", errorText(error));
  }
});

$("resetBtn")?.addEventListener("click", async () => {
  const email = clean($("authEmail")?.value).toLowerCase();

  if (!email) {
    msg("accessStatus", "পাসওয়ার্ড রিসেটের জন্য লগইন অংশে ইমেইল লিখুন।");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    msg("accessStatus", "পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    msg("accessStatus", errorText(error));
  }
});

onAuthStateChanged(auth, user => {
  state.user = user;
  stopAll();

  if (!user) {
    msg("authStatus", "আপনি লগইন করেননি।");
    msg("feedList", "পোস্ট দেখতে লগইন করুন।");
    msg("friendsList", "বন্ধু অনুরোধ দেখতে লগইন করুন।");
    msg("groupsList", "গ্রুপ দেখতে লগইন করুন।");
    msg("notificationList", "নোটিফিকেশন দেখতে লগইন করুন।");
    return;
  }

  msg("authStatus", `লগইন: ${user.email || user.uid}`);
  msg("authMessage", "সফলভাবে লগইন হয়েছে।");

  loadProfile();
  listenFeed();
  listenFriendsAndGroups();
  listenMedia();
  listenNotifications();
});

/* Profile */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snapshot = await get(ref(db, `users/${state.user.uid}`));
    const profile = snapshot.val() || {};

    $("profileName").value = profile.fullName || state.user.displayName || "";
    $("profileBio").value = profile.bio || "";
    $("profilePhoto").value = profile.photoURL || "";
  } catch (error) {
    msg("profileStatus", errorText(error));
  }
}

$("saveProfile")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const fullName = clean($("profileName").value);
  const bio = clean($("profileBio").value);
  const photoURL = clean($("profilePhoto").value);

  if (fullName.length < 2 || fullName.length > 80) {
    msg("profileStatus", "নাম ২–৮০ অক্ষরের মধ্যে দিন।");
    return;
  }

  if (photoURL && !isHttps(photoURL)) {
    msg("profileStatus", "প্রোফাইল ছবির লিংক HTTPS হতে হবে।");
    return;
  }

  try {
    await update(ref(db, `users/${state.user.uid}`), {
      fullName,
      bio,
      photoURL,
      updatedAt: now()
    });

    await updateProfile(state.user, {
      displayName: fullName,
      photoURL: photoURL || null
    });

    msg("profileStatus", "প্রোফাইল সংরক্ষণ হয়েছে।");
  } catch (error) {
    msg("profileStatus", errorText(error));
  }
});

/* Feed and posts */

function listenFeed() {
  listen("feed", "posts", snapshot => {
    const posts = [];

    snapshot.forEach(child => {
      posts.push({ id: child.key, ...child.val() });
    });

    posts.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    $("feedList").innerHTML =
      posts.slice(0, 60).map(renderPost).join("") || "এখনো কোনো পোস্ট নেই।";
  }, "postStatus");
}

function renderPost(post) {
  const image = post.imageURL && isHttps(post.imageURL)
    ? `<img class="post-media" src="${escapeHTML(post.imageURL)}"
        alt="${escapeHTML(post.imageAlt || "পোস্টের ছবি")}" loading="lazy">`
    : "";

  const video = post.videoURL && isHttps(post.videoURL)
    ? `<video class="post-media" controls playsinline preload="metadata">
        <source src="${escapeHTML(post.videoURL)}">
      </video>`
    : "";

  const liked = !!(state.user && post.likes?.[state.user.uid]);
  const owner = !!(state.user && post.authorUid === state.user.uid);

  return `
    <article class="post" data-id="${escapeHTML(post.id)}">
      <div class="post-head">
        <strong>${escapeHTML(post.authorName || "AYNA BOOK ব্যবহারকারী")}</strong>
        <span class="small-note">${new Date(post.createdAt || Date.now()).toLocaleString("bn-BD")}</span>
      </div>
      <p>${escapeHTML(post.text || "")}</p>
      ${image}
      ${video}
      <div class="post-actions">
        <button type="button" data-like="${escapeHTML(post.id)}"
          aria-pressed="${liked}">
          ${liked ? "👍 পছন্দ হয়েছে" : "♡ পছন্দ"}
        </button>
        ${owner ? `<button type="button" data-delete="${escapeHTML(post.id)}">🗑 মুছুন</button>` : ""}
      </div>
    </article>
  `;
}

$("feedList")?.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;

  const id = button.dataset.like || button.dataset.delete;
  if (!id || !requireUser()) return;

  try {
    if (button.dataset.like) {
      const likeRef = ref(db, `posts/${id}/likes/${state.user.uid}`);
      const snapshot = await get(likeRef);

      if (snapshot.exists()) {
        await remove(likeRef);
      } else {
        await set(likeRef, true);
      }
    } else if (button.dataset.delete && confirm("আপনার পোস্টটি মুছে ফেলবেন?")) {
      await remove(ref(db, `posts/${id}`));
    }
  } catch (error) {
    msg("postStatus", errorText(error));
  }
});

$("publishPost")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const text = clean($("postText").value);
  const imageURL = clean($("postImage").value);
  const videoURL = clean($("postVideo").value);

  if (!text && !imageURL && !videoURL) {
    msg("postStatus", "লেখা অথবা HTTPS মিডিয়া URL দিন।");
    return;
  }

  if (imageURL && !isHttps(imageURL)) {
    msg("postStatus", "ছবির URL HTTPS হতে হবে।");
    return;
  }

  if (videoURL && !isHttps(videoURL)) {
    msg("postStatus", "ভিডিওর URL HTTPS হতে হবে।");
    return;
  }

  try {
    await set(push(ref(db, "posts")), {
      authorUid: state.user.uid,
      authorName: state.user.displayName || state.user.email || "AYNA User",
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
      $(id).value = "";
    });

    msg("postStatus", "পোস্ট প্রকাশিত হয়েছে।");
  } catch (error) {
    msg("postStatus", errorText(error));
  }
});

$("clearPost")?.addEventListener("click", () => {
  ["postText", "postImage", "postVideo"].forEach(id => {
    $(id).value = "";
  });

  msg("postStatus", "লেখা মুছে ফেলা হয়েছে।");
});

/* Friends and groups */

$("addFriend")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const email = clean($("friendEmail").value).toLowerCase();

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email === state.user.email?.toLowerCase()
  ) {
    msg("friendsList", "সঠিক অন্য ব্যক্তির ইমেইল দিন।");
    return;
  }

  try {
    await set(push(ref(db, `friendRequests/${state.user.uid}`)), {
      fromUid: state.user.uid,
      toEmail: email,
      status: "pending",
      createdAt: now()
    });

    msg("friendsList", "অনুরোধ সংরক্ষিত হয়েছে।");
  } catch (error) {
    msg("friendsList", errorText(error));
  }
});

function listenFriendsAndGroups() {
  listen("friends", `friendRequests/${state.user.uid}`, snapshot => {
    const rows = [];
    snapshot.forEach(child => rows.push(child.val()));

    msg(
      "friendsList",
      rows.length
        ? rows.map(item => `${item.toEmail} — ${item.status}`).join("\n")
        : "এখনো কোনো পাঠানো অনুরোধ নেই।"
    );
  }, "friendsList");

  listen("groups", "groups", snapshot => {
    const rows = [];

    snapshot.forEach(child => {
      const group = child.val() || {};

      if (
        group.ownerUid === state.user.uid ||
        group.members?.[state.user.uid]
      ) {
        rows.push(group.name);
      }
    });

    msg("groupsList", rows.join("\n") || "আপনার কোনো গ্রুপ নেই।");
  }, "groupsList");
}

$("createGroup")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const name = clean($("groupName").value);

  if (name.length < 2 || name.length > 100) {
    msg("groupsList", "গ্রুপের নাম ২–১০০ অক্ষরের মধ্যে দিন।");
    return;
  }

  try {
    await set(push(ref(db, "groups")), {
      name,
      ownerUid: state.user.uid,
      members: { [state.user.uid]: true },
      createdAt: now()
    });

    $("groupName").value = "";
    msg("groupsList", "গ্রুপ তৈরি হয়েছে।");
  } catch (error) {
    msg("groupsList", errorText(error));
  }
});

/* Chat */

function chatKey(first, second) {
  return [first, second].sort().join("_");
}

$("chatUid")?.addEventListener("change", () => {
  if (!requireUser()) return;

  const uid = clean($("chatUid").value);

  if (!uid || uid === state.user.uid) {
    msg("messagesList", "অন্য ব্যবহারকারীর Firebase UID দিন।");
    return;
  }

  const key = chatKey(state.user.uid, uid);

  listen("chat", `chats/${key}/messages`, snapshot => {
    const rows = [];

    snapshot.forEach(child => rows.push(child.val()));
    rows.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

    msg(
      "messagesList",
      rows.map(item => `${item.senderName || "ব্যবহারকারী"}: ${item.text || ""}`).join("\n")
      || "এখনো কোনো বার্তা নেই।"
    );
  }, "messagesList");
});

$("sendMessage")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const uid = clean($("chatUid").value);
  const text = clean($("messageText").value);

  if (!uid || uid === state.user.uid || !text) {
    msg("messagesList", "প্রাপকের UID ও বার্তা লিখুন।");
    return;
  }

  const key = chatKey(state.user.uid, uid);

  try {
    await set(push(ref(db, `chats/${key}/messages`)), {
      senderUid: state.user.uid,
      senderName: state.user.displayName || state.user.email || "AYNA User",
      text,
      createdAt: now()
    });

    $("messageText").value = "";
    msg("messagesList", "বার্তা পাঠানো হয়েছে।");
  } catch (error) {
    msg("messagesList", errorText(error) + " (চ্যাট সদস্য অনুমতি backend থেকে তৈরি থাকতে হবে।)");
  }
});

/* Media links */

function listenMedia() {
  listen("media", "media", snapshot => {
    const rows = [];

    snapshot.forEach(child => {
      rows.push({ id: child.key, ...child.val() });
    });

    rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    $("mediaList").innerHTML = rows.slice(0, 40).map(item => `
      <p>
        <strong>${escapeHTML(item.title)}</strong> ·
        <a href="${escapeHTML(item.url)}" target="_blank" rel="noopener noreferrer">মিডিয়া খুলুন</a>
      </p>
    `).join("") || "এখনো কোনো মিডিয়া নেই।";
  }, "mediaList");
}

$("publishMedia")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const title = clean($("mediaTitle").value);
  const url = clean($("mediaUrl").value);

  if (!title || !isHttps(url)) {
    msg("mediaList", "মিডিয়ার নাম ও সঠিক HTTPS URL দিন।");
    return;
  }

  try {
    await set(push(ref(db, "media")), {
      title: title.slice(0, 150),
      url,
      ownerUid: state.user.uid,
      createdAt: now()
    });

    msg("mediaList", "মিডিয়া লিংক প্রকাশিত হয়েছে।");
  } catch (error) {
    msg("mediaList", errorText(error));
  }
});

$("playMedia")?.addEventListener("click", () => {
  const url = clean($("mediaUrl").value);

  if (!isHttps(url)) {
    msg("mediaList", "সঠিক HTTPS URL দিন।");
    return;
  }

  const audio = /\.(mp3|m4a|aac|ogg|opus|flac)(\?|$)/i.test(url);
  const player = audio ? $("audioPlayer") : $("videoPlayer");
  const other = audio ? $("videoPlayer") : $("audioPlayer");

  other.pause();
  other.classList.add("hide");
  player.src = url;
  player.classList.remove("hide");

  player.play().catch(() => {
    msg("mediaList", "প্লে করতে প্লেয়ারের Play চাপুন।");
  });
});

/* AI backend */

async function askAI(prompt, moduleName = "general") {
  const endpoint = clean($("aiEndpoint").value);

  if (!isHttps(endpoint)) {
    throw new Error("একটি নিরাপদ HTTPS AI backend endpoint দিন।");
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      module: moduleName,
      prompt,
      locale: "bn"
    })
  });

  if (!response.ok) {
    throw new Error(`AI সার্ভার HTTP ${response.status}`);
  }

  const data = await response.json();

  return String(data.reply || data.text || data.answer || "AI উত্তর দেয়নি।");
}

$("runAI")?.addEventListener("click", async () => {
  const prompt = clean($("aiPrompt").value);

  if (!prompt) {
    msg("aiOutput", "AI-কে নির্দেশনা লিখুন।");
    return;
  }

  msg("aiOutput", "উত্তর তৈরি হচ্ছে…");

  try {
    msg("aiOutput", await askAI(prompt, "assistant"));
  } catch (error) {
    msg("aiOutput", errorText(error));
  }
});

$("aiWrite")?.addEventListener("click", async () => {
  const prompt = clean($("postText").value) ||
    "বাংলায় একটি সুন্দর সামাজিক পোস্ট লিখুন।";

  msg("postStatus", "AI খসড়া তৈরি করছে…");

  try {
    $("postText").value = await askAI(prompt, "post-writing");
    msg("postStatus", "খসড়া তৈরি হয়েছে; প্রকাশের আগে যাচাই করুন।");
  } catch (error) {
    msg("postStatus", errorText(error));
  }
});

/* Notifications */

function listenNotifications() {
  listen("notifications", `notifications/${state.user.uid}`, snapshot => {
    const rows = [];

    snapshot.forEach(child => rows.push(child.val()));
    rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    msg(
      "notificationList",
      rows.map(item => item.message || item.text || "নতুন নোটিফিকেশন").join("\n")
      || "নতুন কোনো নোটিফিকেশন নেই।"
    );
  }, "notificationList");
}

/* Settings and accessibility */

$("themeSelect")?.addEventListener("change", event => {
  document.body.dataset.theme = event.target.value;
});

$("accentSelect")?.addEventListener("change", event => {
  document.documentElement.style.setProperty("--accent", event.target.value);
});

$("fontUp")?.addEventListener("click", () => {
  state.fontScale = Math.min(1.5, state.fontScale + 0.1);
  document.documentElement.style.setProperty("--font-scale", state.fontScale);
});

$("fontDown")?.addEventListener("click", () => {
  state.fontScale = Math.max(0.85, state.fontScale - 0.1);
  document.documentElement.style.setProperty("--font-scale", state.fontScale);
});

$("reduceMotion")?.addEventListener("change", event => {
  document.documentElement.classList.toggle("reduce-motion", event.target.checked);
});

$("privateProfile")?.addEventListener("change", event => {
  msg(
    "accessStatus",
    event.target.checked
      ? "ব্যক্তিগত প্রোফাইল পছন্দ এই ডিভাইসে নির্বাচিত হয়েছে। এটি নিজে থেকে Firebase access rules বদলায় না।"
      : "ব্যক্তিগত প্রোফাইল পছন্দ বন্ধ হয়েছে।"
  );
});

$("readPage")?.addEventListener("click", () => {
  if (!("speechSynthesis" in window)) {
    msg("accessStatus", "এই ব্রাউজারে Text-to-Speech নেই।");
    return;
  }

  const active = document.querySelector(".page.active");
  const utterance = new SpeechSynthesisUtterance(
    active?.innerText || document.body.innerText
  );

  utterance.lang = "bn-BD";
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
});

$("readPost")?.addEventListener("click", () => {
  if (!("speechSynthesis" in window)) {
    msg("postStatus", "এই ব্রাউজারে Text-to-Speech নেই।");
    return;
  }

  const utterance = new SpeechSynthesisUtterance(
    clean($("postText").value) || $("feedList").innerText
  );

  utterance.lang = "bn-BD";
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
});

$("stopSpeech")?.addEventListener("click", () => {
  window.speechSynthesis?.cancel();
  state.recognition?.stop();
  msg("accessStatus", "ভয়েস আউটপুট বন্ধ হয়েছে।");
});

$("voiceCommand")?.addEventListener("click", () => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!Recognition) {
    msg("accessStatus", "এই ব্রাউজারে ভয়েস কমান্ড সমর্থিত নয়।");
    return;
  }

  state.recognition?.stop();

  const recognition = new Recognition();
  state.recognition = recognition;
  recognition.lang = "bn-BD";
  recognition.interimResults = false;

  recognition.onresult = event => {
    const phrase = event.results[0][0].transcript.toLowerCase();

    const routes = [
      ["হোম", "feed"],
      ["প্রোফাইল", "profile"],
      ["বন্ধু", "friends"],
      ["বার্তা", "chat"],
      ["মিডিয়া", "media"],
      ["এআই", "ai"],
      ["নোটিফিকেশন", "notifications"]
    ];

    const match = routes.find(([word]) => phrase.includes(word));

    if (match) {
      showPage(match[1]);
      msg("accessStatus", `খোলা হয়েছে: ${match[0]}`);
    } else {
      msg("accessStatus", `শোনা হয়েছে: ${phrase}`);
    }
  };

  recognition.onerror = event => {
    msg("accessStatus", `ভয়েস সমস্যা: ${event.error}`);
  };

  recognition.start();
  msg("accessStatus", "শুনছি… পেজের নাম বলুন।");
});

window.AYNA_BOOK = Object.freeze({
  app,
  auth,
  db,
  showPage,
  get currentUser() {
    return state.user;
  }
});

console.info("AYNA BOOK initialized.");
