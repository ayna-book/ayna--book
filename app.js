
/* =========================================================
   AYNA BOOK — SOCIAL APP ENGINE
   FILE: app.js
   FIREBASE SDK: 13.5.0

   FEATURES:
   1. Firebase Authentication
   2. Account Registration
   3. Login / Logout
   4. User Profile
   5. AYNA ID Generation
   6. Realtime Social Feed
   7. Text Post Publishing
   8. Like / Unlike
   9. Delete Own Post
   10. Feature Navigation Messages
========================================================= */

import {
  auth,
  database
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  get,
  set,
  push,
  onValue,
  remove,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

/* =========================================================
   APP STATE
========================================================= */

const AYNA = {
  currentUser: null,
  userProfile: null,
  feedUnsubscribe: null,
  isPublishing: false
};

/* =========================================================
   HTML ELEMENT HELPER
========================================================= */

function element(id) {
  return document.getElementById(id);
}

function showMessage(id, message, type = "") {
  const box = element(id);

  if (!box) return;

  box.textContent = message;
  box.className = "message " + type;
}

function setButtonLoading(id, loading, normalText) {
  const button = element(id);

  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "অপেক্ষা করুন..." : normalText;
}

function safeText(value) {
  return String(value ?? "");
}

function makeAYNAId() {
  const number = Math.floor(
    100000000000 + Math.random() * 900000000000
  );

  return "AYNA-" + number;
}

function getErrorMessage(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই Email দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি করা হয়েছে।",

    "auth/invalid-email":
      "সঠিক Email Address লিখুন।",

    "auth/weak-password":
      "Password কমপক্ষে ৮ অক্ষরের দিন।",

    "auth/invalid-credential":
      "Email অথবা Password সঠিক নয়।",

    "auth/user-not-found":
      "এই Email দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "Password সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "PERMISSION_DENIED":
      "Firebase Database Rules অনুমতি দেয়নি।"
  };

  return messages[code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

/* =========================================================
   CONNECTION STATUS
========================================================= */

function setConnectionStatus(message) {
  const status = element("connectionStatus");

  if (status) {
    status.textContent = message;
  }
}

window.addEventListener("online", () => {
  setConnectionStatus("ইন্টারনেট সংযুক্ত");
});

window.addEventListener("offline", () => {
  setConnectionStatus("ইন্টারনেট সংযোগ নেই");
});

/* =========================================================
   REGISTRATION
========================================================= */

async function registerAccount() {
  const name = element("registerName")?.value.trim();
  const email = element("registerEmail")?.value.trim();
  const password = element("registerPassword")?.value;

  showMessage("registerMessage", "");

  if (!name || !email || !password) {
    showMessage(
      "registerMessage",
      "নাম, Email ও Password পূরণ করুন।",
      "error"
    );
    return;
  }

  if (name.length < 2 || name.length > 100) {
    showMessage(
      "registerMessage",
      "নাম ২ থেকে ১০০ অক্ষরের মধ্যে হতে হবে।",
      "error"
    );
    return;
  }

  if (password.length < 8) {
    showMessage(
      "registerMessage",
      "Password কমপক্ষে ৮ অক্ষরের হতে হবে।",
      "error"
    );
    return;
  }

  setButtonLoading(
    "registerButton",
    true,
    "CREATE ACCOUNT"
  );

  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = result.user;

    await updateProfile(user, {
      displayName: name
    });

    const aynaId = makeAYNAId();

    const userData = {
      uid: user.uid,
      aynaId: aynaId,
      fullName: name,
      email: email,
      accountType: "personal",
      plan: "free",
      status: "active",
      createdAt: Date.now()
    };

    await set(
      ref(database, "users/" + user.uid),
      userData
    );

    AYNA.userProfile = userData;

    showMessage(
      "registerMessage",
      "অভিনন্দন! আপনার AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।",
      "success"
    );

    element("registerName").value = "";
    element("registerEmail").value = "";
    element("registerPassword").value = "";

    updateProfileUI(user, userData);

  } catch (error) {
    console.error("Registration error:", error);

    showMessage(
      "registerMessage",
      getErrorMessage(error),
      "error"
    );

  } finally {
    setButtonLoading(
      "registerButton",
      false,
      "CREATE ACCOUNT"
    );
  }
}

/* =========================================================
   LOGIN
========================================================= */

async function loginAccount() {
  const email = element("loginEmail")?.value.trim();
  const password = element("loginPassword")?.value;

  showMessage("loginMessage", "");

  if (!email || !password) {
    showMessage(
      "loginMessage",
      "Email ও Password লিখুন।",
      "error"
    );
    return;
  }

  setButtonLoading(
    "loginButton",
    true,
    "LOGIN"
  );

  try {
    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    element("loginPassword").value = "";

    showMessage(
      "loginMessage",
      "সফলভাবে লগইন হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Login error:", error);

    showMessage(
      "loginMessage",
      getErrorMessage(error),
      "error"
    );

  } finally {
    setButtonLoading(
      "loginButton",
      false,
      "LOGIN"
    );
  }
}

/* =========================================================
   LOGOUT
========================================================= */

async function logoutAccount() {
  try {
    await signOut(auth);

    AYNA.currentUser = null;
    AYNA.userProfile = null;

    showMessage(
      "loginMessage",
      "আপনি Logout করেছেন।",
      "success"
    );

  } catch (error) {
    console.error("Logout error:", error);
    alert(getErrorMessage(error));
  }
}

/* =========================================================
   LOAD USER PROFILE
========================================================= */

async function loadUserProfile(user) {
  try {
    const snapshot = await get(
      ref(database, "users/" + user.uid)
    );

    if (snapshot.exists()) {
      AYNA.userProfile = snapshot.val();
    } else {
      AYNA.userProfile = {
        uid: user.uid,
        fullName: user.displayName || "AYNA Member",
        email: user.email || "",
        aynaId: "AYNA-MEMBER"
      };
    }

    updateProfileUI(user, AYNA.userProfile);

  } catch (error) {
    console.error("Profile loading error:", error);

    AYNA.userProfile = {
      uid: user.uid,
      fullName: user.displayName || "AYNA Member",
      email: user.email || "",
      aynaId: "AYNA-MEMBER"
    };

    updateProfileUI(user, AYNA.userProfile);
  }
}

/* =========================================================
   UPDATE PROFILE UI
========================================================= */

function updateProfileUI(user, profile) {
  const name = profile?.fullName ||
    user?.displayName ||
    "AYNA Member";

  const email = profile?.email ||
    user?.email ||
    "";

  const aynaId = profile?.aynaId ||
    "AYNA MEMBER";

  if (element("profileName")) {
    element("profileName").textContent = name;
  }

  if (element("profileAynaId")) {
    element("profileAynaId").textContent =
      "AYNA ID: " + aynaId;
  }

  if (element("profileEmail")) {
    element("profileEmail").textContent = email;
  }

  if (element("profileAvatar")) {
    const firstLetter = name.trim().charAt(0) || "A";

    element("profileAvatar").textContent =
      firstLetter.toUpperCase();
  }

  element("logoutButton")?.classList.remove("hidden");
  element("authPanel")?.classList.add("hidden");
}

/* =========================================================
   AUTH STATE
========================================================= */

function handleAuthState(user) {
  AYNA.currentUser = user;

  if (user) {
    setConnectionStatus("অ্যাকাউন্ট সংযুক্ত");

    element("authPanel")?.classList.add("hidden");

    element("composerPanel")?.classList.remove("hidden");

    element("logoutButton")?.classList.remove("hidden");

    loadUserProfile(user);

    loadSocialFeed();

  } else {
    setConnectionStatus("Guest Mode");

    AYNA.userProfile = null;

    element("profileName").textContent = "Guest Member";
    element("profileAynaId").textContent =
      "AYNA ID: Login করুন";

    element("profileEmail").textContent =
      "আপনি এখন Guest হিসেবে আছেন";

    element("profileAvatar").textContent = "A";

    element("logoutButton")?.classList.add("hidden");

    element("authPanel")?.classList.remove("hidden");

    element("composerPanel")?.classList.remove("hidden");

    stopSocialFeed();

    const feed = element("aynaFeed");

    if (feed) {
      feed.innerHTML = "";

      const notice = document.createElement("div");
      notice.className = "empty";
      notice.textContent =
        "Social Feed দেখতে Login করুন।";

      feed.appendChild(notice);
    }
  }
}

/* =========================================================
   PUBLISH TEXT POST
========================================================= */

async function publishPost() {
  if (!AYNA.currentUser) {
    showMessage(
      "postMessage",
      "Post করতে প্রথমে Login করুন।",
      "error"
    );
    return;
  }

  if (AYNA.isPublishing) return;

  const text = element("postText")?.value.trim();

  if (!text) {
    showMessage(
      "postMessage",
      "আপনার Post লিখুন।",
      "error"
    );
    return;
  }

  if (text.length > 5000) {
    showMessage(
      "postMessage",
      "Post সর্বোচ্চ ৫০০০ অক্ষরের হতে পারবে।",
      "error"
    );
    return;
  }

  AYNA.isPublishing = true;

  setButtonLoading(
    "publishButton",
    true,
    "PUBLISH POST"
  );

  try {
    const user = AYNA.currentUser;
    const profile = AYNA.userProfile || {};

    const postsRef = ref(database, "posts");
    const newPostRef = push(postsRef);

    const postData = {
      uid: user.uid,
      authorName:
        profile.fullName ||
        user.displayName ||
        "AYNA Member",

      aynaId: profile.aynaId || "",

      text: text,

      postType: "text",

      createdAt: serverTimestamp()
    };

    await set(newPostRef, postData);

    element("postText").value = "";

    showMessage(
      "postMessage",
      "আপনার Post সফলভাবে প্রকাশ হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Publish post error:", error);

    showMessage(
      "postMessage",
      getErrorMessage(error),
      "error"
    );

  } finally {
    AYNA.isPublishing = false;

    setButtonLoading(
      "publishButton",
      false,
      "PUBLISH POST"
    );
  }
}

/* =========================================================
   LOAD REALTIME SOCIAL FEED
========================================================= */

function loadSocialFeed() {
  if (!AYNA.currentUser) return;

  stopSocialFeed();

  const postsRef = ref(database, "posts");

  AYNA.feedUnsubscribe = onValue(
    postsRef,

    (snapshot) => {
      const feed = element("aynaFeed");

      if (!feed) return;

      feed.replaceChildren();

      if (!snapshot.exists()) {
        const empty = document.createElement("div");

        empty.className = "empty";
        empty.textContent =
          "এখনো কোনো Post নেই। প্রথম Post আপনিই করুন!";

        feed.appendChild(empty);
        return;
      }

      const posts = [];

      snapshot.forEach((child) => {
        posts.push({
          id: child.key,
          ...child.val()
        });
      });

      posts.sort((a, b) => {
        return (Number(b.createdAt) || 0) -
          (Number(a.createdAt) || 0);
      });

      posts.forEach((post) => {
        feed.appendChild(createPostCard(post));
      });
    },

    (error) => {
      console.error("Feed error:", error);

      const feed = element("aynaFeed");

      if (feed) {
        feed.textContent =
          "Feed লোড করা যায়নি। Firebase Rules ও সংযোগ পরীক্ষা করুন।";
      }
    }
  );
}

/* =========================================================
   STOP FEED LISTENER
========================================================= */

function stopSocialFeed() {
  if (AYNA.feedUnsubscribe) {
    AYNA.feedUnsubscribe();
    AYNA.feedUnsubscribe = null;
  }
}

/* =========================================================
   CREATE POST CARD
========================================================= */

function createPostCard(post) {
  const card = document.createElement("article");
  card.className = "post-card";

  const author = document.createElement("div");
  author.className = "post-author";
  author.textContent = post.authorName || "AYNA Member";

  const meta = document.createElement("div");
  meta.className = "post-meta";

  const date = post.createdAt
    ? new Date(Number(post.createdAt))
    : null;

  meta.textContent =
    (post.aynaId ? post.aynaId + " • " : "") +
    (date && !Number.isNaN(date.getTime())
      ? date.toLocaleString()
      : "সদ্য প্রকাশিত");

  const content = document.createElement("div");
  content.className = "post-text";
  content.textContent = post.text || "";

  const actions = document.createElement("div");
  actions.className = "post-actions";

  const likeButton = document.createElement("button");
  likeButton.className = "secondary-button";
  likeButton.textContent = "❤️ Like";

  const likes = post.likes || {};
  const likeCount = Object.keys(likes).length;

  const likeCountText = document.createElement("span");
  likeCountText.textContent = likeCount + " Likes";
  likeCountText.style.alignSelf = "center";
  likeCountText.style.fontSize = "13px";

  const likedByMe =
    Boolean(likes[AYNA.currentUser?.uid]);

  likeButton.textContent = likedByMe
    ? "💛 Unlike"
    : "❤️ Like";

  likeButton.addEventListener("click", () => {
    toggleLike(post.id, likedByMe);
  });

  actions.appendChild(likeButton);
  actions.appendChild(likeCountText);

  if (post.uid === AYNA.currentUser?.uid) {
    const deleteButton = document.createElement("button");

    deleteButton.className = "danger-button";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", () => {
      deletePost(post.id);
    });

    actions.appendChild(deleteButton);
  }

  card.appendChild(author);
  card.appendChild(meta);
  card.appendChild(content);
  card.appendChild(actions);

  return card;
}

/* =========================================================
   LIKE / UNLIKE
========================================================= */

async function toggleLike(postId, currentlyLiked) {
  const user = AYNA.currentUser;

  if (!user) return;

  const likeRef = ref(
    database,
    "posts/" + postId + "/likes/" + user.uid
  );

  try {
    if (currentlyLiked) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
    }

  } catch (error) {
    console.error("Like error:", error);
    alert(getErrorMessage(error));
  }
}

/* =========================================================
   DELETE OWN POST
========================================================= */

async function deletePost(postId) {
  const user = AYNA.currentUser;

  if (!user) return;

  const confirmed = confirm(
    "আপনি কি এই Post মুছে ফেলতে চান?"
  );

  if (!confirmed) return;

  try {
    const postRef = ref(
      database,
      "posts/" + postId
    );

    const snapshot = await get(postRef);

    if (!snapshot.exists()) {
      alert("Post পাওয়া যায়নি।");
      return;
    }

    const post = snapshot.val();

    if (post.uid !== user.uid) {
      alert("শুধু নিজের Post মুছতে পারবেন।");
      return;
    }

    await remove(postRef);

  } catch (error) {
    console.error("Delete post error:", error);
    alert(getErrorMessage(error));
  }
}

/* =========================================================
   FEATURE BUTTONS
========================================================= */

function handleFeatureClick(feature) {
  const messages = {
    post: "Post তৈরি করতে নিচের Create Your Post অংশে যান।",

    audio: "Audio Post ফিচারটি পরবর্তী সংস্করণে যুক্ত হবে।",

    video: "Video Post ফিচারটি পরবর্তী সংস্করণে যুক্ত হবে।",

    live: "Live Video ফিচারটি পরবর্তী সংস্করণে যুক্ত হবে।",

    profile: "আপনার Profile উপরের Account অংশে দেখা যাচ্ছে।",

    friends: "Friends & Community ফিচারটি তৈরি করা হচ্ছে।",

    messenger: "AYNA Messenger ফিচারটি তৈরি করা হচ্ছে।",

    groups: "Groups & Network ফিচারটি তৈরি করা হচ্ছে।",

    stories: "Stories ফিচারটি তৈরি করা হচ্ছে।",

    ai: "AYNA AI Tools ফিচারটি তৈরি করা হচ্ছে।",

    education: "Education & Learning ফিচারটি তৈরি করা হচ্ছে।",

    humanity: "Humanity Help Center ফিচারটি তৈরি করা হচ্ছে।",

    news: "World News ফিচারটি তৈরি করা হচ্ছে।",

    radio: "World Radio & TV ফিচারটি তৈরি করা হচ্ছে।",

    weather: "Weather & Radar ফিচারটি তৈরি করা হচ্ছে।",

    maps: "Global Map & GPS ফিচারটি তৈরি করা হচ্ছে।"
  };

  const message = messages[feature] ||
    "এই ফিচারটি এখনো প্রস্তুত নয়।";

  alert(message);

  if (feature === "post") {
    element("postText")?.focus();

    element("composerPanel")?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }
}

/* =========================================================
   EVENT LISTENERS
========================================================= */

function setupEventListeners() {
  element("registerButton")?.addEventListener(
    "click",
    registerAccount
  );

  element("loginButton")?.addEventListener(
    "click",
    loginAccount
  );

  element("logoutButton")?.addEventListener(
    "click",
    logoutAccount
  );

  element("publishButton")?.addEventListener(
    "click",
    publishPost
  );

  document.querySelectorAll("[data-feature]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        handleFeatureClick(
          button.dataset.feature
        );
      });
    });

  element("menuButton")?.addEventListener(
    "click",
    () => {
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    }
  );
}

/* =========================================================
   INITIALIZE AYNA BOOK
========================================================= */

function initializeAYNA() {
  try {
    setupEventListeners();

    setConnectionStatus("Firebase সংযোগ হচ্ছে...");

    onAuthStateChanged(
      auth,

      (user) => {
        handleAuthState(user);
      },

      (error) => {
        console.error("Auth state error:", error);

        setConnectionStatus("Authentication Error");
      }
    );

    console.log("AYNA BOOK App Started.");

  } catch (error) {
    console.error("AYNA initialization error:", error);

    setConnectionStatus("App Error");
  }
}

/* =========================================================
   START APPLICATION
========================================================= */

initializeAYNA();

/* =========================================================
   OPTIONAL PUBLIC API
========================================================= */

window.AYNA_APP = {
  getCurrentUser: () => AYNA.currentUser,

  getProfile: () => AYNA.userProfile,

  publishPost,

  loginAccount,

  logoutAccount,

  loadSocialFeed
};
