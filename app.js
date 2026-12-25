
/* =========================================================
   AYNA BOOK — COMPLETE APPLICATION
   Firebase SDK: 11.6.0
   Main file: app.js
   Module type: ES Module
========================================================= */

/* =========================================================
   1. FIREBASE IMPORTS
========================================================= */

import {
  initializeApp,
  getApps
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  get,
  set,
  update,
  push,
  remove,
  onValue,
  onChildAdded,
  onChildChanged,
  query,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

/* =========================================================
   2. FIREBASE CONFIGURATION
========================================================= */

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

/* =========================================================
   3. WEBRTC — COMPLETE IMPORT
========================================================= */

const {
  startCall,
  acceptCall,
  rejectCall,
  endCall,
  toggleMicrophone,
  toggleCamera,
  switchCamera,
  getCallState
} = await import("./webrtc.js");

/* =========================================================
   4. OPTIONAL MODULES
========================================================= */

let incomingModule = null;
let fcmModule = null;

try {
  incomingModule = await import("./incoming-call.js");
} catch (error) {
  console.warn("Incoming call module unavailable:", error);
}

try {
  fcmModule = await import("./fcm.js");
} catch (error) {
  console.warn("FCM module unavailable:", error);
}

/* =========================================================
   5. CONFIGURATION
========================================================= */

const CONFIG = {
  APP_NAME: "AYNA BOOK",

  FCM_ENDPOINT:
    "https://YOUR-AYNA-BOOK-BACKEND/api/send-incoming-call",

  AI_ENDPOINT:
    "https://YOUR-AYNA-BOOK-BACKEND/api/ai",

  MAX_POST_LENGTH: 10000,
  MAX_MESSAGE_LENGTH: 5000,
  MAX_COMMENT_LENGTH: 2000,

  FEED_LIMIT: 50,
  MESSAGE_LIMIT: 100
};

const PATH = {
  users: "users",
  posts: "posts",
  comments: "comments",
  friends: "friends",
  friendRequests: "friendRequests",
  groups: "groups",
  chatMembers: "chatMembers",
  chats: "chats",
  notifications: "notifications",
  savedPosts: "savedPosts",
  reports: "reports"
};

/* =========================================================
   6. APPLICATION STATE
========================================================= */

let currentUser = null;

let activeChatUid = null;
let activeChatKey = null;

let feedUnsubscribe = null;
let messageUnsubscribe = null;
let notificationUnsubscribe = null;
let incomingCallStarted = false;

let currentIncomingCallId = null;

const element = id => document.getElementById(id);

const state = {
  posts: new Map(),
  messages: new Map(),
  notifications: new Map(),
  currentPage: "feed"
};

/* =========================================================
   7. BASIC HELPERS
========================================================= */

function $(id) {
  return element(id);
}

function textValue(id) {
  return $(id)?.value?.trim() || "";
}

function setText(id, value) {
  const node = $(id);
  if (node) node.textContent = value ?? "";
}

function setHTML(id, value) {
  const node = $(id);
  if (node) node.innerHTML = value;
}

function showElement(id) {
  const node = $(id);
  if (node) node.hidden = false;
}

function hideElement(id) {
  const node = $(id);
  if (node) node.hidden = true;
}

function showMessage(message, type = "info") {
  const box = $("appMessage");

  if (box) {
    box.textContent = message;
    box.dataset.type = type;
    box.hidden = false;

    clearTimeout(showMessage.timer);

    showMessage.timer = setTimeout(() => {
      box.hidden = true;
    }, 5000);
  } else {
    console.log(`[AYNA BOOK ${type}]`, message);
  }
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

function safeUrl(value) {
  try {
    const url = new URL(value, window.location.origin);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }
  } catch {}

  return "";
}

function currentUid() {
  return auth.currentUser?.uid || null;
}

function requireLogin() {
  if (!currentUid()) {
    showMessage("প্রথমে AYNA BOOK-এ লগইন করুন।", "warning");
    return false;
  }

  return true;
}

function makeChatKey(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

function formatDate(timestamp) {
  if (!timestamp) return "";

  const date = new Date(
    typeof timestamp === "number"
      ? timestamp
      : timestamp
  );

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString("bn-BD");
}

function getUserDisplayName() {
  return (
    auth.currentUser?.displayName ||
    auth.currentUser?.email ||
    "AYNA BOOK User"
  );
}

/* =========================================================
   8. PAGE NAVIGATION
========================================================= */

const pageIds = [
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
  if (!pageIds.includes(pageName)) {
    showMessage("পেজটি পাওয়া যায়নি।", "warning");
    return;
  }

  state.currentPage = pageName;

  document.querySelectorAll("[data-page]").forEach(page => {
    page.hidden = page.dataset.page !== pageName;
  });

  document.querySelectorAll("[data-nav]").forEach(button => {
    const active = button.dataset.nav === pageName;

    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });

  window.dispatchEvent(
    new CustomEvent("ayna:page-change", {
      detail: { page: pageName }
    })
  );
}

document.querySelectorAll("[data-nav]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.nav);
  });
});

/* Support alternative navigation buttons */

document.querySelectorAll("[data-open-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.openPage);
  });
});

/* =========================================================
   9. AUTHENTICATION
========================================================= */

async function registerUser() {
  const name = textValue("registerName");
  const email = textValue("registerEmail");
  const password = textValue("registerPassword");

  if (!email || password.length < 6) {
    showMessage(
      "সঠিক ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।",
      "warning"
    );
    return;
  }

  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    if (name) {
      await updateProfile(result.user, {
        displayName: name
      });
    }

    await set(ref(db, `${PATH.users}/${result.user.uid}`), {
      uid: result.user.uid,
      name: name || "AYNA BOOK User",
      email: result.user.email,
      photoURL: "",
      bio: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    showMessage("আপনার অ্যাকাউন্ট তৈরি হয়েছে।", "success");

  } catch (error) {
    console.error("Registration error:", error);
    showMessage(error.message, "error");
  }
}

async function loginUser() {
  const email = textValue("loginEmail");
  const password = textValue("loginPassword");

  if (!email || !password) {
    showMessage("ইমেইল ও পাসওয়ার্ড দিন।", "warning");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    showMessage("লগইন সফল হয়েছে।", "success");
  } catch (error) {
    console.error("Login error:", error);
    showMessage(error.message, "error");
  }
}

async function logoutUser() {
  try {
    await signOut(auth);
    showMessage("আপনি লগআউট করেছেন।", "success");
  } catch (error) {
    showMessage(error.message, "error");
  }
}

$("registerBtn")?.addEventListener("click", registerUser);
$("loginBtn")?.addEventListener("click", loginUser);
$("logoutBtn")?.addEventListener("click", logoutUser);

/* =========================================================
   10. USER PROFILE
========================================================= */

async function loadProfile(uid) {
  try {
    const snapshot = await get(
      ref(db, `${PATH.users}/${uid}`)
    );

    const profile = snapshot.val() || {};

    setText("profileName", profile.name || getUserDisplayName());
    setText("profileEmail", profile.email || "");
    setText("profileBio", profile.bio || "");

    const image = $("profilePhoto");

    if (image && profile.photoURL) {
      const url = safeUrl(profile.photoURL);

      if (url) image.src = url;
    }

  } catch (error) {
    console.error("Profile loading error:", error);
  }
}

async function updateUserProfile() {
  if (!requireLogin()) return;

  const name = textValue("editProfileName");
  const bio = textValue("editProfileBio");
  const photoURL = safeUrl(textValue("editProfilePhoto"));

  const updates = {
    updatedAt: serverTimestamp()
  };

  if (name) updates.name = name;
  if (bio) updates.bio = bio;
  if (photoURL) updates.photoURL = photoURL;

  try {
    await update(
      ref(db, `${PATH.users}/${currentUid()}`),
      updates
    );

    if (name) {
      await updateProfile(auth.currentUser, {
        displayName: name
      });
    }

    await loadProfile(currentUid());

    showMessage("প্রোফাইল আপডেট হয়েছে।", "success");

  } catch (error) {
    console.error("Profile update error:", error);
    showMessage(error.message, "error");
  }
}

$("saveProfile")?.addEventListener("click", updateUserProfile);

/* =========================================================
   11. CREATE POSTS
========================================================= */

async function createPost() {
  if (!requireLogin()) return;

  const content = textValue("postText");

  const imageURL = safeUrl(textValue("postImageURL"));
  const videoURL = safeUrl(textValue("postVideoURL"));

  if (!content && !imageURL && !videoURL) {
    showMessage("পোস্টের লেখা বা মিডিয়া যোগ করুন।", "warning");
    return;
  }

  if (content.length > CONFIG.MAX_POST_LENGTH) {
    showMessage("পোস্টটি অনেক বড়।", "warning");
    return;
  }

  try {
    const postRef = push(ref(db, PATH.posts));

    await set(postRef, {
      postId: postRef.key,
      uid: currentUid(),
      authorName: getUserDisplayName(),
      text: content,
      imageURL,
      videoURL,
      createdAt: serverTimestamp(),
      likes: {},
      likeCount: 0
    });

    if ($("postText")) $("postText").value = "";
    if ($("postImageURL")) $("postImageURL").value = "";
    if ($("postVideoURL")) $("postVideoURL").value = "";

    showMessage("আপনার পোস্ট প্রকাশিত হয়েছে।", "success");

  } catch (error) {
    console.error("Post creation error:", error);
    showMessage(error.message, "error");
  }
}

$("createPost")?.addEventListener("click", createPost);
$("publishPost")?.addEventListener("click", createPost);

/* =========================================================
   12. FEED
========================================================= */

function renderPost(postId, post) {
  const feed = $("feedList");

  if (!feed) return;

  const existing = document.getElementById(`post-${postId}`);

  const card = document.createElement("article");
  card.id = `post-${postId}`;
  card.className = "post-card";

  const imageURL = safeUrl(post.imageURL);
  const videoURL = safeUrl(post.videoURL);

  const liked = Boolean(post.likes?.[currentUid()]);

  card.innerHTML = `
    <div class="post-header">
      <strong>${escapeHTML(post.authorName || "AYNA BOOK User")}</strong>
      <time>${escapeHTML(formatDate(post.createdAt))}</time>
    </div>

    <p class="post-content">${escapeHTML(post.text || "")}</p>

    ${
      imageURL
        ? `<img src="${escapeHTML(imageURL)}"
            alt="Post image"
            loading="lazy"
            class="post-image">`
        : ""
    }

    ${
      videoURL
        ? `<video controls playsinline preload="metadata"
            src="${escapeHTML(videoURL)}"
            class="post-video"></video>`
        : ""
    }

    <div class="post-actions">
      <button type="button" data-action="like">
        ${liked ? "♥ পছন্দ হয়েছে" : "♡ লাইক"}
      </button>

      <button type="button" data-action="comment">
        মন্তব্য
      </button>

      <button type="button" data-action="save">
        সংরক্ষণ
      </button>

      <button type="button" data-action="report">
        রিপোর্ট
      </button>

      ${
        post.uid === currentUid()
          ? `<button type="button" data-action="delete">মুছুন</button>`
          : ""
      }
    </div>

    <div class="post-comment-area">
      <input
        type="text"
        placeholder="মন্তব্য লিখুন"
        maxlength="${CONFIG.MAX_COMMENT_LENGTH}"
        data-comment-input
      >

      <button type="button" data-action="send-comment">
        পাঠান
      </button>

      <div data-comments></div>
    </div>
  `;

  card.querySelector('[data-action="like"]')
    ?.addEventListener("click", () => toggleLike(postId, post));

  card.querySelector('[data-action="comment"]')
    ?.addEventListener("click", () => {
      card.querySelector("[data-comment-input]")?.focus();
    });

  card.querySelector('[data-action="send-comment"]')
    ?.addEventListener("click", () => {
      const input = card.querySelector("[data-comment-input]");
      sendComment(postId, input?.value || "");
    });

  card.querySelector('[data-action="save"]')
    ?.addEventListener("click", () => savePost(postId));

  card.querySelector('[data-action="report"]')
    ?.addEventListener("click", () => reportPost(postId));

  card.querySelector('[data-action="delete"]')
    ?.addEventListener("click", () => deletePost(postId));

  if (existing) {
    existing.replaceWith(card);
  } else {
    feed.prepend(card);
  }

  loadComments(postId, card);
}

function startFeedListener() {
  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }

  const feedQuery = query(
    ref(db, PATH.posts),
    limitToLast(CONFIG.FEED_LIMIT)
  );

  feedUnsubscribe = onValue(feedQuery, snapshot => {
    const feed = $("feedList");

    if (!feed) return;

    feed.replaceChildren();

    if (!snapshot.exists()) {
      feed.textContent = "এখনো কোনো পোস্ট নেই।";
      return;
    }

    const posts = [];

    snapshot.forEach(child => {
      posts.push({
        id: child.key,
        data: child.val()
      });
    });

    posts.reverse().forEach(item => {
      state.posts.set(item.id, item.data);
      renderPost(item.id, item.data);
    });

  }, error => {
    console.error("Feed listener error:", error);
    showMessage("Feed লোড করা যাচ্ছে না।", "error");
  });
}

/* =========================================================
   13. LIKES
========================================================= */

async function toggleLike(postId, post) {
  if (!requireLogin()) return;

  const uid = currentUid();
  const likeRef = ref(db, `${PATH.posts}/${postId}/likes/${uid}`);

  try {
    if (post.likes?.[uid]) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
    }

  } catch (error) {
    console.error("Like error:", error);
    showMessage(error.message, "error");
  }
}

/* =========================================================
   14. COMMENTS
========================================================= */

async function sendComment(postId, content) {
  if (!requireLogin()) return;

  const text = String(content).trim();

  if (!text || text.length > CONFIG.MAX_COMMENT_LENGTH) {
    showMessage("সঠিক মন্তব্য লিখুন।", "warning");
    return;
  }

  try {
    const commentRef = push(
      ref(db, `${PATH.comments}/${postId}`)
    );

    await set(commentRef, {
      uid: currentUid(),
      authorName: getUserDisplayName(),
      text,
      createdAt: serverTimestamp()
    });

  } catch (error) {
    showMessage(error.message, "error");
  }
}

function loadComments(postId, card) {
  const commentsBox = card.querySelector("[data-comments]");

  if (!commentsBox) return;

  const commentsRef = query(
    ref(db, `${PATH.comments}/${postId}`),
    limitToLast(30)
  );

  onValue(commentsRef, snapshot => {
    commentsBox.replaceChildren();

    snapshot.forEach(child => {
      const comment = child.val();

      const item = document.createElement("p");

      const author = document.createElement("strong");
      author.textContent = `${comment.authorName || "User"}: `;

      const message = document.createElement("span");
      message.textContent = comment.text || "";

      item.append(author, message);
      commentsBox.append(item);
    });
  });
}

/* =========================================================
   15. DELETE / SAVE / REPORT POSTS
========================================================= */

async function deletePost(postId) {
  if (!requireLogin()) return;

  if (!confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) return;

  try {
    const snapshot = await get(
      ref(db, `${PATH.posts}/${postId}`)
    );

    if (!snapshot.exists() || snapshot.val().uid !== currentUid()) {
      throw new Error("আপনি এই পোস্ট মুছতে পারবেন না।");
    }

    await remove(ref(db, `${PATH.posts}/${postId}`));

    showMessage("পোস্ট মুছে ফেলা হয়েছে।", "success");

  } catch (error) {
    showMessage(error.message, "error");
  }
}

async function savePost(postId) {
  if (!requireLogin()) return;

  try {
    await set(
      ref(db, `${PATH.savedPosts}/${currentUid()}/${postId}`),
      {
        postId,
        savedAt: serverTimestamp()
      }
    );

    showMessage("পোস্ট সংরক্ষিত হয়েছে।", "success");

  } catch (error) {
    showMessage(error.message, "error");
  }
}

async function reportPost(postId) {
  if (!requireLogin()) return;

  const reason = prompt("রিপোর্টের কারণ লিখুন:");

  if (!reason?.trim()) return;

  try {
    const reportRef = push(ref(db, PATH.reports));

    await set(reportRef, {
      postId,
      reporterUid: currentUid(),
      reason: reason.trim().slice(0, 500),
      createdAt: serverTimestamp(),
      status: "pending"
    });

    showMessage("রিপোর্ট পাঠানো হয়েছে।", "success");

  } catch (error) {
    showMessage(error.message, "error");
  }
}

/* =========================================================
   16. FRIEND REQUESTS
========================================================= */

async function sendFriendRequest(targetUid) {
  if (!requireLogin()) return;

  if (!targetUid || targetUid === currentUid()) {
    showMessage("সঠিক ব্যবহারকারী নির্বাচন করুন।", "warning");
    return;
  }

  try {
    const requestRef = push(
      ref(db, `${PATH.friendRequests}/${currentUid()}`)
    );

    await set(requestRef, {
      fromUid: currentUid(),
      fromEmail: currentUser.email || "",
      toUid: targetUid,
      toEmail: "",
      status: "pending",
      createdAt: serverTimestamp()
    });

    showMessage("বন্ধুত্বের অনুরোধ পাঠানো হয়েছে।", "success");

  } catch (error) {
    showMessage(error.message, "error");
  }
}

async function respondFriendRequest(senderUid, requestId, accepted) {
  if (!requireLogin()) return;

  try {
    const requestRef = ref(
      db,
      `${PATH.friendRequests}/${senderUid}/${requestId}`
    );

    const snapshot = await get(requestRef);

    if (!snapshot.exists()) {
      throw new Error("অনুরোধটি পাওয়া যায়নি।");
    }

    const request = snapshot.val();

    if (request.toUid !== currentUid()) {
      throw new Error("এই অনুরোধ আপনার জন্য নয়।");
    }

    if (accepted) {
      await set(
        ref(db, `friends/${currentUid()}/${senderUid}`),
        {
          uid: senderUid,
          since: serverTimestamp()
        }
      );

      await set(
        ref(db, `friends/${senderUid}/${currentUid()}`),
        {
          uid: currentUid(),
          since: serverTimestamp()
        }
      );
    }

    await update(requestRef, {
      status: accepted ? "accepted" : "rejected",
      respondedAt: serverTimestamp()
    });

    showMessage(
      accepted ? "বন্ধুত্ব গ্রহণ করা হয়েছে।" : "অনুরোধ প্রত্যাখ্যান করা হয়েছে।",
      "success"
    );

  } catch (error) {
    showMessage(error.message, "error");
  }
}

/* =========================================================
   17. GROUPS
========================================================= */

async function createGroup() {
  if (!requireLogin()) return;

  const name = textValue("groupName");

  if (!name) {
    showMessage("গ্রুপের নাম লিখুন।", "warning");
    return;
  }

  try {
    const groupRef = push(ref(db, PATH.groups));

    await set(groupRef, {
      name: name.slice(0, 100),
      ownerUid: currentUid(),
      members: {
        [currentUid()]: true
      },
      createdAt: serverTimestamp()
    });

    showMessage("গ্রুপ তৈরি হয়েছে।", "success");

  } catch (error) {
    showMessage(error.message, "error");
  }
}

$("createGroup")?.addEventListener("click", createGroup);

/* =========================================================
   18. MESSENGER — OPEN CHAT
========================================================= */

async function startChat() {
  if (!requireLogin()) return;

  const targetUid = textValue("chatUid");

  if (!targetUid || targetUid === currentUid()) {
    showMessage("সঠিক বন্ধুর User ID দিন।", "warning");
    return;
  }

  const chatKey = makeChatKey(currentUid(), targetUid);

  try {
    const membership = await get(
      ref(db, `${PATH.chatMembers}/${chatKey}/${currentUid()}`)
    );

    if (!membership.exists()) {
      showMessage(
        "এই চ্যাটের সদস্যপদ পাওয়া যায়নি। নিরাপদ Backend থেকে Chat Membership তৈরি করতে হবে।",
        "warning"
      );
      return;
    }

    activeChatUid = targetUid;
    activeChatKey = chatKey;

    setText("chatTitle", "Messenger");

    showPage("chat");

    listenToMessages(chatKey);

  } catch (error) {
    console.error("Open chat error:", error);
    showMessage(error.message, "error");
  }
}

$("openChat")?.addEventListener("click", startChat);

/* =========================================================
   19. MESSENGER — LISTEN TO MESSAGES
========================================================= */

function listenToMessages(chatKey) {
  if (messageUnsubscribe) {
    messageUnsubscribe();
    messageUnsubscribe = null;
  }

  const messagesRef = query(
    ref(db, `${PATH.chats}/${chatKey}/messages`),
    limitToLast(CONFIG.MESSAGE_LIMIT)
  );

  messageUnsubscribe = onValue(messagesRef, snapshot => {
    const box = $("messagesList");

    if (!box) return;

    box.replaceChildren();

    if (!snapshot.exists()) {
      box.textContent = "এখনো কোনো মেসেজ নেই।";
      return;
    }

    snapshot.forEach(child => {
      const message = child.val();

      const item = document.createElement("div");

      item.className =
        message.senderUid === currentUid()
          ? "message own-message"
          : "message";

      const body = document.createElement("p");
      body.textContent = message.text || "";

      const time = document.createElement("small");
      time.textContent = formatDate(message.createdAt);

      item.append(body, time);
      box.append(item);
    });

    box.scrollTop = box.scrollHeight;

  }, error => {
    console.error("Message listener error:", error);
    showMessage("মেসেজ লোড করা যাচ্ছে না।", "error");
  });
}

/* =========================================================
   20. MESSENGER — SEND MESSAGE
========================================================= */

async function sendMessage() {
  if (!requireLogin()) return;

  if (!activeChatKey || !activeChatUid) {
    showMessage("প্রথমে একটি Chat খুলুন।", "warning");
    return;
  }

  const content = textValue("messageText");

  if (!content || content.length > CONFIG.MAX_MESSAGE_LENGTH) {
    showMessage("সঠিক মেসেজ লিখুন।", "warning");
    return;
  }

  try {
    const messageRef = push(
      ref(db, `${PATH.chats}/${activeChatKey}/messages`)
    );

    await set(messageRef, {
      senderUid: currentUid(),
      text: content,
      createdAt: serverTimestamp(),
      type: "text"
    });

    $("messageText").value = "";

  } catch (error) {
    console.error("Send message error:", error);
    showMessage(error.message, "error");
  }
}

$("sendMessage")?.addEventListener("click", sendMessage);

$("messageText")?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

/* =========================================================
   21. WEBRTC — OUTGOING AUDIO CALL
========================================================= */

async function makeAudioCall() {
  if (!requireLogin()) return;

  const targetUid = activeChatUid || textValue("chatUid");

  if (!targetUid) {
    showMessage("যাকে কল করবেন তার User ID দিন।", "warning");
    return;
  }

  try {
    setVideoElements();

    const result = await startCall(
      targetUid,
      false,
      getUserDisplayName()
    );

    setText("callStatus", "অডিও কল করা হচ্ছে...");

    await sendIncomingCallPush(result.callId);

  } catch (error) {
    console.error("Audio call error:", error);
    showMessage(error.message, "error");
  }
}

/* =========================================================
   22. WEBRTC — OUTGOING VIDEO CALL
========================================================= */

async function makeVideoCall() {
  if (!requireLogin()) return;

  const targetUid = activeChatUid || textValue("chatUid");

  if (!targetUid) {
    showMessage("যাকে ভিডিও কল করবেন তার User ID দিন।", "warning");
    return;
  }

  try {
    setVideoElements();

    const result = await startCall(
      targetUid,
      true,
      getUserDisplayName()
    );

    setText("callStatus", "ভিডিও কল করা হচ্ছে...");

    await sendIncomingCallPush(result.callId);

  } catch (error) {
    console.error("Video call error:", error);
    showMessage(error.message, "error");
  }
}

/* =========================================================
   23. FCM — SEND INCOMING CALL PUSH
========================================================= */

async function sendIncomingCallPush(callId) {
  try {
    const user = auth.currentUser;

    if (!user) return;

    const token = await user.getIdToken();

    const response = await fetch(CONFIG.FCM_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ callId })
    });

    if (!response.ok) {
      const result = await response.json().catch(() => ({}));

      throw new Error(
        result.error || "Push notification could not be sent."
      );
    }

  } catch (error) {
    console.warn("Call push notification error:", error);

    showMessage(
      "কল শুরু হয়েছে, তবে Push Notification পাঠানো যায়নি।",
      "warning"
    );
  }
}

/* =========================================================
   24. WEBRTC — INCOMING CALL ACCEPT
========================================================= */

async function acceptIncomingCall() {
  if (!requireLogin()) return;

  const incoming = incomingModule?.getIncomingCallState?.();

  const callId =
    incoming?.callId ||
    currentIncomingCallId;

  if (!callId) {
    showMessage("কোনো Incoming Call পাওয়া যায়নি।", "warning");
    return;
  }

  try {
    setVideoElements();

    const snapshot = await get(
      ref(db, `${PATH.calls}/${callId}`)
    );

    if (!snapshot.exists()) {
      throw new Error("কলটি আর পাওয়া যাচ্ছে না।");
    }

    const call = snapshot.val();

    await acceptCall(
      callId,
      Boolean(call.videoEnabled)
    );

    incomingModule?.stopIncomingCallRingtone?.();

    hideElement("incomingCallBox");

    setText("callStatus", "কল সংযুক্ত হচ্ছে...");

    currentIncomingCallId = null;

  } catch (error) {
    console.error("Accept incoming call error:", error);
    showMessage(error.message, "error");
  }
}

/* =========================================================
   25. WEBRTC — INCOMING CALL REJECT
========================================================= */

async function rejectIncomingCall() {
  const incoming = incomingModule?.getIncomingCallState?.();

  const callId =
    incoming?.callId ||
    currentIncomingCallId;

  if (!callId) return;

  try {
    await rejectCall(callId);

    incomingModule?.stopIncomingCallRingtone?.();

    hideElement("incomingCallBox");

    currentIncomingCallId = null;

  } catch (error) {
    console.error("Reject call error:", error);
    showMessage(error.message, "error");
  }
}

$("acceptIncomingCall")?.addEventListener(
  "click",
  acceptIncomingCall
);

$("rejectIncomingCall")?.addEventListener(
  "click",
  rejectIncomingCall
);

/* =========================================================
   26. WEBRTC — CALL CONTROLS
========================================================= */

async function hangupCall() {
  try {
    await endCall("ended");
    setText("callStatus", "কল শেষ হয়েছে।");
  } catch (error) {
    showMessage(error.message, "error");
  }
}

$("endCall")?.addEventListener("click", hangupCall);

$("startAudioCall")?.addEventListener("click", makeAudioCall);
$("startVideoCall")?.addEventListener("click", makeVideoCall);

$("toggleMic")?.addEventListener("click", () => {
  const enabled = toggleMicrophone();

  setText(
    "toggleMic",
    enabled ? "মাইক্রোফোন বন্ধ করুন" : "মাইক্রোফোন চালু করুন"
  );
});

$("toggleCamera")?.addEventListener("click", () => {
  const enabled = toggleCamera();

  setText(
    "toggleCamera",
    enabled ? "ক্যামেরা বন্ধ করুন" : "ক্যামেরা চালু করুন"
  );
});

$("switchCamera")?.addEventListener("click", async () => {
  try {
    await switchCamera();
  } catch (error) {
    showMessage(error.message, "error");
  }
});

/* =========================================================
   27. WEBRTC — CALL STATUS EVENTS
========================================================= */

window.addEventListener("ayna:call-status", event => {
  const detail = event.detail || {};

  setText(
    "callStatus",
    detail.message || detail.status || "কলের অবস্থা"
  );

  if (
    ["ended", "rejected", "failed"].includes(detail.status)
  ) {
    hideElement("videoCallPanel");
  } else {
    showElement("videoCallPanel");
  }
});

window.addEventListener("ayna:remote-stream", () => {
  showElement("videoCallPanel");
});

window.addEventListener("ayna:incoming-push", event => {
  const data = event.detail || {};

  if (data.callId) {
    currentIncomingCallId = data.callId;
  }
});

/* =========================================================
   28. INCOMING CALL LISTENER
========================================================= */

async function initializeIncomingCalls() {
  if (!incomingModule || incomingCallStarted) return;

  try {
    await incomingModule.requestCallNotificationPermission?.();

    incomingModule.startIncomingCallNotifications?.();

    incomingCallStarted = true;

    const currentIncoming =
      incomingModule.getIncomingCallState?.();

    if (currentIncoming?.callId) {
      currentIncomingCallId = currentIncoming.callId;
    }

  } catch (error) {
    console.warn("Incoming call initialization error:", error);
  }
}

/* =========================================================
   29. FCM INITIALIZATION
========================================================= */

async function initializePushNotifications() {
  if (!fcmModule) return;

  try {
    await fcmModule.initializeAYNAFCM?.();

    fcmModule.stopAYNAFCMListener?.();

  } catch (error) {
    console.warn("FCM initialization error:", error);
  }
}

/* =========================================================
   30. MEDIA PAGE
========================================================= */

function loadMediaPage() {
  const input = $("mediaURL");
  const preview = $("mediaPreview");

  if (!input || !preview) return;

  const url = safeUrl(input.value);

  if (!url) {
    showMessage("একটি বৈধ HTTPS অথবা HTTP URL দিন।", "warning");
    return;
  }

  preview.replaceChildren();

  const isVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);

  const media = document.createElement(
    isVideo ? "video" : "img"
  );

  media.src = url;
  media.controls = isVideo;
  media.loading = "lazy";

  if (isVideo) media.playsInline = true;

  media.alt = "AYNA BOOK media";

  preview.append(media);
}

$("loadMedia")?.addEventListener("click", loadMediaPage);

/* =========================================================
   31. AI ASSISTANT
========================================================= */

async function askAI() {
  if (!requireLogin()) return;

  const question = textValue("aiPrompt");

  if (!question) {
    showMessage("আপনার প্রশ্ন লিখুন।", "warning");
    return;
  }

  const output = $("aiResponse");

  if (output) {
    output.textContent = "উত্তর তৈরি হচ্ছে...";
  }

  try {
    const token = await auth.currentUser.getIdToken();

    const response = await fetch(CONFIG.AI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        question,
        language: "bn"
      })
    });

    if (!response.ok) {
      throw new Error("AI Backend unavailable.");
    }

    const result = await response.json();

    if (output) {
      output.textContent =
        result.answer || "কোনো উত্তর পাওয়া যায়নি।";
    }

  } catch (error) {
    console.error("AI request error:", error);

    if (output) {
      output.textContent =
        "AI পরিষেবা বর্তমানে সংযুক্ত নয়। Backend API চালু করতে হবে।";
    }
  }
}

$("askAI")?.addEventListener("click", askAI);

/* =========================================================
   32. NOTIFICATIONS
========================================================= */

function startNotificationListener() {
  if (notificationUnsubscribe) {
    notificationUnsubscribe();
    notificationUnsubscribe = null;
  }

  const notificationQuery = query(
    ref(db, `${PATH.notifications}/${currentUid()}`),
    limitToLast(50)
  );

  notificationUnsubscribe = onValue(
    notificationQuery,
    snapshot => {
      const box = $("notificationList");

      if (!box) return;

      box.replaceChildren();

      if (!snapshot.exists()) {
        box.textContent = "কোনো নোটিফিকেশন নেই।";
        return;
      }

      const items = [];

      snapshot.forEach(child => {
        items.push({
          id: child.key,
          data: child.val()
        });
      });

      items.reverse().forEach(item => {
        const node = document.createElement("div");

        node.className = "notification-item";
        node.textContent =
          item.data.message || "নতুন নোটিফিকেশন";

        box.append(node);
      });
    }
  );
}

/* =========================================================
   33. ACCESSIBILITY — HIGH CONTRAST
========================================================= */

$("highContrast")?.addEventListener("change", event => {
  document.body.classList.toggle(
    "high-contrast",
    event.target.checked
  );
});

/* =========================================================
   34. ACCESSIBILITY — TEXT SIZE
========================================================= */

$("textSize")?.addEventListener("change", event => {
  const size = Number(event.target.value);

  if (!Number.isFinite(size)) return;

  document.documentElement.style.fontSize =
    `${Math.max(12, Math.min(24, size))}px`;
});

/* =========================================================
   35. ACCESSIBILITY — REDUCED MOTION
========================================================= */

$("reducedMotion")?.addEventListener("change", event => {
  document.body.classList.toggle(
    "reduced-motion",
    event.target.checked
  );
});

/* =========================================================
   36. KEYBOARD ACCESSIBILITY
========================================================= */

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    hideElement("incomingCallBox");
  }
});

/* =========================================================
   37. AUTHENTICATION STATE
========================================================= */

onAuthStateChanged(auth, async user => {
  currentUser = user;

  const authPanel = $("authPanel");
  const appPanel = $("appPanel");

  if (!user) {
    if (authPanel) authPanel.hidden = false;
    if (appPanel) appPanel.hidden = true;

    if (feedUnsubscribe) feedUnsubscribe();
    if (messageUnsubscribe) messageUnsubscribe();
    if (notificationUnsubscribe) notificationUnsubscribe();

    feedUnsubscribe = null;
    messageUnsubscribe = null;
    notificationUnsubscribe = null;

    incomingModule?.stopIncomingCallNotifications?.();
    incomingModule?.stopIncomingCallRingtone?.();
    fcmModule?.stopAYNAFCMListener?.();

    incomingCallStarted = false;
    activeChatUid = null;
    activeChatKey = null;

    return;
  }

  if (authPanel) authPanel.hidden = true;
  if (appPanel) appPanel.hidden = false;

  setText("currentUserName", getUserDisplayName());

  await loadProfile(user.uid);

  startFeedListener();

  startNotificationListener();

  await initializeIncomingCalls();

  await initializePushNotifications();

  showPage("feed");

  showMessage(
    `স্বাগতম ${getUserDisplayName()} — AYNA BOOK`,
    "success"
  );
});

/* =========================================================
   38. ONLINE STATUS
========================================================= */

async function setUserOnlineStatus(online) {
  if (!currentUid()) return;

  try {
    await update(
      ref(db, `${PATH.users}/${currentUid()}`),
      {
        online: Boolean(online),
        lastSeen: serverTimestamp()
      }
    );
  } catch (error) {
    console.warn("Online status update failed:", error);
  }
}

window.addEventListener("focus", () => {
  setUserOnlineStatus(true);
});

window.addEventListener("blur", () => {
  setUserOnlineStatus(false);
});

/* =========================================================
   39. FIREBASE CONNECTION INDICATOR
========================================================= */

onValue(
  ref(db, ".info/connected"),
  snapshot => {
    const connected = snapshot.val() === true;

    const led = $("firebaseStatus");

    if (led) {
      led.classList.toggle("connected", connected);
      led.classList.toggle("disconnected", !connected);

      led.setAttribute(
        "aria-label",
        connected
          ? "Firebase connected"
          : "Firebase disconnected"
      );
    }

    setText(
      "connectionStatus",
      connected ? "Connected" : "Offline"
    );
  }
);

/* =========================================================
   40. GLOBAL ERROR HANDLING
========================================================= */

window.addEventListener("unhandledrejection", event => {
  console.error("AYNA BOOK async error:", event.reason);
});

window.addEventListener("error", event => {
  console.error("AYNA BOOK application error:", event.error);
});

/* =========================================================
   41. INITIAL APPLICATION SETUP
========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  showPage("feed");

  document.querySelectorAll("button").forEach(button => {
    if (!button.getAttribute("aria-label") && !button.textContent.trim()) {
      button.setAttribute("aria-label", "AYNA BOOK action");
    }
  });

  console.log("AYNA BOOK application initialized.");
});

/* =========================================================
   END OF AYNA BOOK APP.JS
========================================================= */
