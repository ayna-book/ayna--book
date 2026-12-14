
/* ============================================================
   AYNA BOOK — MAIN APPLICATION
   FILE: app.js
   VERSION: 1.0
   ============================================================

   Firebase dependency:
   firebase.js must export:
   app, auth, database, storage, authReady, authPersistenceReady

   Database structure:
   users/{uid}
   posts/{postId}

   Storage structure:
   posts/{uid}/{postId}/{filename}

   ============================================================ */

import {
  auth,
  database,
  storage,
  authReady,
  authPersistenceReady
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  push,
  set,
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp,
  update
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

/* ============================================================
   1. APPLICATION SETTINGS
   ============================================================ */

const APP_NAME = "AYNA BOOK";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_AUDIO_SIZE = 20 * 1024 * 1024;
const MAX_VIDEO_SIZE = 100 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

const ALLOWED_AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp4",
  "audio/aac",
  "audio/ogg",
  "audio/wav",
  "audio/webm"
];

const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime"
];

let currentUser = null;
let selectedFiles = [];
let currentAuthMode = "login";
let feedListenerStarted = false;

/* ============================================================
   2. SAFE DOM HELPERS
   ============================================================ */

const $ = (id) => document.getElementById(id);

function showMessage(message, type = "info") {
  const messageBox = $("authMessage");

  if (messageBox) {
    messageBox.textContent = message;
    messageBox.dataset.type = type;
  } else {
    alert(message);
  }
}

function showNotice(message) {
  alert(message);
}

function setHidden(element, hidden) {
  if (element) {
    element.classList.toggle("hidden", hidden);
  }
}

function setButtonLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "অপেক্ষা করুন..." : normalText;
}

function getFileExtension(file) {
  const name = file.name || "";
  const parts = name.split(".");
  return parts.length > 1
    ? parts.pop().toLowerCase()
    : "";
}

function makeSafeFileName(file) {
  const extension = getFileExtension(file);
  const randomPart = crypto.randomUUID();

  return extension
    ? `${randomPart}.${extension}`
    : randomPart;
}

/* ============================================================
   3. AUTHENTICATION
   ============================================================ */

async function waitForFirebase() {
  await Promise.all([
    authReady,
    authPersistenceReady
  ]);
}

function openAuthModal(mode = "login") {
  currentAuthMode = mode;

  const modal = $("authModal");
  const nameInput = $("authName");
  const title = $("authTitle");
  const submit = $("authSubmit");
  const switchButton = $("switchAuth");

  if (!modal) return;

  setHidden(modal, false);

  if (nameInput) {
    const isRegister = mode === "register";
    setHidden(nameInput, !isRegister);
    nameInput.required = isRegister;
  }

  if (title) {
    title.textContent =
      mode === "register" ? "AYNA BOOK — Register" : "AYNA BOOK — Login";
  }

  if (submit) {
    submit.textContent =
      mode === "register" ? "Create Account" : "Login";
  }

  if (switchButton) {
    switchButton.textContent =
      mode === "register"
        ? "Already have an account? Login"
        : "Create a new account";
  }

  showMessage("");
}

function closeAuthModal() {
  setHidden($("authModal"), true);
}

async function handleAuthSubmit(event) {
  event.preventDefault();

  const submitButton = $("authSubmit");

  const email = $("authEmail")?.value.trim().toLowerCase();
  const password = $("authPassword")?.value;
  const fullName = $("authName")?.value.trim();
  const termsAccepted = $("termsAccepted")?.checked;

  if (!email || !password) {
    showMessage("ইমেইল ও পাসওয়ার্ড দিন।", "error");
    return;
  }

  if (currentAuthMode === "register") {
    if (!fullName) {
      showMessage("আপনার পূর্ণ নাম লিখুন।", "error");
      return;
    }

    if (password.length < 8) {
      showMessage("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।", "error");
      return;
    }

    if (!termsAccepted) {
      showMessage("নিয়ম ও শর্তে সম্মতি দিন।", "error");
      return;
    }
  }

  setButtonLoading(
    submitButton,
    true,
    currentAuthMode === "register" ? "Create Account" : "Login"
  );

  try {
    await waitForFirebase();

    if (currentAuthMode === "register") {
      const credential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      const user = credential.user;

      await updateProfile(user, {
        displayName: fullName
      });

      const userData = {
        uid: user.uid,
        fullName,
        email: user.email,
        accountType: "personal",
        plan: "free",
        status: "active",
        emailVerified: false,
        createdAt: serverTimestamp()
      };

      await set(
        ref(database, `users/${user.uid}`),
        userData
      );

      await sendEmailVerification(user);

      showMessage(
        "অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাই করুন।",
        "success"
      );

      closeAuthModal();

    } else {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      closeAuthModal();
      showNotice("AYNA BOOK-এ স্বাগতম।");
    }

  } catch (error) {
    console.error("Authentication error:", error);

    const messages = {
      "auth/email-already-in-use":
        "এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট আছে।",

      "auth/invalid-email":
        "সঠিক ইমেইল ঠিকানা লিখুন।",

      "auth/weak-password":
        "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",

      "auth/invalid-credential":
        "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

      "auth/network-request-failed":
        "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

      "auth/too-many-requests":
        "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।"
    };

    showMessage(
      messages[error.code] || `সমস্যা হয়েছে: ${error.message}`,
      "error"
    );

  } finally {
    setButtonLoading(
      submitButton,
      false,
      currentAuthMode === "register" ? "Create Account" : "Login"
    );
  }
}

/* ============================================================
   4. USER PROFILE DISPLAY
   ============================================================ */

function updateUserInterface(user) {
  currentUser = user;

  const loginButton = $("loginButton");
  const registerButton = $("registerButton");
  const logoutButton = $("logoutButton");

  const welcomeTitle = $("welcomeTitle");
  const accountStatus = $("accountStatus");
  const accountNumber = $("accountNumber");

  if (user) {
    setHidden(loginButton, true);
    setHidden(registerButton, true);
    setHidden(logoutButton, false);

    if (welcomeTitle) {
      welcomeTitle.textContent =
        user.displayName || "AYNA BOOK User";
    }

    if (accountStatus) {
      accountStatus.textContent =
        user.emailVerified
          ? "Verified Account"
          : "Email Verification Pending";
    }

    if (accountNumber) {
      accountNumber.textContent = user.uid;
    }

    loadUserProfile(user.uid);
    startFeedListener();

  } else {
    setHidden(loginButton, false);
    setHidden(registerButton, false);
    setHidden(logoutButton, true);

    if (welcomeTitle) {
      welcomeTitle.textContent = "Welcome to AYNA BOOK";
    }

    if (accountStatus) {
      accountStatus.textContent = "Guest Account";
    }

    if (accountNumber) {
      accountNumber.textContent = "";
    }

    const photo = $("profilePhoto");

    if (photo) {
      photo.src = "https://placehold.co/200x200/171717/FFD700?text=AYNA";
    }
  }
}

function loadUserProfile(uid) {
  const userRef = ref(database, `users/${uid}`);

  onValue(userRef, (snapshot) => {
    if (!snapshot.exists()) return;

    const profile = snapshot.val();

    if ($("welcomeTitle")) {
      $("welcomeTitle").textContent =
        profile.fullName || currentUser?.displayName || "AYNA BOOK User";
    }

    if ($("accountStatus")) {
      $("accountStatus").textContent =
        profile.emailVerified ? "Verified Account" : "Email Verification Pending";
    }

    if (profile.photoURL && $("profilePhoto")) {
      $("profilePhoto").src = profile.photoURL;
    }
  }, (error) => {
    console.error("Profile loading error:", error);
  });
}

/* ============================================================
   5. LOGOUT
   ============================================================ */

async function handleLogout() {
  try {
    await signOut(auth);
    showNotice("আপনি লগআউট করেছেন।");
  } catch (error) {
    console.error("Logout error:", error);
    showNotice("লগআউট করা যায়নি। আবার চেষ্টা করুন।");
  }
}

/* ============================================================
   6. MEDIA VALIDATION
   ============================================================ */

function validateMediaFile(file) {
  if (!file) {
    return "কোনো ফাইল নির্বাচন করা হয়নি।";
  }

  if (
    ALLOWED_IMAGE_TYPES.includes(file.type) &&
    file.size <= MAX_IMAGE_SIZE
  ) {
    return null;
  }

  if (
    ALLOWED_AUDIO_TYPES.includes(file.type) &&
    file.size <= MAX_AUDIO_SIZE
  ) {
    return null;
  }

  if (
    ALLOWED_VIDEO_TYPES.includes(file.type) &&
    file.size <= MAX_VIDEO_SIZE
  ) {
    return null;
  }

  if (file.type.startsWith("image/")) {
    return "ছবির ধরন JPG, PNG অথবা WebP হতে হবে এবং সর্বোচ্চ ১০ MB।";
  }

  if (file.type.startsWith("audio/")) {
    return "সমর্থিত অডিও ফাইল দিন। সর্বোচ্চ ২০ MB।";
  }

  if (file.type.startsWith("video/")) {
    return "সমর্থিত ভিডিও ফাইল দিন। সর্বোচ্চ ১০০ MB।";
  }

  return "এই ফাইলের ধরন সমর্থিত নয়।";
}

/* ============================================================
   7. MEDIA PREVIEW
   ============================================================ */

function clearMediaPreview() {
  selectedFiles = [];

  const preview = $("selectedMedia");

  if (preview) {
    preview.replaceChildren();
  }

  ["photoInput", "audioInput", "videoInput"].forEach((id) => {
    const input = $(id);
    if (input) input.value = "";
  });
}

function renderMediaPreview() {
  const preview = $("selectedMedia");

  if (!preview) return;

  preview.replaceChildren();

  selectedFiles.forEach((file, index) => {
    const wrapper = document.createElement("div");
    wrapper.className = "media-preview-item";

    const url = URL.createObjectURL(file);
    let mediaElement;

    if (file.type.startsWith("image/")) {
      mediaElement = document.createElement("img");
      mediaElement.alt = "Selected image";
      mediaElement.src = url;

    } else if (file.type.startsWith("video/")) {
      mediaElement = document.createElement("video");
      mediaElement.src = url;
      mediaElement.controls = true;
      mediaElement.preload = "metadata";

    } else {
      mediaElement = document.createElement("audio");
      mediaElement.src = url;
      mediaElement.controls = true;
    }

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.textContent = "Remove";

    removeButton.addEventListener("click", () => {
      URL.revokeObjectURL(url);
      selectedFiles.splice(index, 1);
      renderMediaPreview();
    });

    wrapper.append(mediaElement, removeButton);
    preview.appendChild(wrapper);
  });
}

function handleMediaSelection(event) {
  const files = Array.from(event.target.files || []);

  for (const file of files) {
    const error = validateMediaFile(file);

    if (error) {
      showNotice(error);
      event.target.value = "";
      return;
    }
  }

  selectedFiles = [...selectedFiles, ...files];

  renderMediaPreview();
}

/* ============================================================
   8. MEDIA UPLOAD
   ============================================================ */

async function uploadPostMedia(file, uid, postId) {
  const fileName = makeSafeFileName(file);

  const path = `posts/${uid}/${postId}/${fileName}`;

  const fileReference = storageRef(storage, path);

  const uploadResult = await uploadBytes(
    fileReference,
    file,
    {
      contentType: file.type,
      customMetadata: {
        ownerUid: uid,
        postId
      }
    }
  );

  const downloadURL = await getDownloadURL(
    uploadResult.ref
  );

  let mediaType = "unknown";

  if (file.type.startsWith("image/")) mediaType = "image";
  if (file.type.startsWith("audio/")) mediaType = "audio";
  if (file.type.startsWith("video/")) mediaType = "video";

  return {
    type: mediaType,
    name: file.name,
    contentType: file.type,
    size: file.size,
    path,
    url: downloadURL
  };
}

/* ============================================================
   9. PUBLISH POST
   ============================================================ */

async function publishPost() {
  if (!currentUser) {
    showNotice("পোস্ট করতে প্রথমে লগইন করুন।");
    openAuthModal("login");
    return;
  }

  const postText = $("postText");
  const publishButton = $("publishButton");

  const text = postText?.value.trim() || "";

  if (!text && selectedFiles.length === 0) {
    showNotice("লেখা অথবা ছবি/অডিও/ভিডিও যোগ করুন।");
    return;
  }

  if (selectedFiles.length > 5) {
    showNotice("একটি পোস্টে সর্বোচ্চ ৫টি মিডিয়া ফাইল নির্বাচন করুন।");
    return;
  }

  if (!navigator.onLine) {
    showNotice("ইন্টারনেট সংযোগ নেই।");
    return;
  }

  setButtonLoading(publishButton, true, "Publish");

  try {
    await waitForFirebase();

    const postsReference = ref(database, "posts");
    const newPostReference = push(postsReference);
    const postId = newPostReference.key;

    if (!postId) {
      throw new Error("Post ID তৈরি করা যায়নি।");
    }

    const uploadedMedia = [];

    for (const file of selectedFiles) {
      const media = await uploadPostMedia(
        file,
        currentUser.uid,
        postId
      );

      uploadedMedia.push(media);
    }

    const postData = {
      postId,
      uid: currentUser.uid,
      authorName:
        currentUser.displayName || "AYNA BOOK User",
      authorEmail: currentUser.email || "",
      text,
      media: uploadedMedia,
      status: "published",
      createdAt: serverTimestamp()
    };

    await set(newPostReference, postData);

    if (postText) {
      postText.value = "";
    }

    clearMediaPreview();

    showNotice("আপনার পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    console.error("Post publishing error:", error);

    showNotice(
      `পোস্ট প্রকাশ করা যায়নি: ${error.message}`
    );

  } finally {
    setButtonLoading(publishButton, false, "Publish");
  }
}

/* ============================================================
   10. FEED
   ============================================================ */

function createMediaElement(media) {
  let element;

  if (media.type === "image") {
    element = document.createElement("img");
    element.alt = "AYNA BOOK post image";

  } else if (media.type === "video") {
    element = document.createElement("video");
    element.controls = true;
    element.preload = "metadata";

  } else if (media.type === "audio") {
    element = document.createElement("audio");
    element.controls = true;
    element.preload = "metadata";

  } else {
    return null;
  }

  element.src = media.url;
  return element;
}

function renderPost(post) {
  const article = document.createElement("article");
  article.className = "post-card";
  article.dataset.postId = post.postId || "";

  const author = document.createElement("h3");
  author.textContent = post.authorName || "AYNA BOOK User";
  author.style.color = "#FFD700";

  const text = document.createElement("p");
  text.textContent = post.text || "";
  text.style.whiteSpace = "pre-wrap";

  const mediaContainer = document.createElement("div");
  mediaContainer.className = "post-media";

  if (Array.isArray(post.media)) {
    post.media.forEach((media) => {
      const element = createMediaElement(media);

      if (element) {
        mediaContainer.appendChild(element);
      }
    });
  }

  const date = document.createElement("small");
  date.textContent = "AYNA BOOK";

  article.append(author, text, mediaContainer, date);

  return article;
}

function startFeedListener() {
  if (feedListenerStarted) return;

  const feed = $("feed");

  if (!feed) return;

  feedListenerStarted = true;

  const postsQuery = query(
    ref(database, "posts"),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  onValue(postsQuery, (snapshot) => {
    feed.replaceChildren();

    if (!snapshot.exists()) {
      const emptyMessage = document.createElement("p");
      emptyMessage.textContent = "এখনো কোনো পোস্ট নেই।";
      emptyMessage.style.color = "#FFD700";
      feed.appendChild(emptyMessage);
      return;
    }

    const posts = [];

    snapshot.forEach((childSnapshot) => {
      posts.push(childSnapshot.val());
    });

    posts.reverse();

    posts.forEach((post) => {
      if (post && post.status === "published") {
        feed.appendChild(renderPost(post));
      }
    });

  }, (error) => {
    console.error("Feed loading error:", error);
    feedListenerStarted = false;
  });
}

/* ============================================================
   11. COMPOSER CONTROLS
   ============================================================ */

function openComposer() {
  const composer = $("composer");

  if (composer) {
    composer.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    $("postText")?.focus();
  }
}

function closeComposer() {
  const composer = $("composer");

  if (composer) {
    setHidden(composer, true);
  }

  clearMediaPreview();
}

function toggleComposer() {
  const composer = $("composer");

  if (!composer) return;

  composer.classList.toggle("hidden");
}

/* ============================================================
   12. SETTINGS MENU
   ============================================================ */

function toggleSettingsMenu() {
  const menu = $("settingsMenu");

  if (!menu) return;

  menu.classList.toggle("hidden");
}

function closeSettingsMenu() {
  setHidden($("settingsMenu"), true);
}

/* ============================================================
   13. FEATURE BUTTONS
   ============================================================ */

function handleFeatureClick(event) {
  const button = event.target.closest(".feature-card");

  if (!button) return;

  const feature = button.dataset.feature || "";

  const featureMessages = {
    home: "আপনি AYNA BOOK Home-এ আছেন।",
    messenger: "Messenger সংযোগ পরবর্তী ধাপে তৈরি হবে।",
    video: "Video World সংযোগ পরবর্তী ধাপে তৈরি হবে।",
    radio: "Radio & TV সংযোগ পরবর্তী ধাপে তৈরি হবে।",
    community: "Community সংযোগ পরবর্তী ধাপে তৈরি হবে।",
    education: "Education বিভাগ পরবর্তী ধাপে তৈরি হবে।",
    market: "Market বিভাগ পরবর্তী ধাপে তৈরি হবে।",
    weather: "Weather বিভাগ পরবর্তী ধাপে তৈরি হবে।",
    profile: "Profile বিভাগ পরবর্তী ধাপে তৈরি হবে।",
    ai: "AI বিভাগ সংযোগ পরবর্তী ধাপে তৈরি হবে।"
  };

  showNotice(
    featureMessages[feature] ||
    "এই ফিচারটি এখনো সংযুক্ত করা হয়নি।"
  );
}

/* ============================================================
   14. LIVE VIDEO
   ============================================================ */

function handleLiveButton() {
  showNotice(
    "Live Video চালু করতে পরবর্তী ধাপে নিরাপদ ভিডিও-স্ট্রিমিং সার্ভিস ও অনুমতি সংযুক্ত করতে হবে।"
  );
}

/* ============================================================
   15. EVENT LISTENERS
   ============================================================ */

function bindEvents() {
  $("loginButton")?.addEventListener("click", () => {
    openAuthModal("login");
  });

  $("registerButton")?.addEventListener("click", () => {
    openAuthModal("register");
  });

  $("logoutButton")?.addEventListener("click", handleLogout);

  $("authForm")?.addEventListener(
    "submit",
    handleAuthSubmit
  );

  $("switchAuth")?.addEventListener("click", () => {
    openAuthModal(
      currentAuthMode === "login" ? "register" : "login"
    );
  });

  $("closeAuth")?.addEventListener("click", closeAuthModal);

  $("menuButton")?.addEventListener(
    "click",
    toggleSettingsMenu
  );

  $("closeMenu")?.addEventListener(
    "click",
    closeSettingsMenu
  );

  $("publishButton")?.addEventListener(
    "click",
    publishPost
  );

  $("closeComposer")?.addEventListener(
    "click",
    closeComposer
  );

  $("photoInput")?.addEventListener(
    "change",
    handleMediaSelection
  );

  $("audioInput")?.addEventListener(
    "change",
    handleMediaSelection
  );

  $("videoInput")?.addEventListener(
    "change",
    handleMediaSelection
  );

  $("liveButton")?.addEventListener(
    "click",
    handleLiveButton
  );

  document.addEventListener(
    "click",
    handleFeatureClick
  );

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAuthModal();
      closeSettingsMenu();
    }
  });
}

/* ============================================================
   16. APPLICATION START
   ============================================================ */

async function startApplication() {
  try {
    bindEvents();

    await waitForFirebase();

    onAuthStateChanged(auth, (user) => {
      updateUserInterface(user);
    });

    console.info(`${APP_NAME} initialized.`);

  } catch (error) {
    console.error(
      "AYNA BOOK initialization failed:",
      error
    );

    showNotice(
      "AYNA BOOK চালু করতে সমস্যা হয়েছে। Firebase সেটিং পরীক্ষা করুন।"
    );
  }
}

startApplication();

/* ============================================================
   END OF app.js
   ============================================================ */
