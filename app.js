
/* =====================================================
   AYNA BOOK — MAIN APPLICATION ENGINE
   Version: 3.0
   Firebase SDK: 13.5.0
   Platform: GitHub Pages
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
   1. DOM REFERENCES
===================================================== */

const $ = (id) => document.getElementById(id);

const ui = {
  headerStatus: $("headerStatus"),
  networkStatus: $("networkStatus"),
  clock: $("aynaClock"),

  welcomeTitle: $("welcomeTitle"),
  profileName: $("profileName"),
  profilePhoto: $("profilePhoto"),
  accountQR: $("accountQR"),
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

  feed: $("feed")
};

const DEFAULT_PROFILE = "./assets/default-profile.svg";

/* =====================================================
   2. REQUIRED ELEMENT CHECK
===================================================== */

const requiredElements = [
  "headerStatus",
  "networkStatus",
  "aynaClock",
  "welcomeTitle",
  "profileName",
  "profilePhoto",
  "accountQR",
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

const missingElements = requiredElements.filter(
  (id) => !$(id)
);

if (missingElements.length > 0) {
  console.error(
    "AYNA BOOK missing HTML elements:",
    missingElements
  );

  throw new Error(
    "Missing HTML elements: " +
    missingElements.join(", ")
  );
}

/* =====================================================
   3. INITIAL STATE
===================================================== */

ui.authModal.classList.add("hidden");
ui.settingsMenu.classList.add("hidden");
ui.composer.hidden = true;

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
   4. MESSAGE HELPERS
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
   5. BANGLADESH CLOCK
===================================================== */

function updateClock() {
  ui.clock.textContent = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    }
  ).format(new Date());
}

updateClock();
setInterval(updateClock, 1000);

/* =====================================================
   6. NETWORK MONITOR
===================================================== */

function startNetwork() {
  if (stopNetworkMonitor) return;

  try {
    stopNetworkMonitor = startStarlinkMonitor({
      elementId: "headerStatus"
    });
  } catch (error) {
    console.warn(
      "AYNA network monitor error:",
      error
    );

    ui.headerStatus.textContent = navigator.onLine
      ? "INTERNET AVAILABLE"
      : "OFFLINE";

    ui.networkStatus.textContent =
      ui.headerStatus.textContent;
  }
}

/* =====================================================
   7. AUTH MODAL
===================================================== */

function setAuthMode(mode) {
  authMode = mode === "register"
    ? "register"
    : "login";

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

  /*
    Both the hidden attribute and CSS class
    must be updated. Otherwise the fields
    remain hidden during registration.
  */

  ui.nameField.hidden = !registering;
  ui.termsRow.hidden = !registering;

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

  setTimeout(() => ui.authEmail.focus(), 50);
}

function closeAuth() {
  ui.authModal.classList.add("hidden");
  ui.authModal.setAttribute("aria-hidden", "true");

  ui.authForm.reset();

  ui.nameField.hidden = authMode !== "register";
  ui.termsRow.hidden = authMode !== "register";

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
    authMode === "login"
      ? "register"
      : "login"
  );
});

ui.authModal.addEventListener("click", (event) => {
  if (event.target === ui.authModal) {
    closeAuth();
  }
});

document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    !ui.authModal.classList.contains("hidden")
  ) {
    closeAuth();
  }

  if (
    event.key === "Escape" &&
    !ui.settingsMenu.classList.contains("hidden")
  ) {
    closeMenu();
  }
});

/* =====================================================
   8. LOGIN / REGISTRATION
===================================================== */

ui.authForm.addEventListener(
  "submit",
  async (event) => {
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

        /*
          Registration sends a verification email.
          Sign out so an unverified account cannot
          enter the normal authenticated app session.
        */

        await signOut(auth);

        ui.authForm.reset();

        setAuthMode("login");

        showMessage(
          result.verificationSent
            ? `অ্যাকাউন্ট তৈরি হয়েছে। আপনার AYNA ID: ${result.aynaId}। ইমেইলে পাঠানো যাচাই লিংকে ক্লিক করে লগইন করুন।`
            : `অ্যাকাউন্ট তৈরি হয়েছে। AYNA ID: ${result.aynaId}। যাচাইয়ের ইমেইল পাঠানো যায়নি। পরে আবার চেষ্টা করুন।`,
          !result.verificationSent
        );

      } else {
        await loginAccount({
          email: ui.authEmail.value,
          password: ui.authPassword.value
        });

        closeAuth();
      }

    } catch (error) {
      console.error(
        "AYNA authentication error:",
        error
      );

      showMessage(
        error.message || "Authentication failed.",
        true
      );

    } finally {
      setButtonBusy(ui.authSubmit, false);
    }
  }
);

/* =====================================================
   9. LOGOUT
===================================================== */

ui.logoutButton.addEventListener(
  "click",
  async () => {
    try {
      await signOut(auth);
      closeAuth();

    } catch (error) {
      console.error(
        "AYNA logout error:",
        error
      );

      alert(
        error.message || "লগআউট করা যায়নি।"
      );
    }
  }
);

/* =====================================================
   10. PROFILE DISPLAY
===================================================== */

function showGuestProfile() {
  currentProfile = null;

  ui.welcomeTitle.textContent =
    "Welcome to AYNA BOOK";

  ui.profileName.textContent = "Guest User";

  ui.accountNumber.textContent =
    "AYNA ID: Not assigned";

  ui.accountStatus.textContent =
    "Account: Guest";

  ui.profilePhoto.src = DEFAULT_PROFILE;

  ui.loginButton.hidden = false;
  ui.registerButton.hidden = false;
  ui.logoutButton.hidden = true;

  ui.accountQR.textContent = "QR CODE — LOGIN REQUIRED";
}

function showUserProfile(user, profile) {
  currentProfile = profile || {};

  const name =
    profile?.fullName ||
    user.displayName ||
    user.email ||
    "AYNA Member";

  ui.welcomeTitle.textContent =
    `Welcome, ${name}`;

  ui.profileName.textContent = name;

  ui.accountNumber.textContent =
    `AYNA ID: ${profile?.aynaId || "Not assigned"}`;

  ui.accountStatus.textContent =
    `Account: ${profile?.status || "active"} · Plan: ${profile?.plan || "free"}`;

  ui.profilePhoto.src =
    user.photoURL ||
    profile?.photoURL ||
    DEFAULT_PROFILE;

  ui.accountQR.textContent =
    profile?.aynaId
      ? `AYNA ACCOUNT · ${profile.aynaId}`
      : "QR CODE";

  ui.loginButton.hidden = true;
  ui.registerButton.hidden = true;
  ui.logoutButton.hidden = false;
}

ui.profilePhoto.addEventListener("error", () => {
  ui.profilePhoto.src = DEFAULT_PROFILE;
});

/* =====================================================
   11. FEED CLEANUP
===================================================== */

function clearFeed() {
  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }

  ui.feed.replaceChildren();
}

/* =====================================================
   12. CREATE POST ELEMENT
===================================================== */

function makePostElement(post) {
  const article = document.createElement("article");
  article.className = "post-card";

  const heading = document.createElement("h3");
  heading.textContent =
    post.authorName || "AYNA Member";

  article.appendChild(heading);

  const paragraph = document.createElement("p");
  paragraph.textContent = post.text || "";

  if (post.text) {
    article.appendChild(paragraph);
  }

  if (
    post.media &&
    typeof post.media === "object"
  ) {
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

/* =====================================================
   13. LOAD REALTIME FEED
===================================================== */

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
        const post = child.val();

        if (post && post.status === "published") {
          posts.push(post);
        }
      });

      posts.reverse().forEach((post) => {
        ui.feed.appendChild(
          makePostElement(post)
        );
      });

      if (posts.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-feed";
        empty.textContent = "এখনো কোনো প্রকাশিত পোস্ট নেই।";
        ui.feed.appendChild(empty);
      }
    },

    (error) => {
      console.error(
        "AYNA feed error:",
        error.code,
        error.message
      );

      ui.feed.replaceChildren();

      const errorMessage = document.createElement("p");
      errorMessage.className = "empty-feed";

      errorMessage.textContent =
        `Feed Error: ${error.code || error.message}`;

      ui.feed.appendChild(errorMessage);
    }
  );
}

/* =====================================================
   14. AUTH STATE LISTENER
===================================================== */

onAuthStateChanged(
  auth,
  async (user) => {
    currentUser = user;

    if (!user) {
      showGuestProfile();
      clearFeed();

      ui.feed.textContent =
        "ফিড দেখতে লগইন করুন।";

      return;
    }

    /*
      Do not allow an unverified account
      to use the authenticated app session.
    */

    if (!user.emailVerified) {
      try {
        await signOut(auth);
      } catch (error) {
        console.error(
          "Unverified account sign-out failed:",
          error
        );
      }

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
      console.error(
        "AYNA profile loading error:",
        error.code,
        error.message
      );

      showUserProfile(user, null);

      ui.accountStatus.textContent =
        "Account: Profile could not load";

      clearFeed();

      ui.feed.textContent =
        `Profile Error: ${error.code || error.message}`;
    }
  }
);

/* =====================================================
   15. MEDIA SELECTION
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

  selectedFiles.push({
    file,
    type
  });

  ui.selectedMedia.textContent =
    selectedFiles
      .map((item) => item.file.name)
      .join(" • ");
}

ui.photoInput.addEventListener("change", () => {
  setSelectedFile(
    ui.photoInput.files[0],
    "image"
  );
});

ui.audioInput.addEventListener("change", () => {
  setSelectedFile(
    ui.audioInput.files[0],
    "audio"
  );
});

ui.videoInput.addEventListener("change", () => {
  setSelectedFile(
    ui.videoInput.files[0],
    "video"
  );
});

/* =====================================================
   16. UPLOAD POST MEDIA
===================================================== */

async function uploadPostMedia(
  uid,
  postId,
  uploadedPaths
) {
  const media = {};

  for (
    let index = 0;
    index < selectedFiles.length;
    index++
  ) {
    const item = selectedFiles[index];
    const file = item.file;

    const safeName = file.name.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );

    const path =
      `posts/${uid}/${postId}/${Date.now()}_${index}_${safeName}`;

    const fileRef = storageRef(storage, path);

    await uploadBytes(
      fileRef,
      file,
      {
        contentType: file.type
      }
    );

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
   17. PUBLISH POST
===================================================== */

async function publishPost() {
  if (!currentUser || !currentUser.emailVerified) {
    openAuth("login");
    return;
  }

  const text = ui.postText.value.trim();

  if (text.length > 5000) {
    alert("পোস্ট সর্বোচ্চ ৫০০০ অক্ষরের হতে পারবে।");
    return;
  }

  if (!text && selectedFiles.length === 0) {
    alert(
      "পোস্ট লিখুন অথবা ছবি/অডিও/ভিডিও নির্বাচন করুন।"
    );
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

    if (!profileSnapshot.exists()) {
      throw new Error(
        "আপনার AYNA প্রোফাইল পাওয়া যায়নি।"
      );
    }

    const profile = profileSnapshot.val();

    const postRef = push(
      ref(database, "posts")
    );

    const media = await uploadPostMedia(
      currentUser.uid,
      postRef.key,
      uploadedPaths
    );

    /*
      IMPORTANT:
      authorUid is used to match the
      Database Rules validation field.
    */

    const post = {
      postId: postRef.key,
      authorUid: currentUser.uid,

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
    console.error(
      "AYNA publish error:",
      error.code,
      error.message
    );

    /*
      Delete uploaded files if the
      database write fails.
    */

    const cleanupTasks = uploadedPaths.map(
      (path) =>
        deleteObject(storageRef(storage, path))
    );

    await Promise.allSettled(cleanupTasks);

    alert(
      `পোস্ট প্রকাশ করা যায়নি: ${
        error.code || error.message
      }`
    );

  } finally {
    setButtonBusy(
      ui.publishButton,
      false
    );
  }
}

ui.publishButton.addEventListener(
  "click",
  publishPost
);

/* =====================================================
   18. POST COMPOSER
===================================================== */

function openComposer(type = "") {
  if (!currentUser || !currentUser.emailVerified) {
    openAuth("login");
    return;
  }

  ui.composer.hidden = false;

  ui.composer.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  if (type === "image") {
    ui.photoInput.click();
  }

  if (type === "audio") {
    ui.audioInput.click();
  }

  if (type === "video") {
    ui.videoInput.click();
  }
}

ui.closeComposer.addEventListener(
  "click",
  () => {
    ui.composer.hidden = true;
  }
);

/* =====================================================
   19. FEATURE ROUTING
===================================================== */

const featureMessages = {
  friends:
    "Friends ফিচারের জন্য আলাদা Database workflow প্রয়োজন।",

  messenger:
    "Messenger চালুর জন্য realtime messaging workflow প্রয়োজন।",

  stories:
    "Stories ফিচার এখনো সংযুক্ত করা হয়নি।",

  groups:
    "Groups ফিচারের জন্য group database তৈরি করতে হবে।",

  education:
    "Education বিভাগ প্রস্তুত করা হচ্ছে।",

  news:
    "World News-এর জন্য নির্ভরযোগ্য news API প্রয়োজন।",

  ai:
    "AYNA AI চালাতে secure AI backend প্রয়োজন।",

  settings:
    "Account settings প্রস্তুত করা হচ্ছে।"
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
        ?.scrollIntoView({
          behavior: "smooth"
        });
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

document
  .querySelectorAll("[data-feature]")
  .forEach((button) => {
    button.addEventListener("click", () => {
      handleFeature(button.dataset.feature);

      if (ui.settingsMenu.contains(button)) {
        closeMenu();
      }
    });
  });

/* =====================================================
   20. SETTINGS MENU
===================================================== */

function openMenu() {
  ui.settingsMenu.classList.remove("hidden");

  ui.settingsMenu.setAttribute(
    "aria-hidden",
    "false"
  );

  ui.menuButton.setAttribute(
    "aria-expanded",
    "true"
  );
}

function closeMenu() {
  ui.settingsMenu.classList.add("hidden");

  ui.settingsMenu.setAttribute(
    "aria-hidden",
    "true"
  );

  ui.menuButton.setAttribute(
    "aria-expanded",
    "false"
  );
}

ui.menuButton.addEventListener(
  "click",
  () => {
    const isOpen =
      !ui.settingsMenu.classList.contains("hidden");

    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  }
);

ui.closeMenu.addEventListener(
  "click",
  closeMenu
);

/* =====================================================
   21. INITIALIZE APPLICATION
===================================================== */

async function initializeApp() {
  try {
    await authReady;
    await authPersistenceReady;

    startNetwork();
    setAuthMode("login");

    console.info(
      "AYNA BOOK application initialized."
    );

  } catch (error) {
    console.error(
      "AYNA BOOK initialization failed:",
      error
    );

    ui.headerStatus.textContent =
      "INITIALIZATION ERROR";

    ui.networkStatus.textContent =
      error.message || "Application initialization failed.";
  }
}

initializeApp();

/* =====================================================
   END — AYNA BOOK APP ENGINE
===================================================== */
