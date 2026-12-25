
/* =========================================================
   AYNA BOOK - MAIN APPLICATION
   Firebase Authentication + Realtime Database
   ========================================================= */

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  get,
  push,
  update,
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";


/* ===================== 1. FIREBASE CONFIG ===================== */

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


/* ===================== 2. APPLICATION STATE ===================== */

let currentUser = null;
let activeChatId = null;
let activeChatPartner = null;

let stopFeedListener = null;
let stopChatListener = null;
let stopNotificationListener = null;
let stopConnectionListener = null;

let feedLoading = false;

const DEFAULT_PHOTO = "./icons/default-user.png";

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


/* ===================== 3. DOM HELPERS ===================== */

const $ = id => document.getElementById(id);

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value ?? "";
}

function announce(message) {
  setText("appAnnouncement", message);
}

function setStatus(id, message, type = "") {
  const element = $(id);
  if (!element) return;

  element.textContent = message;
  element.className = type
    ? `${type}-message`
    : "";
}

function setButtonLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "Please wait..." : normalText;
}

function safeURL(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;

  return element;
}


/* ===================== 4. ERROR MESSAGES ===================== */

function readableAuthError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট তৈরি করা হয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "পাসওয়ার্ড আরও শক্তিশালী করুন।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Login চালু করুন।"
  };

  return messages[code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}


/* ===================== 5. FIREBASE STATUS ===================== */

function setFirebaseStatus(message, isError = false) {
  const element = $("firebaseStatus");
  if (!element) return;

  element.textContent = message;
  element.style.color = isError
    ? "#ff737d"
    : "#38d996";
}

function monitorConnection() {
  if (stopConnectionListener) {
    stopConnectionListener();
  }

  const connectedRef = ref(db, ".info/connected");

  stopConnectionListener = onValue(
    connectedRef,
    snapshot => {
      const connected = snapshot.val() === true;

      setText(
        "connectionStatus",
        connected ? "Online" : "Offline"
      );

      setFirebaseStatus(
        connected
          ? "Firebase Connected"
          : "Firebase Disconnected",
        !connected
      );
    },
    error => {
      console.error("Connection monitor:", error);
      setFirebaseStatus("Connection Error", true);
    }
  );

  window.addEventListener("online", () => {
    setText("connectionStatus", "Online");
  });

  window.addEventListener("offline", () => {
    setText("connectionStatus", "Offline");
  });
}


/* ===================== 6. PAGE NAVIGATION ===================== */

function showPage(pageName) {
  if (!PAGE_NAMES.includes(pageName)) return;

  if (!currentUser) {
    announce("প্রথমে লগইন করুন।");
    return;
  }

  document.querySelectorAll("[data-page]").forEach(section => {
    section.hidden = section.dataset.page !== pageName;
  });

  document.querySelectorAll("[data-nav]").forEach(button => {
    const active = button.dataset.nav === pageName;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  announce(`${pageName} page opened`);

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

window.showPage = showPage;


/* ===================== 7. DRAWER MENU ===================== */

const drawer = $("sideDrawer");
const overlay = $("drawerOverlay");
const menuToggle = $("menuToggle");
const closeDrawerButton = $("closeDrawer");

let previousFocus = null;

function openDrawer() {
  if (!drawer || !overlay) return;

  previousFocus = document.activeElement;

  drawer.inert = false;
  drawer.setAttribute("aria-hidden", "false");
  drawer.classList.add("open");

  overlay.hidden = false;

  menuToggle?.setAttribute("aria-expanded", "true");

  closeDrawerButton?.focus();
}

function closeDrawer() {
  if (!drawer || !overlay) return;

  drawer.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
  drawer.inert = true;

  overlay.hidden = true;

  menuToggle?.setAttribute("aria-expanded", "false");

  if (previousFocus?.focus) {
    previousFocus.focus();
  }
}

menuToggle?.addEventListener("click", openDrawer);
closeDrawerButton?.addEventListener("click", closeDrawer);
overlay?.addEventListener("click", closeDrawer);

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && drawer?.classList.contains("open")) {
    closeDrawer();
  }
});

document.querySelectorAll("[data-drawer-nav]").forEach(button => {
  button.addEventListener("click", async () => {
    const page = button.dataset.drawerNav;

    closeDrawer();

    if (page === "logout") {
      await logoutUser();
      return;
    }

    showPage(page);
  });
});


/* ===================== 8. BOTTOM NAVIGATION ===================== */

document.querySelectorAll("[data-nav]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.nav);
  });
});


/* ===================== 9. FAST SWIPE NAVIGATION ===================== */

function setupFastSwipeNavigation() {
  let startX = 0;
  let startY = 0;
  let startTime = 0;

  const threshold = 45;
  const maxDuration = 450;

  const ignoredSelector = [
    "input",
    "textarea",
    "select",
    "button",
    "a",
    "video",
    "audio",
    "[contenteditable='true']",
    "#sideDrawer",
    "#incomingCallBox"
  ].join(",");

  document.addEventListener("touchstart", event => {
    if (!currentUser || event.touches.length !== 1) return;

    if (event.target.closest(ignoredSelector)) {
      startTime = 0;
      return;
    }

    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
    startTime = Date.now();
  }, { passive: true });

  document.addEventListener("touchend", event => {
    if (!startTime || !event.changedTouches.length) return;

    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    const duration = Date.now() - startTime;

    startTime = 0;

    if (duration > maxDuration) return;
    if (Math.abs(dx) < threshold) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.25) return;

    const visiblePage = document.querySelector(
      '[data-page]:not([hidden])'
    );

    const currentIndex = PAGE_NAMES.indexOf(
      visiblePage?.dataset.page
    );

    if (currentIndex < 0) return;

    const nextIndex = dx < 0
      ? currentIndex + 1
      : currentIndex - 1;

    if (nextIndex >= 0 && nextIndex < PAGE_NAMES.length) {
      showPage(PAGE_NAMES[nextIndex]);
    }
  }, { passive: true });
}

setupFastSwipeNavigation();


/* ===================== 10. AUTH REGISTRATION ===================== */

$("registerForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;

  if (!name || !email || password.length < 6) {
    setStatus(
      "authMessage",
      "নাম, সঠিক ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।",
      "error"
    );
    return;
  }

  const button = $("registerBtn");
  setButtonLoading(button, true, "Register");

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
        displayName: name,
        email: credential.user.email,
        photoURL: "",
        bio: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    setStatus(
      "authMessage",
      "অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।",
      "success"
    );

    $("registerForm").reset();

  } catch (error) {
    console.error("Registration error:", error);

    setStatus(
      "authMessage",
      readableAuthError(error),
      "error"
    );
  } finally {
    setButtonLoading(button, false, "Register");
  }
});


/* ===================== 11. AUTH LOGIN ===================== */

$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  if (!email || !password) {
    setStatus("authMessage", "ইমেইল ও পাসওয়ার্ড লিখুন।", "error");
    return;
  }

  const button = $("loginBtn");
  setButtonLoading(button, true, "Login");

  try {
    await signInWithEmailAndPassword(auth, email, password);

    setStatus(
      "authMessage",
      "লগইন সফল হয়েছে।",
      "success"
    );

    $("loginForm").reset();

  } catch (error) {
    console.error("Login error:", error);

    setStatus(
      "authMessage",
      readableAuthError(error),
      "error"
    );
  } finally {
    setButtonLoading(button, false, "Login");
  }
});


/* ===================== 12. LOGOUT ===================== */

async function logoutUser() {
  if (!currentUser) return;

  try {
    await signOut(auth);
    announce("আপনি লগআউট করেছেন।");
  } catch (error) {
    console.error("Logout error:", error);
    alert("Logout failed: " + readableAuthError(error));
  }
}

$("logoutBtn")?.addEventListener("click", logoutUser);


/* ===================== 13. AUTH SESSION ===================== */

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (user) {
    $("authPanel").hidden = true;
    $("appPanel").hidden = false;

    setText(
      "currentUserName",
      user.displayName || user.email
    );

    setText("drawerUserName", user.displayName || "AYNA BOOK User");
    setText("drawerUserEmail", user.email || "");

    setText("profileName", user.displayName || "User");
    setText("profileEmail", user.email || "");

    $("editProfileName").value = user.displayName || "";

    if (user.photoURL) {
      $("profilePhoto").src = safeURL(user.photoURL) || DEFAULT_PHOTO;
      $("drawerProfilePhoto").src =
        safeURL(user.photoURL) || DEFAULT_PHOTO;

      $("editProfilePhoto").value = user.photoURL;
    }

    try {
      const snapshot = await get(
        ref(db, `users/${user.uid}`)
      );

      if (snapshot.exists()) {
        const profile = snapshot.val();

        $("editProfileName").value =
          profile.displayName || user.displayName || "";

        $("editProfileBio").value =
          profile.bio || "";

        const photo = safeURL(profile.photoURL || "");

        if (photo) {
          $("profilePhoto").src = photo;
          $("drawerProfilePhoto").src = photo;
          $("editProfilePhoto").value = photo;
        }
      }
    } catch (error) {
      console.error("Profile load error:", error);
      setStatus(
        "profileStatus",
        "প্রোফাইল লোড করা যায়নি। Database rules পরীক্ষা করুন।",
        "error"
      );
    }

    showPage("feed");

    startFeedListener();
    startNotificationListener();

  } else {
    $("authPanel").hidden = false;
    $("appPanel").hidden = true;

    setText("currentUserName", "Guest");
    setText("drawerUserName", "Guest");
    setText("drawerUserEmail", "Not logged in");

    $("profilePhoto").src = DEFAULT_PHOTO;
    $("drawerProfilePhoto").src = DEFAULT_PHOTO;

    closeDrawer();

    stopAllListeners();

    activeChatId = null;
    activeChatPartner = null;

    setFirebaseStatus("Firebase Ready");
  }
});


/* ===================== 14. CLEAN UP LISTENERS ===================== */

function stopAllListeners() {
  if (stopFeedListener) {
    stopFeedListener();
    stopFeedListener = null;
  }

  if (stopChatListener) {
    stopChatListener();
    stopChatListener = null;
  }

  if (stopNotificationListener) {
    stopNotificationListener();
    stopNotificationListener = null;
  }
}


/* ===================== 15. CREATE POST ===================== */

$("createPost")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const text = $("postText").value.trim();
  const imageURL = $("postImageURL").value.trim();
  const videoURL = $("postVideoURL").value.trim();

  if (!text && !imageURL && !videoURL) {
    setStatus("postStatus", "পোস্টে কিছু লিখুন বা মিডিয়া URL দিন।", "error");
    return;
  }

  if (imageURL && !safeURL(imageURL)) {
    setStatus("postStatus", "সঠিক HTTPS/HTTP image URL দিন।", "error");
    return;
  }

  if (videoURL && !safeURL(videoURL)) {
    setStatus("postStatus", "সঠিক HTTPS/HTTP video URL দিন।", "error");
    return;
  }

  const button = $("createPost");
  setButtonLoading(button, true, "Publish Post");

  try {
    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      postId: postRef.key,
      uid: currentUser.uid,
      authorName: currentUser.displayName || "AYNA BOOK User",
      authorPhoto: currentUser.photoURL || "",
      text,
      imageURL,
      videoURL,
      createdAt: serverTimestamp()
    });

    $("postText").value = "";
    $("postImageURL").value = "";
    $("postVideoURL").value = "";

    setStatus("postStatus", "পোস্ট প্রকাশ হয়েছে।", "success");

  } catch (error) {
    console.error("Post error:", error);

    setStatus(
      "postStatus",
      "পোস্ট করা যায়নি। Realtime Database rules পরীক্ষা করুন।",
      "error"
    );
  } finally {
    setButtonLoading(button, false, "Publish Post");
  }
});


/* ===================== 16. FEED LISTENER ===================== */

function startFeedListener() {
  if (!currentUser) return;

  if (stopFeedListener) {
    stopFeedListener();
  }

  feedLoading = true;

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  stopFeedListener = onValue(
    postsQuery,
    snapshot => {
      const feed = $("feedList");
      feed.replaceChildren();

      if (!snapshot.exists()) {
        feed.append(
          createElement("p", "", "এখনো কোনো পোস্ট নেই।")
        );
        feedLoading = false;
        return;
      }

      const posts = [];

      snapshot.forEach(child => {
        posts.push(child.val());
      });

      posts.reverse();

      posts.forEach(post => {
        feed.appendChild(renderPost(post));
      });

      feedLoading = false;
    },
    error => {
      console.error("Feed error:", error);

      $("feedList").replaceChildren(
        createElement(
          "p",
          "error-message",
          "ফিড লোড করা যায়নি। Database rules পরীক্ষা করুন।"
        )
      );

      feedLoading = false;
    }
  );
}

function renderPost(post) {
  const card = createElement("article", "post-card");

  const heading = createElement(
    "h3",
    "",
    post.authorName || "AYNA BOOK User"
  );

  card.append(heading);

  const content = createElement("p", "", post.text || "");
  card.append(content);

  const imageURL = safeURL(post.imageURL || "");

  if (imageURL) {
    const image = document.createElement("img");
    image.src = imageURL;
    image.alt = "Post image";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";

    image.addEventListener("error", () => {
      image.replaceWith(
        createElement("p", "error-message", "ছবিটি লোড করা যায়নি।")
      );
    });

    card.append(image);
  }

  const videoURL = safeURL(post.videoURL || "");

  if (videoURL) {
    const video = document.createElement("video");
    video.src = videoURL;
    video.controls = true;
    video.preload = "metadata";
    video.playsInline = true;

    card.append(video);
  }

  const footer = createElement(
    "small",
    "",
    post.createdAt
      ? new Date(post.createdAt).toLocaleString()
      : "Recently published"
  );

  card.append(footer);

  if (post.uid === currentUser?.uid) {
    const deleteButton = createElement(
      "button",
      "btn-danger",
      "Delete Post"
    );

    deleteButton.type = "button";

    deleteButton.addEventListener("click", async () => {
      if (!confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) return;

      try {
        await set(ref(db, `posts/${post.postId}`), null);
      } catch (error) {
        console.error(error);
        alert("পোস্ট মুছতে সমস্যা হয়েছে।");
      }
    });

    card.append(deleteButton);
  }

  return card;
}


/* ===================== 17. PROFILE UPDATE ===================== */

$("saveProfile")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const name = $("editProfileName").value.trim();
  const bio = $("editProfileBio").value.trim();
  const photoURL = $("editProfilePhoto").value.trim();

  if (!name) {
    setStatus("profileStatus", "নাম লিখুন।", "error");
    return;
  }

  if (photoURL && !safeURL(photoURL)) {
    setStatus("profileStatus", "সঠিক ছবির URL দিন।", "error");
    return;
  }

  const button = $("saveProfile");
  setButtonLoading(button, true, "Save Profile");

  try {
    await updateProfile(currentUser, {
      displayName: name,
      photoURL: photoURL || null
    });

    await update(
      ref(db, `users/${currentUser.uid}`),
      {
        displayName: name,
        bio,
        photoURL,
        email: currentUser.email,
        uid: currentUser.uid,
        updatedAt: serverTimestamp()
      }
    );

    setText("profileName", name);
    setText("currentUserName", name);
    setText("drawerUserName", name);

    const photo = safeURL(photoURL) || DEFAULT_PHOTO;

    $("profilePhoto").src = photo;
    $("drawerProfilePhoto").src = photo;

    setStatus("profileStatus", "প্রোফাইল আপডেট হয়েছে।", "success");

  } catch (error) {
    console.error("Profile update:", error);

    setStatus(
      "profileStatus",
      "প্রোফাইল আপডেট হয়নি। Firebase permissions পরীক্ষা করুন।",
      "error"
    );
  } finally {
    setButtonLoading(button, false, "Save Profile");
  }
});


/* ===================== 18. OPEN PRIVATE CHAT ===================== */

function makeChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

$("openChat")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const otherUid = $("chatUid").value.trim();

  if (!otherUid) {
    setStatus("friendsStatus", "অন্য ব্যবহারকারীর UID লিখুন।", "error");
    return;
  }

  if (otherUid === currentUser.uid) {
    setStatus("friendsStatus", "নিজের সঙ্গে চ্যাট করা যাবে না।", "error");
    return;
  }

  try {
    const userSnapshot = await get(
      ref(db, `users/${otherUid}`)
    );

    if (!userSnapshot.exists()) {
      setStatus(
        "friendsStatus",
        "এই UID-এর কোনো ব্যবহারকারী পাওয়া যায়নি।",
        "error"
      );
      return;
    }

    activeChatPartner = {
      uid: otherUid,
      ...userSnapshot.val()
    };

    activeChatId = makeChatId(currentUser.uid, otherUid);

    setText(
      "chatPartner",
      `Chat with ${activeChatPartner.displayName || otherUid}`
    );

    setStatus("friendsStatus", "চ্যাট খোলা হয়েছে।", "success");

    startChatListener();

    showPage("chat");

  } catch (error) {
    console.error("Open chat:", error);

    setStatus(
      "friendsStatus",
      "ব্যবহারকারী খুঁজে পাওয়া যায়নি। Database rules পরীক্ষা করুন।",
      "error"
    );
  }
});


/* ===================== 19. CHAT MESSAGE LISTENER ===================== */

function startChatListener() {
  if (!activeChatId) return;

  if (stopChatListener) {
    stopChatListener();
    stopChatListener = null;
  }

  const messagesQuery = query(
    ref(db, `chats/${activeChatId}/messages`),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  stopChatListener = onValue(
    messagesQuery,
    snapshot => {
      const list = $("messagesList");
      list.replaceChildren();

      if (!snapshot.exists()) {
        list.append(
          createElement("p", "", "এই কথোপকথনে এখনো কোনো মেসেজ নেই।")
        );
        return;
      }

      snapshot.forEach(child => {
        const message = child.val();

        const item = createElement(
          "div",
          message.uid === currentUser.uid
            ? "message mine"
            : "message"
        );

        const sender = createElement(
          "strong",
          "",
          message.senderName || "User"
        );

        const content = createElement(
          "p",
          "",
          message.text || ""
        );

        item.append(sender, content);
        list.append(item);
      });

      list.scrollTop = list.scrollHeight;
    },
    error => {
      console.error("Chat listener:", error);

      setStatus(
        "chatStatus",
        "মেসেজ লোড হয়নি। Database rules পরীক্ষা করুন।",
        "error"
      );
    }
  );
}


/* ===================== 20. SEND MESSAGE ===================== */

$("messageForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser || !activeChatId || !activeChatPartner) {
    setStatus("chatStatus", "প্রথমে একটি চ্যাট খুলুন।", "error");
    return;
  }

  const text = $("messageText").value.trim();

  if (!text) return;

  const button = $("sendMessage");
  setButtonLoading(button, true, "Send");

  try {
    const messageRef = push(
      ref(db, `chats/${activeChatId}/messages`)
    );

    await set(messageRef, {
      messageId: messageRef.key,
      uid: currentUser.uid,
      receiverUid: activeChatPartner.uid,
      senderName: currentUser.displayName || "User",
      text,
      createdAt: serverTimestamp()
    });

    $("messageText").value = "";

    setStatus("chatStatus", "মেসেজ পাঠানো হয়েছে।", "success");

  } catch (error) {
    console.error("Send message:", error);

    setStatus(
      "chatStatus",
      "মেসেজ পাঠানো যায়নি। Database rules পরীক্ষা করুন।",
      "error"
    );
  } finally {
    setButtonLoading(button, false, "Send");
  }
});


/* ===================== 21. MEDIA VIEWER ===================== */

$("loadMedia")?.addEventListener("click", () => {
  const value = $("mediaURL").value.trim();
  const url = safeURL(value);
  const preview = $("mediaPreview");

  preview.replaceChildren();

  if (!url) {
    setStatus("mediaStatus", "একটি সঠিক HTTPS/HTTP URL দিন।", "error");
    return;
  }

  const path = new URL(url).pathname.toLowerCase();

  const isVideo = /\.(mp4|webm|ogg|mov|m4v)$/i.test(path);

  if (isVideo) {
    const video = document.createElement("video");

    video.src = url;
    video.controls = true;
    video.preload = "metadata";
    video.playsInline = true;

    preview.append(video);

    video.addEventListener("error", () => {
      setStatus("mediaStatus", "ভিডিওটি লোড করা যায়নি।", "error");
    });
  } else {
    const image = document.createElement("img");

    image.src = url;
    image.alt = "Media preview";
    image.loading = "lazy";

    preview.append(image);

    image.addEventListener("error", () => {
      setStatus("mediaStatus", "ছবিটি লোড করা যায়নি।", "error");
    });
  }

  setStatus("mediaStatus", "Media preview তৈরি হয়েছে।", "success");
});


/* ===================== 22. NOTIFICATIONS ===================== */

function startNotificationListener() {
  if (!currentUser) return;

  if (stopNotificationListener) {
    stopNotificationListener();
  }

  const notificationRef = ref(
    db,
    `notifications/${currentUser.uid}`
  );

  stopNotificationListener = onValue(
    notificationRef,
    snapshot => {
      const list = $("notificationList");
      const badge = $("notificationBadge");

      list.replaceChildren();

      if (!snapshot.exists()) {
        list.append(
          createElement("p", "", "কোনো নোটিফিকেশন নেই।")
        );

        badge.hidden = true;
        return;
      }

      let count = 0;

      snapshot.forEach(child => {
        const data = child.val();

        const item = createElement(
          "div",
          "notification-card",
          data.message || "New notification"
        );

        list.append(item);
        count++;
      });

      badge.textContent = count > 99 ? "99+" : String(count);
      badge.hidden = count === 0;
    },
    error => {
      console.error("Notifications:", error);
    }
  );
}


/* ===================== 23. ACCESSIBILITY SETTINGS ===================== */

$("highContrast")?.addEventListener("change", event => {
  document.body.classList.toggle(
    "high-contrast",
    event.target.checked
  );
});

$("reducedMotion")?.addEventListener("change", event => {
  document.body.classList.toggle(
    "reduced-motion",
    event.target.checked
  );
});

$("textSize")?.addEventListener("change", event => {
  document.body.classList.remove("large-text", "extra-large-text");

  if (event.target.value === "large") {
    document.body.classList.add("large-text");
  }

  if (event.target.value === "extra") {
    document.body.classList.add("large-text", "extra-large-text");
  }
});


/* ===================== 24. AI ASSISTANT PLACEHOLDER ===================== */

$("askAI")?.addEventListener("click", () => {
  const prompt = $("aiPrompt").value.trim();

  if (!prompt) {
    setText("aiResponse", "আপনার প্রশ্ন লিখুন।");
    return;
  }

  setText(
    "aiResponse",
    "AI সার্ভার এখনো সংযুক্ত করা হয়নি। নিরাপদ backend ও AI API সংযুক্ত হলে এখানে উত্তর দেখা যাবে।"
  );
});


/* ===================== 25. CALL BUTTON PLACEHOLDERS ===================== */

function callNotConnected() {
  setText(
    "callStatus",
    "কল সেবা চালু করতে WebRTC, signaling ও TURN server সংযুক্ত করুন।"
  );
}

$("startAudioCall")?.addEventListener("click", callNotConnected);
$("startVideoCall")?.addEventListener("click", callNotConnected);
$("toggleMic")?.addEventListener("click", callNotConnected);
$("toggleCamera")?.addEventListener("click", callNotConnected);
$("switchCamera")?.addEventListener("click", callNotConnected);
$("endCall")?.addEventListener("click", () => {
  setText("callStatus", "কোনো সক্রিয় কল নেই।");
});


/* ===================== 26. START APPLICATION ===================== */

monitorConnection();

setFirebaseStatus("Firebase Initializing");

console.log("AYNA BOOK application initialized.");
