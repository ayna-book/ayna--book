
/* ============================================================
   AYNA BOOK — SMART DIGITAL SOCIAL APPLICATION
   Firebase 11.6.0 | Authentication | Realtime Database
   Feed | Profile | Groups | Messenger | Media | AI
   Accessibility | Voice | Swipe | FCM | WebRTC
   ============================================================ */

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  onChildAdded,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

/* ================= FIREBASE CONFIG ================= */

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

/* ================= APP INITIALIZATION ================= */

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const $ = (id) => document.getElementById(id);

let currentUser = null;
let activeChatId = null;
let activeChatUid = null;
let stopFeedListener = null;
let stopMessageListener = null;
let stopNotificationListener = null;
let stopConnectionListener = null;
let stopProfileListener = null;
let webRTC = null;
let incomingModule = null;
let fcmModule = null;
let activeCall = false;

const AI_ENDPOINT = "";
// AI চালু করতে নিজের নিরাপদ HTTPS Backend URL বসান।
// কোনো API Secret এখানে রাখবেন না।

const DEFAULT_AVATAR = "./icons/default-user.png";

/* ================= GENERAL HELPERS ================= */

function showMessage(message) {
  const box = $("appMessage");
  if (box) box.textContent = String(message);

  const authMessage = $("authMessage");
  if (authMessage && !$("appPanel")?.hidden) {
    authMessage.textContent = "";
  }
}

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value ?? "";
}

function safeURL(value) {
  if (!value) return "";

  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }
  } catch {
    return "";
  }

  return "";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function setFirebaseStatus(online, label) {
  const led = $("firebaseLed");
  const status = $("firebaseStatus");

  if (led) {
    led.classList.toggle("online", online);
    led.classList.toggle("offline", !online);
  }

  if (status) {
    status.textContent = label;
  }
}

function setConnectionStatus(text) {
  setText("connectionStatus", text);
}

function requireUser() {
  if (!currentUser) {
    showMessage("প্রথমে লগইন করুন।");
    return false;
  }
  return true;
}

/* ================= NAVIGATION ================= */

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

function showPage(pageName) {
  if (!PAGE_NAMES.includes(pageName)) return;

  document.querySelectorAll("[data-page]").forEach((page) => {
    const active = page.dataset.page === pageName;
    page.classList.toggle("active", active);
    page.hidden = !active;
  });

  document.querySelectorAll("[data-nav]").forEach((button) => {
    if (button.dataset.nav === pageName) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  if (pageName === "feed") loadFeed();
  if (pageName === "notifications") loadNotifications();

  history.replaceState(null, "", `#${pageName}`);
}

document.querySelectorAll("[data-nav]").forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.nav);
  });
});

/* ================= DASH DRAWER ================= */

const drawer = $("sideDrawer");
const drawerOverlay = $("drawerOverlay");
const menuToggle = $("menuToggle");

function openDrawer() {
  if (!drawer || !drawerOverlay) return;

  drawer.classList.add("open");
  drawer.removeAttribute("inert");
  drawer.setAttribute("aria-hidden", "false");
  drawerOverlay.hidden = false;
  menuToggle?.setAttribute("aria-expanded", "true");
  $("closeDrawer")?.focus();
}

function closeDrawer() {
  if (!drawer || !drawerOverlay) return;

  drawer.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
  drawer.setAttribute("inert", "");
  drawerOverlay.hidden = true;
  menuToggle?.setAttribute("aria-expanded", "false");
  menuToggle?.focus();
}

menuToggle?.addEventListener("click", () => {
  drawer?.classList.contains("open") ? closeDrawer() : openDrawer();
});

$("closeDrawer")?.addEventListener("click", closeDrawer);
drawerOverlay?.addEventListener("click", closeDrawer);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && drawer?.classList.contains("open")) {
    closeDrawer();
  }
});

document.querySelectorAll("[data-drawer-nav]").forEach((button) => {
  button.addEventListener("click", () => {
    const destination = button.dataset.drawerNav;
    closeDrawer();

    if (destination === "logout") {
      logout();
      return;
    }

    if (PAGE_NAMES.includes(destination)) {
      showPage(destination);
      return;
    }

    if (destination === "accessibility" || destination === "security" ||
        destination === "language" || destination === "help") {
      showPage("settings");
      showMessage("এই সুবিধার বিস্তারিত সেটিং পরবর্তী মডিউলে যুক্ত করতে হবে।");
    }
  });
});

/* ================= AUTHENTICATION ================= */

$("registerForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = $("registerName")?.value.trim();
  const email = $("registerEmail")?.value.trim();
  const password = $("registerPassword")?.value;

  if (!name || !email || !password) return;

  if (name.length > 80 || password.length < 6) {
    showAuthMessage("নাম বা পাসওয়ার্ডের দৈর্ঘ্য সঠিক নয়।");
    return;
  }

  try {
    showAuthMessage("অ্যাকাউন্ট তৈরি হচ্ছে...");

    const credential = await createUserWithEmailAndPassword(
      auth, email, password
    );

    await updateProfile(credential.user, {
      displayName: name
    });

    const uid = credential.user.uid;

    await set(ref(db, `users/${uid}`), {
      uid,
      name,
      email,
      bio: "",
      photoURL: "",
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    showAuthMessage("রেজিস্ট্রেশন সফল হয়েছে।");
  } catch (error) {
    showAuthMessage(firebaseError(error));
  }
});

$("loginForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = $("loginEmail")?.value.trim();
  const password = $("loginPassword")?.value;

  try {
    showAuthMessage("লগইন হচ্ছে...");
    await signInWithEmailAndPassword(auth, email, password);
    showAuthMessage("লগইন সফল হয়েছে।");
  } catch (error) {
    showAuthMessage(firebaseError(error));
  }
});

$("resetPasswordBtn")?.addEventListener("click", async () => {
  const email = $("loginEmail")?.value.trim();

  if (!email) {
    showAuthMessage("প্রথমে ইমেইল লিখুন।");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showAuthMessage("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    showAuthMessage(firebaseError(error));
  }
});

function showAuthMessage(message) {
  setText("authMessage", message);
}

function firebaseError(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "ইমেইল ঠিকানা সঠিক নয়।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",
    "PERMISSION_DENIED": "Firebase Rules এই কাজের অনুমতি দেয়নি।"
  };

  return messages[error?.code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

async function logout() {
  try {
    if (fcmModule?.stopAYNAFCMListener) {
      fcmModule.stopAYNAFCMListener();
    }

    if (incomingModule?.stopIncomingCallNotifications) {
      incomingModule.stopIncomingCallNotifications();
    }

    await signOut(auth);
    showMessage("লগআউট সফল হয়েছে।");
  } catch (error) {
    showMessage(firebaseError(error));
  }
}

$("logoutBtn")?.addEventListener("click", logout);

/* ================= AUTH STATE ================= */

onAuthStateChanged(auth, async (user) => {
  currentUser = user || null;

  if (user) {
    $("authPanel").hidden = true;
    $("appPanel").hidden = false;
    $("bottomNavigation").hidden = false;

    setText("currentUserName", user.displayName || user.email || "User");
    setText("drawerUserName", user.displayName || "ব্যবহারকারী");
    setText("drawerUserEmail", user.email || "");

    await loadUserProfile();
    loadFeed();
    loadNotifications();
    initializeConnectionMonitor();
    await initializeOptionalModules();

    const requestedPage = location.hash.replace("#", "");
    showPage(PAGE_NAMES.includes(requestedPage) ? requestedPage : "feed");

  } else {
    $("authPanel").hidden = false;
    $("appPanel").hidden = true;
    $("bottomNavigation").hidden = true;

    setFirebaseStatus(false, "Firebase Connected / Logged out");
    setConnectionStatus("Offline");
    closeDrawer();

    stopFeedListener?.();
    stopMessageListener?.();
    stopNotificationListener?.();
    stopProfileListener?.();
    stopConnectionListener?.();

    stopFeedListener = null;
    stopMessageListener = null;
    stopNotificationListener = null;
    stopProfileListener = null;
    stopConnectionListener = null;

    activeChatId = null;
    activeChatUid = null;
  }
});

/* ================= CONNECTION MONITOR ================= */

function initializeConnectionMonitor() {
  stopConnectionListener?.();

  const connectedRef = ref(db, ".info/connected");

  stopConnectionListener = onValue(connectedRef, (snapshot) => {
    const connected = snapshot.val() === true;

    setFirebaseStatus(
      connected,
      connected ? "Firebase Connected" : "Firebase Disconnected"
    );

    setConnectionStatus(connected ? "Online" : "Offline");
  });
}

window.addEventListener("online", () => {
  setConnectionStatus("Internet Online");
});

window.addEventListener("offline", () => {
  setConnectionStatus("Internet Offline");
});

/* ================= USER PROFILE ================= */

async function loadUserProfile() {
  if (!requireUser()) return;

  stopProfileListener?.();

  const userRef = ref(db, `users/${currentUser.uid}`);

  stopProfileListener = onValue(userRef, (snapshot) => {
    const data = snapshot.val() || {};

    const name = data.name || currentUser.displayName || "ব্যবহারকারী";
    const email = data.email || currentUser.email || "";
    const photo = safeURL(data.photoURL) || DEFAULT_AVATAR;

    setText("profileName", name);
    setText("profileEmail", email);
    setText("editProfileName", "");
    setText("editProfileBio", data.bio || "");
    setText("drawerUserName", name);
    setText("drawerUserEmail", email);
    setText("currentUserName", name);

    if ($("editProfileName")) $("editProfileName").value = name;
    if ($("editProfilePhoto")) $("editProfilePhoto").value = data.photoURL || "";

    if ($("profilePhoto")) $("profilePhoto").src = photo;
    if ($("drawerProfilePhoto")) $("drawerProfilePhoto").src = photo;
  });
}

$("saveProfile")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const name = $("editProfileName")?.value.trim();
  const bio = $("editProfileBio")?.value.trim() || "";
  const photoURL = $("editProfilePhoto")?.value.trim() || "";

  if (!name || name.length > 80 || bio.length > 500) {
    showMessage("নাম অথবা পরিচিতির দৈর্ঘ্য সঠিক নয়।");
    return;
  }

  if (photoURL && !safeURL(photoURL)) {
    showMessage("ছবির জন্য সঠিক HTTPS URL দিন।");
    return;
  }

  try {
    const userRef = ref(db, `users/${currentUser.uid}`);
    const snapshot = await get(userRef);
    const oldData = snapshot.val() || {};

    await set(userRef, {
      uid: currentUser.uid,
      name,
      email: currentUser.email || "",
      bio,
      photoURL,
      createdAt: oldData.createdAt || Date.now(),
      updatedAt: Date.now()
    });

    await updateProfile(currentUser, { displayName: name });
    showMessage("প্রোফাইল আপডেট হয়েছে।");
  } catch (error) {
    showMessage(firebaseError(error));
  }
});

/* ================= CREATE POST ================= */

$("postForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!requireUser()) return;

  const text = $("postText")?.value.trim() || "";
  const imageURL = $("postImageURL")?.value.trim() || "";
  const videoURL = $("postVideoURL")?.value.trim() || "";

  if (!text && !imageURL && !videoURL) {
    showMessage("লেখা, ছবি অথবা ভিডিও URL দিন।");
    return;
  }

  if (text.length > 5000 ||
      (imageURL && !safeURL(imageURL)) ||
      (videoURL && !safeURL(videoURL))) {
    showMessage("পোস্টের তথ্য অথবা মিডিয়া URL সঠিক নয়।");
    return;
  }

  try {
    const userSnapshot = await get(ref(db, `users/${currentUser.uid}`));
    const profile = userSnapshot.val() || {};

    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      postId: postRef.key,
      uid: currentUser.uid,
      authorName: profile.name || currentUser.displayName || "User",
      authorPhoto: profile.photoURL || "",
      text,
      imageURL,
      videoURL,
      createdAt: Date.now()
    });

    $("postText").value = "";
    $("postImageURL").value = "";
    $("postVideoURL").value = "";

    showMessage("আপনার পোস্ট প্রকাশিত হয়েছে।");
  } catch (error) {
    showMessage(firebaseError(error));
  }
});

/* ================= FEED ================= */

function loadFeed() {
  if (!currentUser || !$("feedList")) return;

  stopFeedListener?.();

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(60)
  );

  stopFeedListener = onValue(postsQuery, (snapshot) => {
    const posts = [];

    snapshot.forEach((child) => {
      posts.push({
        key: child.key,
        ...child.val()
      });
    });

    posts.reverse();
    renderFeed(posts);
  }, (error) => {
    showMessage(firebaseError(error));
  });
}

function renderFeed(posts) {
  const container = $("feedList");
  if (!container) return;

  container.replaceChildren();

  if (!posts.length) {
    const empty = document.createElement("p");
    empty.textContent = "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনি তৈরি করুন।";
    container.appendChild(empty);
    return;
  }

  for (const post of posts) {
    const card = document.createElement("article");
    card.className = "post-card";

    const title = document.createElement("h3");
    title.textContent = post.authorName || "AYNA BOOK User";
    card.appendChild(title);

    const content = document.createElement("p");
    content.textContent = post.text || "";
    card.appendChild(content);

    const image = safeURL(post.imageURL);
    if (image) {
      const img = document.createElement("img");
      img.src = image;
      img.alt = "পোস্টের ছবি";
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      card.appendChild(img);
    }

    const video = safeURL(post.videoURL);
    if (video) {
      const player = document.createElement("video");
      player.src = video;
      player.controls = true;
      player.preload = "metadata";
      player.playsInline = true;
      player.setAttribute("aria-label", "পোস্টের ভিডিও");
      card.appendChild(player);
    }

    const actions = document.createElement("div");
    actions.className = "post-actions";

    const likeButton = document.createElement("button");
    likeButton.type = "button";
    likeButton.textContent = "👍 Like";
    likeButton.addEventListener("click", () => toggleLike(post.key));

    actions.appendChild(likeButton);

    if (post.uid === currentUser.uid) {
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "🗑️ Delete";
      deleteButton.addEventListener("click", () => deletePost(post));
      actions.appendChild(deleteButton);
    }

    card.appendChild(actions);
    container.appendChild(card);
  }
}

async function toggleLike(postId) {
  if (!requireUser()) return;

  const likeRef = ref(db, `posts/${postId}/likes/${currentUser.uid}`);

  try {
    const snapshot = await get(likeRef);

    if (snapshot.exists()) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
    }
  } catch (error) {
    showMessage(firebaseError(error));
  }
}

async function deletePost(post) {
  if (!requireUser()) return;
  if (post.uid !== currentUser.uid) return;

  if (!confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) return;

  try {
    await remove(ref(db, `posts/${post.key}`));
    showMessage("পোস্ট মুছে ফেলা হয়েছে।");
  } catch (error) {
    showMessage(firebaseError(error));
  }
}

/* ================= GROUPS ================= */

$("createGroup")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const name = $("groupName")?.value.trim();

  if (!name || name.length > 80) {
    showMessage("সঠিক গ্রুপের নাম লিখুন।");
    return;
  }

  try {
    const groupRef = push(ref(db, "groups"));

    await set(groupRef, {
      groupId: groupRef.key,
      name,
      ownerUid: currentUser.uid,
      members: {
        [currentUser.uid]: true
      },
      createdAt: Date.now()
    });

    $("groupName").value = "";
    showMessage("গ্রুপ তৈরি হয়েছে।");
  } catch (error) {
    showMessage(firebaseError(error));
  }
});

/* ================= PRIVATE CHAT ================= */

$("openChat")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const otherUid = $("chatUid")?.value.trim();

  if (!otherUid || otherUid === currentUser.uid) {
    showMessage("অন্য ব্যবহারকারীর সঠিক UID দিন।");
    return;
  }

  const members = [currentUser.uid, otherUid].sort();
  const chatId = members.join("_");

  try {
    const membershipSnapshot = await get(
      ref(db, `chatMembers/${chatId}`)
    );

    const membership = membershipSnapshot.val() || {};

    if (membership[currentUser.uid] !== true ||
        membership[otherUid] !== true) {
      showMessage(
        "এই চ্যাটের সদস্যপদ অনুমোদিত নয়। Backend থেকে chatMembers তৈরি করতে হবে।"
      );
      return;
    }

    activeChatId = chatId;
    activeChatUid = otherUid;

    setText("activeChatName", `Chat: ${otherUid}`);
    showPage("chat");
    loadMessages(chatId);
  } catch (error) {
    showMessage(firebaseError(error));
  }
});

/* ================= CHAT MESSAGES ================= */

function loadMessages(chatId) {
  stopMessageListener?.();

  const messagesRef = query(
    ref(db, `chats/${chatId}/messages`),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  stopMessageListener = onValue(messagesRef, (snapshot) => {
    const container = $("messagesList");
    if (!container) return;

    container.replaceChildren();

    snapshot.forEach((child) => {
      const message = child.val() || {};
      const item = document.createElement("p");

      const sender = message.name || message.uid || "User";
      item.textContent = `${sender}: ${message.text || ""}`;

      container.appendChild(item);
    });

    container.scrollTop = container.scrollHeight;
  }, (error) => {
    showMessage(firebaseError(error));
  });
}

$("messageForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!requireUser() || !activeChatId) {
    showMessage("আগে একটি অনুমোদিত চ্যাট খুলুন।");
    return;
  }

  const text = $("messageText")?.value.trim();

  if (!text || text.length > 5000) return;

  try {
    const profileSnapshot = await get(
      ref(db, `users/${currentUser.uid}`)
    );

    const profile = profileSnapshot.val() || {};
    const messageRef = push(
      ref(db, `chats/${activeChatId}/messages`)
    );

    await set(messageRef, {
      uid: currentUser.uid,
      name: profile.name || currentUser.displayName || "User",
      text,
      type: "text",
      createdAt: Date.now()
    });

    $("messageText").value = "";
  } catch (error) {
    showMessage(firebaseError(error));
  }
});

/* ================= MEDIA VIEWER ================= */

$("loadMedia")?.addEventListener("click", () => {
  const url = safeURL($("mediaURL")?.value.trim());
  const preview = $("mediaPreview");

  if (!preview) return;

  preview.replaceChildren();

  if (!url) {
    showMessage("একটি সঠিক HTTPS Media URL দিন।");
    return;
  }

  const extension = url.split("?")[0].toLowerCase();

  if (/\.(jpg|jpeg|png|gif|webp|avif)$/.test(extension)) {
    const image = document.createElement("img");
    image.src = url;
    image.alt = "Media preview";
    image.loading = "lazy";
    image.style.maxWidth = "100%";
    preview.appendChild(image);

  } else if (/\.(mp4|webm|ogg|mov)$/.test(extension)) {
    const video = document.createElement("video");
    video.src = url;
    video.controls = true;
    video.playsInline = true;
    video.style.width = "100%";
    preview.appendChild(video);

  } else if (/\.(mp3|wav|m4a|aac|oga)$/.test(extension)) {
    const audio = document.createElement("audio");
    audio.src = url;
    audio.controls = true;
    audio.style.width = "100%";
    preview.appendChild(audio);

  } else {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "মিডিয়া খুলুন";
    preview.appendChild(link);
  }
});

/* ================= AI ASSISTANT ================= */

$("askAI")?.addEventListener("click", async () => {
  if (!requireUser()) return;

  const prompt = $("aiPrompt")?.value.trim();

  if (!prompt) {
    showMessage("AI-কে একটি প্রশ্ন লিখুন।");
    return;
  }

  if (!AI_ENDPOINT) {
    setText(
      "aiResponse",
      "AI Backend এখনো সংযুক্ত হয়নি। নিরাপদ HTTPS AI Endpoint যুক্ত করলে এই সুবিধা চালু হবে।"
    );
    return;
  }

  try {
    setText("aiResponse", "AI উত্তর তৈরি করছে...");

    const token = await currentUser.getIdToken();

    const response = await fetch(AI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ prompt })
    });

    if (!response.ok) {
      throw new Error(`AI Server Error: ${response.status}`);
    }

    const result = await response.json();
    setText("aiResponse", result.answer || result.text || "উত্তর পাওয়া যায়নি।");

  } catch (error) {
    setText("aiResponse", `AI সংযোগ সমস্যা: ${error.message}`);
  }
});

/* ================= NOTIFICATIONS ================= */

function loadNotifications() {
  if (!currentUser) return;

  stopNotificationListener?.();

  const notificationRef = query(
    ref(db, `notifications/${currentUser.uid}`),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  stopNotificationListener = onValue(notificationRef, (snapshot) => {
    const container = $("notificationList");
    if (!container) return;

    container.replaceChildren();

    snapshot.forEach((child) => {
      const data = child.val() || {};
      const item = document.createElement("div");
      item.className = "panel";
      item.textContent = data.text || data.message || "নতুন নোটিফিকেশন";
      container.appendChild(item);
    });
  }, (error) => {
    showMessage(firebaseError(error));
  });
}

$("enableNotifications")?.addEventListener("click", async () => {
  if (!("Notification" in window)) {
    showMessage("এই ব্রাউজারে Notification সমর্থিত নয়।");
    return;
  }

  try {
    const permission = await Notification.requestPermission();
    showMessage(
      permission === "granted"
        ? "নোটিফিকেশন অনুমতি দেওয়া হয়েছে।"
        : "নোটিফিকেশন অনুমতি পাওয়া যায়নি।"
    );
  } catch {
    showMessage("নোটিফিকেশন চালু করা যায়নি।");
  }
});

/* ================= ACCESSIBILITY ================= */

$("highContrast")?.addEventListener("change", (event) => {
  document.body.classList.toggle("high-contrast", event.target.checked);
});

$("largeText")?.addEventListener("change", (event) => {
  document.body.classList.toggle("large-text", event.target.checked);
});

$("reducedMotion")?.addEventListener("change", (event) => {
  document.body.classList.toggle("reduced-motion", event.target.checked);
});

$("textSize")?.addEventListener("change", (event) => {
  const size = Number(event.target.value);
  if (Number.isFinite(size) && size >= 14 && size <= 30) {
    document.body.style.fontSize = `${size}px`;
  }
});

/* ================= VOICE INPUT ================= */

let speechRecognition = null;

function startVoiceInput() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showMessage("এই ব্রাউজারে Voice Recognition সমর্থিত নয়।");
    return;
  }

  speechRecognition = new SpeechRecognition();
  speechRecognition.lang = "bn-BD";
  speechRecognition.continuous = false;
  speechRecognition.interimResults = false;

  speechRecognition.onresult = (event) => {
    const spokenText = event.results?.[0]?.[0]?.transcript || "";
    const target = $("postText");

    if (target) {
      target.value = `${target.value} ${spokenText}`.trim();
      target.focus();
    }

    showMessage(`আপনি বলেছেন: ${spokenText}`);
  };

  speechRecognition.onerror = () => {
    showMessage("ভয়েস ইনপুট পাওয়া যায়নি। আবার চেষ্টা করুন।");
  };

  speechRecognition.start();
}

$("voiceCommand")?.addEventListener("click", startVoiceInput);

/* ================= SWIPE NAVIGATION ================= */

let touchStartX = 0;
let touchStartY = 0;
let touchStartTarget = null;

const SWIPE_DISTANCE = 75;

function isScrollableElement(element) {
  return Boolean(element?.closest(
    "input, textarea, select, video, audio, button, a, [contenteditable='true']"
  ));
}

document.addEventListener("touchstart", (event) => {
  if (!event.touches?.length) return;

  touchStartX = event.touches[0].clientX;
  touchStartY = event.touches[0].clientY;
  touchStartTarget = event.target;
}, { passive: true });

document.addEventListener("touchend", (event) => {
  if (!event.changedTouches?.length || !currentUser) return;
  if (isScrollableElement(touchStartTarget)) return;

  const dx = event.changedTouches[0].clientX - touchStartX;
  const dy = event.changedTouches[0].clientY - touchStartY;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return;

  const activePage = PAGE_NAMES.find((name) =>
    $(`page-${name}`)?.classList.contains("active")
  );

  const currentIndex = PAGE_NAMES.indexOf(activePage);
  if (currentIndex < 0) return;

  let nextIndex = currentIndex;

  if (Math.abs(dx) > Math.abs(dy)) {
    nextIndex += dx < 0 ? 1 : -1;
  } else {
    // Vertical swipe navigation is only performed near page top.
    const pageElement = $(`page-${activePage}`);
    const nearTop = window.scrollY <= 5;

    if (!nearTop || !pageElement) return;
    nextIndex += dy < 0 ? 1 : -1;
  }

  if (nextIndex >= 0 && nextIndex < PAGE_NAMES.length) {
    showPage(PAGE_NAMES[nextIndex]);
  }
}, { passive: true });

/* ================= WEBRTC OPTIONAL MODULE ================= */

async function initializeWebRTC() {
  try {
    webRTC = await import("./webrtc.js");

    $("startAudioCall")?.addEventListener("click", () => {
      makeCall(false);
    });

    $("startVideoCall")?.addEventListener("click", () => {
      makeCall(true);
    });

    $("endCall")?.addEventListener("click", async () => {
      try {
        await webRTC.endCall();
        activeCall = false;
        $("videoCallPanel").hidden = true;
        setText("callStatus", "কল শেষ হয়েছে।");
      } catch (error) {
        showMessage(firebaseError(error));
      }
    });

    $("toggleMic")?.addEventListener("click", () => {
      webRTC.toggleMicrophone?.();
    });

    $("toggleCamera")?.addEventListener("click", () => {
      webRTC.toggleCamera?.();
    });

    $("switchCamera")?.addEventListener("click", () => {
      webRTC.switchCamera?.();
    });

    await initializeIncomingCalls();

  } catch (error) {
    console.warn("WebRTC module unavailable:", error);
    setText("callStatus", "কল মডিউল এখনো সংযুক্ত হয়নি।");
  }
}

async function makeCall(videoEnabled) {
  if (!requireUser() || !activeChatUid || !webRTC) {
    showMessage("প্রথমে চ্যাট নির্বাচন করুন এবং কল মডিউল প্রস্তুত করুন।");
    return;
  }

  try {
    setText("callStatus", "কল সংযোগ করা হচ্ছে...");

    await webRTC.startCall(activeChatUid, videoEnabled);

    activeCall = true;
    $("videoCallPanel").hidden = !videoEnabled;

    setText("callStatus", "কল সংযোগ প্রক্রিয়া চলছে।");

  } catch (error) {
    showMessage(firebaseError(error));
    setText("callStatus", `কল ব্যর্থ: ${error.message}`);
  }
}

/* ================= INCOMING CALLS ================= */

async function initializeIncomingCalls() {
  try {
    incomingModule = await import("./incoming-call.js");

    incomingModule.startIncomingCallNotifications?.();

    $("acceptIncomingCall")?.addEventListener("click", async () => {
      if (!incomingModule || !webRTC) return;

      try {
        const state = incomingModule.getIncomingCallState?.();
        if (!state?.callId) {
          showMessage("কোনো সক্রিয় Incoming Call নেই।");
          return;
        }

        await webRTC.acceptCall(state.callId, !!state.videoEnabled);
        $("incomingCallBox").hidden = true;
        $("videoCallPanel").hidden = !state.videoEnabled;
        setText("callStatus", "কল গ্রহণ করা হয়েছে।");
      } catch (error) {
        showMessage(firebaseError(error));
      }
    });

    $("rejectIncomingCall")?.addEventListener("click", async () => {
      try {
        const state = incomingModule.getIncomingCallState?.();
        if (state?.callId) {
          await webRTC.rejectCall(state.callId);
        }
        $("incomingCallBox").hidden = true;
      } catch (error) {
        showMessage(firebaseError(error));
      }
    });

  } catch (error) {
    console.warn("Incoming call module unavailable:", error);
  }
}

/* ================= FCM OPTIONAL MODULE ================= */

async function initializeFCM() {
  try {
    fcmModule = await import("./fcm.js");

    await fcmModule.initializeAYNAFCM?.();

    window.addEventListener("ayna:incoming-push", (event) => {
      const data = event.detail || {};

      if (data.type === "incoming_call") {
        setText("incomingCallerName", data.callerName || "অজানা কলার");
        setText("incomingCallInfo", "আপনাকে কল করছেন");
        $("incomingCallBox").hidden = false;
      }
    });

  } catch (error) {
    console.warn("FCM module unavailable:", error);
  }
}

/* ================= OPTIONAL MODULES ================= */

async function initializeOptionalModules() {
  await initializeWebRTC();
  await initializeFCM();
}

/* ================= PAGE VISIBILITY ================= */

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && currentUser) {
    setConnectionStatus(navigator.onLine ? "Online" : "Offline");
  }
});

/* ================= SAFE ERROR HANDLING ================= */

window.addEventListener("unhandledrejection", (event) => {
  console.error("AYNA BOOK async error:", event.reason);
  showMessage("একটি ব্যাকগ্রাউন্ড সমস্যা হয়েছে। প্রয়োজনে আবার চেষ্টা করুন।");
});

/* ================= APP READY ================= */

setFirebaseStatus(false, "Firebase Initializing");
setConnectionStatus(navigator.onLine ? "Internet Available" : "Internet Offline");

console.info("AYNA BOOK Smart Digital App initialized.");
