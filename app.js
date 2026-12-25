
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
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
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

/* AYNA BOOK Firebase configuration */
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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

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

let currentUser = null;
let activeChatId = null;
let activeChatPartner = null;

let stopFeedListener = null;
let stopChatListener = null;
let stopNotificationListener = null;
let stopConnectionListener = null;

const $ = (id) => document.getElementById(id);

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value ?? "";
}

function setStatus(id, message, type = "normal") {
  const element = $(id);
  if (!element) return;

  element.textContent = message;
  element.className = type === "error"
    ? "status-text error-text"
    : type === "success"
      ? "status-text success-text"
      : "status-text";
}

function announce(message) {
  setText("appAnnouncement", message);
}

function showError(error) {
  const code = error?.code || "";
  const messages = {
    "auth/email-already-in-use": "এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট খোলা হয়েছে।",
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা লিখুন।",
    "auth/weak-password": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "PERMISSION_DENIED": "Firebase Database Rules এই কাজের অনুমতি দেয়নি।"
  };

  return messages[code] || error?.message || "কাজটি সম্পন্ন করা যায়নি।";
}

function safeURL(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function stopListener(name) {
  if (name === "feed" && stopFeedListener) {
    stopFeedListener();
    stopFeedListener = null;
  }

  if (name === "chat" && stopChatListener) {
    stopChatListener();
    stopChatListener = null;
  }

  if (name === "notifications" && stopNotificationListener) {
    stopNotificationListener();
    stopNotificationListener = null;
  }

  if (name === "connection" && stopConnectionListener) {
    stopConnectionListener();
    stopConnectionListener = null;
  }
}

function stopAllListeners() {
  stopListener("feed");
  stopListener("chat");
  stopListener("notifications");
  stopListener("connection");
}

/* Page navigation */
function showPage(pageName) {
  if (!PAGE_NAMES.includes(pageName)) return;

  document.querySelectorAll("[data-page]").forEach((page) => {
    const active = page.dataset.page === pageName;
    page.classList.toggle("active", active);
    page.hidden = !active;
  });

  document.querySelectorAll("[data-nav]").forEach((button) => {
    const active = button.dataset.nav === pageName;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });

  closeDrawer();

  if (pageName === "feed" && currentUser) loadFeed();
  if (pageName === "notifications" && currentUser) loadNotifications();

  announce(`${pageName} পেজ খোলা হয়েছে।`);
  window.scrollTo({ top: 0, behavior: "instant" });
}

window.showPage = showPage;

function openDrawer() {
  $("sideDrawer")?.classList.add("open");
  $("drawerOverlay")?.classList.add("open");
  $("sideDrawer")?.setAttribute("aria-hidden", "false");
}

function closeDrawer() {
  $("sideDrawer")?.classList.remove("open");
  $("drawerOverlay")?.classList.remove("open");
  $("sideDrawer")?.setAttribute("aria-hidden", "true");
}

$("menuToggle")?.addEventListener("click", openDrawer);
$("closeDrawer")?.addEventListener("click", closeDrawer);
$("drawerOverlay")?.addEventListener("click", closeDrawer);

$("brandHome")?.addEventListener("click", (event) => {
  event.preventDefault();
  if (currentUser) showPage("feed");
});

document.querySelectorAll("[data-nav]").forEach((button) => {
  button.addEventListener("click", () => showPage(button.dataset.nav));
});

document.querySelectorAll("[data-drawer-nav]").forEach((button) => {
  button.addEventListener("click", async () => {
    const page = button.dataset.drawerNav;

    if (page === "logout") {
      await logout();
      return;
    }

    showPage(page);
  });
});

/* Fast horizontal swipe navigation */
let swipeStartX = 0;
let swipeStartY = 0;
let swipeStartTime = 0;
let swipeTracking = false;

const SWIPE_DISTANCE = 32;
const SWIPE_MAX_TIME = 420;
const SWIPE_DOMINANCE = 1.2;

function isSwipeExcluded(target) {
  if (!target || !(target instanceof Element)) return true;

  return Boolean(
    target.closest(
      "input, textarea, select, button, a, video, audio, iframe, " +
      "[contenteditable='true'], .bottom-navigation, #sideDrawer, " +
      "#drawerOverlay, #videoCallPanel, .no-swipe"
    )
  );
}

const swipeArea = $("appPanel");

swipeArea?.addEventListener("touchstart", (event) => {
  if (event.touches.length !== 1 || isSwipeExcluded(event.target)) {
    swipeTracking = false;
    return;
  }

  const touch = event.touches[0];
  swipeStartX = touch.clientX;
  swipeStartY = touch.clientY;
  swipeStartTime = Date.now();
  swipeTracking = true;
}, { passive: true });

swipeArea?.addEventListener("touchend", (event) => {
  if (!swipeTracking || !event.changedTouches.length) return;

  swipeTracking = false;

  const touch = event.changedTouches[0];
  const deltaX = touch.clientX - swipeStartX;
  const deltaY = touch.clientY - swipeStartY;
  const elapsed = Date.now() - swipeStartTime;

  if (elapsed > SWIPE_MAX_TIME) return;
  if (Math.abs(deltaX) < SWIPE_DISTANCE) return;
  if (Math.abs(deltaX) < Math.abs(deltaY) * SWIPE_DOMINANCE) return;

  const activePage = document.querySelector("[data-page].active");
  const currentName = activePage?.dataset.page || "feed";
  const currentIndex = PAGE_NAMES.indexOf(currentName);

  if (currentIndex < 0) return;

  const nextIndex = deltaX < 0
    ? Math.min(PAGE_NAMES.length - 1, currentIndex + 1)
    : Math.max(0, currentIndex - 1);

  if (nextIndex !== currentIndex) {
    showPage(PAGE_NAMES[nextIndex]);
  }
}, { passive: true });

swipeArea?.addEventListener("touchcancel", () => {
  swipeTracking = false;
}, { passive: true });

/* Firebase connection status */
function monitorConnection() {
  stopListener("connection");

  stopConnectionListener = onValue(
    ref(db, ".info/connected"),
    (snapshot) => {
      const connected = snapshot.val() === true;
      setText("firebaseStatus", connected ? "Firebase সংযুক্ত" : "Firebase বিচ্ছিন্ন");
      setText("connectionStatus", connected ? "Online" : "Offline");
    },
    () => {
      setText("firebaseStatus", "Firebase সমস্যা");
      setText("connectionStatus", "সংযোগ পরীক্ষা করুন");
    }
  );

  window.addEventListener("online", () => {
    setText("connectionStatus", "Online");
  });

  window.addEventListener("offline", () => {
    setText("connectionStatus", "Offline");
  });
}

/* Authentication */
$("loginForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  try {
    $("loginBtn").disabled = true;
    setStatus("authMessage", "লগইন হচ্ছে...");

    await signInWithEmailAndPassword(auth, email, password);
    setStatus("authMessage", "লগইন সফল হয়েছে।", "success");
  } catch (error) {
    setStatus("authMessage", showError(error), "error");
  } finally {
    $("loginBtn").disabled = false;
  }
});

$("registerForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const displayName = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;

  if (displayName.length < 2) {
    setStatus("authMessage", "আপনার নাম অন্তত ২ অক্ষরের লিখুন।", "error");
    return;
  }

  try {
    $("registerBtn").disabled = true;
    setStatus("authMessage", "অ্যাকাউন্ট তৈরি হচ্ছে...");

    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const user = credential.user;

    await updateProfile(user, { displayName });

    await set(ref(db, `users/${user.uid}`), {
      uid: user.uid,
      displayName,
      email: user.email,
      photoURL: "",
      bio: "",
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    setStatus("authMessage", "অ্যাকাউন্ট তৈরি হয়েছে।", "success");
  } catch (error) {
    setStatus("authMessage", showError(error), "error");
  } finally {
    $("registerBtn").disabled = false;
  }
});

async function logout() {
  try {
    stopAllListeners();
    activeChatId = null;
    activeChatPartner = null;
    await signOut(auth);
    announce("আপনি লগআউট করেছেন।");
    closeDrawer();
  } catch (error) {
    announce(showError(error));
  }
}

$("logoutBtn")?.addEventListener("click", logout);

/* Authentication state */
onAuthStateChanged(auth, async (user) => {
  currentUser = user || null;

  if (!user) {
    stopAllListeners();
    activeChatId = null;
    activeChatPartner = null;

    $("authPanel").hidden = false;
    $("appPanel").hidden = true;
    return;
  }

  $("authPanel").hidden = true;
  $("appPanel").hidden = false;

  setText("currentUserName", user.displayName || "ব্যবহারকারী");
  setText("drawerUserName", user.displayName || "ব্যবহারকারী");
  setText("drawerUserEmail", user.email || "");

  await loadProfile();
  monitorConnection();
  loadFeed();
  loadNotifications();

  showPage("feed");
});

/* User profile */
async function loadProfile() {
  if (!currentUser) return;

  try {
    const snapshot = await get(ref(db, `users/${currentUser.uid}`));
    const profile = snapshot.val() || {};

    const name = profile.displayName || currentUser.displayName || "ব্যবহারকারী";
    const email = profile.email || currentUser.email || "";
    const photo = safeURL(profile.photoURL || "");

    setText("profileName", name);
    setText("profileEmail", email);
    setText("drawerUserName", name);
    setText("drawerUserEmail", email);

    $("editProfileName").value = name;
    $("editProfileBio").value = profile.bio || "";
    $("editProfilePhoto").value = profile.photoURL || "";

    if (photo) {
      $("profilePhoto").src = photo;
      $("drawerProfilePhoto").src = photo;
    }
  } catch (error) {
    setStatus("profileStatus", showError(error), "error");
  }
}

$("saveProfile")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const displayName = $("editProfileName").value.trim();
  const bio = $("editProfileBio").value.trim();
  const photoURLInput = $("editProfilePhoto").value.trim();
  const photoURL = photoURLInput ? safeURL(photoURLInput) : "";

  if (displayName.length < 2) {
    setStatus("profileStatus", "নাম অন্তত ২ অক্ষরের হতে হবে।", "error");
    return;
  }

  if (photoURLInput && !photoURL) {
    setStatus("profileStatus", "সঠিক HTTPS বা HTTP ছবির URL দিন।", "error");
    return;
  }

  try {
    $("saveProfile").disabled = true;

    await updateProfile(currentUser, {
      displayName,
      photoURL: photoURL || null
    });

    await update(ref(db, `users/${currentUser.uid}`), {
      displayName,
      bio,
      photoURL: photoURL || "",
      updatedAt: Date.now()
    });

    await loadProfile();
    setStatus("profileStatus", "প্রোফাইল সংরক্ষণ হয়েছে।", "success");
  } catch (error) {
    setStatus("profileStatus", showError(error), "error");
  } finally {
    $("saveProfile").disabled = false;
  }
});

/* Create a post */
$("createPost")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const text = $("postText").value.trim();
  const imageURLInput = $("postImageURL").value.trim();
  const videoURLInput = $("postVideoURL").value.trim();

  const imageURL = imageURLInput ? safeURL(imageURLInput) : "";
  const videoURL = videoURLInput ? safeURL(videoURLInput) : "";

  if (!text && !imageURL && !videoURL) {
    setStatus("postStatus", "লেখা, ছবি অথবা ভিডিও URL দিন।", "error");
    return;
  }

  if (imageURLInput && !imageURL) {
    setStatus("postStatus", "ছবির URL সঠিক নয়।", "error");
    return;
  }

  if (videoURLInput && !videoURL) {
    setStatus("postStatus", "ভিডিও URL সঠিক নয়।", "error");
    return;
  }

  try {
    $("createPost").disabled = true;

    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      postId: postRef.key,
      uid: currentUser.uid,
      authorName: currentUser.displayName || "ব্যবহারকারী",
      authorPhoto: currentUser.photoURL || "",
      text,
      imageURL,
      videoURL,
      createdAt: Date.now()
    });

    $("postText").value = "";
    $("postImageURL").value = "";
    $("postVideoURL").value = "";

    setStatus("postStatus", "পোস্ট প্রকাশ হয়েছে।", "success");
    loadFeed();
  } catch (error) {
    setStatus("postStatus", showError(error), "error");
  } finally {
    $("createPost").disabled = false;
  }
});

/* Feed */
function loadFeed() {
  if (!currentUser) return;

  stopListener("feed");

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(60)
  );

  stopFeedListener = onValue(postsQuery, (snapshot) => {
    const feed = $("feedList");
    feed.replaceChildren();

    const posts = [];
    snapshot.forEach((child) => {
      posts.push(child.val());
    });

    posts.reverse();

    if (!posts.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "এখনো কোনো পোস্ট নেই।";
      feed.appendChild(empty);
      return;
    }

    posts.forEach((post) => {
      if (!post || !post.postId) return;

      const article = document.createElement("article");
      article.className = "post-card";

      const author = document.createElement("div");
      author.className = "post-author";
      author.textContent = post.authorName || "ব্যবহারকারী";

      const time = document.createElement("div");
      time.className = "post-time";
      time.textContent = post.createdAt
        ? new Date(post.createdAt).toLocaleString()
        : "";

      const content = document.createElement("p");
      content.className = "post-content";
      content.textContent = post.text || "";

      article.append(author, time, content);

      const image = safeURL(post.imageURL || "");
      if (image) {
        const img = document.createElement("img");
        img.src = image;
        img.alt = "পোস্টের ছবি";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        article.appendChild(img);
      }

      const video = safeURL(post.videoURL || "");
      if (video) {
        const player = document.createElement("video");
        player.src = video;
        player.controls = true;
        player.preload = "metadata";
        player.playsInline = true;
        article.appendChild(player);
      }

      if (post.uid === currentUser.uid) {
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "danger-button";
        removeButton.textContent = "আমার পোস্ট মুছুন";

        removeButton.addEventListener("click", async () => {
          if (!confirm("এই পোস্টটি মুছে ফেলবেন?")) return;

          try {
            await set(ref(db, `posts/${post.postId}`), null);
            announce("পোস্ট মুছে ফেলা হয়েছে।");
          } catch (error) {
            announce(showError(error));
          }
        });

        article.appendChild(removeButton);
      }

      feed.appendChild(article);
    });
  }, (error) => {
    setStatus("postStatus", showError(error), "error");
  });
}

/* Private chat: membership must already be provisioned securely */
async function openChat() {
  if (!currentUser) return;

  const otherUid = $("chatUid").value.trim();

  if (!otherUid || otherUid === currentUser.uid) {
    setStatus("friendsStatus", "অন্য ব্যবহারকারীর সঠিক UID লিখুন।", "error");
    return;
  }

  try {
    const userSnapshot = await get(ref(db, `users/${otherUid}`));

    if (!userSnapshot.exists()) {
      setStatus("friendsStatus", "এই UID-এর ব্যবহারকারী পাওয়া যায়নি।", "error");
      return;
    }

    const firstUid = [currentUser.uid, otherUid].sort()[0];
    const secondUid = [currentUser.uid, otherUid].sort()[1];
    const chatId = `${firstUid}_${secondUid}`;

    const membershipSnapshot = await get(ref(db, `chatMembers/${chatId}`));
    const membership = membershipSnapshot.val() || {};

    if (membership[currentUser.uid] !== true || membership[otherUid] !== true) {
      setStatus(
        "friendsStatus",
        "এই চ্যাটের সদস্যপদ এখনো নিরাপদ সার্ভার থেকে তৈরি হয়নি। অ্যাডমিন/ব্যাকএন্ডের সাহায্য প্রয়োজন।",
        "error"
      );
      return;
    }

    activeChatId = chatId;
    activeChatPartner = userSnapshot.val();

    setText(
      "chatPartner",
      activeChatPartner.displayName || activeChatPartner.email || "চ্যাট"
    );

    setStatus("friendsStatus", "চ্যাট খোলা হয়েছে।", "success");
    showPage("chat");
    loadChatMessages();
  } catch (error) {
    setStatus("friendsStatus", showError(error), "error");
  }
}

$("openChat")?.addEventListener("click", openChat);

function loadChatMessages() {
  if (!activeChatId || !currentUser) return;

  stopListener("chat");

  const messagesQuery = query(
    ref(db, `chats/${activeChatId}/messages`),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  stopChatListener = onValue(messagesQuery, (snapshot) => {
    const list = $("messagesList");
    list.replaceChildren();

    snapshot.forEach((child) => {
      const message = child.val();
      if (!message) return;

      const item = document.createElement("article");
      item.className = `message-card ${
        message.uid === currentUser.uid ? "mine" : "theirs"
      }`;

      const meta = document.createElement("div");
      meta.className = "message-meta";
      meta.textContent = message.senderName || "ব্যবহারকারী";

      const body = document.createElement("div");
      body.textContent = message.text || "";

      item.append(meta, body);
      list.appendChild(item);
    });

    list.scrollTop = list.scrollHeight;
  }, (error) => {
    setStatus("chatStatus", showError(error), "error");
  });
}

/* Send chat message */
$("messageForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser || !activeChatId || !activeChatPartner) {
    setStatus("chatStatus", "আগে একটি অনুমোদিত চ্যাট খুলুন।", "error");
    return;
  }

  const text = $("messageText").value.trim();

  if (!text) return;

  try {
    $("sendMessage").disabled = true;

    const messageRef = push(
      ref(db, `chats/${activeChatId}/messages`)
    );

    await set(messageRef, {
      messageId: messageRef.key,
      uid: currentUser.uid,
      receiverUid: activeChatPartner.uid,
      senderName: currentUser.displayName || "ব্যবহারকারী",
      text,
      createdAt: Date.now()
    });

    $("messageText").value = "";
    setStatus("chatStatus", "বার্তা পাঠানো হয়েছে।", "success");
  } catch (error) {
    setStatus("chatStatus", showError(error), "error");
  } finally {
    $("sendMessage").disabled = false;
  }
});

/* Media viewer: URL preview only; not an upload service */
$("loadMedia")?.addEventListener("click", () => {
  const input = $("mediaURL").value.trim();
  const url = safeURL(input);
  const preview = $("mediaPreview");

  preview.replaceChildren();

  if (!url) {
    setStatus("mediaStatus", "সঠিক HTTP/HTTPS মিডিয়া URL দিন।", "error");
    return;
  }

  const cleanPath = new URL(url).pathname.toLowerCase();
  const isVideo = /\.(mp4|webm|ogg|mov|m4v)$/.test(cleanPath);

  if (isVideo) {
    const video = document.createElement("video");
    video.src = url;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    preview.appendChild(video);
  } else {
    const image = document.createElement("img");
    image.src = url;
    image.alt = "দেখানো মিডিয়া";
    image.loading = "lazy";
    image.onerror = () => {
      setStatus("mediaStatus", "ছবিটি লোড করা যায়নি। URL পরীক্ষা করুন।", "error");
    };
    preview.appendChild(image);
  }

  setStatus("mediaStatus", "মিডিয়া লোডের অনুরোধ করা হয়েছে।", "success");
});

/* AI placeholder: secure server endpoint required */
$("askAI")?.addEventListener("click", () => {
  const prompt = $("aiPrompt").value.trim();

  if (!prompt) {
    setText("aiResponse", "প্রথমে আপনার প্রশ্ন লিখুন।");
    return;
  }

  setText(
    "aiResponse",
    "AI সার্ভার/API এখনো সংযুক্ত নয়। নিরাপদ ব্যাকএন্ড সংযুক্ত না হওয়া পর্যন্ত AI উত্তর চালু হবে না।"
  );
});

/* Notifications */
function loadNotifications() {
  if (!currentUser) return;

  stopListener("notifications");

  stopNotificationListener = onValue(
    ref(db, `notifications/${currentUser.uid}`),
    (snapshot) => {
      const list = $("notificationList");
      list.replaceChildren();

      let count = 0;

      snapshot.forEach((child) => {
        const itemData = child.val();
        if (!itemData) return;

        count++;

        const card = document.createElement("article");
        card.className = "notification-card";

        const title = document.createElement("strong");
        title.textContent = itemData.title || "নতুন নোটিফিকেশন";

        const message = document.createElement("p");
        message.textContent = itemData.message || "";

        card.append(title, message);
        list.appendChild(card);
      });

      const badge = $("notificationBadge");
      badge.textContent = String(count);
      badge.hidden = count === 0;

      if (!count) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "কোনো নোটিফিকেশন নেই।";
        list.appendChild(empty);
      }
    },
    (error) => {
      setText("appAnnouncement", showError(error));
    }
  );
}

/* Accessibility settings */
$("highContrast")?.addEventListener("change", (event) => {
  document.body.classList.toggle("high-contrast", event.target.checked);
});

$("reducedMotion")?.addEventListener("change", (event) => {
  document.body.classList.toggle("reduced-motion", event.target.checked);
});

$("textSize")?.addEventListener("change", (event) => {
  document.body.classList.remove("large-text", "extra-large-text");

  if (event.target.value === "large") {
    document.body.classList.add("large-text");
  } else if (event.target.value === "extra") {
    document.body.classList.add("extra-large-text");
  }
});

/* Initial UI */
document.querySelectorAll("[data-page]").forEach((page) => {
  page.hidden = !page.classList.contains("active");
});

monitorConnection();
