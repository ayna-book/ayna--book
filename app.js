
/* =========================================================
   AYNA BOOK — SOCIAL APP ENGINE
   FILE: app.js
   FIREBASE SDK: 13.5.0
   ========================================================= */

import { auth, database, storage } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  set,
  get,
  push,
  onValue,
  update,
  remove,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

// =========================================================
// AYNA BOOK CONFIGURATION
// =========================================================

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_PHOTOS = 5;

let currentUser = null;
let currentMode = "login";
let selectedFiles = [];
let feedUnsubscribe = null;

// =========================================================
// HTML ELEMENTS
// =========================================================

const $ = (id) => document.getElementById(id);

const authModal = $("authModal");
const authForm = $("authForm");
const authTitle = $("authTitle");
const authName = $("authName");
const authEmail = $("authEmail");
const authPassword = $("authPassword");
const authMessage = $("authMessage");
const authSubmit = $("authSubmit");

const accountStatus = $("accountStatus");
const loginButton = $("loginButton");
const registerButton = $("registerButton");
const logoutButton = $("logoutButton");

const composer = $("composer");
const postText = $("postText");
const publishButton = $("publishButton");
const photoInput = $("photoInput");
const audioInput = $("audioInput");
const videoInput = $("videoInput");
const selectedMedia = $("selectedMedia");

const feed = $("feed");
const settingsMenu = $("settingsMenu");

// =========================================================
// HELPER FUNCTIONS
// =========================================================

function showMessage(element, message, isError = false) {
  if (!element) return;

  element.textContent = message;
  element.style.color = isError ? "#ff8080" : "#ffd700";
}

function showError(error) {
  console.error("AYNA BOOK:", error);

  const messages = {
    "auth/email-already-in-use": "এই Email দিয়ে অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "সঠিক Email দিন।",
    "auth/weak-password": "Password কমপক্ষে ৮ অক্ষরের দিন।",
    "auth/invalid-credential": "Email অথবা Password সঠিক নয়।",
    "auth/user-not-found": "এই অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "Password সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",
    "PERMISSION_DENIED": "Firebase Database Rules অনুমতি দেয়নি।"
  };

  alert(messages[error.code] || error.message || "একটি সমস্যা হয়েছে।");
}

function openAuth(mode) {
  currentMode = mode;

  if (authModal) authModal.classList.remove("hidden");

  const isRegister = mode === "register";

  if (authTitle) authTitle.textContent = isRegister ? "CREATE ACCOUNT" : "LOGIN";
  if (authSubmit) authSubmit.textContent = isRegister ? "REGISTER" : "LOGIN";

  if (authName) {
    authName.classList.toggle("hidden", !isRegister);
    authName.required = isRegister;
  }

  if (authPassword) {
    authPassword.autocomplete = isRegister ? "new-password" : "current-password";
  }

  showMessage(authMessage, "");
}

function closeAuth() {
  authModal?.classList.add("hidden");
  authForm?.reset();
}

function setAccountUI(user) {
  currentUser = user || null;

  if (user) {
    if (accountStatus) {
      accountStatus.textContent = `স্বাগতম, ${user.displayName || user.email}`;
    }

    loginButton?.classList.add("hidden");
    registerButton?.classList.add("hidden");
    logoutButton?.classList.remove("hidden");

    if (user.photoURL && $("profilePhoto")) {
      $("profilePhoto").src = user.photoURL;
    }
  } else {
    if (accountStatus) {
      accountStatus.textContent = "আপনার অ্যাকাউন্টে প্রবেশ করুন অথবা নতুন অ্যাকাউন্ট তৈরি করুন।";
    }

    loginButton?.classList.remove("hidden");
    registerButton?.classList.remove("hidden");
    logoutButton?.classList.add("hidden");

    if ($("profilePhoto")) {
      $("profilePhoto").src =
        "https://placehold.co/100x100/102b60/ffd700?text=PROFILE";
    }
  }
}

// =========================================================
// LOGIN AND REGISTRATION
// =========================================================

loginButton?.addEventListener("click", () => openAuth("login"));

registerButton?.addEventListener("click", () => openAuth("register"));

$("closeAuth")?.addEventListener("click", closeAuth);

authForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = authEmail.value.trim().toLowerCase();
  const password = authPassword.value;
  const fullName = authName?.value.trim() || "";

  authSubmit.disabled = true;
  showMessage(authMessage, "অনুগ্রহ করে অপেক্ষা করুন...");

  try {
    if (currentMode === "register") {
      if (!fullName) {
        throw new Error("আপনার পূর্ণ নাম লিখুন।");
      }

      if (password.length < 8) {
        throw new Error("Password কমপক্ষে ৮ অক্ষরের হতে হবে।");
      }

      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(credential.user, {
        displayName: fullName
      });

      await set(ref(database, `users/${credential.user.uid}`), {
        uid: credential.user.uid,
        fullName,
        email,
        accountType: "personal",
        plan: "free",
        status: "active",
        createdAt: Date.now()
      });

      alert("অভিনন্দন! আপনার AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।");
      closeAuth();

    } else {
      await signInWithEmailAndPassword(auth, email, password);

      alert("AYNA BOOK-এ আপনাকে স্বাগতম!");
      closeAuth();
    }

  } catch (error) {
    console.error(error);
    showMessage(authMessage, error.message, true);
  } finally {
    authSubmit.disabled = false;
  }
});

// =========================================================
// LOGOUT
// =========================================================

logoutButton?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    alert("আপনি সফলভাবে Logout করেছেন।");
  } catch (error) {
    showError(error);
  }
});

// =========================================================
// AUTH STATE
// =========================================================

onAuthStateChanged(auth, async (user) => {
  setAccountUI(user);

  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }

  if (user) {
    try {
      const userRef = ref(database, `users/${user.uid}`);
      const snapshot = await get(userRef);

      if (!snapshot.exists()) {
        await set(userRef, {
          uid: user.uid,
          fullName: user.displayName || "",
          email: user.email || "",
          accountType: "personal",
          plan: "free",
          status: "active",
          createdAt: Date.now()
        });
      }
    } catch (error) {
      console.error("Profile loading error:", error);
    }
  }

  startFeed();
});

// =========================================================
// OPEN AND CLOSE POST COMPOSER
// =========================================================

function openComposer() {
  if (!currentUser) {
    alert("পোস্ট করতে প্রথমে Login করুন।");
    openAuth("login");
    return;
  }

  composer?.classList.remove("hidden");
  composer?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeComposer() {
  composer?.classList.add("hidden");
  postText.value = "";
  selectedFiles = [];
  selectedMedia.innerHTML = "";

  if (photoInput) photoInput.value = "";
  if (audioInput) audioInput.value = "";
  if (videoInput) videoInput.value = "";
}

$("closeComposer")?.addEventListener("click", closeComposer);

// =========================================================
// FEATURE BUTTONS
// =========================================================

function handleFeature(feature) {
  switch (feature) {
    case "post":
      openComposer();
      break;

    case "home":
      window.scrollTo({ top: 0, behavior: "smooth" });
      break;

    case "messenger":
      window.location.href = "./messenger.html";
      break;

    case "profile":
      window.location.href = "./profile.html";
      break;

    case "friends":
    case "stories":
    case "groups":
    case "education":
    case "news":
    case "ai":
    case "saved":
    case "privacy":
    case "help":
    case "explore":
      alert(`${feature.toUpperCase()} ফিচারের পেজ এখনো তৈরি করা হয়নি।`);
      break;

    case "audio":
      if (currentUser) audioInput?.click();
      else openAuth("login");
      break;

    case "video":
      if (currentUser) videoInput?.click();
      else openAuth("login");
      break;

    case "live":
      alert("Live Video চালুর জন্য camera, microphone ও streaming server প্রয়োজন।");
      break;

    case "settings":
      settingsMenu?.classList.toggle("hidden");
      break;

    default:
      alert("এই ফিচারটি এখনো প্রস্তুত নয়।");
  }
}

document.querySelectorAll("[data-feature]").forEach((button) => {
  button.addEventListener("click", () => {
    handleFeature(button.dataset.feature);
  });
});

// =========================================================
// SETTINGS MENU
// =========================================================

$("menuButton")?.addEventListener("click", () => {
  settingsMenu?.classList.toggle("hidden");
});

$("closeMenu")?.addEventListener("click", () => {
  settingsMenu?.classList.add("hidden");
});

// =========================================================
// FILE SELECTION AND VALIDATION
// =========================================================

function addFiles(fileList, expectedType) {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const files = Array.from(fileList || []);

  for (const file of files) {
    if (!file.type.startsWith(expectedType)) {
      alert(`শুধু ${expectedType} ধরনের ফাইল নির্বাচন করুন।`);
      continue;
    }

    if (file.size > MAX_FILE_SIZE) {
      alert(`${file.name}: ফাইল ৫০ MB-এর বেশি হতে পারবে না।`);
      continue;
    }

    if (expectedType === "image/" &&
        selectedFiles.filter(item => item.type.startsWith("image/")).length >= MAX_PHOTOS) {
      alert(`সর্বোচ্চ ${MAX_PHOTOS}টি ছবি নির্বাচন করা যাবে।`);
      break;
    }

    selectedFiles = selectedFiles.filter(
      item => !item.type.startsWith(expectedType) ||
      expectedType === "image/"
    );

    selectedFiles.push(file);
  }

  renderSelectedFiles();
}

photoInput?.addEventListener("change", (event) => {
  addFiles(event.target.files, "image/");
});

audioInput?.addEventListener("change", (event) => {
  addFiles(event.target.files, "audio/");
});

videoInput?.addEventListener("change", (event) => {
  addFiles(event.target.files, "video/");
});

function renderSelectedFiles() {
  selectedMedia.innerHTML = "";

  selectedFiles.forEach((file) => {
    const item = document.createElement("p");
    item.textContent = `📎 ${file.name}`;
    selectedMedia.appendChild(item);
  });
}

// =========================================================
// UPLOAD FILE TO FIREBASE STORAGE
// =========================================================

async function uploadPostFile(file, postId, index) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

  const path =
    `posts/${currentUser.uid}/${postId}/${index}_${safeName}`;

  const fileReference = storageRef(storage, path);

  const result = await uploadBytes(fileReference, file, {
    contentType: file.type
  });

  const downloadURL = await getDownloadURL(result.ref);

  return {
    name: file.name,
    type: file.type,
    size: file.size,
    url: downloadURL,
    storagePath: path
  };
}

// =========================================================
// PUBLISH POST
// =========================================================

publishButton?.addEventListener("click", async () => {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const text = postText.value.trim();

  if (!text && selectedFiles.length === 0) {
    alert("পোস্টে লেখা অথবা মিডিয়া যোগ করুন।");
    return;
  }

  if (selectedFiles.length > MAX_PHOTOS + 2) {
    alert("নির্বাচিত ফাইলের সংখ্যা বেশি।");
    return;
  }

  publishButton.disabled = true;
  publishButton.textContent = "UPLOADING...";

  try {
    const postRef = push(ref(database, "posts"));
    const postId = postRef.key;

    const media = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const uploaded = await uploadPostFile(
        selectedFiles[i],
        postId,
        i
      );

      media.push(uploaded);
    }

    const postData = {
      postId,
      uid: currentUser.uid,
      author: currentUser.displayName || currentUser.email || "AYNA MEMBER",
      text,
      media,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    await set(postRef, postData);

    alert("আপনার পোস্ট প্রকাশিত হয়েছে!");
    closeComposer();

  } catch (error) {
    showError(error);
  } finally {
    publishButton.disabled = false;
    publishButton.textContent = "PUBLISH";
  }
});

// =========================================================
// REALTIME SOCIAL FEED
// =========================================================

function startFeed() {
  const postsReference = ref(database, "posts");

  feedUnsubscribe = onValue(
    postsReference,
    (snapshot) => {
      feed.innerHTML = "";

      if (!snapshot.exists()) {
        const empty = document.createElement("p");
        empty.className = "empty-feed";
        empty.textContent = "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!";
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

      posts.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      posts.forEach(renderPost);
    },
    (error) => {
      console.error("Feed error:", error);
      feed.textContent = "Feed লোড করা যাচ্ছে না। Database Rules পরীক্ষা করুন।";
    }
  );
}

// =========================================================
// RENDER SINGLE POST
// =========================================================

function renderPost(post) {
  const card = document.createElement("article");
  card.className = "post-card";

  const header = document.createElement("div");
  header.className = "post-header";

  const author = document.createElement("span");
  author.className = "post-author";
  author.textContent = post.author || "AYNA MEMBER";

  const menuButton = document.createElement("button");
  menuButton.className = "post-menu-button";
  menuButton.textContent = "⋮";
  menuButton.setAttribute("aria-label", "Post options");

  header.append(author, menuButton);
  card.appendChild(header);

  const content = document.createElement("p");
  content.className = "post-content";
  content.textContent = post.text || "";
  card.appendChild(content);

  // Uploaded media
  if (Array.isArray(post.media)) {
    post.media.forEach((media) => {
      if (!media.url) return;

      let element;

      if (media.type?.startsWith("image/")) {
        element = document.createElement("img");
        element.src = media.url;
        element.alt = media.name || "AYNA BOOK post image";
        element.loading = "lazy";

      } else if (media.type?.startsWith("video/")) {
        element = document.createElement("video");
        element.src = media.url;
        element.controls = true;
        element.preload = "metadata";

      } else if (media.type?.startsWith("audio/")) {
        element = document.createElement("audio");
        element.src = media.url;
        element.controls = true;
      }

      if (element) {
        element.style.display = "block";
        element.style.width = "100%";
        element.style.marginTop = "12px";
        card.appendChild(element);
      }
    });
  }

  // Three-dot menu
  const menu = document.createElement("div");
  menu.className = "post-menu hidden";

  const isOwner = currentUser && currentUser.uid === post.uid;

  if (isOwner) {
    addMenuAction(menu, "✏️ Edit Post", () => editPost(post));
    addMenuAction(menu, "🗑️ Delete Post", () => deletePost(post));
  }

  addMenuAction(menu, "🔖 Save Post", () => savePost(post));
  addMenuAction(menu, "🚩 Report Post", () => reportPost(post));

  menuButton.addEventListener("click", () => {
    menu.classList.toggle("hidden");
  });

  card.appendChild(menu);

  // Like button
  const actions = document.createElement("div");
  actions.className = "post-actions";

  const likeButton = document.createElement("button");
  likeButton.textContent = "♡ LIKE";

  likeButton.addEventListener("click", () => toggleLike(post));

  actions.appendChild(likeButton);

  const likeCount = document.createElement("span");
  likeCount.style.color = "#ffd700";
  likeCount.textContent = `${post.likesCount || 0} Likes`;

  actions.appendChild(likeCount);
  card.appendChild(actions);

  feed.appendChild(card);
}

function addMenuAction(menu, label, callback) {
  const button = document.createElement("button");
  button.textContent = label;

  button.addEventListener("click", () => {
    menu.classList.add("hidden");
    callback();
  });

  menu.appendChild(button);
}

// =========================================================
// EDIT OWN POST
// =========================================================

async function editPost(post) {
  if (!currentUser || currentUser.uid !== post.uid) {
    alert("শুধু নিজের পোস্ট Edit করতে পারবেন।");
    return;
  }

  const newText = prompt("আপনার পোস্ট সম্পাদনা করুন:", post.text || "");

  if (newText === null) return;

  try {
    await update(ref(database, `posts/${post.id}`), {
      text: newText.trim(),
      updatedAt: Date.now()
    });

    alert("পোস্ট আপডেট হয়েছে।");

  } catch (error) {
    showError(error);
  }
}

// =========================================================
// DELETE OWN POST
// =========================================================

async function deletePost(post) {
  if (!currentUser || currentUser.uid !== post.uid) {
    alert("শুধু নিজের পোস্ট Delete করতে পারবেন।");
    return;
  }

  if (!confirm("আপনি কি এই পোস্টটি Delete করতে চান?")) return;

  try {
    await remove(ref(database, `posts/${post.id}`));

    alert("পোস্ট Delete হয়েছে।");

  } catch (error) {
    showError(error);
  }
}

// =========================================================
// LIKE / UNLIKE
// =========================================================

async function toggleLike(post) {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const likeReference = ref(
    database,
    `posts/${post.id}/likes/${currentUser.uid}`
  );

  const countReference = ref(
    database,
    `posts/${post.id}/likesCount`
  );

  try {
    const result = await runTransaction(likeReference, (value) => {
      return value ? null : true;
    });

    if (result.committed) {
      await runTransaction(countReference, (count) => {
        const currentCount = Number(count) || 0;
        return Math.max(0, currentCount + (result.snapshot.val() ? 1 : -1));
      });
    }

  } catch (error) {
    showError(error);
  }
}

// =========================================================
// SAVE POST
// =========================================================

async function savePost(post) {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  try {
    await set(
      ref(database, `savedPosts/${currentUser.uid}/${post.id}`),
      {
        postId: post.id,
        savedAt: Date.now()
      }
    );

    alert("পোস্ট Saved হয়েছে।");

  } catch (error) {
    showError(error);
  }
}

// =========================================================
// REPORT POST
// =========================================================

async function reportPost(post) {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const reason = prompt(
    "পোস্টটি Report করার কারণ লিখুন:"
  );

  if (!reason || !reason.trim()) return;

  try {
    await set(
      ref(database, `reports/${post.id}/${currentUser.uid}`),
      {
        postId: post.id,
        reporterUid: currentUser.uid,
        reason: reason.trim(),
        createdAt: Date.now(),
        status: "pending"
      }
    );

    alert("আপনার Report জমা হয়েছে।");

  } catch (error) {
    showError(error);
  }
}

// =========================================================
// AYNA BOOK LIVE VIDEO NOTICE
// =========================================================

$("liveButton")?.addEventListener("click", () => {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  alert(
    "Live Video চালুর জন্য WebRTC, camera/microphone permission এবং streaming infrastructure সংযুক্ত করতে হবে।"
  );
});

// =========================================================
// INITIAL STARTUP
// =========================================================

console.log("AYNA BOOK App Engine Loaded.");
console.log("Firebase Auth, Database and Storage modules ready.");
