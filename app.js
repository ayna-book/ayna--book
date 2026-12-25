
/* =========================================================
   AYNA BOOK - SMART SOCIAL PLATFORM
   Main application: app.js
   Firebase SDK: 11.6.0
   ========================================================= */

import {
  initializeApp,
  getApp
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
  onChildAdded,
  serverTimestamp,
  query,
  limitToLast
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

/* =========================================================
   2. APP SETTINGS
   ========================================================= */

const CONFIG = {
  APP_NAME: "AYNA BOOK",
  FEED_LIMIT: 50,
  MESSAGE_LIMIT: 100,

  // নিজের সার্ভার চালু হলে এখানে URL বসাবেন।
  BACKEND_URL: "https://YOUR-AYNA-BOOK-BACKEND",

  ENABLE_AI: false,
  ENABLE_FCM: true,
  ENABLE_WEBRTC: true
};

let currentUser = null;
let currentChatId = null;
let currentChatUid = null;

let stopFeedListener = null;
let stopMessageListener = null;
let stopNotificationListener = null;
let stopProfileListener = null;

let webrtc = null;
let incomingCallModule = null;
let fcmModule = null;

let incomingCallUnsubscribe = null;
let fcmInitialized = false;

/* =========================================================
   3. COMMON HELPERS
   ========================================================= */

const $ = (id) => document.getElementById(id);

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value ?? "";
}

function showElement(id, visible = true) {
  const element = $(id);
  if (element) {
    element.hidden = !visible;
    element.style.display = visible ? "" : "none";
  }
}

function showMessage(message, type = "info") {
  console[type === "error" ? "error" : "log"](
    `[AYNA BOOK] ${message}`
  );

  let box = $("appMessage");

  if (!box) {
    box = document.createElement("div");
    box.id = "appMessage";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");

    Object.assign(box.style, {
      position: "fixed",
      bottom: "15px",
      left: "50%",
      transform: "translateX(-50%)",
      zIndex: "99999",
      maxWidth: "90%",
      padding: "12px 18px",
      borderRadius: "8px",
      background: "#152c4b",
      color: "#ffffff",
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

function getErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট খোলা হয়েছে।",
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা দিন।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/user-not-found": "এই অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "PERMISSION_DENIED": "Firebase Database Rules অনুমতি দেয়নি।"
  };

  return messages[error?.code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

function safeString(value, maxLength = 5000) {
  return String(value ?? "").trim().slice(0, maxLength);
}

function safeUrl(value) {
  const input = safeString(value, 2000);

  if (!input) return "";

  try {
    const url = new URL(input);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;

  return element;
}

function getCurrentUser() {
  if (!currentUser) {
    throw new Error("আগে লগইন করুন।");
  }

  return currentUser;
}

/* =========================================================
   4. FIREBASE CONNECTION STATUS
   ========================================================= */

function monitorFirebaseConnection() {
  const connectionRef = ref(db, ".info/connected");

  onValue(connectionRef, (snapshot) => {
    const connected = snapshot.val() === true;

    setText(
      "firebaseStatus",
      connected ? "Firebase Connected" : "Firebase Offline"
    );

    setText(
      "connectionStatus",
      connected ? "Online" : "Offline"
    );

    const status = $("firebaseStatus");

    if (status) {
      status.dataset.connected = String(connected);
    }
  });
}

/* =========================================================
   5. PAGE NAVIGATION
   ========================================================= */

function showPage(pageName) {
  const validPages = [
    "feed",
    "profile",
    "friends",
    "chat",
    "media",
    "ai",
    "notifications",
    "settings"
  ];

  if (!validPages.includes(pageName)) return;

  document.querySelectorAll("[data-page]").forEach((page) => {
    const active = page.dataset.page === pageName;
    page.hidden = !active;
    page.classList.toggle("active", active);
  });

  document.querySelectorAll("[data-nav]").forEach((button) => {
    const active = button.dataset.nav === pageName;

    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });

  if (pageName === "feed") loadFeed();
}

function initializeNavigation() {
  document.querySelectorAll("[data-nav]").forEach((button) => {
    button.addEventListener("click", () => {
      showPage(button.dataset.nav);
    });
  });
}

/* =========================================================
   6. AUTHENTICATION
   ========================================================= */

async function registerUser() {
  const name = safeString($("registerName")?.value, 80);
  const email = safeString($("registerEmail")?.value, 200);
  const password = $("registerPassword")?.value || "";

  if (!name || !email || password.length < 6) {
    showMessage("নাম, সঠিক ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন.", "error");
    return;
  }

  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(result.user, {
      displayName: name
    });

    const userData = {
      uid: result.user.uid,
      name,
      email,
      photoURL: "",
      bio: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await set(
      ref(db, `users/${result.user.uid}`),
      userData
    );

    showMessage("AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।");

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

async function loginUser() {
  const email = safeString($("loginEmail")?.value, 200);
  const password = $("loginPassword")?.value || "";

  if (!email || !password) {
    showMessage("ইমেইল ও পাসওয়ার্ড লিখুন।", "error");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    showMessage("সফলভাবে লগইন হয়েছে।");
  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

async function logoutUser() {
  try {
    await cleanupUserSession();
    await signOut(auth);
    showMessage("আপনি লগআউট করেছেন।");
  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

/* =========================================================
   7. USER SESSION
   ========================================================= */

function stopListener(listener) {
  if (typeof listener === "function") {
    listener();
  }
}

function cleanupListeners() {
  stopListener(stopFeedListener);
  stopListener(stopMessageListener);
  stopListener(stopNotificationListener);
  stopListener(stopProfileListener);
  stopListener(incomingCallUnsubscribe);

  stopFeedListener = null;
  stopMessageListener = null;
  stopNotificationListener = null;
  stopProfileListener = null;
  incomingCallUnsubscribe = null;
}

async function cleanupUserSession() {
  cleanupListeners();

  if (fcmModule && fcmInitialized) {
    try {
      fcmModule.stopAYNAFCMListener();
    } catch (error) {
      console.warn("FCM cleanup:", error);
    }
  }

  currentChatId = null;
  currentChatUid = null;
}

function updateAuthScreen(loggedIn) {
  showElement("authPanel", !loggedIn);
  showElement("appPanel", loggedIn);
}

onAuthStateChanged(auth, async (user) => {
  currentUser = user;

  if (!user) {
    await cleanupUserSession();
    updateAuthScreen(false);
    setText("currentUserName", "Guest");
    return;
  }

  updateAuthScreen(true);

  setText(
    "currentUserName",
    user.displayName || user.email || "AYNA BOOK User"
  );

  await initializeUserData(user);
  loadFeed();
  loadNotifications();
  initializeRealtimeModules();

  showPage("feed");
});

/* =========================================================
   8. USER PROFILE
   ========================================================= */

async function initializeUserData(user) {
  try {
    const userRef = ref(db, `users/${user.uid}`);
    const snapshot = await get(userRef);

    if (!snapshot.exists()) {
      await set(userRef, {
        uid: user.uid,
        name: user.displayName || "AYNA BOOK User",
        email: user.email || "",
        photoURL: user.photoURL || "",
        bio: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    loadProfile();
  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

function loadProfile() {
  if (!currentUser) return;

  stopListener(stopProfileListener);

  const profileRef = ref(db, `users/${currentUser.uid}`);

  stopProfileListener = onValue(profileRef, (snapshot) => {
    const user = snapshot.val();

    if (!user) return;

    setText("profileName", user.name || "User");
    setText("profileEmail", user.email || currentUser.email || "");

    if ($("profileBio")) {
      $("profileBio").textContent = user.bio || "";
    }

    if ($("editProfileName")) {
      $("editProfileName").value = user.name || "";
    }

    if ($("editProfileBio")) {
      $("editProfileBio").value = user.bio || "";
    }

    if ($("editProfilePhoto")) {
      $("editProfilePhoto").value = user.photoURL || "";
    }

    const photo = $("profilePhoto");

    if (photo) {
      photo.src = safeUrl(user.photoURL) || "./icons/default-user.png";
      photo.alt = `${user.name || "User"} profile photo`;
    }
  });
}

async function saveProfile() {
  try {
    const user = getCurrentUser();

    const name = safeString($("editProfileName")?.value, 80);
    const bio = safeString($("editProfileBio")?.value, 500);
    const photoURL = safeUrl($("editProfilePhoto")?.value);

    if (!name) {
      showMessage("প্রোফাইলের নাম লিখুন।", "error");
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

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

/* =========================================================
   9. CREATE POST
   ========================================================= */

async function createPost() {
  try {
    const user = getCurrentUser();

    const text = safeString($("postText")?.value, 5000);
    const imageURL = safeUrl($("postImageURL")?.value);
    const videoURL = safeUrl($("postVideoURL")?.value);

    if (!text && !imageURL && !videoURL) {
      showMessage("পোস্টে লেখা, ছবি অথবা ভিডিও URL দিন।", "error");
      return;
    }

    const postRef = push(ref(db, "posts"));

    const post = {
      postId: postRef.key,
      uid: user.uid,
      authorName: user.displayName || "AYNA BOOK User",
      authorPhoto: user.photoURL || "",
      text,
      imageURL,
      videoURL,
      createdAt: serverTimestamp(),
      likes: {}
    };

    await set(postRef, post);

    if ($("postText")) $("postText").value = "";
    if ($("postImageURL")) $("postImageURL").value = "";
    if ($("postVideoURL")) $("postVideoURL").value = "";

    showMessage("আপনার পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

/* =========================================================
   10. FEED
   ========================================================= */

function renderPost(postId, post) {
  const article = makeElement("article", "ayna-post");
  article.dataset.postId = postId;

  const header = makeElement("div", "post-header");

  const author = makeElement(
    "strong",
    "post-author",
    post.authorName || "AYNA BOOK User"
  );

  header.appendChild(author);

  const content = makeElement("div", "post-content");

  if (post.text) {
    content.appendChild(
      makeElement("p", "post-text", post.text)
    );
  }

  const imageURL = safeUrl(post.imageURL);

  if (imageURL) {
    const image = document.createElement("img");

    image.src = imageURL;
    image.alt = "Post image";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";

    content.appendChild(image);
  }

  const videoURL = safeUrl(post.videoURL);

  if (videoURL) {
    const video = document.createElement("video");

    video.src = videoURL;
    video.controls = true;
    video.preload = "metadata";
    video.playsInline = true;

    content.appendChild(video);
  }

  const actions = makeElement("div", "post-actions");

  const likeButton = makeElement("button", "post-like", "♥ Like");
  likeButton.type = "button";
  likeButton.dataset.action = "like";
  likeButton.setAttribute("aria-label", "Like this post");

  const likes = post.likes
    ? Object.keys(post.likes).length
    : 0;

  const likeCount = makeElement(
    "span",
    "post-like-count",
    String(likes)
  );

  actions.append(likeButton, likeCount);

  const menu = makeElement("details", "post-menu");
  const summary = makeElement("summary", "", "⋮");
  summary.setAttribute("aria-label", "Post options");

  const menuContent = makeElement("div", "post-menu-content");

  const copyButton = makeElement("button", "", "Copy text");
  copyButton.type = "button";
  copyButton.dataset.action = "copy";

  const deleteButton = makeElement("button", "", "Delete post");
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";

  menuContent.append(copyButton);

  if (currentUser && post.uid === currentUser.uid) {
    menuContent.append(deleteButton);
  }

  menu.append(summary, menuContent);
  actions.append(menu);

  article.append(header, content, actions);

  return article;
}

function loadFeed() {
  if (!currentUser) return;

  stopListener(stopFeedListener);

  const feedElement = $("feedList");
  if (!feedElement) return;

  const postsQuery = query(
    ref(db, "posts"),
    limitToLast(CONFIG.FEED_LIMIT)
  );

  stopFeedListener = onValue(postsQuery, (snapshot) => {
    feedElement.replaceChildren();

    const posts = [];

    snapshot.forEach((child) => {
      posts.push({
        id: child.key,
        data: child.val()
      });
    });

    posts.reverse();

    if (!posts.length) {
      feedElement.appendChild(
        makeElement("p", "empty-feed", "এখনো কোনো পোস্ট নেই।")
      );
      return;
    }

    posts.forEach(({ id, data }) => {
      feedElement.appendChild(renderPost(id, data));
    });
  }, (error) => {
    showMessage(getErrorMessage(error), "error");
  });
}

/* =========================================================
   11. POST ACTIONS
   ========================================================= */

async function handleFeedAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const article = button.closest("[data-post-id]");
  if (!article) return;

  const postId = article.dataset.postId;
  const action = button.dataset.action;

  try {
    const user = getCurrentUser();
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
      const text = post.text || post.imageURL || post.videoURL || "";

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showMessage("পোস্টের লেখা কপি হয়েছে।");
      } else {
        showMessage("এই ব্রাউজারে Copy সুবিধা পাওয়া যাচ্ছে না।");
      }
    }

    if (action === "delete") {
      if (post.uid !== user.uid) {
        showMessage("শুধু নিজের পোস্ট মুছতে পারবেন।", "error");
        return;
      }

      if (confirm("আপনি কি পোস্টটি মুছতে চান?")) {
        await remove(postRef);
        showMessage("পোস্ট মুছে ফেলা হয়েছে।");
      }
    }

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

/* =========================================================
   12. PRIVATE CHAT
   ========================================================= */

function createDirectChatId(uidA, uidB) {
  return [uidA, uidB].sort().join("_");
}

async function startChat() {
  try {
    const user = getCurrentUser();
    const otherUid = safeString($("chatUid")?.value, 150);

    if (!otherUid || otherUid === user.uid) {
      showMessage("অন্য ব্যবহারকারীর সঠিক UID দিন।", "error");
      return;
    }

    const chatId = createDirectChatId(user.uid, otherUid);

    currentChatId = chatId;
    currentChatUid = otherUid;

    setText("callStatus", `Chat: ${otherUid}`);

    showPage("chat");
    loadMessages(chatId);

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

function loadMessages(chatId) {
  stopListener(stopMessageListener);

  const messagesElement = $("messagesList");
  if (!messagesElement) return;

  const messagesQuery = query(
    ref(db, `chats/${chatId}/messages`),
    limitToLast(CONFIG.MESSAGE_LIMIT)
  );

  stopMessageListener = onValue(messagesQuery, (snapshot) => {
    messagesElement.replaceChildren();

    snapshot.forEach((child) => {
      const message = child.val();

      const ownMessage = message.uid === currentUser?.uid;

      const item = makeElement(
        "div",
        ownMessage ? "message own-message" : "message other-message"
      );

      item.appendChild(
        makeElement("strong", "message-author", message.name || "User")
      );

      item.appendChild(
        makeElement("p", "message-text", message.text || "")
      );

      messagesElement.appendChild(item);
    });

    messagesElement.scrollTop = messagesElement.scrollHeight;

  }, (error) => {
    showMessage(getErrorMessage(error), "error");
  });
}

async function sendMessage() {
  try {
    const user = getCurrentUser();

    if (!currentChatId) {
      showMessage("আগে একটি চ্যাট খুলুন।", "error");
      return;
    }

    const text = safeString($("messageText")?.value, 5000);

    if (!text) return;

    const messageRef = push(
      ref(db, `chats/${currentChatId}/messages`)
    );

    await set(messageRef, {
      uid: user.uid,
      name: user.displayName || "User",
      text,
      type: "text",
      createdAt: serverTimestamp()
    });

    $("messageText").value = "";

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

/* =========================================================
   13. GROUP CREATION
   ========================================================= */

async function createGroup() {
  try {
    const user = getCurrentUser();
    const name = safeString($("groupName")?.value, 80);

    if (!name) {
      showMessage("গ্রুপের নাম লিখুন।", "error");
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

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

/* =========================================================
   14. NOTIFICATIONS
   ========================================================= */

function loadNotifications() {
  if (!currentUser) return;

  stopListener(stopNotificationListener);

  const notificationElement = $("notificationList");

  if (!notificationElement) return;

  const notificationRef = ref(
    db,
    `notifications/${currentUser.uid}`
  );

  stopNotificationListener = onValue(
    notificationRef,
    (snapshot) => {
      notificationElement.replaceChildren();

      if (!snapshot.exists()) {
        notificationElement.appendChild(
          makeElement("p", "", "নতুন কোনো নোটিফিকেশন নেই।")
        );
        return;
      }

      const items = [];

      snapshot.forEach((child) => {
        items.push({
          id: child.key,
          data: child.val()
        });
      });

      items.reverse().forEach(({ id, data }) => {
        const item = makeElement(
          "div",
          "notification-item",
          data.message || data.title || "নতুন নোটিফিকেশন"
        );

        item.dataset.notificationId = id;
        notificationElement.appendChild(item);
      });
    },
    (error) => {
      showMessage(getErrorMessage(error), "error");
    }
  );
}

/* =========================================================
   15. WEBRTC MODULE
   ========================================================= */

async function loadWebRTC() {
  if (webrtc) return webrtc;

  try {
    webrtc = await import("./webrtc.js");
    return webrtc;
  } catch (error) {
    console.error("WebRTC module error:", error);
    showMessage("WebRTC মডিউল পাওয়া যায়নি।", "error");
    return null;
  }
}

async function makeAudioCall() {
  await makeCall(false);
}

async function makeVideoCall() {
  await makeCall(true);
}

async function makeCall(videoEnabled) {
  try {
    const user = getCurrentUser();

    if (!currentChatUid) {
      showMessage("আগে যাঁকে কল করবেন তাঁর চ্যাট খুলুন।", "error");
      return;
    }

    const module = await loadWebRTC();

    if (!module?.startCall) {
      throw new Error("WebRTC startCall পাওয়া যায়নি।");
    }

    setText("callStatus", "কল করা হচ্ছে...");

    const callId = await module.startCall(
      currentChatUid,
      videoEnabled
    );

    setText("callStatus", `কল চলছে: ${callId}`);

    await sendIncomingCallPush(
      callId,
      currentChatUid,
      videoEnabled
    );

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
    setText("callStatus", "কল করা যায়নি");
  }
}

async function acceptIncomingCall() {
  try {
    const module = await loadWebRTC();

    if (!module?.acceptCall) {
      throw new Error("WebRTC acceptCall পাওয়া যায়নি।");
    }

    const callState = incomingCallModule?.getIncomingCallState?.();
    const callId = callState?.callId;

    if (!callId) {
      showMessage("কোনো incoming call পাওয়া যায়নি।", "error");
      return;
    }

    await module.acceptCall(callId);

    showElement("incomingCallBox", false);
    setText("callStatus", "কল সংযুক্ত হয়েছে।");

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

async function rejectIncomingCall() {
  try {
    const module = await loadWebRTC();

    const callState = incomingCallModule?.getIncomingCallState?.();
    const callId = callState?.callId;

    if (callId && module?.rejectCall) {
      await module.rejectCall(callId);
    }

    showElement("incomingCallBox", false);
    setText("callStatus", "কল প্রত্যাখ্যান করা হয়েছে।");

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

async function endCurrentCall() {
  try {
    const module = await loadWebRTC();

    if (module?.endCall) {
      await module.endCall();
    }

    setText("callStatus", "কল শেষ হয়েছে।");

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

async function toggleMicrophone() {
  try {
    const module = await loadWebRTC();
    module?.toggleMicrophone?.();
  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

async function toggleCamera() {
  try {
    const module = await loadWebRTC();
    module?.toggleCamera?.();
  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

async function switchCamera() {
  try {
    const module = await loadWebRTC();
    await module?.switchCamera?.();
  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

/* =========================================================
   16. INCOMING CALL MODULE
   ========================================================= */

async function initializeIncomingCalls() {
  try {
    incomingCallModule = await import("./incoming-call.js");

    if (incomingCallModule.startIncomingCallNotifications) {
      incomingCallUnsubscribe =
        await incomingCallModule.startIncomingCallNotifications();
    }

    incomingCallModule.requestCallNotificationPermission?.();

  } catch (error) {
    console.warn("Incoming call module:", error);
  }
}

/* =========================================================
   17. FCM PUSH NOTIFICATIONS
   ========================================================= */

async function initializeFCM() {
  if (!CONFIG.ENABLE_FCM || fcmInitialized) return;

  try {
    fcmModule = await import("./fcm.js");

    if (fcmModule.initializeAYNAFCM) {
      await fcmModule.initializeAYNAFCM();
      fcmInitialized = true;
    }

  } catch (error) {
    console.warn("FCM initialization:", error);
  }
}

async function sendIncomingCallPush(callId, calleeUid, videoEnabled) {
  if (!CONFIG.BACKEND_URL.includes("YOUR-AYNA-BOOK-BACKEND")) {
    try {
      const token = await currentUser.getIdToken();

      const response = await fetch(
        `${CONFIG.BACKEND_URL}/api/send-incoming-call`,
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
        console.warn("Incoming call push failed:", response.status);
      }

    } catch (error) {
      console.warn("Push notification error:", error);
    }
  } else {
    console.info(
      "Push backend URL configure করা হয়নি।"
    );
  }
}

/* =========================================================
   18. REALTIME MODULE INITIALIZATION
   ========================================================= */

async function initializeRealtimeModules() {
  await initializeIncomingCalls();
  await initializeFCM();
}

/* =========================================================
   19. MEDIA VIEWER
   ========================================================= */

function loadMedia() {
  const input = safeUrl($("mediaURL")?.value);
  const preview = $("mediaPreview");

  if (!preview) return;

  if (!input) {
    showMessage("সঠিক HTTP/HTTPS মিডিয়া URL দিন।", "error");
    return;
  }

  preview.replaceChildren();

  const url = new URL(input);
  const extension = url.pathname.toLowerCase();

  if (/\.(jpg|jpeg|png|gif|webp|avif)$/i.test(extension)) {
    const image = document.createElement("img");
    image.src = input;
    image.alt = "Media preview";
    image.loading = "lazy";
    preview.appendChild(image);

  } else if (/\.(mp4|webm|ogg|mov)$/i.test(extension)) {
    const video = document.createElement("video");
    video.src = input;
    video.controls = true;
    video.playsInline = true;
    preview.appendChild(video);

  } else {
    const link = document.createElement("a");
    link.href = input;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Open media link";
    preview.appendChild(link);
  }
}

/* =========================================================
   20. AI ASSISTANT CONNECTION
   ========================================================= */

async function askAI() {
  const prompt = safeString($("aiPrompt")?.value, 4000);

  if (!prompt) {
    showMessage("AI-কে প্রশ্ন লিখুন।", "error");
    return;
  }

  if (!CONFIG.ENABLE_AI) {
    setText(
      "aiResponse",
      "AYNA BOOK AI সংযোগ এখনো চালু করা হয়নি। AI ব্যবহারের জন্য নিরাপদ Backend এবং অনুমোদিত AI API সংযোগ করতে হবে।"
    );
    return;
  }

  try {
    const token = await getCurrentUser().getIdToken();

    const response = await fetch(
      `${CONFIG.BACKEND_URL}/api/ai`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ prompt })
      }
    );

    if (!response.ok) {
      throw new Error("AI সার্ভার সাড়া দিচ্ছে না।");
    }

    const data = await response.json();

    setText(
      "aiResponse",
      data.answer || "কোনো উত্তর পাওয়া যায়নি।"
    );

  } catch (error) {
    showMessage(getErrorMessage(error), "error");
  }
}

/* =========================================================
   21. ACCESSIBILITY SETTINGS
   ========================================================= */

function initializeAccessibility() {
  const highContrast = $("highContrast");
  const textSize = $("textSize");
  const reducedMotion = $("reducedMotion");

  highContrast?.addEventListener("change", (event) => {
    document.body.classList.toggle(
      "high-contrast",
      event.target.checked
    );
  });

  textSize?.addEventListener("change", (event) => {
    const value = Number(event.target.value);

    if (value >= 12 && value <= 28) {
      document.documentElement.style.fontSize = `${value}px`;
    }
  });

  reducedMotion?.addEventListener("change", (event) => {
    document.body.classList.toggle(
      "reduced-motion",
      event.target.checked
    );
  });
}

/* =========================================================
   22. KEYBOARD ACCESSIBILITY
   ========================================================= */

function initializeKeyboardAccessibility() {
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const incomingBox = $("incomingCallBox");

      if (incomingBox && !incomingBox.hidden) {
        incomingBox.setAttribute("aria-label", "Incoming call");
      }
    }

    if (
      event.key === "Enter" &&
      event.target?.id === "messageText" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      sendMessage();
    }
  });
}

/* =========================================================
   23. BUTTON EVENT CONNECTIONS
   ========================================================= */

function connectButton(id, callback) {
  const element = $(id);

  if (!element) {
    console.warn(`HTML element not found: ${id}`);
    return;
  }

  element.addEventListener("click", (event) => {
    event.preventDefault();
    callback();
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

  connectButton("startAudioCall", makeAudioCall);
  connectButton("startVideoCall", makeVideoCall);

  connectButton("acceptIncomingCall", acceptIncomingCall);
  connectButton("rejectIncomingCall", rejectIncomingCall);

  connectButton("toggleMic", toggleMicrophone);
  connectButton("toggleCamera", toggleCamera);
  connectButton("switchCamera", switchCamera);
  connectButton("endCall", endCurrentCall);

  connectButton("loadMedia", loadMedia);
  connectButton("askAI", askAI);

  $("feedList")?.addEventListener(
    "click",
    handleFeedAction
  );
}

/* =========================================================
   24. BROWSER ONLINE / OFFLINE
   ========================================================= */

function initializeNetworkStatus() {
  function updateNetwork() {
    const online = navigator.onLine;

    setText(
      "connectionStatus",
      online ? "Internet Online" : "Internet Offline"
    );

    document.body.classList.toggle("network-offline", !online);
  }

  window.addEventListener("online", updateNetwork);
  window.addEventListener("offline", updateNetwork);

  updateNetwork();
}

/* =========================================================
   25. APPLICATION STARTUP
   ========================================================= */

function initializeAppUI() {
  monitorFirebaseConnection();
  initializeNavigation();
  initializeButtons();
  initializeAccessibility();
  initializeKeyboardAccessibility();
  initializeNetworkStatus();

  updateAuthScreen(false);

  console.info(
    `${CONFIG.APP_NAME} application initialized.`
  );
}

initializeAppUI();

/* =========================================================
   26. OPTIONAL DEBUG INTERFACE
   ========================================================= */

window.AYNA_BOOK = Object.freeze({
  getCurrentUser: () => currentUser,
  getCurrentChat: () => currentChatId,

  showPage,

  reloadFeed: loadFeed,
  reloadProfile: loadProfile,

  getFirebaseStatus: () => ({
    online: navigator.onLine,
    authenticated: Boolean(currentUser)
  })
});
