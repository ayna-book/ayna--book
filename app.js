
/* ============================================================
   AYNA BOOK | SMART DIGITAL PLATFORM
   Main application: app.js
   Firebase Web SDK: 11.6.0

   Modules:
   Authentication | Realtime Database | Messenger
   WebRTC | FCM | AI Backend | Accessibility
   Four-direction navigation | Security helpers

   IMPORTANT:
   Quantum-inspired software architecture only.
   This is NOT an actual quantum computer implementation.
   ============================================================ */

import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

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
  remove,
  onValue,
  query,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

/* ============================================================
   1. FIREBASE CONFIGURATION
   ============================================================ */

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

/* ============================================================
   2. CENTRAL CONFIGURATION
   ============================================================ */

const AYNA = Object.freeze({
  name: "AYNA BOOK",

  pages: [
    "feed",
    "profile",
    "friends",
    "chat",
    "media",
    "ai",
    "notifications",
    "settings"
  ],

  feedLimit: 50,
  messageLimit: 100,

  // Replace with your deployed backend URL.
  backendURL: "https://YOUR-AYNA-BOOK-BACKEND",

  // Enable only after the backend is deployed.
  aiEnabled: false,
  fcmEnabled: true,
  webRTCEnabled: true,

  // Voice recognition depends on browser support.
  voiceEnabled: true
});

/* ============================================================
   3. APPLICATION STATE
   ============================================================ */

const state = {
  user: null,
  page: "feed",

  chatId: null,
  chatUid: null,

  callId: null,

  webrtc: null,
  incoming: null,
  fcm: null,

  listeners: new Map(),

  voiceRecognition: null,
  voiceActive: false,

  booted: false
};

const $ = (id) => document.getElementById(id);

const pageNames = {
  feed: "Feed",
  profile: "Profile",
  friends: "Friends",
  chat: "Messenger",
  media: "Media",
  ai: "AI Assistant",
  notifications: "Notifications",
  settings: "Settings"
};

/* ============================================================
   4. GENERAL UTILITIES
   ============================================================ */

function textValue(value, max = 5000) {
  return String(value ?? "").trim().slice(0, max);
}

function safeURL(value) {
  const valueText = textValue(value, 2000);

  if (!valueText) return "";

  try {
    const url = new URL(valueText);

    if (!["https:", "http:"].includes(url.protocol)) {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}

function makeNode(tag, className = "", content = "") {
  const node = document.createElement(tag);

  if (className) node.className = className;

  if (content !== undefined && content !== null) {
    node.textContent = String(content);
  }

  return node;
}

function requireUser() {
  if (!state.user) {
    throw new Error("এই সুবিধা ব্যবহার করতে আগে লগইন করুন।");
  }

  return state.user;
}

function setText(id, value) {
  const element = $(id);

  if (element) {
    element.textContent = value ?? "";
  }
}

function setVisible(id, visible) {
  const element = $(id);

  if (element) {
    element.hidden = !visible;
  }
}

function listen(key, unsubscribe) {
  stopListener(key);

  if (typeof unsubscribe === "function") {
    state.listeners.set(key, unsubscribe);
  }
}

function stopListener(key) {
  const unsubscribe = state.listeners.get(key);

  if (typeof unsubscribe === "function") {
    unsubscribe();
  }

  state.listeners.delete(key);
}

function stopAllListeners() {
  for (const unsubscribe of state.listeners.values()) {
    try {
      unsubscribe();
    } catch (error) {
      console.warn("Listener cleanup:", error);
    }
  }

  state.listeners.clear();
}

function showMessage(message, type = "info") {
  console[type === "error" ? "error" : "log"](
    `[AYNA BOOK] ${message}`
  );

  let box = $("appMessage");

  if (!box) {
    box = makeNode("div", "ayna-message");
    box.id = "appMessage";

    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");

    Object.assign(box.style, {
      position: "fixed",
      left: "50%",
      bottom: "18px",
      transform: "translateX(-50%)",
      zIndex: "99999",
      maxWidth: "92%",
      padding: "12px 16px",
      background: "#061936",
      color: "#ffffff",
      border: "2px solid #d6b45b",
      fontSize: "14px",
      textAlign: "center"
    });

    document.body.appendChild(box);
  }

  box.textContent = message;
  box.dataset.type = type;

  clearTimeout(showMessage.timer);

  showMessage.timer = setTimeout(() => {
    box.remove();
  }, 4500);
}

function errorMessage(error) {
  const known = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট তৈরি হয়েছে.",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন.",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন.",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়.",

    "auth/user-not-found":
      "ব্যবহারকারী পাওয়া যায়নি.",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন.",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন.",

    "PERMISSION_DENIED":
      "Firebase Rules এই কাজের অনুমতি দেয়নি."
  };

  return known[error?.code] ||
    error?.message ||
    "একটি অজানা সমস্যা হয়েছে.";
}

async function safeRun(callback) {
  try {
    await callback();
  } catch (error) {
    console.error(error);
    showMessage(errorMessage(error), "error");
  }
}

/* ============================================================
   5. CONNECTION MONITOR
   ============================================================ */

function initializeConnectionMonitor() {
  listen(
    "connection",
    onValue(ref(db, ".info/connected"), (snapshot) => {
      const connected = snapshot.val() === true;

      setText(
        "firebaseStatus",
        connected ? "Firebase Connected" : "Firebase Disconnected"
      );

      const indicator = $("firebaseStatus");

      if (indicator) {
        indicator.dataset.connected = String(connected);
        indicator.setAttribute(
          "aria-label",
          connected ? "Firebase connected" : "Firebase disconnected"
        );
      }
    })
  );

  function updateInternet() {
    setText(
      "connectionStatus",
      navigator.onLine ? "Online" : "Offline"
    );
  }

  window.addEventListener("online", updateInternet);
  window.addEventListener("offline", updateInternet);

  updateInternet();
}

/* ============================================================
   6. PAGE NAVIGATION
   ============================================================ */

function showPage(name) {
  if (!AYNA.pages.includes(name)) return;

  state.page = name;

  document.querySelectorAll("[data-page]").forEach((element) => {
    const active = element.dataset.page === name;

    element.hidden = !active;
    element.classList.toggle("active", active);
  });

  document.querySelectorAll("[data-nav]").forEach((button) => {
    const active = button.dataset.nav === name;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  announce(`${pageNames[name]} পেজ খোলা হয়েছে।`);

  if (name === "feed") loadFeed();
  if (name === "profile") loadProfile();
  if (name === "notifications") loadNotifications();

  updateContextAIButton();
}

function initializeNavigation() {
  document.querySelectorAll("[data-nav]").forEach((button) => {
    button.addEventListener("click", () => {
      showPage(button.dataset.nav);
    });
  });
}

/* ============================================================
   7. ACCESSIBILITY ANNOUNCEMENTS
   ============================================================ */

function initializeAnnouncements() {
  if ($("aynaLiveAnnouncement")) return;

  const region = makeNode("div", "sr-only");

  region.id = "aynaLiveAnnouncement";
  region.setAttribute("role", "status");
  region.setAttribute("aria-live", "polite");
  region.setAttribute("aria-atomic", "true");

  document.body.appendChild(region);
}

function announce(message) {
  const region = $("aynaLiveAnnouncement");

  if (!region) return;

  region.textContent = "";

  requestAnimationFrame(() => {
    region.textContent = message;
  });
}

/* ============================================================
   8. FOUR-DIRECTION SWIPE NAVIGATION
   ============================================================ */

function initializeSwipeNavigation() {
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let validStart = false;

  document.addEventListener("touchstart", (event) => {
    if (event.touches.length !== 1) {
      validStart = false;
      return;
    }

    const target = event.target;

    if (
      target.closest(
        "input, textarea, select, button, a, video, audio, [contenteditable='true']"
      )
    ) {
      validStart = false;
      return;
    }

    const touch = event.touches[0];

    startX = touch.clientX;
    startY = touch.clientY;
    startTime = Date.now();
    validStart = true;
  }, { passive: true });

  document.addEventListener("touchend", (event) => {
    if (!validStart || !event.changedTouches.length) return;

    validStart = false;

    const elapsed = Date.now() - startTime;

    if (elapsed > 700) return;

    const touch = event.changedTouches[0];

    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < 90) return;

    // Horizontal swipes change pages.
    if (absX > absY) {
      navigateBySwipe(dx < 0 ? 1 : -1);
      return;
    }

    // Vertical navigation is enabled near screen edges
    // to avoid interfering with normal page scrolling.
    const nearEdge =
      startY < 70 ||
      startY > window.innerHeight - 70;

    if (nearEdge) {
      navigateBySwipe(dy < 0 ? 1 : -1);
    }
  }, { passive: true });
}

function navigateBySwipe(direction) {
  const currentIndex = AYNA.pages.indexOf(state.page);

  const nextIndex =
    (currentIndex + direction + AYNA.pages.length) %
    AYNA.pages.length;

  showPage(AYNA.pages[nextIndex]);
}

/* ============================================================
   9. AUTHENTICATION
   ============================================================ */

async function registerUser() {
  const name = textValue($("registerName")?.value, 80);
  const email = textValue($("registerEmail")?.value, 200);
  const password = $("registerPassword")?.value || "";

  if (!name || !email || password.length < 6) {
    showMessage("নাম, ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন.", "error");
    return;
  }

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
    photoURL: "",
    bio: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  showMessage("AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।");
}

async function loginUser() {
  const email = textValue($("loginEmail")?.value, 200);
  const password = $("loginPassword")?.value || "";

  if (!email || !password) {
    showMessage("ইমেইল ও পাসওয়ার্ড লিখুন.", "error");
    return;
  }

  await signInWithEmailAndPassword(auth, email, password);

  showMessage("লগইন সফল হয়েছে।");
}

async function logoutUser() {
  await cleanupSession();
  await signOut(auth);

  showMessage("লগআউট সম্পন্ন হয়েছে।");
}

/* ============================================================
   10. SESSION MANAGEMENT
   ============================================================ */

async function cleanupSession() {
  stopAllListeners();

  if (state.fcm) {
    try {
      state.fcm.stopAYNAFCMListener?.();
    } catch (error) {
      console.warn("FCM cleanup:", error);
    }
  }

  state.user = null;
  state.chatId = null;
  state.chatUid = null;
  state.callId = null;
}

function updateAuthenticationUI(loggedIn) {
  setVisible("authPanel", !loggedIn);
  setVisible("appPanel", loggedIn);
}

onAuthStateChanged(auth, async (user) => {
  await cleanupSession();

  state.user = user;

  updateAuthenticationUI(Boolean(user));

  if (!user) {
    setText("currentUserName", "Guest");
    return;
  }

  setText(
    "currentUserName",
    user.displayName || user.email || "AYNA BOOK User"
  );

  await safeRun(async () => {
    await initializeUserRecord();
    loadProfile();
    loadFeed();
    loadNotifications();

    await initializeExternalModules();

    showPage("feed");
  });
});

/* ============================================================
   11. USER PROFILE
   ============================================================ */

async function initializeUserRecord() {
  const user = requireUser();
  const userRef = ref(db, `users/${user.uid}`);

  const snapshot = await get(userRef);

  if (!snapshot.exists()) {
    await set(userRef, {
      uid: user.uid,
      name: user.displayName || "AYNA BOOK User",
      email: user.email || "",
      photoURL: user.photoURL || "",
      bio: "",
      createdAt: serverTimestamp()
    });
  }
}

function loadProfile() {
  if (!state.user) return;

  listen(
    "profile",
    onValue(ref(db, `users/${state.user.uid}`), (snapshot) => {
      const data = snapshot.val();

      if (!data) return;

      setText("profileName", data.name || "User");
      setText("profileEmail", data.email || "");

      if ($("profileBio")) {
        $("profileBio").textContent = data.bio || "";
      }

      if ($("editProfileName")) {
        $("editProfileName").value = data.name || "";
      }

      if ($("editProfileBio")) {
        $("editProfileBio").value = data.bio || "";
      }

      if ($("editProfilePhoto")) {
        $("editProfilePhoto").value = data.photoURL || "";
      }

      const image = $("profilePhoto");

      if (image) {
        image.src =
          safeURL(data.photoURL) || "./icons/default-user.png";

        image.alt = `${data.name || "User"} profile photo`;
      }
    })
  );
}

async function saveProfile() {
  const user = requireUser();

  const name = textValue($("editProfileName")?.value, 80);
  const bio = textValue($("editProfileBio")?.value, 500);
  const photoURL = safeURL($("editProfilePhoto")?.value);

  if (!name) {
    showMessage("প্রোফাইলের নাম লিখুন.", "error");
    return;
  }

  await update(ref(db, `users/${user.uid}`), {
    name,
    bio,
    photoURL,
    updatedAt: serverTimestamp()
  });

  await updateProfile(user, {
    displayName: name,
    photoURL: photoURL || null
  });

  setText("currentUserName", name);

  showMessage("প্রোফাইল আপডেট হয়েছে।");
}

/* ============================================================
   12. FEED - CREATE POST
   ============================================================ */

async function createPost() {
  const user = requireUser();

  const content = textValue($("postText")?.value, 5000);
  const imageURL = safeURL($("postImageURL")?.value);
  const videoURL = safeURL($("postVideoURL")?.value);

  if (!content && !imageURL && !videoURL) {
    showMessage("পোস্টে লেখা, ছবি অথবা ভিডিও URL দিন.", "error");
    return;
  }

  const postRef = push(ref(db, "posts"));

  await set(postRef, {
    postId: postRef.key,
    uid: user.uid,
    authorName: user.displayName || "AYNA BOOK User",
    authorPhoto: user.photoURL || "",
    text: content,
    imageURL,
    videoURL,
    likes: {},
    createdAt: serverTimestamp()
  });

  if ($("postText")) $("postText").value = "";
  if ($("postImageURL")) $("postImageURL").value = "";
  if ($("postVideoURL")) $("postVideoURL").value = "";

  showMessage("আপনার পোস্ট প্রকাশিত হয়েছে।");
}

/* ============================================================
   13. FEED - DISPLAY POSTS
   ============================================================ */

function createPostElement(postId, post) {
  const article = makeNode("article", "ayna-post");

  article.dataset.postId = postId;

  const header = makeNode("div", "post-header");

  header.appendChild(
    makeNode("strong", "post-author", post.authorName || "User")
  );

  const content = makeNode("div", "post-content");

  if (post.text) {
    content.appendChild(
      makeNode("p", "post-text", post.text)
    );
  }

  const imageURL = safeURL(post.imageURL);

  if (imageURL) {
    const image = document.createElement("img");

    image.src = imageURL;
    image.alt = "Post image";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";

    content.appendChild(image);
  }

  const videoURL = safeURL(post.videoURL);

  if (videoURL) {
    const video = document.createElement("video");

    video.src = videoURL;
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";

    content.appendChild(video);
  }

  const actions = makeNode("div", "post-actions");

  const like = makeNode("button", "post-like", "♥ Like");

  like.type = "button";
  like.dataset.action = "like";
  like.setAttribute("aria-label", "Like post");

  const count = makeNode(
    "span",
    "post-like-count",
    String(Object.keys(post.likes || {}).length)
  );

  const menu = makeNode("details", "post-menu");
  const menuLabel = makeNode("summary", "", "⋮");

  menuLabel.setAttribute("aria-label", "Post menu");

  const copy = makeNode("button", "", "Copy");
  copy.type = "button";
  copy.dataset.action = "copy";

  const menuContent = makeNode("div", "post-menu-content");

  menuContent.appendChild(copy);

  if (state.user && post.uid === state.user.uid) {
    const deleteButton = makeNode("button", "", "Delete");

    deleteButton.type = "button";
    deleteButton.dataset.action = "delete";

    menuContent.appendChild(deleteButton);
  }

  menu.append(menuLabel, menuContent);
  actions.append(like, count, menu);

  article.append(header, content, actions);

  return article;
}

function loadFeed() {
  if (!state.user || !$("feedList")) return;

  const postsQuery = query(
    ref(db, "posts"),
    limitToLast(AYNA.feedLimit)
  );

  listen(
    "feed",
    onValue(postsQuery, (snapshot) => {
      const feed = $("feedList");

      feed.replaceChildren();

      const items = [];

      snapshot.forEach((child) => {
        items.push({
          id: child.key,
          data: child.val()
        });
      });

      items.reverse();

      if (!items.length) {
        feed.appendChild(
          makeNode("p", "empty-feed", "এখনো কোনো পোস্ট নেই।")
        );
        return;
      }

      items.forEach(({ id, data }) => {
        feed.appendChild(createPostElement(id, data));
      });
    }, (error) => {
      showMessage(errorMessage(error), "error");
    })
  );
}

/* ============================================================
   14. FEED - LIKE, COPY, DELETE
   ============================================================ */

async function handleFeedAction(event) {
  const button = event.target.closest("[data-action]");

  if (!button) return;

  const article = button.closest("[data-post-id]");

  if (!article) return;

  const postId = article.dataset.postId;
  const action = button.dataset.action;

  const user = requireUser();

  const postRef = ref(db, `posts/${postId}`);
  const snapshot = await get(postRef);

  if (!snapshot.exists()) return;

  const post = snapshot.val();

  if (action === "like") {
    const likeRef = ref(db, `posts/${postId}/likes/${user.uid}`);
    const likeSnapshot = await get(likeRef);

    if (likeSnapshot.exists()) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
    }
  }

  if (action === "copy") {
    const copyText = post.text || post.imageURL || post.videoURL || "";

    if (!navigator.clipboard?.writeText) {
      throw new Error("এই ব্রাউজারে Copy সুবিধা নেই।");
    }

    await navigator.clipboard.writeText(copyText);

    showMessage("পোস্ট কপি হয়েছে।");
  }

  if (action === "delete") {
    if (post.uid !== user.uid) {
      throw new Error("শুধু নিজের পোস্ট মুছতে পারবেন।");
    }

    if (confirm("আপনি কি পোস্টটি মুছতে চান?")) {
      await remove(postRef);
      showMessage("পোস্ট মুছে ফেলা হয়েছে।");
    }
  }
}

/* ============================================================
   15. PRIVATE CHAT
   ============================================================ */

function directChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

async function startChat() {
  const user = requireUser();

  const otherUid = textValue($("chatUid")?.value, 150);

  if (!otherUid || otherUid === user.uid) {
    showMessage("অন্য ব্যবহারকারীর সঠিক UID দিন.", "error");
    return;
  }

  // Both users must have authorized membership.
  // This client does not bypass chatMembers security rules.
  const memberSnapshot = await get(
    ref(db, `chatMembers/${directChatId(user.uid, otherUid)}`)
  );

  if (!memberSnapshot.exists()) {
    showMessage(
      "এই চ্যাটের সদস্য অনুমোদন এখনো তৈরি হয়নি। নিরাপদ Backend দিয়ে সদস্য যোগ করতে হবে.",
      "error"
    );
    return;
  }

  const members = memberSnapshot.val();

  if (!members[user.uid] || !members[otherUid]) {
    throw new Error("এই চ্যাটে আপনার অনুমতি নেই।");
  }

  state.chatId = directChatId(user.uid, otherUid);
  state.chatUid = otherUid;

  setText("callStatus", `Chat: ${otherUid}`);

  showPage("chat");
  loadMessages();
}

/* ============================================================
   16. CHAT - READ MESSAGES
   ============================================================ */

function loadMessages() {
  if (!state.chatId) return;

  const messagesElement = $("messagesList");

  if (!messagesElement) return;

  const messagesQuery = query(
    ref(db, `chats/${state.chatId}/messages`),
    limitToLast(AYNA.messageLimit)
  );

  listen(
    "messages",
    onValue(messagesQuery, (snapshot) => {
      messagesElement.replaceChildren();

      snapshot.forEach((child) => {
        const message = child.val();

        const own = message.uid === state.user?.uid;

        const item = makeNode(
          "div",
          own ? "message own-message" : "message other-message"
        );

        item.appendChild(
          makeNode("strong", "message-author", message.name || "User")
        );

        item.appendChild(
          makeNode("p", "message-text", message.text || "")
        );

        messagesElement.appendChild(item);
      });

      messagesElement.scrollTop = messagesElement.scrollHeight;
    }, (error) => {
      showMessage(errorMessage(error), "error");
    })
  );
}

/* ============================================================
   17. CHAT - SEND MESSAGE
   ============================================================ */

async function sendMessage() {
  const user = requireUser();

  if (!state.chatId) {
    showMessage("আগে একটি চ্যাট খুলুন.", "error");
    return;
  }

  const messageText = textValue($("messageText")?.value, 5000);

  if (!messageText) return;

  const messageRef = push(
    ref(db, `chats/${state.chatId}/messages`)
  );

  await set(messageRef, {
    uid: user.uid,
    name: user.displayName || "User",
    text: messageText,
    type: "text",
    createdAt: serverTimestamp()
  });

  $("messageText").value = "";
}

/* ============================================================
   18. GROUP CREATION
   ============================================================ */

async function createGroup() {
  const user = requireUser();

  const name = textValue($("groupName")?.value, 80);

  if (!name) {
    showMessage("গ্রুপের নাম লিখুন.", "error");
    return;
  }

  const groupRef = push(ref(db, "groups"));

  await set(groupRef, {
    groupId: groupRef.key,
    name,
    ownerUid: user.uid,
    members: {
      [user.uid]: true
    },
    createdAt: serverTimestamp()
  });

  $("groupName").value = "";

  showMessage("গ্রুপ তৈরি হয়েছে।");
}

/* ============================================================
   19. NOTIFICATIONS
   ============================================================ */

function loadNotifications() {
  if (!state.user || !$("notificationList")) return;

  listen(
    "notifications",
    onValue(
      ref(db, `notifications/${state.user.uid}`),
      (snapshot) => {
        const list = $("notificationList");

        list.replaceChildren();

        if (!snapshot.exists()) {
          list.appendChild(
            makeNode("p", "", "নতুন কোনো নোটিফিকেশন নেই।")
          );
          return;
        }

        const items = [];

        snapshot.forEach((child) => {
          items.push(child.val());
        });

        items.reverse().forEach((item) => {
          list.appendChild(
            makeNode(
              "div",
              "notification-item",
              item.message || item.title || "নতুন নোটিফিকেশন"
            )
          );
        });
      }
    )
  );
}

/* ============================================================
   20. WEBRTC MODULE
   ============================================================ */

async function getWebRTC() {
  if (!AYNA.webRTCEnabled) {
    throw new Error("WebRTC বন্ধ রয়েছে।");
  }

  if (!state.webrtc) {
    state.webrtc = await import("./webrtc.js");
  }

  return state.webrtc;
}

async function startAudioCall() {
  await startCall(false);
}

async function startVideoCall() {
  await startCall(true);
}

async function startCall(videoEnabled) {
  const user = requireUser();

  if (!state.chatUid) {
    showMessage("আগে যাঁকে কল করবেন তাঁর চ্যাট খুলুন.", "error");
    return;
  }

  const module = await getWebRTC();

  if (typeof module.startCall !== "function") {
    throw new Error("WebRTC startCall পাওয়া যায়নি।");
  }

  setText("callStatus", "কল সংযোগ করা হচ্ছে...");

  const callId = await module.startCall(
    state.chatUid,
    videoEnabled
  );

  state.callId = callId;

  setText("callStatus", "কল করা হচ্ছে...");

  await sendCallPush(callId, state.chatUid, videoEnabled);

  announce("কল করা হচ্ছে।");
}

async function acceptIncomingCall() {
  const module = await getWebRTC();

  const callState =
    state.incoming?.getIncomingCallState?.();

  const callId = callState?.callId;

  if (!callId) {
    showMessage("কোনো incoming call পাওয়া যায়নি.", "error");
    return;
  }

  await module.acceptCall(callId);

  state.callId = callId;

  setVisible("incomingCallBox", false);
  setText("callStatus", "কল সংযুক্ত হয়েছে।");

  announce("কল গ্রহণ করা হয়েছে।");
}

async function rejectIncomingCall() {
  const module = await getWebRTC();

  const callState =
    state.incoming?.getIncomingCallState?.();

  const callId = callState?.callId;

  if (callId) {
    await module.rejectCall(callId);
  }

  setVisible("incomingCallBox", false);
  setText("callStatus", "কল প্রত্যাখ্যান করা হয়েছে।");
}

async function endCall() {
  const module = await getWebRTC();

  await module.endCall();

  state.callId = null;

  setText("callStatus", "কল শেষ হয়েছে।");
}

async function toggleMicrophone() {
  const module = await getWebRTC();

  module.toggleMicrophone();
}

async function toggleCamera() {
  const module = await getWebRTC();

  module.toggleCamera();
}

async function switchCamera() {
  const module = await getWebRTC();

  await module.switchCamera();
}

/* ============================================================
   21. INCOMING CALL MODULE
   ============================================================ */

async function initializeIncomingCallModule() {
  try {
    state.incoming = await import("./incoming-call.js");

    state.incoming.requestCallNotificationPermission?.();

    await state.incoming.startIncomingCallNotifications?.();

  } catch (error) {
    console.warn("Incoming call module unavailable:", error);
  }
}

/* ============================================================
   22. FCM MODULE
   ============================================================ */

async function initializeFCM() {
  if (!AYNA.fcmEnabled) return;

  try {
    state.fcm = await import("./fcm.js");

    await state.fcm.initializeAYNAFCM?.();

  } catch (error) {
    console.warn("FCM module unavailable:", error);
  }
}

async function sendCallPush(callId, calleeUid, videoEnabled) {
  if (AYNA.backendURL.includes("YOUR-AYNA-BOOK-BACKEND")) {
    console.info("FCM backend URL এখনো সেট করা হয়নি।");
    return;
  }

  const token = await state.user.getIdToken();

  const response = await fetch(
    `${AYNA.backendURL}/api/send-incoming-call`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        callId,
        calleeUid,
        videoEnabled
      })
    }
  );

  if (!response.ok) {
    console.warn("Push notification failed:", response.status);
  }
}

/* ============================================================
   23. MEDIA VIEWER
   ============================================================ */

function loadMedia() {
  const url = safeURL($("mediaURL")?.value);
  const preview = $("mediaPreview");

  if (!preview) return;

  if (!url) {
    showMessage("সঠিক HTTPS অথবা HTTP URL দিন.", "error");
    return;
  }

  preview.replaceChildren();

  const path = new URL(url).pathname.toLowerCase();

  if (/\.(jpg|jpeg|png|gif|webp|avif)$/i.test(path)) {
    const image = document.createElement("img");

    image.src = url;
    image.alt = "Media preview";
    image.loading = "lazy";

    preview.appendChild(image);

    return;
  }

  if (/\.(mp4|webm|ogg|mov)$/i.test(path)) {
    const video = document.createElement("video");

    video.src = url;
    video.controls = true;
    video.playsInline = true;

    preview.appendChild(video);

    return;
  }

  const link = document.createElement("a");

  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "মিডিয়া খুলুন";

  preview.appendChild(link);
}

/* ============================================================
   24. AI BACKEND
   ============================================================ */

async function askAI() {
  const user = requireUser();

  const prompt = textValue($("aiPrompt")?.value, 4000);

  if (!prompt) {
    showMessage("AI-কে প্রশ্ন লিখুন.", "error");
    return;
  }

  if (!AYNA.aiEnabled) {
    setText(
      "aiResponse",
      "AYNA BOOK AI Backend এখনো সংযুক্ত হয়নি। নিরাপদ AI API ও Backend যুক্ত হলে এই সুবিধা চালু হবে।"
    );

    return;
  }

  if (AYNA.backendURL.includes("YOUR-AYNA-BOOK-BACKEND")) {
    throw new Error("AI Backend URL সেট করা হয়নি।");
  }

  const token = await user.getIdToken();

  const response = await fetch(`${AYNA.backendURL}/api/ai`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      prompt,
      page: state.page,
      language: "bn"
    })
  });

  if (!response.ok) {
    throw new Error("AI সার্ভার থেকে উত্তর পাওয়া যায়নি।");
  }

  const result = await response.json();

  setText(
    "aiResponse",
    result.answer || "কোনো উত্তর পাওয়া যায়নি।"
  );
}

/* ============================================================
   25. CONTEXTUAL AI BUTTONS
   ============================================================ */

function initializeContextAI() {
  document.querySelectorAll("[data-page]").forEach((page) => {
    if (page.querySelector(".ayna-context-ai")) return;

    const button = makeNode(
      "button",
      "ayna-context-ai",
      "✦ AI সহায়তা"
    );

    button.type = "button";

    button.setAttribute(
      "aria-label",
      `${pageNames[page.dataset.page] || "Page"} AI help`
    );

    button.addEventListener("click", () => {
      const pageName = page.dataset.page;

      const prompt = $("aiPrompt");

      if (prompt) {
        prompt.value =
          `আমাকে AYNA BOOK-এর ${pageNames[pageName] || pageName} পেজ ব্যবহার করতে সাহায্য করুন।`;
      }

      showPage("ai");
    });

    page.appendChild(button);
  });
}

function updateContextAIButton() {
  document.querySelectorAll(".ayna-context-ai").forEach((button) => {
    button.title = `${pageNames[state.page] || "Page"} AI help`;
  });
}

/* ============================================================
   26. ACCESSIBILITY SETTINGS
   ============================================================ */

function initializeAccessibility() {
  $("highContrast")?.addEventListener("change", (event) => {
    document.body.classList.toggle(
      "high-contrast",
      event.target.checked
    );

    announce(
      event.target.checked
        ? "High contrast চালু হয়েছে।"
        : "High contrast বন্ধ হয়েছে।"
    );
  });

  $("reducedMotion")?.addEventListener("change", (event) => {
    document.body.classList.toggle(
      "reduced-motion",
      event.target.checked
    );
  });

  $("textSize")?.addEventListener("change", (event) => {
    const size = Number(event.target.value);

    if (Number.isFinite(size) && size >= 12 && size <= 30) {
      document.documentElement.style.fontSize = `${size}px`;
    }
  });
}

/* ============================================================
   27. VOICE COMMAND ACCESSIBILITY
   ============================================================ */

function initializeVoiceCommands() {
  if (!AYNA.voiceEnabled) return;

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    console.info("Voice recognition is not supported.");
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "bn-BD";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onresult = (event) => {
    const spoken = textValue(
      event.results?.[0]?.[0]?.transcript,
      200
    ).toLowerCase();

    handleVoiceCommand(spoken);
  };

  recognition.onerror = (event) => {
    console.warn("Voice recognition:", event.error);
    announce("ভয়েস কমান্ড পাওয়া যায়নি।");
  };

  recognition.onend = () => {
    state.voiceActive = false;
  };

  state.voiceRecognition = recognition;

  if (!$("aynaVoiceButton")) {
    const button = makeNode("button", "", "🎙 Voice");

    button.id = "aynaVoiceButton";
    button.type = "button";
    button.setAttribute("aria-label", "ভয়েস কমান্ড চালু করুন");

    button.addEventListener("click", () => {
      if (state.voiceActive) return;

      try {
        recognition.start();
        state.voiceActive = true;
        announce("বলুন, কোন পেজ খুলতে চান।");
      } catch (error) {
        console.warn(error);
      }
    });

    document.body.appendChild(button);
  }
}

function handleVoiceCommand(command) {
  const routes = {
    "ফিড": "feed",
    "হোম": "feed",
    "প্রোফাইল": "profile",
    "বন্ধু": "friends",
    "মেসেঞ্জার": "chat",
    "চ্যাট": "chat",
    "মিডিয়া": "media",
    "মিডিয়া": "media",
    "এআই": "ai",
    "নোটিফিকেশন": "notifications",
    "সেটিংস": "settings"
  };

  for (const [word, page] of Object.entries(routes)) {
    if (command.includes(word)) {
      showPage(page);
      return;
    }
  }

  if (command.includes("লগআউট")) {
    logoutUser();
    return;
  }

  announce("কমান্ডটি বুঝতে পারিনি। আবার বলুন।");
}

/* ============================================================
   28. KEYBOARD ACCESSIBILITY
   ============================================================ */

function initializeKeyboard() {
  document.addEventListener("keydown", (event) => {
    const editing = event.target.closest(
      "input, textarea, select, [contenteditable='true']"
    );

    if (editing) return;

    if (event.altKey && event.key === "ArrowRight") {
      event.preventDefault();
      navigateBySwipe(1);
    }

    if (event.altKey && event.key === "ArrowLeft") {
      event.preventDefault();
      navigateBySwipe(-1);
    }
  });
}

/* ============================================================
   29. BUTTON CONNECTION
   ============================================================ */

function connectButton(id, callback) {
  const element = $(id);

  if (!element) {
    console.warn(`HTML ID not found: ${id}`);
    return;
  }

  element.addEventListener("click", (event) => {
    event.preventDefault();

    safeRun(callback);
  });
}

function initializeButtons() {
  connectButton("registerBtn", registerUser);
  connectButton("loginBtn", loginUser);
  connectButton("logoutBtn", logoutUser);

  connectButton("createPost", createPost);
  connectButton("saveProfile", saveProfile);

  connectButton("openChat", startChat);
  connectButton("sendMessage", sendMessage);
  connectButton("createGroup", createGroup);

  connectButton("startAudioCall", startAudioCall);
  connectButton("startVideoCall", startVideoCall);

  connectButton("acceptIncomingCall", acceptIncomingCall);
  connectButton("rejectIncomingCall", rejectIncomingCall);

  connectButton("toggleMic", toggleMicrophone);
  connectButton("toggleCamera", toggleCamera);
  connectButton("switchCamera", switchCamera);
  connectButton("endCall", endCall);

  connectButton("loadMedia", loadMedia);
  connectButton("askAI", askAI);

  $("feedList")?.addEventListener("click", (event) => {
    safeRun(() => handleFeedAction(event));
  });

  $("messageText")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      safeRun(sendMessage);
    }
  });
}

/* ============================================================
   30. EXTERNAL MODULE INITIALIZATION
   ============================================================ */

async function initializeExternalModules() {
  await initializeIncomingCallModule();
  await initializeFCM();
}

/* ============================================================
   31. APP INITIALIZATION
   ============================================================ */

function initializeAYNA() {
  if (state.booted) return;

  state.booted = true;

  initializeAnnouncements();
  initializeConnectionMonitor();
  initializeNavigation();
  initializeSwipeNavigation();

  initializeButtons();
  initializeAccessibility();
  initializeKeyboard();

  initializeContextAI();
  initializeVoiceCommands();

  updateAuthenticationUI(false);

  console.info(
    "AYNA BOOK Smart Digital Platform initialized."
  );
}

initializeAYNA();

/* ============================================================
   32. PUBLIC APP INTERFACE
   ============================================================ */

window.AYNA_BOOK = Object.freeze({
  showPage,

  getCurrentUser: () => state.user,
  getCurrentPage: () => state.page,
  getCurrentChat: () => state.chatId,

  reloadFeed: loadFeed,
  reloadProfile: loadProfile,
  reloadNotifications: loadNotifications,

  announce,

  getStatus: () => ({
    internet: navigator.onLine,
    authenticated: Boolean(state.user),
    page: state.page,
    voiceSupported: Boolean(state.voiceRecognition)
  })
});
