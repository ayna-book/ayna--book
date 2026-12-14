
/* =========================================================
   AYNA BOOK — MAIN APPLICATION
   File: app.js
   Firebase SDK: 13.5.0
   Hosting: GitHub Pages
   Database: Firebase Realtime Database
   Storage: Firebase Storage
========================================================= */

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
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

/* =========================================================
   1. APP SETTINGS
========================================================= */

const APP_NAME = "AYNA BOOK";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_AUDIO_SIZE = 20 * 1024 * 1024;
const MAX_VIDEO_SIZE = 100 * 1024 * 1024;
const MAX_FILES_PER_POST = 5;

const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp4",
  "audio/aac",
  "audio/ogg",
  "audio/wav",
  "audio/webm"
];

const VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime"
];

let currentUser = null;
let authMode = "login";
let selectedFiles = [];

let feedUnsubscribe = null;
let profileUnsubscribe = null;

let objectUrls = [];

/* =========================================================
   2. DOM HELPERS
========================================================= */

const $ = (id) => document.getElementById(id);

function hide(element, value = true) {
  if (element) {
    element.classList.toggle("hidden", value);
  }
}

function notify(message) {
  window.alert(message);
}

function showAuthMessage(message, type = "info") {
  const box = $("authMessage");

  if (!box) return;

  box.textContent = message;
  box.dataset.type = type;
}

function setLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;

  button.textContent = loading
    ? "অপেক্ষা করুন..."
    : normalText;
}

function waitForFirebase() {
  return Promise.all([
    authReady,
    authPersistenceReady
  ]);
}

function setText(id, value) {
  const element = $(id);

  if (element) {
    element.textContent = value;
  }
}

/* =========================================================
   3. DHAKA CLOCK
========================================================= */

function updateClock() {
  const clock = $("aynaClock");

  if (!clock) return;

  clock.textContent = new Intl.DateTimeFormat(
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

/* =========================================================
   4. INTERNET STATUS
========================================================= */

function updateNetworkStatus() {
  const status = $("headerStatus");

  if (!status) return;

  const online = navigator.onLine;

  status.textContent = online
    ? "ONLINE"
    : "OFFLINE";

  status.style.color = online
    ? "#83E39A"
    : "#FF7777";
}

window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);

updateNetworkStatus();

/* =========================================================
   5. GENERATE AYNA ID
   Format: AYNA-XXXXXXXXXXXX
   12 uppercase hexadecimal characters
========================================================= */

function generateAynaId() {
  const bytes = new Uint8Array(6);

  crypto.getRandomValues(bytes);

  const code = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

  return `AYNA-${code}`;
}

/* =========================================================
   6. RESERVE UNIQUE AYNA ID
   The aynaIds database rule must allow a user to create
   an unused ID whose value is their own Firebase UID.
========================================================= */

async function reserveAynaId(uid) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const aynaId = generateAynaId();

    const idReference = ref(
      database,
      `aynaIds/${aynaId}`
    );

    try {
      const existing = await get(idReference);

      if (existing.exists()) {
        continue;
      }

      await set(idReference, uid);

      return aynaId;

    } catch (error) {
      console.error("AYNA ID reservation error:", error);

      /*
       * If the ID already exists, another attempt may work.
       * If the problem is a database permission error,
       * the next attempt will also fail.
       */
      if (
        error.code === "PERMISSION_DENIED" ||
        error.code === "permission-denied"
      ) {
        throw new Error(
          "AYNA ID সংরক্ষণ করা যায়নি। Database Rules পরীক্ষা করুন।"
        );
      }

      if (attempt === 4) {
        throw error;
      }
    }
  }

  throw new Error(
    "নতুন AYNA ID তৈরি করা যায়নি। আবার চেষ্টা করুন।"
  );
}

/* =========================================================
   7. AUTH MODAL
========================================================= */

function openAuthModal(mode = "login") {
  authMode = mode;

  const modal = $("authModal");
  const nameInput = $("authName");
  const termsRow = $("termsRow");
  const termsCheckbox = $("termsAccepted");

  const title = $("authTitle");
  const submit = $("authSubmit");
  const switchButton = $("switchAuth");

  hide(modal, false);

  const isRegister = mode === "register";

  hide(nameInput, !isRegister);
  hide(termsRow, !isRegister);

  if (nameInput) {
    nameInput.required = isRegister;
  }

  if (termsCheckbox) {
    termsCheckbox.checked = false;
  }

  if (title) {
    title.textContent = isRegister
      ? "AYNA BOOK — REGISTER"
      : "AYNA BOOK — LOGIN";
  }

  if (submit) {
    submit.textContent = isRegister
      ? "CREATE ACCOUNT"
      : "LOGIN";
  }

  if (switchButton) {
    switchButton.textContent = isRegister
      ? "আগে থেকেই অ্যাকাউন্ট আছে? Login করুন"
      : "নতুন অ্যাকাউন্ট তৈরি করুন";
  }

  showAuthMessage("");

  const password = $("authPassword");

  if (password) {
    password.autocomplete = isRegister
      ? "new-password"
      : "current-password";
  }
}

function closeAuthModal() {
  hide($("authModal"), true);
}

/* =========================================================
   8. AUTH ERROR MESSAGES
========================================================= */

function getAuthErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি হয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/user-disabled":
      "এই অ্যাকাউন্টটি নিষ্ক্রিয়।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Authentication চালু করুন।",

    "PERMISSION_DENIED":
      "Firebase Database Rules অনুমতি দিচ্ছে না।",

    "permission-denied":
      "Firebase Database Rules অনুমতি দিচ্ছে না।"
  };

  return messages[error.code] ||
    error.message ||
    "অজানা সমস্যা হয়েছে।";
}

/* =========================================================
   9. REGISTRATION
========================================================= */

async function registerAccount(email, password, fullName) {
  const credential =
    await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

  const user = credential.user;

  await updateProfile(user, {
    displayName: fullName
  });

  /*
   * Reserve a unique AYNA ID before writing the profile.
   */
  let aynaId = null;

  try {
    aynaId = await reserveAynaId(user.uid);

    const userData = {
      uid: user.uid,
      aynaId,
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

    return {
      user,
      aynaId
    };

  } catch (error) {
    /*
     * If the profile write fails after reserving the ID,
     * attempt to release the reserved ID.
     */
    if (aynaId) {
      try {
        await set(
          ref(database, `aynaIds/${aynaId}`),
          null
        );
      } catch (cleanupError) {
        console.error(
          "AYNA ID cleanup failed:",
          cleanupError
        );
      }
    }

    /*
     * Firebase Authentication account creation cannot
     * be rolled back reliably from this browser code.
     * The account may exist even if profile creation failed.
     */
    throw error;
  }
}

/* =========================================================
   10. LOGIN AND REGISTRATION FORM
========================================================= */

async function handleAuthSubmit(event) {
  event.preventDefault();

  const button = $("authSubmit");

  const email = $("authEmail")?.value
    .trim()
    .toLowerCase();

  const password = $("authPassword")?.value || "";

  const fullName = $("authName")?.value.trim() || "";

  const termsAccepted =
    $("termsAccepted")?.checked || false;

  if (!email || !password) {
    showAuthMessage(
      "ইমেইল ও পাসওয়ার্ড লিখুন।",
      "error"
    );
    return;
  }

  if (password.length < 8 || password.length > 50) {
    showAuthMessage(
      "পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।",
      "error"
    );
    return;
  }

  if (authMode === "register") {
    if (!fullName) {
      showAuthMessage(
        "আপনার পূর্ণ নাম লিখুন।",
        "error"
      );
      return;
    }

    if (fullName.length > 80) {
      showAuthMessage(
        "নাম সর্বোচ্চ ৮০ অক্ষরের মধ্যে লিখুন।",
        "error"
      );
      return;
    }

    if (!termsAccepted) {
      showAuthMessage(
        "Terms ও Privacy Policy-তে সম্মতি দিন।",
        "error"
      );
      return;
    }
  }

  const normalText = authMode === "register"
    ? "CREATE ACCOUNT"
    : "LOGIN";

  setLoading(button, true, normalText);

  try {
    await waitForFirebase();

    if (authMode === "register") {
      const result = await registerAccount(
        email,
        password,
        fullName
      );

      showAuthMessage(
        `অ্যাকাউন্ট তৈরি হয়েছে। আপনার AYNA ID: ${result.aynaId}`,
        "success"
      );

      closeAuthModal();

      notify(
        `আপনার Personal Free Account তৈরি হয়েছে।\n\nAYNA ID: ${result.aynaId}\n\nইমেইল যাচাই করুন।`
      );

    } else {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      closeAuthModal();

      notify("AYNA BOOK-এ স্বাগতম।");
    }

  } catch (error) {
    console.error(
      "AYNA Authentication Error:",
      error
    );

    showAuthMessage(
      getAuthErrorMessage(error),
      "error"
    );

  } finally {
    setLoading(button, false, normalText);
  }
}

/* =========================================================
   11. USER INTERFACE
========================================================= */

function updateUserInterface(user) {
  currentUser = user;

  const loginButton = $("loginButton");
  const registerButton = $("registerButton");
  const logoutButton = $("logoutButton");

  if (user) {
    hide(loginButton, true);
    hide(registerButton, true);
    hide(logoutButton, false);

    setText(
      "welcomeTitle",
      user.displayName || "AYNA BOOK USER"
    );

    setText(
      "accountStatus",
      user.emailVerified
        ? "VERIFIED ACCOUNT"
        : "EMAIL VERIFICATION PENDING"
    );

    loadUserProfile(user.uid);

    startFeedListener();

  } else {
    hide(loginButton, false);
    hide(registerButton, false);
    hide(logoutButton, true);

    setText(
      "welcomeTitle",
      "WELCOME TO AYNA BOOK"
    );

    setText(
      "accountStatus",
      "Login করুন অথবা Personal Free Account তৈরি করুন।"
    );

    setText("accountNumber", "");

    const photo = $("profilePhoto");

    if (photo) {
      photo.src =
        "https://placehold.co/200x200/000000/FFD700?text=AYNA";
    }

    stopProfileListener();
    stopFeedListener();

    const feed = $("feed");

    if (feed) {
      feed.replaceChildren();

      const message = document.createElement("p");
      message.className = "empty-feed";
      message.textContent = "Feed দেখতে Login করুন।";

      feed.appendChild(message);
    }
  }
}

/* =========================================================
   12. PROFILE LISTENER
========================================================= */

function stopProfileListener() {
  if (profileUnsubscribe) {
    profileUnsubscribe();
    profileUnsubscribe = null;
  }
}

function loadUserProfile(uid) {
  stopProfileListener();

  const userReference = ref(
    database,
    `users/${uid}`
  );

  profileUnsubscribe = onValue(
    userReference,
    (snapshot) => {
      if (!snapshot.exists()) return;

      const profile = snapshot.val();

      setText(
        "welcomeTitle",
        profile.fullName ||
        currentUser?.displayName ||
        "AYNA BOOK USER"
      );

      setText(
        "accountNumber",
        profile.aynaId
          ? `AYNA ID: ${profile.aynaId}`
          : "AYNA ID তৈরি হয়নি"
      );

      setText(
        "accountStatus",
        currentUser?.emailVerified
          ? "VERIFIED ACCOUNT"
          : "EMAIL VERIFICATION PENDING"
      );

      if (profile.photoURL) {
        const photo = $("profilePhoto");

        if (photo) {
          photo.src = profile.photoURL;
        }
      }
    },
    (error) => {
      console.error("Profile Error:", error);
    }
  );
}

/* =========================================================
   13. LOGOUT
========================================================= */

async function logout() {
  try {
    await signOut(auth);

    notify("আপনি সফলভাবে Logout করেছেন।");

  } catch (error) {
    console.error("Logout Error:", error);

    notify(
      "Logout করা যায়নি: " + error.message
    );
  }
}

/* =========================================================
   14. FILE VALIDATION
========================================================= */

function validateFile(file) {
  if (IMAGE_TYPES.includes(file.type)) {
    return file.size <= MAX_IMAGE_SIZE
      ? null
      : "ছবির সর্বোচ্চ সাইজ ১০ MB।";
  }

  if (AUDIO_TYPES.includes(file.type)) {
    return file.size <= MAX_AUDIO_SIZE
      ? null
      : "অডিওর সর্বোচ্চ সাইজ ২০ MB।";
  }

  if (VIDEO_TYPES.includes(file.type)) {
    return file.size <= MAX_VIDEO_SIZE
      ? null
      : "ভিডিওর সর্বোচ্চ সাইজ ১০০ MB।";
  }

  return "এই ফাইলের ধরন সমর্থিত নয়।";
}

/* =========================================================
   15. MEDIA PREVIEW CLEANUP
========================================================= */

function revokeObjectUrls() {
  objectUrls.forEach((url) => {
    URL.revokeObjectURL(url);
  });

  objectUrls = [];
}

function clearMediaPreview() {
  revokeObjectUrls();

  selectedFiles = [];

  $("selectedMedia")?.replaceChildren();

  [
    "photoInput",
    "audioInput",
    "videoInput"
  ].forEach((id) => {
    if ($(id)) {
      $(id).value = "";
    }
  });
}

/* =========================================================
   16. MEDIA PREVIEW
========================================================= */

function renderMediaPreview() {
  const preview = $("selectedMedia");

  if (!preview) return;

  revokeObjectUrls();

  preview.replaceChildren();

  selectedFiles.forEach((file, index) => {
    const wrapper = document.createElement("div");

    wrapper.className = "media-preview-item";

    const url = URL.createObjectURL(file);

    objectUrls.push(url);

    let media;

    if (file.type.startsWith("image/")) {
      media = document.createElement("img");
      media.alt = "Selected image";

    } else if (file.type.startsWith("video/")) {
      media = document.createElement("video");
      media.controls = true;

    } else {
      media = document.createElement("audio");
      media.controls = true;
    }

    media.src = url;

    const remove = document.createElement("button");

    remove.type = "button";
    remove.textContent = "REMOVE";

    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      renderMediaPreview();
    });

    wrapper.append(media, remove);

    preview.appendChild(wrapper);
  });
}

/* =========================================================
   17. FILE SELECTION
========================================================= */

function handleFileSelection(event) {
  const files = Array.from(
    event.target.files || []
  );

  if (
    selectedFiles.length + files.length >
    MAX_FILES_PER_POST
  ) {
    notify(
      "একটি পোস্টে সর্বোচ্চ ৫টি ফাইল দেওয়া যাবে।"
    );

    event.target.value = "";
    return;
  }

  for (const file of files) {
    const error = validateFile(file);

    if (error) {
      notify(error);
      event.target.value = "";
      return;
    }
  }

  selectedFiles.push(...files);

  renderMediaPreview();

  event.target.value = "";
}

/* =========================================================
   18. SAFE FILE NAME
========================================================= */

function safeFileName(file) {
  const extension = file.name.includes(".")
    ? file.name.split(".").pop().toLowerCase()
    : "file";

  const randomName =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : Array.from(
          crypto.getRandomValues(new Uint8Array(16))
        ).map((byte) => byte.toString(16).padStart(2, "0")).join("");

  return `${randomName}.${extension}`;
}

/* =========================================================
   19. UPLOAD MEDIA TO FIREBASE STORAGE
========================================================= */

async function uploadMedia(file, uid, postId) {
  const fileName = safeFileName(file);

  const path =
    `posts/${uid}/${postId}/${fileName}`;

  const fileReference = storageRef(
    storage,
    path
  );

  const result = await uploadBytes(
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

  const url = await getDownloadURL(
    result.ref
  );

  let type = "unknown";

  if (file.type.startsWith("image/")) {
    type = "image";
  }

  if (file.type.startsWith("audio/")) {
    type = "audio";
  }

  if (file.type.startsWith("video/")) {
    type = "video";
  }

  return {
    type,
    name: file.name,
    contentType: file.type,
    size: file.size,
    path,
    url
  };
}

/* =========================================================
   20. PUBLISH POST
========================================================= */

async function publishPost() {
  if (!currentUser) {
    notify("পোস্ট করতে প্রথমে Login করুন।");
    openAuthModal("login");
    return;
  }

  if (!navigator.onLine) {
    notify("ইন্টারনেট সংযোগ নেই।");
    return;
  }

  const text = $("postText")?.value.trim() || "";

  if (!text && selectedFiles.length === 0) {
    notify("লেখা অথবা মিডিয়া ফাইল যোগ করুন।");
    return;
  }

  if (selectedFiles.length > MAX_FILES_PER_POST) {
    notify("সর্বোচ্চ ৫টি মিডিয়া ফাইল দেওয়া যাবে।");
    return;
  }

  const button = $("publishButton");

  setLoading(button, true, "PUBLISH");

  try {
    await waitForFirebase();

    const postReference = push(
      ref(database, "posts")
    );

    const postId = postReference.key;

    if (!postId) {
      throw new Error(
        "Post ID তৈরি করা যায়নি।"
      );
    }

    const uploadedMedia = [];

    for (const file of selectedFiles) {
      const uploaded = await uploadMedia(
        file,
        currentUser.uid,
        postId
      );

      uploadedMedia.push(uploaded);
    }

    const postData = {
      postId,
      uid: currentUser.uid,
      authorName:
        currentUser.displayName ||
        "AYNA BOOK USER",
      text,
      media: uploadedMedia,
      status: "published",
      createdAt: serverTimestamp()
    };

    await set(postReference, postData);

    if ($("postText")) {
      $("postText").value = "";
    }

    clearMediaPreview();

    closeComposer();

    notify("আপনার পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    console.error("Publish Error:", error);

    notify(
      "পোস্ট প্রকাশ করা যায়নি: " +
      getAuthErrorMessage(error)
    );

  } finally {
    setLoading(button, false, "PUBLISH");
  }
}

/* =========================================================
   21. CREATE POST MEDIA ELEMENT
========================================================= */

function createPostMedia(media) {
  if (!media || !media.url) return null;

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

/* =========================================================
   22. RENDER POST
========================================================= */

function renderPost(post) {
  const article = document.createElement("article");

  article.className = "post-card";

  const author = document.createElement("h3");

  author.textContent =
    post.authorName || "AYNA BOOK USER";

  const content = document.createElement("p");

  content.textContent = post.text || "";
  content.style.whiteSpace = "pre-wrap";

  const mediaContainer =
    document.createElement("div");

  mediaContainer.className = "post-media";

  if (Array.isArray(post.media)) {
    post.media.forEach((item) => {
      const element = createPostMedia(item);

      if (element) {
        mediaContainer.appendChild(element);
      }
    });
  }

  const footer = document.createElement("small");

  footer.textContent = "AYNA BOOK";

  article.append(
    author,
    content,
    mediaContainer,
    footer
  );

  return article;
}

/* =========================================================
   23. GLOBAL FEED
   Only authenticated users can read the feed with the
   current private Database Rules.
========================================================= */

function stopFeedListener() {
  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }
}

function startFeedListener() {
  if (!currentUser || feedUnsubscribe) {
    return;
  }

  const feed = $("feed");

  if (!feed) return;

  const postsQuery = query(
    ref(database, "posts"),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  feedUnsubscribe = onValue(
    postsQuery,
    (snapshot) => {
      feed.replaceChildren();

      if (!snapshot.exists()) {
        const empty = document.createElement("p");

        empty.className = "empty-feed";
        empty.textContent = "এখনো কোনো পোস্ট নেই।";

        feed.appendChild(empty);
        return;
      }

      const posts = [];

      snapshot.forEach((child) => {
        posts.push(child.val());
      });

      posts.reverse();

      posts.forEach((post) => {
        if (
          post &&
          post.status === "published"
        ) {
          feed.appendChild(
            renderPost(post)
          );
        }
      });
    },
    (error) => {
      console.error("Feed Error:", error);

      stopFeedListener();

      const message =
        document.createElement("p");

      message.className = "empty-feed";

      message.textContent =
        "Feed লোড করা যায়নি। Database Rules পরীক্ষা করুন।";

      feed.replaceChildren(message);
    }
  );
}

/* =========================================================
   24. POST COMPOSER
========================================================= */

function openComposer() {
  if (!currentUser) {
    notify("পোস্ট করতে Login করুন।");
    openAuthModal("login");
    return;
  }

  hide($("composer"), false);

  $("composer")?.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

  $("postText")?.focus();
}

function closeComposer() {
  hide($("composer"), true);
  clearMediaPreview();
}

function toggleComposer() {
  if (
    $("composer")?.classList.contains("hidden")
  ) {
    openComposer();
  } else {
    closeComposer();
  }
}

/* =========================================================
   25. SETTINGS MENU
========================================================= */

function toggleMenu() {
  $("settingsMenu")?.classList.toggle("hidden");
}

function closeMenu() {
  hide($("settingsMenu"), true);
}

/* =========================================================
   26. FEATURE NAVIGATION
========================================================= */

function handleFeature(feature) {
  switch (feature) {
    case "home":
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
      break;

    case "post":
      openComposer();
      break;

    case "audio":
      openComposer();
      $("audioInput")?.click();
      break;

    case "video":
      openComposer();
      $("videoInput")?.click();
      break;

    case "live":
      notify(
        "Live Video চালু করতে LiveKit সার্ভার ও credentials প্রয়োজন।"
      );
      break;

    case "messenger":
      notify(
        "Messenger ফিচার এখনো সম্পূর্ণ সংযুক্ত করা হয়নি।"
      );
      break;

    case "friends":
      notify(
        "Friends ফিচার এখনো সম্পূর্ণ সংযুক্ত করা হয়নি।"
      );
      break;

    case "stories":
      notify(
        "Stories ফিচার এখনো সম্পূর্ণ সংযুক্ত করা হয়নি।"
      );
      break;

    case "groups":
      notify(
        "Global Groups ফিচার এখনো সম্পূর্ণ সংযুক্ত করা হয়নি।"
      );
      break;

    case "education":
      notify(
        "Education বিভাগ এখনো সম্পূর্ণ সংযুক্ত করা হয়নি।"
      );
      break;

    case "news":
      notify(
        "World News বিভাগ এখনো সম্পূর্ণ সংযুক্ত করা হয়নি।"
      );
      break;

    case "ai":
      notify(
        "AYNA AI এখনো সংযুক্ত করা হয়নি।"
      );
      break;

    case "settings":
      toggleMenu();
      break;

    case "profile":
      if (!currentUser) {
        openAuthModal("login");
      } else {
        notify(
          "আপনার Profile: " +
          (currentUser.displayName || "AYNA BOOK USER")
        );
      }
      break;

    case "explore":
      $("feed")?.scrollIntoView({
        behavior: "smooth"
      });
      break;

    case "saved":
      notify(
        "Saved Posts ফিচার এখনো তৈরি হয়নি।"
      );
      break;

    case "privacy":
      notify(
        "Privacy & Security সেটিংস পরবর্তী ধাপে তৈরি হবে।"
      );
      break;

    case "help":
      notify(
        "Help Center পরবর্তী ধাপে তৈরি হবে।"
      );
      break;

    default:
      notify(
        "এই ফিচারটি এখনো সংযুক্ত করা হয়নি।"
      );
  }
}

/* =========================================================
   27. EVENT LISTENERS
========================================================= */

function bindEvents() {
  $("loginButton")?.addEventListener(
    "click",
    () => openAuthModal("login")
  );

  $("registerButton")?.addEventListener(
    "click",
    () => openAuthModal("register")
  );

  $("logoutButton")?.addEventListener(
    "click",
    logout
  );

  $("authForm")?.addEventListener(
    "submit",
    handleAuthSubmit
  );

  $("switchAuth")?.addEventListener(
    "click",
    () => {
      openAuthModal(
        authMode === "login"
          ? "register"
          : "login"
      );
    }
  );

  $("closeAuth")?.addEventListener(
    "click",
    closeAuthModal
  );

  $("menuButton")?.addEventListener(
    "click",
    toggleMenu
  );

  $("closeMenu")?.addEventListener(
    "click",
    closeMenu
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
    handleFileSelection
  );

  $("audioInput")?.addEventListener(
    "change",
    handleFileSelection
  );

  $("videoInput")?.addEventListener(
    "change",
    handleFileSelection
  );

  $("liveButton")?.addEventListener(
    "click",
    () => handleFeature("live")
  );

  document.querySelectorAll("[data-feature]").forEach(
    (button) => {
      button.addEventListener("click", () => {
        handleFeature(button.dataset.feature);
      });
    }
  );

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAuthModal();
      closeMenu();
    }
  });
}

/* =========================================================
   28. START APPLICATION
========================================================= */

async function startApplication() {
  try {
    bindEvents();

    await waitForFirebase();

    onAuthStateChanged(
      auth,
      (user) => {
        updateUserInterface(user);
      },
      (error) => {
        console.error(
          "Authentication State Error:",
          error
        );

        notify(
          "Login অবস্থা যাচাই করা যায়নি। Firebase পরীক্ষা করুন।"
        );
      }
    );

    console.info(
      `${APP_NAME} initialized.`
    );

  } catch (error) {
    console.error(
      "AYNA BOOK Initialization Error:",
      error
    );

    notify(
      "AYNA BOOK চালু হয়নি। Firebase Configuration পরীক্ষা করুন।"
    );
  }
}

startApplication();

/* =========================================================
   END OF AYNA BOOK APP.JS
========================================================= */
