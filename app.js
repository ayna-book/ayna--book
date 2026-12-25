
/* =========================================================
   AYNA BOOK - COMPLETE MAIN APPLICATION
   Firebase v11.6.0 | Modular JavaScript
   Firebase Spark Free Compatible
   No Firebase Storage Upload
========================================================= */

import {
  initializeApp,
  getApps
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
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
  onChildAdded,
  query,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";


/* =========================================================
   1. FIREBASE CONFIGURATION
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
   2. GLOBAL VARIABLES
========================================================= */

const $ = id => document.getElementById(id);

let currentUser = null;
let currentChatKey = null;

let unsubscribeFunctions = [];
let chatUnsubscribe = null;
let webrtcModule = null;
let incomingCallModule = null;
let fcmModule = null;

let speechInstance = null;
let currentFontSize = 16;

const APP_URL = window.location.origin;


/* =========================================================
   3. COMMON FUNCTIONS
========================================================= */

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showStatus(id, message, isError = false) {
  const element = $(id);

  if (!element) return;

  element.textContent = message;
  element.style.color = isError ? "#ff5555" : "#16a765";
}

function showMessage(message) {
  const box = $("aynaPushNotification");

  if (box) {
    box.hidden = false;
    box.textContent = message;

    clearTimeout(showMessage.timer);

    showMessage.timer = setTimeout(() => {
      box.hidden = true;
    }, 5000);
  } else {
    alert(message);
  }
}

function requireLogin() {
  if (!currentUser) {
    showMessage("এই সুবিধা ব্যবহার করতে প্রথমে লগইন করুন।");
    return false;
  }

  return true;
}

function validHttpsURL(value) {
  try {
    const url = new URL(value);

    return url.protocol === "https:" ||
           url.protocol === "http:";
  } catch {
    return false;
  }
}

function createChatKey(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

function addListener(unsubscribe) {
  if (typeof unsubscribe === "function") {
    unsubscribeFunctions.push(unsubscribe);
  }
}

function clearListeners() {
  unsubscribeFunctions.forEach(fn => {
    try {
      fn();
    } catch (error) {
      console.warn(error);
    }
  });

  unsubscribeFunctions = [];

  if (chatUnsubscribe) {
    chatUnsubscribe();
    chatUnsubscribe = null;
  }
}


/* =========================================================
   4. FIREBASE CONNECTION INDICATOR
========================================================= */

function initializeConnectionIndicator() {
  const connectionRef = ref(db, ".info/connected");

  const unsubscribe = onValue(connectionRef, snapshot => {
    const connected = snapshot.val() === true;

    const led = $("firebaseLed");
    const text = $("connectionText");
    const drawer = $("drawerConnection");

    if (led) {
      led.classList.toggle("connected", connected);
      led.classList.toggle("disconnected", !connected);
      led.setAttribute(
        "aria-label",
        connected ? "Firebase সংযুক্ত" : "Firebase বিচ্ছিন্ন"
      );
    }

    if (text) {
      text.textContent = connected
        ? "Firebase Connected"
        : "Connecting...";
    }

    if (drawer) {
      drawer.textContent = connected
        ? "সংযোগ সচল"
        : "সংযোগ বিচ্ছিন্ন";
    }
  });

  addListener(unsubscribe);
}


/* =========================================================
   5. PAGE NAVIGATION
========================================================= */

function showPage(pageName) {
  const pages = document.querySelectorAll(".page");

  pages.forEach(page => {
    page.classList.remove("active");
  });

  const target = $(`page-${pageName}`);

  if (target) {
    target.classList.add("active");
    target.scrollTop = 0;
  }

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  if (pageName === "feed") {
    readPosts();
  }

  if (pageName === "profile" && currentUser) {
    loadProfile();
  }

  if (pageName === "friends") {
    loadFriendsAndGroups();
  }

  if (pageName === "media") {
    loadMedia();
  }

  if (pageName === "notifications") {
    loadNotifications();
  }

  closeDrawer();
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});


/* =========================================================
   6. MOBILE DRAWER
========================================================= */

function openDrawer() {
  $("drawer")?.classList.add("open");
  $("drawerBack")?.classList.add("show");
}

function closeDrawer() {
  $("drawer")?.classList.remove("open");
  $("drawerBack")?.classList.remove("show");
}

$("menuBtn")?.addEventListener("click", openDrawer);
$("closeMenu")?.addEventListener("click", closeDrawer);
$("drawerBack")?.addEventListener("click", closeDrawer);


/* =========================================================
   7. HORIZONTAL PAGE SWIPE
========================================================= */

const pageOrder = [
  "feed",
  "profile",
  "friends",
  "messenger",
  "media",
  "ai",
  "notifications",
  "settings"
];

let touchStartX = 0;
let touchStartY = 0;

document.addEventListener("touchstart", event => {
  if (!event.touches.length) return;

  touchStartX = event.touches[0].clientX;
  touchStartY = event.touches[0].clientY;
}, { passive: true });

document.addEventListener("touchend", event => {
  if (!event.changedTouches.length) return;

  const dx = event.changedTouches[0].clientX - touchStartX;
  const dy = event.changedTouches[0].clientY - touchStartY;

  if (Math.abs(dx) < 100 || Math.abs(dx) < Math.abs(dy)) {
    return;
  }

  if (
    event.target.closest(
      "input, textarea, button, video, audio, .drawer"
    )
  ) {
    return;
  }

  const activePage = document.querySelector(".page.active");

  if (!activePage) return;

  const currentIndex = pageOrder.findIndex(
    name => activePage.id === `page-${name}`
  );

  if (currentIndex < 0) return;

  const nextIndex = dx < 0
    ? currentIndex + 1
    : currentIndex - 1;

  if (nextIndex >= 0 && nextIndex < pageOrder.length) {
    showPage(pageOrder[nextIndex]);
  }
}, { passive: true });


/* =========================================================
   8. AUTHENTICATION
========================================================= */

$("registerBtn")?.addEventListener("click", registerUser);
$("loginBtn")?.addEventListener("click", loginUser);
$("resetBtn")?.addEventListener("click", resetPassword);
$("logoutBtn")?.addEventListener("click", logoutUser);

async function registerUser() {
  const name = $("authName")?.value.trim();
  const email = $("authEmail")?.value.trim();
  const password = $("authPassword")?.value;

  if (!name || !email || !password) {
    showStatus("authMessage", "সব তথ্য পূরণ করুন।", true);
    return;
  }

  if (password.length < 6) {
    showStatus(
      "authMessage",
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
      true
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

    await set(ref(db, `users/${credential.user.uid}`), {
      uid: credential.user.uid,
      name,
      email,
      bio: "",
      photoURL: "",
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    showStatus("authMessage", "রেজিস্ট্রেশন সফল হয়েছে।");

  } catch (error) {
    console.error(error);
    showStatus("authMessage", authErrorMessage(error), true);
  }
}

async function loginUser() {
  const email = $("authEmail")?.value.trim();
  const password = $("authPassword")?.value;

  if (!email || !password) {
    showStatus("authMessage", "ইমেইল ও পাসওয়ার্ড লিখুন।", true);
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    showStatus("authMessage", "লগইন সফল হয়েছে।");

  } catch (error) {
    console.error(error);
    showStatus("authMessage", authErrorMessage(error), true);
  }
}

async function resetPassword() {
  const email = $("authEmail")?.value.trim();

  if (!email) {
    showStatus("authMessage", "আপনার ইমেইল লিখুন।", true);
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showStatus("authMessage", "পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।");

  } catch (error) {
    showStatus("authMessage", authErrorMessage(error), true);
  }
}

function authErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট তৈরি হয়েছে।",
    "auth/invalid-email": "ইমেইল ঠিক নয়।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };

  return messages[error.code] || error.message || "একটি সমস্যা হয়েছে।";
}

async function logoutUser() {
  try {
    if (fcmModule?.removeAYNAFCMToken) {
      await fcmModule.removeAYNAFCMToken().catch(console.warn);
    }

    incomingCallModule?.stopIncomingCallNotifications?.();
    fcmModule?.stopAYNAFCMListener?.();

    window.AYNA_CHAT?.stopChat?.();

    await signOut(auth);

    showMessage("আপনি লগআউট করেছেন।");

  } catch (error) {
    console.error(error);
    showMessage("লগআউট করা যায়নি।");
  }
}


/* =========================================================
   9. AUTH STATE
========================================================= */

onAuthStateChanged(auth, async user => {
  clearListeners();

  currentUser = user;

  if (user) {
    showStatus("authStatus", `লগইন: ${user.displayName || user.email}`);

    await initializeUserData(user);

    readPosts();
    loadProfile();
    loadFriendsAndGroups();
    loadMedia();
    loadNotifications();

    initializeCallModules();

  } else {
    currentChatKey = null;

    showStatus("authStatus", "লগইন করা নেই");

    if ($("feedList")) {
      $("feedList").innerHTML =
        '<p>পোস্ট দেখতে লগইন করুন।</p>';
    }

    if ($("messagesList")) {
      $("messagesList").innerHTML = "";
    }

    incomingCallModule?.stopIncomingCallNotifications?.();
  }
});

async function initializeUserData(user) {
  try {
    const userRef = ref(db, `users/${user.uid}`);
    const snapshot = await get(userRef);

    if (!snapshot.exists()) {
      await set(userRef, {
        uid: user.uid,
        name: user.displayName || "AYNA BOOK User",
        email: user.email || "",
        bio: "",
        photoURL: user.photoURL || "",
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }
  } catch (error) {
    console.error("User initialization:", error);
  }
}


/* =========================================================
   10. PROFILE
========================================================= */

async function loadProfile() {
  if (!currentUser) return;

  try {
    const snapshot = await get(
      ref(db, `users/${currentUser.uid}`)
    );

    if (!snapshot.exists()) return;

    const profile = snapshot.val();

    if ($("profileName")) {
      $("profileName").value = profile.name || "";
    }

    if ($("profileBio")) {
      $("profileBio").value = profile.bio || "";
    }

    if ($("profilePhoto")) {
      $("profilePhoto").value = profile.photoURL || "";
    }

    if ($("profName")) {
      $("profName").textContent = profile.name || "";
    }

  } catch (error) {
    console.error(error);
  }
}

$("saveProfile")?.addEventListener("click", saveProfile);

async function saveProfile() {
  if (!requireLogin()) return;

  const name = $("profileName")?.value.trim();
  const bio = $("profileBio")?.value.trim();
  const photoURL = $("profilePhoto")?.value.trim();

  if (!name) {
    showStatus("profileStatus", "নাম লিখুন।", true);
    return;
  }

  if (photoURL && !validHttpsURL(photoURL)) {
    showStatus("profileStatus", "ছবির সঠিক HTTPS URL দিন।", true);
    return;
  }

  try {
    await update(ref(db, `users/${currentUser.uid}`), {
      name,
      bio,
      photoURL,
      updatedAt: Date.now()
    });

    await updateProfile(currentUser, {
      displayName: name,
      photoURL: photoURL || null
    });

    showStatus("profileStatus", "প্রোফাইল আপডেট হয়েছে।");

  } catch (error) {
    console.error(error);
    showStatus("profileStatus", "প্রোফাইল আপডেট ব্যর্থ হয়েছে।", true);
  }
}


/* =========================================================
   11. FEED - CREATE POSTS
========================================================= */

$("publishPost")?.addEventListener("click", publishPost);
$("clearPost")?.addEventListener("click", clearPost);

async function publishPost() {
  if (!requireLogin()) return;

  const text =
    $("postText")?.value.trim() ||
    $("postInput")?.value.trim() ||
    "";

  const imageURL =
    $("postImage")?.value.trim() ||
    $("postImageUrl")?.value.trim() ||
    "";

  const videoURL =
    $("postVideo")?.value.trim() ||
    $("postVideoUrl")?.value.trim() ||
    "";

  const audioURL =
    $("postAudioUrl")?.value.trim() || "";

  if (!text && !imageURL && !videoURL && !audioURL) {
    showMessage("পোস্টের জন্য কিছু লিখুন অথবা মিডিয়া URL দিন।");
    return;
  }

  for (const url of [imageURL, videoURL, audioURL]) {
    if (url && !validHttpsURL(url)) {
      showMessage("শুধু সঠিক HTTPS মিডিয়া URL ব্যবহার করুন।");
      return;
    }
  }

  try {
    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      authorUid: currentUser.uid,
      authorName: currentUser.displayName || currentUser.email,
      text,
      imageURL,
      videoURL,
      audioURL,
      imageAlt: imageURL ? "পোস্টের ছবি" : "",
      status: "published",
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    clearPost();

    showMessage("আপনার পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    console.error(error);
    showMessage("পোস্ট প্রকাশ করা যায়নি। Firebase Rules পরীক্ষা করুন।");
  }
}

function clearPost() {
  [
    "postText",
    "postInput",
    "postImage",
    "postImageUrl",
    "postVideo",
    "postVideoUrl",
    "postAudioUrl"
  ].forEach(id => {
    if ($(id)) $(id).value = "";
  });
}


/* =========================================================
   12. FEED - READ POSTS
========================================================= */

function readPosts() {
  if (!currentUser) return;

  const feed = $("feedList");

  if (!feed) return;

  const postsQuery = query(
    ref(db, "posts"),
    limitToLast(100)
  );

  const unsubscribe = onValue(postsQuery, snapshot => {
    feed.innerHTML = "";

    if (!snapshot.exists()) {
      feed.innerHTML = "<p>এখনো কোনো পোস্ট নেই।</p>";
      return;
    }

    const posts = [];

    snapshot.forEach(child => {
      posts.push({
        id: child.key,
        ...child.val()
      });
    });

    posts.reverse();

    posts.forEach(post => {
      feed.appendChild(renderPost(post));
    });

  }, error => {
    console.error("Feed:", error);
    feed.textContent = "পোস্ট লোড করা যায়নি।";
  });

  addListener(unsubscribe);
}

function renderPost(post) {
  const card = document.createElement("article");

  card.className = "post-card";
  card.dataset.postId = post.id;

  const own = currentUser?.uid === post.authorUid;

  let media = "";

  if (post.imageURL && validHttpsURL(post.imageURL)) {
    media += `
      <img
        src="${escapeHTML(post.imageURL)}"
        alt="${escapeHTML(post.imageAlt || "Post image")}"
        loading="lazy"
        class="post-image"
      >
    `;
  }

  if (post.videoURL && validHttpsURL(post.videoURL)) {
    media += `
      <video
        src="${escapeHTML(post.videoURL)}"
        controls
        playsinline
        preload="metadata"
        class="post-video"
      ></video>
    `;
  }

  if (post.audioURL && validHttpsURL(post.audioURL)) {
    media += `
      <audio
        src="${escapeHTML(post.audioURL)}"
        controls
        preload="metadata"
      ></audio>
    `;
  }

  card.innerHTML = `
    <div class="post-header">
      <strong>${escapeHTML(post.authorName || "AYNA BOOK User")}</strong>

      <button
        class="post-menu-button"
        data-action="menu"
        aria-label="পোস্টের অপশন"
      >⋮</button>
    </div>

    <div class="post-menu hide">
      ${own ? `
        <button data-action="edit">সম্পাদনা</button>
        <button data-action="delete">মুছে ফেলুন</button>
      ` : `
        <button data-action="report">রিপোর্ট করুন</button>
      `}

      <button data-action="copy">কপি</button>
      <button data-action="save">সেভ করুন</button>
    </div>

    <div class="post-text">${escapeHTML(post.text || "")}</div>

    ${media}

    <div class="post-actions">
      <button data-action="like">👍 লাইক</button>
      <button data-action="comment">💬 কমেন্ট</button>
      <button data-action="share">↗ শেয়ার</button>
    </div>

    <div class="post-comments" hidden>
      <div class="comments-list"></div>

      <input
        class="comment-input"
        placeholder="আপনার মন্তব্য লিখুন..."
        aria-label="মন্তব্য"
      >

      <button data-action="send-comment">পাঠান</button>
    </div>
  `;

  return card;
}


/* =========================================================
   13. FEED - POST ACTIONS
========================================================= */

$("feedList")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");

  if (!button) return;

  const card = button.closest("[data-post-id]");

  if (!card) return;

  const postId = card.dataset.postId;
  const action = button.dataset.action;

  const postRef = ref(db, `posts/${postId}`);

  try {
    if (action === "menu") {
      card.querySelector(".post-menu")?.classList.toggle("hide");
      return;
    }

    if (!requireLogin()) return;

    if (action === "like") {
      const likeRef = ref(
        db,
        `posts/${postId}/likes/${currentUser.uid}`
      );

      const snapshot = await get(likeRef);

      if (snapshot.exists()) {
        await remove(likeRef);
      } else {
        await set(likeRef, true);
      }
    }

    if (action === "delete") {
      const snapshot = await get(postRef);

      if (snapshot.val()?.authorUid !== currentUser.uid) {
        showMessage("এই পোস্ট মুছতে অনুমতি নেই।");
        return;
      }

      if (confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) {
        await remove(postRef);
        showMessage("পোস্ট মুছে ফেলা হয়েছে।");
      }
    }

    if (action === "copy") {
      const snapshot = await get(postRef);
      const text = snapshot.val()?.text || "";

      await navigator.clipboard.writeText(text);
      showMessage("পোস্টের লেখা কপি হয়েছে।");
    }

    if (action === "save") {
      await set(
        ref(db, `savedPosts/${currentUser.uid}/${postId}`),
        {
          postId,
          savedAt: Date.now()
        }
      );

      showMessage("পোস্ট সেভ হয়েছে।");
    }

    if (action === "edit") {
      const snapshot = await get(postRef);
      const post = snapshot.val();

      if (post?.authorUid !== currentUser.uid) {
        showMessage("এই পোস্ট সম্পাদনা করার অনুমতি নেই।");
        return;
      }

      const newText = prompt("পোস্ট সম্পাদনা করুন:", post.text || "");

      if (newText === null) return;

      await update(postRef, {
        text: newText.trim(),
        updatedAt: Date.now()
      });
    }

    if (action === "report") {
      const reason = prompt("রিপোর্টের কারণ লিখুন:");

      if (!reason?.trim()) return;

      const reportRef = push(ref(db, "reports"));

      await set(reportRef, {
        reporterUid: currentUser.uid,
        postId,
        reason: reason.trim(),
        createdAt: Date.now()
      });

      showMessage("রিপোর্ট জমা হয়েছে।");
    }

    if (action === "comment") {
      const panel = card.querySelector(".post-comments");

      if (panel) {
        panel.hidden = !panel.hidden;

        if (!panel.hidden) {
          loadComments(postId, panel.querySelector(".comments-list"));
        }
      }
    }

    if (action === "send-comment") {
      const input = card.querySelector(".comment-input");
      const text = input?.value.trim();

      if (!text) return;

      const commentRef = push(
        ref(db, `comments/${postId}`)
      );

      await set(commentRef, {
        uid: currentUser.uid,
        name: currentUser.displayName || currentUser.email,
        text,
        createdAt: Date.now()
      });

      input.value = "";
    }

    if (action === "share") {
      const shareURL =
        `${APP_URL}/?post=${encodeURIComponent(postId)}`;

      if (navigator.share) {
        await navigator.share({
          title: "AYNA BOOK",
          text: "AYNA BOOK পোস্ট",
          url: shareURL
        });
      } else {
        await navigator.clipboard.writeText(shareURL);
        showMessage("শেয়ার লিংক কপি হয়েছে।");
      }
    }

  } catch (error) {
    console.error("Post action:", error);
    showMessage("কাজটি সম্পন্ন হয়নি। Firebase Rules পরীক্ষা করুন।");
  }
});


/* =========================================================
   14. COMMENTS
========================================================= */

function loadComments(postId, container) {
  if (!container) return;

  const commentsRef = query(
    ref(db, `comments/${postId}`),
    limitToLast(50)
  );

  const unsubscribe = onValue(commentsRef, snapshot => {
    container.innerHTML = "";

    if (!snapshot.exists()) {
      container.textContent = "এখনো কোনো মন্তব্য নেই।";
      return;
    }

    snapshot.forEach(child => {
      const comment = child.val();

      const item = document.createElement("p");

      item.innerHTML = `
        <strong>${escapeHTML(comment.name || "User")}</strong>
        ${escapeHTML(comment.text || "")}
      `;

      container.appendChild(item);
    });
  });

  addListener(unsubscribe);
}


/* =========================================================
   15. FRIEND REQUESTS
========================================================= */

$("addFriend")?.addEventListener("click", addFriend);

async function addFriend() {
  if (!requireLogin()) return;

  const email = $("friendEmail")?.value.trim().toLowerCase();

  if (!email) {
    showMessage("বন্ধুর ইমেইল লিখুন।");
    return;
  }

  if (email === currentUser.email?.toLowerCase()) {
    showMessage("নিজেকে বন্ধু হিসেবে যোগ করা যাবে না।");
    return;
  }

  try {
    const requestRef = push(
      ref(db, `friendRequests/${currentUser.uid}`)
    );

    await set(requestRef, {
      fromUid: currentUser.uid,
      fromEmail: currentUser.email || "",
      toEmail: email,
      status: "pending",
      createdAt: Date.now()
    });

    showMessage("বন্ধু অনুরোধ জমা হয়েছে।");

  } catch (error) {
    console.error(error);
    showMessage("বন্ধু অনুরোধ পাঠানো যায়নি।");
  }
}


/* =========================================================
   16. FRIENDS AND GROUPS
========================================================= */

function loadFriendsAndGroups() {
  if (!currentUser) return;

  const friendsList = $("friendsList");
  const groupsList = $("groupsList");

  const requestsRef = ref(
    db,
    `friendRequests/${currentUser.uid}`
  );

  const requestUnsubscribe = onValue(requestsRef, snapshot => {
    if (!friendsList) return;

    friendsList.innerHTML = "";

    if (!snapshot.exists()) {
      friendsList.textContent = "এখনো কোনো বন্ধু অনুরোধ নেই।";
      return;
    }

    snapshot.forEach(child => {
      const request = child.val();

      const item = document.createElement("div");

      item.textContent =
        `${request.toEmail || "ব্যবহারকারী"} - ${request.status || "pending"}`;

      friendsList.appendChild(item);
    });
  });

  addListener(requestUnsubscribe);

  const groupsRef = ref(db, "groups");

  const groupUnsubscribe = onValue(groupsRef, snapshot => {
    if (!groupsList) return;

    groupsList.innerHTML = "";

    if (!snapshot.exists()) {
      groupsList.textContent = "এখনো কোনো গ্রুপ নেই।";
      return;
    }

    snapshot.forEach(child => {
      const group = child.val();

      const item = document.createElement("div");

      item.textContent = group.name || "AYNA BOOK Group";

      groupsList.appendChild(item);
    });
  });

  addListener(groupUnsubscribe);
}


/* =========================================================
   17. CREATE GROUP
========================================================= */

$("createGroup")?.addEventListener("click", createGroup);

async function createGroup() {
  if (!requireLogin()) return;

  const name = $("groupName")?.value.trim();

  if (!name) {
    showMessage("গ্রুপের নাম লিখুন।");
    return;
  }

  try {
    const groupRef = push(ref(db, "groups"));

    await set(groupRef, {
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
    console.error(error);
    showMessage("গ্রুপ তৈরি করা যায়নি।");
  }
}


/* =========================================================
   18. MESSENGER
========================================================= */

$("openChat")?.addEventListener("click", startChat);
$("sendMessage")?.addEventListener("click", sendMessage);

async function startChat() {
  if (!requireLogin()) return;

  const recipientUid = $("chatUid")?.value.trim();

  if (!recipientUid) {
    showMessage("অন্য ব্যবহারকারীর UID লিখুন।");
    return;
  }

  if (recipientUid === currentUser.uid) {
    showMessage("নিজের সঙ্গে চ্যাট করা যাবে না।");
    return;
  }

  currentChatKey = createChatKey(
    currentUser.uid,
    recipientUid
  );

  if (chatUnsubscribe) {
    chatUnsubscribe();
    chatUnsubscribe = null;
  }

  const messagesElement = $("messagesList");

  if (messagesElement) {
    messagesElement.innerHTML = "মেসেজ লোড হচ্ছে...";
  }

  const messagesRef = query(
    ref(db, `chats/${currentChatKey}/messages`),
    limitToLast(100)
  );

  chatUnsubscribe = onValue(messagesRef, snapshot => {
    if (!messagesElement) return;

    messagesElement.innerHTML = "";

    if (!snapshot.exists()) {
      messagesElement.textContent = "এখনো কোনো মেসেজ নেই।";
      return;
    }

    snapshot.forEach(child => {
      const message = child.val();

      const own = message.senderUid === currentUser.uid;

      const item = document.createElement("div");

      item.className = own
        ? "chat-message own-message"
        : "chat-message other-message";

      item.innerHTML = `
        <div class="message-bubble">
          <strong>${escapeHTML(message.senderName || "User")}</strong>
          <p>${escapeHTML(message.text || "")}</p>
          <small>${message.createdAt
            ? escapeHTML(new Date(message.createdAt).toLocaleString())
            : ""}</small>
        </div>
      `;

      messagesElement.appendChild(item);
    });

    messagesElement.scrollTop = messagesElement.scrollHeight;

  }, error => {
    console.error("Chat error:", error);

    messagesElement.textContent =
      "চ্যাট লোড হয়নি। chatMembers এবং Database Rules পরীক্ষা করুন।";
  });

  $("messageText")?.focus();
}

async function sendMessage() {
  if (!requireLogin()) return;

  if (!currentChatKey) {
    showMessage("প্রথমে একটি চ্যাট খুলুন।");
    return;
  }

  const input = $("messageText");
  const text = input?.value.trim();

  if (!text) return;

  const button = $("sendMessage");

  if (button) button.disabled = true;

  try {
    const messageRef = push(
      ref(db, `chats/${currentChatKey}/messages`)
    );

    await set(messageRef, {
      senderUid: currentUser.uid,
      senderName: currentUser.displayName || currentUser.email,
      text,
      createdAt: Date.now()
    });

    input.value = "";
    input.focus();

  } catch (error) {
    console.error(error);
    showMessage("মেসেজ পাঠানো যায়নি। chatMembers পরীক্ষা করুন।");

  } finally {
    if (button) button.disabled = false;
  }
}

$("messageText")?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});


/* =========================================================
   19. MEDIA LIBRARY
========================================================= */

$("publishMedia")?.addEventListener("click", publishMedia);

async function publishMedia() {
  if (!requireLogin()) return;

  const title = $("mediaTitle")?.value.trim();
  const url = $("mediaUrl")?.value.trim();

  if (!title || !url) {
    showMessage("মিডিয়ার নাম ও URL লিখুন।");
    return;
  }

  if (!validHttpsURL(url)) {
    showMessage("সঠিক HTTPS URL দিন।");
    return;
  }

  try {
    const mediaRef = push(ref(db, "media"));

    await set(mediaRef, {
      title,
      url,
      ownerUid: currentUser.uid,
      createdAt: Date.now()
    });

    $("mediaTitle").value = "";
    $("mediaUrl").value = "";

    showMessage("মিডিয়া যুক্ত হয়েছে।");

  } catch (error) {
    console.error(error);
    showMessage("মিডিয়া যুক্ত করা যায়নি।");
  }
}

function loadMedia() {
  if (!currentUser || !$("mediaList")) return;

  const unsubscribe = onValue(ref(db, "media"), snapshot => {
    const container = $("mediaList");

    container.innerHTML = "";

    if (!snapshot.exists()) {
      container.textContent = "এখনো কোনো মিডিয়া নেই।";
      return;
    }

    snapshot.forEach(child => {
      const media = child.val();

      const item = document.createElement("div");

      item.className = "media-item";

      item.innerHTML = `
        <strong>${escapeHTML(media.title || "Media")}</strong>
        <a
          href="${escapeHTML(media.url || "")}"
          target="_blank"
          rel="noopener noreferrer"
        >মিডিয়া খুলুন</a>
      `;

      container.appendChild(item);
    });
  });

  addListener(unsubscribe);
}

$("playMedia")?.addEventListener("click", playMedia);

function playMedia() {
  const url = $("mediaUrl")?.value.trim();

  if (!url || !validHttpsURL(url)) {
    showMessage("সঠিক মিডিয়া URL দিন।");
    return;
  }

  const video = $("videoPlayer");
  const audio = $("audioPlayer");

  if (video) {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }

  if (audio) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }

  const extension = url.split("?")[0].toLowerCase();

  if (/\.(mp3|wav|ogg|m4a|aac)$/.test(extension)) {
    if (audio) {
      audio.src = url;
      audio.load();
      audio.play().catch(() => {
        showMessage("অডিও চালাতে প্লে বাটন চাপুন।");
      });
    }
  } else {
    if (video) {
      video.src = url;
      video.load();
      video.play().catch(() => {
        showMessage("ভিডিও চালাতে প্লে বাটন চাপুন।");
      });
    }
  }
}


/* =========================================================
   20. AI ASSISTANT
========================================================= */

$("runAI")?.addEventListener("click", runAI);

async function runAI() {
  if (!requireLogin()) return;

  const endpoint = $("aiEndpoint")?.value.trim();
  const promptText = $("aiPrompt")?.value.trim();

  if (!endpoint || !promptText) {
    showMessage("AI endpoint ও প্রশ্ন লিখুন।");
    return;
  }

  if (!validHttpsURL(endpoint)) {
    showMessage("AI endpoint অবশ্যই HTTPS হতে হবে।");
    return;
  }

  const output = $("aiOutput");

  if (output) output.textContent = "AI উত্তর তৈরি করছে...";

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt: promptText,
        userId: currentUser.uid,
        language: "bn"
      })
    });

    if (!response.ok) {
      throw new Error(`AI server error: ${response.status}`);
    }

    const data = await response.json();

    const answer =
      data.answer ||
      data.response ||
      data.output ||
      data.message ||
      "AI থেকে উত্তর পাওয়া যায়নি।";

    if (output) {
      output.textContent = String(answer);
    }

  } catch (error) {
    console.error(error);

    if (output) {
      output.textContent =
        "AI সংযোগ ব্যর্থ হয়েছে। API endpoint ও সার্ভার পরীক্ষা করুন।";
    }
  }
}


/* =========================================================
   21. NOTIFICATIONS
========================================================= */

function loadNotifications() {
  if (!currentUser || !$("notificationList")) return;

  const notificationRef = ref(
    db,
    `notifications/${currentUser.uid}`
  );

  const unsubscribe = onValue(notificationRef, snapshot => {
    const container = $("notificationList");

    container.innerHTML = "";

    if (!snapshot.exists()) {
      container.textContent = "কোনো নোটিফিকেশন নেই।";
      return;
    }

    snapshot.forEach(child => {
      const itemData = child.val();

      const item = document.createElement("div");

      item.textContent =
        itemData.message || "নতুন নোটিফিকেশন";

      container.appendChild(item);
    });
  });

  addListener(unsubscribe);
}

$("enableCallNotifications")?.addEventListener(
  "click",
  async () => {
    if (!requireLogin()) return;

    try {
      if (!fcmModule) {
        fcmModule = await import("./fcm.js");
      }

      const result = await fcmModule.initializeAYNAFCM();

      showStatus(
        "fcmStatus",
        result?.message || "নোটিফিকেশন চালু করার অনুরোধ সম্পন্ন হয়েছে।"
      );

    } catch (error) {
      console.error(error);

      showStatus(
        "fcmStatus",
        "নোটিফিকেশন চালু হয়নি। HTTPS, VAPID Key ও FCM পরীক্ষা করুন।",
        true
      );
    }
  }
);


/* =========================================================
   22. WEBRTC AUDIO / VIDEO CALL
========================================================= */

async function initializeCallModules() {
  try {
    webrtcModule = await import("./webrtc.js");

    incomingCallModule = await import("./incoming-call.js");

    if (currentUser) {
      incomingCallModule.startIncomingCallNotifications?.();
    }

  } catch (error) {
    console.error("Call modules:", error);
    showStatus(
      "callStatus",
      "কল মডিউল লোড হয়নি। webrtc.js ও incoming-call.js পরীক্ষা করুন।",
      true
    );
  }
}

$("startAudioCall")?.addEventListener("click", () => startOutgoingCall(false));

$("startVideoCall")?.addEventListener("click", () => startOutgoingCall(true));

async function startOutgoingCall(videoEnabled) {
  if (!requireLogin()) return;

  const recipientUid = $("chatUid")?.value.trim();

  if (!recipientUid) {
    showMessage("যাঁকে কল করবেন তাঁর UID লিখুন।");
    return;
  }

  if (recipientUid === currentUser.uid) {
    showMessage("নিজেকে কল করা যাবে না।");
    return;
  }

  try {
    if (!webrtcModule) {
      webrtcModule = await import("./webrtc.js");
    }

    showStatus("callStatus", "কল সংযোগ তৈরি হচ্ছে...");

    await webrtcModule.startCall(recipientUid, videoEnabled);

    showStatus("callStatus", "কল করা হচ্ছে...");

  } catch (error) {
    console.error(error);

    showStatus(
      "callStatus",
      "কল করা যায়নি। ক্যামেরা, মাইক্রোফোন ও TURN সার্ভার পরীক্ষা করুন।",
      true
    );
  }
}

$("toggleMic")?.addEventListener("click", async () => {
  try {
    await webrtcModule?.toggleMicrophone?.();
  } catch (error) {
    console.error(error);
    showMessage("মাইক্রোফোন পরিবর্তন করা যায়নি।");
  }
});

$("toggleCamera")?.addEventListener("click", async () => {
  try {
    await webrtcModule?.toggleCamera?.();
  } catch (error) {
    console.error(error);
    showMessage("ক্যামেরা পরিবর্তন করা যায়নি।");
  }
});

$("endCall")?.addEventListener("click", async () => {
  try {
    await webrtcModule?.endCall?.();
    showStatus("callStatus", "কল শেষ হয়েছে।");
  } catch (error) {
    console.error(error);
  }
});


/* =========================================================
   23. INCOMING CALL EVENTS
========================================================= */

$("acceptIncomingCall")?.addEventListener("click", async () => {
  try {
    if (!incomingCallModule) {
      incomingCallModule = await import("./incoming-call.js");
    }

    const state = incomingCallModule.getIncomingCallState?.();

    if (state?.callId && webrtcModule?.acceptCall) {
      await webrtcModule.acceptCall(
        state.callId,
        !!state.videoEnabled
      );
    }

  } catch (error) {
    console.error(error);
    showMessage("ইনকামিং কল গ্রহণ করা যায়নি।");
  }
});

$("rejectIncomingCall")?.addEventListener("click", async () => {
  try {
    const state = incomingCallModule?.getIncomingCallState?.();

    if (state?.callId && webrtcModule?.rejectCall) {
      await webrtcModule.rejectCall(state.callId);
    }

  } catch (error) {
    console.error(error);
  }
});


/* =========================================================
   24. VIDEO ELEMENT CONNECTION
========================================================= */

function updateVideoElements() {
  const localVideo = $("localVideo");
  const remoteVideo = $("remoteVideo");

  if (localVideo) {
    localVideo.autoplay = true;
    localVideo.muted = true;
    localVideo.playsInline = true;
  }

  if (remoteVideo) {
    remoteVideo.autoplay = true;
    remoteVideo.playsInline = true;
  }
}

updateVideoElements();


/* =========================================================
   25. ACCESSIBILITY - FONT SIZE
========================================================= */

$("fontUp")?.addEventListener("click", () => {
  currentFontSize = Math.min(currentFontSize + 2, 32);

  document.documentElement.style.fontSize =
    `${currentFontSize}px`;
});

$("fontDown")?.addEventListener("click", () => {
  currentFontSize = Math.max(currentFontSize - 2, 12);

  document.documentElement.style.fontSize =
    `${currentFontSize}px`;
});


/* =========================================================
   26. ACCESSIBILITY - HIGH CONTRAST
========================================================= */

$("highContrast")?.addEventListener("change", event => {
  document.body.classList.toggle(
    "high-contrast",
    event.target.checked
  );
});


/* =========================================================
   27. ACCESSIBILITY - THEME
========================================================= */

$("themeToggle")?.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");

  const lightMode =
    document.body.classList.contains("light-theme");

  showMessage(
    lightMode ? "লাইট থিম চালু হয়েছে।" : "ডার্ক থিম চালু হয়েছে।"
  );
});


/* =========================================================
   28. SCREEN READER - TEXT TO SPEECH
========================================================= */

$("readPage")?.addEventListener("click", readCurrentPage);
$("stopSpeech")?.addEventListener("click", stopSpeech);

function readCurrentPage() {
  if (!("speechSynthesis" in window)) {
    showMessage("আপনার ব্রাউজারে ভয়েস রিডার নেই।");
    return;
  }

  stopSpeech();

  const activePage = document.querySelector(".page.active");

  if (!activePage) return;

  const text = activePage.innerText.trim();

  if (!text) return;

  speechInstance = new SpeechSynthesisUtterance(text);

  speechInstance.lang = "bn-BD";
  speechInstance.rate = 0.9;

  window.speechSynthesis.speak(speechInstance);
}

function stopSpeech() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  speechInstance = null;
}


/* =========================================================
   29. VOICE COMMANDS
========================================================= */

$("voiceCommand")?.addEventListener("click", startVoiceCommand);

function startVoiceCommand() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showMessage("এই ব্রাউজারে ভয়েস কমান্ড সমর্থিত নয়।");
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "bn-BD";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onresult = event => {
    const command = event.results[0][0].transcript
      .toLowerCase()
      .trim();

    processVoiceCommand(command);
  };

  recognition.onerror = error => {
    console.error(error);
    showMessage("ভয়েস কমান্ড শনাক্ত করা যায়নি।");
  };

  recognition.start();

  showMessage("বলুন, আপনি কোন পেজ খুলতে চান?");
}

function processVoiceCommand(command) {
  const commands = {
    "ফিড": "feed",
    "হোম": "feed",
    "প্রোফাইল": "profile",
    "বন্ধু": "friends",
    "মেসেঞ্জার": "messenger",
    "মেসেজ": "messenger",
    "মিডিয়া": "media",
    "মিডিয়া": "media",
    "এআই": "ai",
    "নোটিফিকেশন": "notifications",
    "সেটিংস": "settings"
  };

  for (const [word, page] of Object.entries(commands)) {
    if (command.includes(word)) {
      showPage(page);
      showMessage(`${word} পেজ খোলা হয়েছে।`);
      return;
    }
  }

  showMessage("কমান্ডটি বুঝতে পারিনি। আবার বলুন।");
}


/* =========================================================
   30. KEYBOARD ACCESSIBILITY
========================================================= */

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeDrawer();
    stopSpeech();
  }
});


/* =========================================================
   31. FOREGROUND PUSH NOTIFICATION
========================================================= */

window.addEventListener("ayna:incoming-push", event => {
  const data = event.detail || {};

  if (data.type === "incoming_call") {
    showMessage(
      `${data.callerName || "একজন ব্যবহারকারী"} আপনাকে কল করছেন।`
    );
  }
});


/* =========================================================
   32. DEEP LINK - OPEN POST
========================================================= */

async function openPostFromURL() {
  const params = new URLSearchParams(window.location.search);
  const postId = params.get("post");

  if (!postId) return;

  showPage("feed");

  const snapshot = await get(ref(db, `posts/${postId}`));

  if (!snapshot.exists()) {
    showMessage("পোস্টটি পাওয়া যায়নি।");
    return;
  }

  const postElement = document.querySelector(
    `[data-post-id="${CSS.escape(postId)}"]`
  );

  postElement?.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}


/* =========================================================
   33. SERVICE STATUS
========================================================= */

function updateServiceStatus() {
  const status = $("serviceStatus");

  if (!status) return;

  status.textContent = currentUser
    ? "AYNA BOOK সচল | Firebase সংযুক্তির অবস্থা পর্যবেক্ষণ চলছে"
    : "লগইন করে AYNA BOOK ব্যবহার শুরু করুন";
}


/* =========================================================
   34. GLOBAL APP OBJECT
========================================================= */

window.AYNA_BOOK = {
  app,
  auth,
  db,

  get currentUser() {
    return currentUser;
  },

  showPage,
  publishPost,
  readPosts,
  loadProfile,
  saveProfile,
  startChat,
  sendMessage,
  startOutgoingCall,
  logoutUser,
  readCurrentPage,
  stopSpeech,

  version: "1.0.0"
};


/* =========================================================
   35. START APPLICATION
========================================================= */

initializeConnectionIndicator();

updateServiceStatus();

onAuthStateChanged(auth, () => {
  updateServiceStatus();
});

console.log(
  "%c AYNA BOOK ",
  "background:#071c3c;color:white;font-size:22px;font-weight:bold;padding:8px;"
);

console.log("AYNA BOOK application initialized.");
