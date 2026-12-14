
import { auth, database, storage } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  get,
  set,
  push,
  update,
  remove,
  onValue,
  runTransaction
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

// AYNA BOOK APP ENGINE
const $ = id => document.getElementById(id);

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_PHOTOS = 5;
const MAX_MEDIA_FILES = 7;

let currentUser = null;
let authMode = "login";
let selectedFiles = [];
let stopFeed = null;

const authModal = $("authModal");
const authForm = $("authForm");
const authMessage = $("authMessage");
const authName = $("authName");
const authEmail = $("authEmail");
const authPassword = $("authPassword");
const authSubmit = $("authSubmit");

const composer = $("composer");
const postText = $("postText");
const feed = $("feed");

function message(text, error = false) {
  authMessage.textContent = text;
  authMessage.style.color = error ? "#ff9999" : "#ffd700";
}

function errorMessage(error) {
  console.error("AYNA BOOK:", error);

  const errors = {
    "auth/email-already-in-use": "এই Email দিয়ে অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "সঠিক Email Address দিন।",
    "auth/weak-password": "Password কমপক্ষে ৮ অক্ষরের দিন।",
    "auth/invalid-credential": "Email অথবা Password সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।",
    "auth/operation-not-allowed": "Firebase-এ Email/Password চালু করুন।",
    "auth/unauthorized-domain": "Firebase Authorized Domains পরীক্ষা করুন।",
    "PERMISSION_DENIED": "Firebase Database Rules অনুমতি দেয়নি।"
  };

  alert(errors[error.code] || error.message || "একটি সমস্যা হয়েছে।");
}

function accountId(uid) {
  // এটি স্থায়ী Member ID; ধারাবাহিক Account Number নয়।
  return "AYNA-" + uid.slice(0, 12).toUpperCase();
}

function openAuth(mode = "login") {
  authMode = mode;
  authModal.classList.remove("hidden");

  const registering = mode === "register";

  $("authTitle").textContent = registering
    ? "CREATE PERSONAL FREE ACCOUNT"
    : "LOGIN TO AYNA BOOK";

  authSubmit.textContent = registering ? "CREATE ACCOUNT" : "LOGIN";

  authName.classList.toggle("hidden", !registering);
  authName.required = registering;

  $("termsRow").classList.toggle("hidden", !registering);
  $("termsAccepted").required = registering;

  $("switchAuth").textContent = registering
    ? "আগে থেকেই অ্যাকাউন্ট আছে? Login করুন"
    : "নতুন অ্যাকাউন্ট তৈরি করুন";

  authForm.reset();
  message("");
}

function closeAuth() {
  authModal.classList.add("hidden");
  authForm.reset();
}

$("loginButton").addEventListener("click", () => openAuth("login"));
$("registerButton").addEventListener("click", () => openAuth("register"));
$("closeAuth").addEventListener("click", closeAuth);

$("switchAuth").addEventListener("click", () => {
  openAuth(authMode === "login" ? "register" : "login");
});

// Login and Registration
authForm.addEventListener("submit", async event => {
  event.preventDefault();

  const email = authEmail.value.trim().toLowerCase();
  const password = authPassword.value;
  const fullName = authName.value.trim();

  if (authMode === "register") {
    if (!fullName) {
      message("আপনার পূর্ণ নাম লিখুন।", true);
      return;
    }

    if (password.length < 8) {
      message("Password কমপক্ষে ৮ অক্ষরের হতে হবে।", true);
      return;
    }

    if (!$("termsAccepted").checked) {
      message("Terms ও Privacy Policy-তে সম্মতি দিন।", true);
      return;
    }
  }

  authSubmit.disabled = true;
  authSubmit.textContent = "PLEASE WAIT...";

  try {
    if (authMode === "register") {
      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      const user = result.user;

      await updateProfile(user, {
        displayName: fullName
      });

      const profile = {
        uid: user.uid,
        accountNumber: accountId(user.uid),
        fullName,
        email,
        accountType: "personal",
        plan: "free",
        status: "active",
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      await set(ref(database, `users/${user.uid}`), profile);

      try {
        await sendEmailVerification(user);
        message("অ্যাকাউন্ট তৈরি হয়েছে। Gmail-এ Verification Link পাঠানো হয়েছে।");
      } catch (verificationError) {
        console.warn("Verification email:", verificationError);
        message("অ্যাকাউন্ট তৈরি হয়েছে, তবে Verification Email পাঠানো যায়নি।");
      }

      closeAuth();

    } else {
      await signInWithEmailAndPassword(auth, email, password);
      closeAuth();
    }

  } catch (error) {
    errorMessage(error);
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = authMode === "register"
      ? "CREATE ACCOUNT"
      : "LOGIN";
  }
});

// Logout
$("logoutButton").addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    errorMessage(error);
  }
});

// Account display
function updateAccountUI(user) {
  currentUser = user || null;

  $("loginButton").classList.toggle("hidden", !!user);
  $("registerButton").classList.toggle("hidden", !!user);
  $("logoutButton").classList.toggle("hidden", !user);

  if (user) {
    $("welcomeTitle").textContent = "WELCOME BACK";
    $("accountStatus").textContent =
      user.displayName || user.email || "AYNA BOOK Member";

    $("accountNumber").textContent = accountId(user.uid);
    $("headerStatus").textContent = "ONLINE";

    if (user.photoURL) {
      $("profilePhoto").src = user.photoURL;
    }
  } else {
    $("welcomeTitle").textContent = "WELCOME TO AYNA BOOK";
    $("accountStatus").textContent =
      "Login করুন অথবা Personal Free Account তৈরি করুন।";

    $("accountNumber").textContent = "";
    $("headerStatus").textContent = "OFFLINE";

    $("profilePhoto").src =
      "https://placehold.co/200x200/000000/FFD700?text=PROFILE";
  }
}

// Firebase authentication state
onAuthStateChanged(auth, async user => {
  updateAccountUI(user);

  if (stopFeed) {
    stopFeed();
    stopFeed = null;
  }

  if (user) {
    try {
      const userRef = ref(database, `users/${user.uid}`);
      const snapshot = await get(userRef);

      if (!snapshot.exists()) {
        await set(userRef, {
          uid: user.uid,
          accountNumber: accountId(user.uid),
          fullName: user.displayName || "",
          email: user.email || "",
          accountType: "personal",
          plan: "free",
          status: "active",
          createdAt: Date.now()
        });
      }
    } catch (error) {
      console.error("Profile:", error);
    }
  }

  startFeed();
});

// Menu
$("menuButton").addEventListener("click", () => {
  $("settingsMenu").classList.toggle("hidden");
});

$("closeMenu").addEventListener("click", () => {
  $("settingsMenu").classList.add("hidden");
});

// Composer
function openComposer() {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  composer.classList.remove("hidden");
  composer.scrollIntoView({ behavior: "smooth" });
}

function closeComposer() {
  composer.classList.add("hidden");
  postText.value = "";
  selectedFiles = [];
  $("selectedMedia").replaceChildren();

  $("photoInput").value = "";
  $("audioInput").value = "";
  $("videoInput").value = "";
}

$("closeComposer").addEventListener("click", closeComposer);

// Feature navigation
function handleFeature(feature) {
  switch (feature) {
    case "home":
      window.scrollTo({ top: 0, behavior: "smooth" });
      break;

    case "post":
      openComposer();
      break;

    case "settings":
      $("settingsMenu").classList.toggle("hidden");
      break;

    case "audio":
      if (currentUser) $("audioInput").click();
      else openAuth("login");
      break;

    case "video":
      if (currentUser) $("videoInput").click();
      else openAuth("login");
      break;

    case "messenger":
      window.location.href = "./messenger.html";
      break;

    case "profile":
      window.location.href = "./profile.html";
      break;

    case "live":
      alert("Live Video চালুর জন্য WebRTC ও Streaming Server প্রয়োজন।");
      break;

    default:
      alert(feature.toUpperCase() +
        " পেজ এখনো তৈরি হয়নি। পরবর্তী উন্নয়ন ধাপে যুক্ত হবে।");
  }
}

document.querySelectorAll("[data-feature]").forEach(button => {
  button.addEventListener("click", () => {
    handleFeature(button.dataset.feature);
  });
});

// Media selection
function addFiles(fileList, type) {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const files = Array.from(fileList || []);

  for (const file of files) {
    if (!file.type.startsWith(type)) {
      alert("সঠিক Media File নির্বাচন করুন।");
      continue;
    }

    if (file.size > MAX_FILE_SIZE) {
      alert("একটি ফাইল সর্বোচ্চ ৫০ MB হতে পারবে।");
      continue;
    }

    if (selectedFiles.length >= MAX_MEDIA_FILES) {
      alert("একটি পোস্টে সর্বোচ্চ ৭টি Media File যোগ করা যাবে।");
      break;
    }

    if (
      type === "image/" &&
      selectedFiles.filter(f => f.type.startsWith("image/")).length >= MAX_PHOTOS
    ) {
      alert("সর্বোচ্চ ৫টি ছবি যোগ করা যাবে।");
      break;
    }

    if (type !== "image/") {
      selectedFiles = selectedFiles.filter(f => !f.type.startsWith(type));
    }

    selectedFiles.push(file);
  }

  renderSelectedFiles();
}

$("photoInput").addEventListener("change", e => {
  addFiles(e.target.files, "image/");
});

$("audioInput").addEventListener("change", e => {
  addFiles(e.target.files, "audio/");
});

$("videoInput").addEventListener("change", e => {
  addFiles(e.target.files, "video/");
});

function renderSelectedFiles() {
  const container = $("selectedMedia");
  container.replaceChildren();

  selectedFiles.forEach(file => {
    const item = document.createElement("p");
    item.textContent = "📎 " + file.name;
    container.appendChild(item);
  });
}

// Upload media
async function uploadMedia(file, postId, index) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `posts/${currentUser.uid}/${postId}/${index}_${safeName}`;

  const fileRef = storageRef(storage, path);
  const result = await uploadBytes(fileRef, file, {
    contentType: file.type
  });

  const url = await getDownloadURL(result.ref);

  return {
    name: file.name,
    type: file.type,
    size: file.size,
    url,
    storagePath: path
  };
}

// Publish post
$("publishButton").addEventListener("click", async () => {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const text = postText.value.trim();

  if (!text && selectedFiles.length === 0) {
    alert("পোস্টে লেখা অথবা Media যোগ করুন।");
    return;
  }

  const button = $("publishButton");
  button.disabled = true;
  button.textContent = "UPLOADING...";

  try {
    const postRef = push(ref(database, "posts"));
    const postId = postRef.key;
    const media = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      media.push(await uploadMedia(selectedFiles[i], postId, i));
    }

    await set(postRef, {
      postId,
      uid: currentUser.uid,
      author: currentUser.displayName || currentUser.email,
      text,
      media,
      likesCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    alert("আপনার পোস্ট প্রকাশিত হয়েছে।");
    closeComposer();

  } catch (error) {
    errorMessage(error);
  } finally {
    button.disabled = false;
    button.textContent = "PUBLISH";
  }
});

// Realtime Feed
function startFeed() {
  const postsRef = ref(database, "posts");

  stopFeed = onValue(postsRef, snapshot => {
    feed.replaceChildren();

    if (!snapshot.exists()) {
      const empty = document.createElement("p");
      empty.className = "empty-feed";
      empty.textContent = "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!";
      feed.appendChild(empty);
      return;
    }

    const posts = [];

    snapshot.forEach(child => {
      posts.push({ id: child.key, ...child.val() });
    });

    posts.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    posts.forEach(renderPost);

  }, error => {
    console.error("Feed:", error);
    feed.textContent = "Feed লোড করা যাচ্ছে না। Database Rules পরীক্ষা করুন।";
  });
}

// Render post
function renderPost(post) {
  const card = document.createElement("article");
  card.className = "post-card";

  const header = document.createElement("div");
  header.className = "post-header";

  const author = document.createElement("span");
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

  (post.media || []).forEach(media => {
    if (!media.url) return;

    let element = null;

    if (media.type?.startsWith("image/")) {
      element = document.createElement("img");
      element.alt = media.name || "Post image";
      element.loading = "lazy";
    } else if (media.type?.startsWith("video/")) {
      element = document.createElement("video");
      element.controls = true;
      element.preload = "metadata";
    } else if (media.type?.startsWith("audio/")) {
      element = document.createElement("audio");
      element.controls = true;
    }

    if (element) {
      element.src = media.url;
      card.appendChild(element);
    }
  });

  const menu = document.createElement("div");
  menu.className = "post-menu hidden";

  if (currentUser?.uid === post.uid) {
    addMenuButton(menu, "✏️ EDIT POST", () => editPost(post));
    addMenuButton(menu, "🗑 DELETE POST", () => deletePost(post));
  }

  addMenuButton(menu, "🔖 SAVE POST", () => savePost(post));
  addMenuButton(menu, "🚩 REPORT POST", () => reportPost(post));

  menuButton.addEventListener("click", () => {
    menu.classList.toggle("hidden");
  });

  card.appendChild(menu);

  const actions = document.createElement("div");
  actions.className = "post-actions";

  const like = document.createElement("button");
  like.textContent = "♡ LIKE";
  like.addEventListener("click", () => toggleLike(post));

  const count = document.createElement("span");
  count.style.color = "#ffd700";
  count.textContent = `${post.likesCount || 0} Likes`;

  actions.append(like, count);
  card.appendChild(actions);
  feed.appendChild(card);
}

function addMenuButton(menu, label, callback) {
  const button = document.createElement("button");
  button.textContent = label;

  button.addEventListener("click", () => {
    menu.classList.add("hidden");
    callback();
  });

  menu.appendChild(button);
}

// Edit own post
async function editPost(post) {
  if (!currentUser || currentUser.uid !== post.uid) return;

  const newText = prompt("পোস্ট সম্পাদনা করুন:", post.text || "");
  if (newText === null) return;

  try {
    await update(ref(database, `posts/${post.id}`), {
      text: newText.trim(),
      updatedAt: Date.now()
    });
  } catch (error) {
    errorMessage(error);
  }
}

// Delete own post
async function deletePost(post) {
  if (!currentUser || currentUser.uid !== post.uid) return;
  if (!confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) return;

  try {
    await remove(ref(database, `posts/${post.id}`));

    // Storage files should also be deleted by a trusted backend cleanup task.
    alert("পোস্ট মুছে ফেলা হয়েছে।");
  } catch (error) {
    errorMessage(error);
  }
}

// Like / Unlike
async function toggleLike(post) {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const likeRef = ref(
    database,
    `posts/${post.id}/likes/${currentUser.uid}`
  );

  const countRef = ref(database, `posts/${post.id}/likesCount`);

  try {
    const result = await runTransaction(likeRef, value =>
      value ? null : true
    );

    if (result.committed) {
      await runTransaction(countRef, count => {
        const delta = result.snapshot.val() ? 1 : -1;
        return Math.max(0, (Number(count) || 0) + delta);
      });
    }
  } catch (error) {
    errorMessage(error);
  }
}

// Save post
async function savePost(post) {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  try {
    await set(
      ref(database, `savedPosts/${currentUser.uid}/${post.id}`),
      { postId: post.id, savedAt: Date.now() }
    );

    alert("পোস্ট Saved হয়েছে।");
  } catch (error) {
    errorMessage(error);
  }
}

// Report post
async function reportPost(post) {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const reason = prompt("Report করার কারণ লিখুন:");
  if (!reason?.trim()) return;

  try {
    const reportRef = push(ref(database, "reports"));

    await set(reportRef, {
      postId: post.id,
      reporterUid: currentUser.uid,
      reason: reason.trim(),
      status: "pending",
      createdAt: Date.now()
    });

    alert("আপনার Report জমা হয়েছে।");
  } catch (error) {
    errorMessage(error);
  }
}

// Live Video notice
$("liveButton").addEventListener("click", () => {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  alert("Live Video চালুর জন্য WebRTC, Camera/Microphone Permission ও Streaming Infrastructure প্রয়োজন।");
});