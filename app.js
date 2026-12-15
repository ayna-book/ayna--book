
/* =====================================================
   AYNA BOOK — MAIN APPLICATION ENGINE
   Version: 2.1
   Firebase SDK: 13.5.0
===================================================== */

import {
  auth,
  database,
  storage,
  authReady,
  authPersistenceReady
} from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  push,
  set,
  get,
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

import { registerAccount } from "./register.js";
import { loginAccount } from "./login.js";
import { startStarlinkMonitor } from "./starlink.js";

/* =====================================================
   DOM HELPERS
===================================================== */

const $ = (id) => document.getElementById(id);

const ui = {
  headerStatus: $("headerStatus"),
  clock: $("aynaClock"),

  welcomeTitle: $("welcomeTitle"),
  profileName: $("profileName"),
  profilePhoto: $("profilePhoto"),
  accountNumber: $("accountNumber"),
  accountStatus: $("accountStatus"),

  loginButton: $("loginButton"),
  registerButton: $("registerButton"),
  logoutButton: $("logoutButton"),

  authModal: $("authModal"),
  authForm: $("authForm"),
  authTitle: $("authTitle"),
  authName: $("authName"),
  nameField: $("nameField"),
  authEmail: $("authEmail"),
  authPassword: $("authPassword"),
  termsAccepted: $("termsAccepted"),
  termsRow: $("termsRow"),
  authSubmit: $("authSubmit"),
  switchAuth: $("switchAuth"),
  closeAuth: $("closeAuth"),
  authMessage: $("authMessage"),

  menuButton: $("menuButton"),
  settingsMenu: $("settingsMenu"),
  closeMenu: $("closeMenu"),

  composer: $("composer"),
  closeComposer: $("closeComposer"),
  postText: $("postText"),
  photoInput: $("photoInput"),
  audioInput: $("audioInput"),
  videoInput: $("videoInput"),
  selectedMedia: $("selectedMedia"),
  publishButton: $("publishButton"),

  liveButton: $("liveButton"),
  feed: $("feed")
};

const DEFAULT_PROFILE = "./assets/default-profile.svg";

/* Required HTML elements.
   liveButton is optional. */

const requiredElements = [
  "headerStatus",
  "aynaClock",
  "welcomeTitle",
  "profileName",
  "profilePhoto",
  "accountNumber",
  "accountStatus",
  "loginButton",
  "registerButton",
  "logoutButton",
  "authModal",
  "authForm",
  "authTitle",
  "authName",
  "nameField",
  "authEmail",
  "authPassword",
  "termsAccepted",
  "termsRow",
  "authSubmit",
  "switchAuth",
  "closeAuth",
  "authMessage",
  "menuButton",
  "settingsMenu",
  "closeMenu",
  "composer",
  "closeComposer",
  "postText",
  "photoInput",
  "audioInput",
  "videoInput",
  "selectedMedia",
  "publishButton",
  "feed"
];

const missingElements = requiredElements.filter((id) => !$(id));

if (missingElements.length) {
  console.error(
    "AYNA BOOK missing HTML elements:",
    missingElements
  );

  throw new Error(
    "Missing HTML elements: " + missingElements.join(", ")
  );
}

/* Initial visibility fixes */
ui.authModal.classList.add("hidden");
ui.composer.hidden = true;
ui.settingsMenu.classList.add("hidden");

ui.authModal.setAttribute("aria-hidden", "true");
ui.settingsMenu.setAttribute("aria-hidden", "true");
ui.menuButton.setAttribute("aria-expanded", "false");

let currentUser = null;
let currentProfile = null;
let authMode = "login";
let selectedFiles = [];
let feedUnsubscribe = null;
let stopNetworkMonitor = null;

/* =====================================================
   MESSAGE HELPERS
===================================================== */

function showMessage(message = "", isError = false) {
  ui.authMessage.textContent = message;

  ui.authMessage.style.color = isError
    ? "#FF5555"
    : "#FFD700";
}

function setButtonBusy(
  button,
  busy,
  busyText = "Please wait..."
) {
  if (!button) return;

  if (busy) {
    if (!button.dataset.oldText) {
      button.dataset.oldText = button.textContent;
    }

    button.textContent = busyText;
    button.disabled = true;

  } else {
    button.textContent =
      button.dataset.oldText || button.textContent;

    button.disabled = false;
    delete button.dataset.oldText;
  }
}

/* =====================================================
   BANGLADESH CLOCK
===================================================== */

function updateClock() {
  ui.clock.textContent = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(new Date());
}

updateClock();
setInterval(updateClock, 1000);

/* =====================================================
   INTERNET STATUS MONITOR
===================================================== */

function startNetwork() {
  if (stopNetworkMonitor) return;

  try {
    stopNetworkMonitor = startStarlinkMonitor({
      elementId: "headerStatus"
    });
  } catch (error) {
    console.warn("Network monitor unavailable:", error);
    ui.headerStatus.textContent = navigator.onLine
      ? "INTERNET AVAILABLE"
      : "OFFLINE";
  }
}

window.addEventListener("online", () => {
  if (!stopNetworkMonitor) {
    ui.headerStatus.textContent = "INTERNET AVAILABLE";
  }
});

window.addEventListener("offline", () => {
  ui.headerStatus.textContent = "OFFLINE";
});

/* =====================================================
   AUTH MODAL
===================================================== */

function setAuthMode(mode) {
  authMode = mode === "register" ? "register" : "login";

  const registering = authMode === "register";

  ui.authTitle.textContent = registering
    ? "Create AYNA BOOK Account"
    : "Login to AYNA BOOK";

  ui.authSubmit.textContent = registering
    ? "CREATE ACCOUNT"
    : "LOGIN";

  ui.switchAuth.textContent = registering
    ? "Already have an account? Login"
    : "Create a new account";

  ui.nameField.classList.toggle("hidden", !registering);
  ui.termsRow.classList.toggle("hidden", !registering);

  ui.authName.required = registering;
  ui.termsAccepted.required = registering;

  ui.authPassword.autocomplete = registering
    ? "new-password"
    : "current-password";

  showMessage("");
}

function openAuth(mode = "login") {
  setAuthMode(mode);

  ui.authModal.classList.remove("hidden");
  ui.authModal.setAttribute("aria-hidden", "false");

  ui.authEmail.focus();
}

function closeAuth() {
  ui.authModal.classList.add("hidden");
  ui.authModal.setAttribute("aria-hidden", "true");

  ui.authForm.reset();
  showMessage("");
}

ui.loginButton.addEventListener("click", () => {
  openAuth("login");
});

ui.registerButton.addEventListener("click", () => {
  openAuth("register");
});

ui.closeAuth.addEventListener("click", closeAuth);

ui.switchAuth.addEventListener("click", () => {
  setAuthMode(
    authMode === "login" ? "register" : "login"
  );
});

ui.authModal.addEventListener("click", (event) => {
  if (event.target === ui.authModal) {
    closeAuth();
  }
});

/* =====================================================
   AUTH FORM SUBMISSION
===================================================== */

ui.authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!ui.authForm.reportValidity()) return;

  setButtonBusy(
    ui.authSubmit,
    true,
    authMode === "register"
      ? "Creating account..."
      : "Logging in..."
  );

  try {
    await authReady;
    await authPersistenceReady;

    if (authMode === "register") {
      const result = await registerAccount({
        fullName: ui.authName.value,
        email: ui.authEmail.value,
        password: ui.authPassword.value,
        termsAccepted: ui.termsAccepted.checked
      });

      ui.authForm.reset();

      if (result.verificationSent) {
        showMessage(
          `অ্যাকাউন্ট তৈরি হয়েছে। আপনার AYNA ID: ${result.aynaId}। ইমেইল যাচাই করুন।`
        );
      } else {
        showMessage(
          `অ্যাকাউন্ট তৈরি হয়েছে। AYNA ID: ${result.aynaId}। যাচাইয়ের মেইল পাঠানো যায়নি। পরে আবার চেষ্টা করুন।`
        );
      }

    } else {
      await loginAccount({
        email: ui.authEmail.value,
        password: ui.authPassword.value
      });

      closeAuth();
    }

  } catch (error) {
    console.error("AYNA authentication error:", error);

    showMessage(
      error.message || "Authentication failed.",
      true
    );

  } finally {
    setButtonBusy(ui.authSubmit, false);
  }
});

/* =====================================================
   LOGOUT
===================================================== */

ui.logoutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
    closeAuth();

  } catch (error) {
    console.error("AYNA logout error:", error);

    alert(error.message || "লগআউট করা যায়নি।");
  }
});

/* =====================================================
   PROFILE DISPLAY
===================================================== */

function showGuestProfile() {
  currentProfile = null;

  ui.welcomeTitle.textContent = "Welcome to AYNA BOOK";
  ui.profileName.textContent = "Guest User";

  ui.accountNumber.textContent =
    "AYNA ID: Not assigned";

  ui.accountStatus.textContent =
    "Account: Guest";

  ui.profilePhoto.src = DEFAULT_PROFILE;

  ui.loginButton.hidden = false;
  ui.registerButton.hidden = false;
  ui.logoutButton.hidden = true;
}

function showUserProfile(user, profile) {
  currentProfile = profile || {};

  const name =
    profile?.fullName ||
    user.displayName ||
    user.email ||
    "AYNA Member";

  ui.welcomeTitle.textContent = `Welcome, ${name}`;
  ui.profileName.textContent = name;

  ui.accountNumber.textContent =
    `AYNA ID: ${profile?.aynaId || "Not assigned"}`;

  ui.accountStatus.textContent =
    `Account: ${profile?.status || "active"} · Plan: ${profile?.plan || "free"}`;

  ui.profilePhoto.src =
    user.photoURL ||
    profile?.photoURL ||
    DEFAULT_PROFILE;

  ui.loginButton.hidden = true;
  ui.registerButton.hidden = true;
  ui.logoutButton.hidden = false;
}

ui.profilePhoto.addEventListener("error", () => {
  ui.profilePhoto.src = DEFAULT_PROFILE;
});

/* =====================================================
   FEED MANAGEMENT
===================================================== */

function clearFeed() {
  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }

  ui.feed.replaceChildren();
}

function makePostElement(post) {
  const article = document.createElement("article");
  article.className = "post-card";

  const heading = document.createElement("h3");
  heading.textContent = post.authorName || "AYNA Member";
  article.appendChild(heading);

  const paragraph = document.createElement("p");
  paragraph.textContent = post.text || "";
  article.appendChild(paragraph);

  if (post.media && typeof post.media === "object") {
    Object.values(post.media).forEach((media) => {
      if (!media?.url) return;

      let element = null;

      if (media.type === "image") {
        element = document.createElement("img");
        element.alt = media.name || "Post image";
        element.loading = "lazy";

      } else if (media.type === "video") {
        element = document.createElement("video");
        element.controls = true;
        element.preload = "metadata";
        element.playsInline = true;

      } else if (media.type === "audio") {
        element = document.createElement("audio");
        element.controls = true;
        element.preload = "metadata";
      }

      if (element) {
        element.src = media.url;
        article.appendChild(element);
      }
    });
  }

  const date = document.createElement("small");

  date.textContent =
    typeof post.createdAt === "number"
      ? new Date(post.createdAt).toLocaleString()
      : "Recently published";

  article.appendChild(date);

  return article;
}

function startFeed() {
  clearFeed();

  const postsQuery = query(
    ref(database, "posts"),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  feedUnsubscribe = onValue(
    postsQuery,
    (snapshot) => {
      ui.feed.replaceChildren();

      if (!snapshot.exists()) {
        const empty = document.createElement("p");
        empty.className = "empty-feed";
        empty.textContent =
          "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই প্রকাশ করুন।";

        ui.feed.appendChild(empty);
        return;
      }

      const posts = [];

      snapshot.forEach((child) => {
        posts.push(child.val());
      });

      posts.reverse().forEach((post) => {
        ui.feed.appendChild(makePostElement(post));
      });
    },
    (error) => {
      console.error("AYNA feed error:", error);
      ui.feed.textContent =
        "ফিড লোড করা যায়নি। Database Rules পরীক্ষা করুন।";
    }
  );
}

/* =====================================================
   AUTH STATE
===================================================== */

onAuthStateChanged(auth, async (user) => {
  currentUser = user;

  if (!user) {
    showGuestProfile();
    clearFeed();

    ui.feed.textContent =
      "ফিড দেখতে লগইন করুন।";

    return;
  }

  try {
    const snapshot = await get(
      ref(database, `users/${user.uid}`)
    );

    const profile = snapshot.exists()
      ? snapshot.val()
      : null;

    showUserProfile(user, profile);
    startFeed();

  } catch (error) {
    console.error("AYNA profile loading error:", error);

    showUserProfile(user, null);

    ui.accountStatus.textContent =
      "Account: Profile could not load";

    clearFeed();
    ui.feed.textContent =
      "প্রোফাইল লোড করা যায়নি। Database Rules পরীক্ষা করুন।";
  }
});

/* =====================================================
   MEDIA SELECTION
   Maximum: 1 image + 1 audio + 1 video
===================================================== */

function setSelectedFile(file, type) {
  if (!file) return;

  const maxSizes = {
    image: 10 * 1024 * 1024,
    audio: 20 * 1024 * 1024,
    video: 100 * 1024 * 1024
  };

  if (!file.type.startsWith(`${type}/`)) {
    alert(`সঠিক ${type} ফাইল নির্বাচন করুন।`);
    return;
  }

  if (
    file.size <= 0 ||
    file.size > maxSizes[type]
  ) {
    alert(
      `${type} ফাইলের সর্বোচ্চ অনুমোদিত সাইজ ${
        maxSizes[type] / (1024 * 1024)
      } MB।`
    );
    return;
  }

  selectedFiles = selectedFiles.filter(
    (item) => item.type !== type
  );

  selectedFiles.push({ file, type });

  ui.selectedMedia.textContent =
    selectedFiles
      .map((item) => item.file.name)
      .join(" • ");
}

ui.photoInput.addEventListener("change", () => {
  setSelectedFile(ui.photoInput.files[0], "image");
});

ui.audioInput.addEventListener("change", () => {
  setSelectedFile(ui.audioInput.files[0], "audio");
});

ui.videoInput.addEventListener("change", () => {
  setSelectedFile(ui.videoInput.files[0], "video");
});

/* =====================================================
   UPLOAD POST MEDIA
===================================================== */

async function uploadPostMedia(
  uid,
  postId,
  uploadedPaths
) {
  const media = {};

  for (let index = 0; index < selectedFiles.length; index++) {
    const item = selectedFiles[index];
    const file = item.file;

    const safeName = file.name.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );

    const path =
      `posts/${uid}/${postId}/${Date.now()}_${index}_${safeName}`;

    const fileRef = storageRef(storage, path);

    await uploadBytes(fileRef, file, {
      contentType: file.type
    });

    uploadedPaths.push(path);

    const url = await getDownloadURL(fileRef);

    media[String(index)] = {
      type: item.type,
      name: safeName,
      contentType: file.type,
      size: file.size,
      path,
      url
    };
  }

  return media;
}

/* =====================================================
   PUBLISH POST
===================================================== */

async function publishPost() {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  const text = ui.postText.value.trim();

  if (!text && selectedFiles.length === 0) {
    alert("পোস্ট লিখুন অথবা ছবি/অডিও/ভিডিও নির্বাচন করুন।");
    return;
  }

  setButtonBusy(
    ui.publishButton,
    true,
    "প্রকাশ করা হচ্ছে..."
  );

  const uploadedPaths = [];

  try {
    const profileSnapshot = await get(
      ref(database, `users/${currentUser.uid}`)
    );

    const profile = profileSnapshot.exists()
      ? profileSnapshot.val()
      : {};

    const postRef = push(ref(database, "posts"));

    const media = await uploadPostMedia(
      currentUser.uid,
      postRef.key,
      uploadedPaths
    );

    const post = {
      postId: postRef.key,
      uid: currentUser.uid,
      authorName:
        profile.fullName ||
        currentUser.displayName ||
        "AYNA Member",
      text,
      status: "published",
      createdAt: serverTimestamp()
    };

    if (Object.keys(media).length > 0) {
      post.media = media;
    }

    await set(postRef, post);

    ui.postText.value = "";
    selectedFiles = [];

    ui.selectedMedia.textContent =
      "No media selected";

    ui.photoInput.value = "";
    ui.audioInput.value = "";
    ui.videoInput.value = "";

    ui.composer.hidden = true;

    alert("আপনার পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    console.error("AYNA publish error:", error);

    const cleanup = uploadedPaths.map((path) =>
      deleteObject(storageRef(storage, path))
    );

    await Promise.allSettled(cleanup);

    alert(
      error.message ||
      "পোস্ট প্রকাশ করা যায়নি। Firebase Rules পরীক্ষা করুন।"
    );

  } finally {
    setButtonBusy(ui.publishButton, false);
  }
}

ui.publishButton.addEventListener("click", publishPost);

/* =====================================================
   POST COMPOSER
===================================================== */

function openComposer(type = "") {
  if (!currentUser) {
    openAuth("login");
    return;
  }

  ui.composer.hidden = false;

  if (type === "image") ui.photoInput.click();
  if (type === "audio") ui.audioInput.click();
  if (type === "video") ui.videoInput.click();

  ui.composer.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

ui.closeComposer.addEventListener("click", () => {
  ui.composer.hidden = true;
});

/* =====================================================
   FEATURE ROUTING
===================================================== */

const featureMessages = {
  friends: "Friends ফিচারের জন্য আলাদা Database workflow প্রয়োজন।",
  messenger: "Messenger চালুর জন্য realtime messaging workflow প্রয়োজন।",
  stories: "Stories ফিচার এখনো সংযুক্ত করা হয়নি।",
  groups: "Groups ফিচারের জন্য group database তৈরি করতে হবে।",
  education: "Education বিভাগ প্রস্তুত করা হচ্ছে।",
  news: "World News-এর জন্য নির্ভরযোগ্য news API প্রয়োজন।",
  ai: "AYNA AI চালাতে secure AI backend প্রয়োজন।",
  settings: "Account settings প্রস্তুত করা হচ্ছে।"
};

function handleFeature(feature) {
  switch (feature) {
    case "home":
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
      break;

    case "profile":
      document.querySelector(".profile-section")
        ?.scrollIntoView({ behavior: "smooth" });
      break;

    case "post":
      openComposer();
      break;

    case "audio":
      openComposer("audio");
      break;

    case "video":
      openComposer("video");
      break;

    case "live":
      alert(
        "Live Video চালাতে LiveKit বা সমমানের সার্ভার এবং secure token API প্রয়োজন।"
      );
      break;

    default:
      alert(
        featureMessages[feature] ||
        "এই ফিচারটি এখনো প্রস্তুত নয়।"
      );
  }
}

document.querySelectorAll("[data-feature]").forEach((button) => {
  button.addEventListener("click", () => {
    handleFeature(button.dataset.feature);

    if (ui.settingsMenu.contains(button)) {
      closeMenu();
    }
  });
});

/* =====================================================
   SETTINGS MENU
===================================================== */

function openMenu() {
  ui.settingsMenu.classList.remove("hidden");
  ui.settingsMenu.setAttribute("aria-hidden", "false");
  ui.menuButton.setAttribute("aria-expanded", "true");
}

function closeMenu() {
  ui.settingsMenu.classList.add("hidden");
  ui.settingsMenu.setAttribute("aria-hidden", "true");
  ui.menuButton.setAttribute("aria-expanded", "false");
}

ui.menuButton.addEventListener("click", () => {
  const isOpen =
    !ui.settingsMenu.classList.contains("hidden");

  if (isOpen) {
    closeMenu();
  } else {
    openMenu();
  }
});

ui.closeMenu.addEventListener("click", closeMenu);

if (ui.liveButton) {
  ui.liveButton.addEventListener("click", () => {
    handleFeature("live");
  });
}

/* =====================================================
   SERVICE WORKER REGISTRATION
===================================================== */

if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration =
        await navigator.serviceWorker.register("./sw.js");

      console.info(
        "AYNA Service Worker registered:",
        registration.scope
      );

    } catch (error) {
      console.warn(
        "AYNA Service Worker registration failed:",
        error
      );
    }
  });
}

/* =====================================================
   INITIALIZE
===================================================== */

async function initializeApp() {
  try {
    await authReady;
    await authPersistenceReady;

    startNetwork();
    setAuthMode("login");

    console.info(
      "AYNA BOOK application initialized successfully."
    );

  } catch (error) {
    console.error(
      "AYNA BOOK initialization failed:",
      error
    );

    ui.headerStatus.textContent =
      "INITIALIZATION ERROR";
  }
}

initializeApp();
