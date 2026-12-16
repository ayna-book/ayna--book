
/* =========================================================
   AYNA BOOK — CENTRAL APPLICATION ENGINE
   File: app.js
   Version: 3.0.0
   Firebase SDK: Existing firebase.js configuration
   ========================================================= */

import {
  app,
  auth,
  database,
  storage,
  authReady
} from "./firebase.js";

import { createAynaCore } from "./core-engine.js";
import { createAynaAuthEngine } from "./auth-engine.js";
import { createAynaUserEngine } from "./user-engine.js";
import { createAynaDatabaseEngine } from "./database-engine.js";
import { createAynaPostEngine } from "./post-engine.js";

/* ---------------------------------------------------------
   1. FIREBASE VALIDATION
--------------------------------------------------------- */

if (!app || !auth || !database || !storage) {
  throw new Error("AYNA: Firebase services are unavailable.");
}

export const AYNA_APP_VERSION = "3.0.0";

/* ---------------------------------------------------------
   2. CREATE ENGINES
--------------------------------------------------------- */

export const aynaAuth = createAynaAuthEngine({
  auth,
  rememberUser: true,
  language: "bn"
});

export const aynaCore = createAynaCore({
  auth: aynaAuth.adapter,
  navigatorRef: typeof navigator !== "undefined" ? navigator : null,
  eventTarget: typeof window !== "undefined" ? window : null,

  onStateChange(state) {
    document.documentElement.dataset.aynaPhase =
      state.phase || "unknown";
  }
});

export const aynaUser = createAynaUserEngine({
  auth,
  database,
  aynaAuth,
  aynaCore
});

export const aynaDatabase = createAynaDatabaseEngine({
  auth,
  database,
  aynaAuth,
  aynaCore
});

export const aynaPost = createAynaPostEngine({
  auth,
  database,
  aynaAuth,
  aynaUser,
  aynaDatabase,
  aynaCore
});

export const aynaEngines = Object.freeze({
  core: aynaCore,
  auth: aynaAuth,
  user: aynaUser,
  database: aynaDatabase,
  post: aynaPost
});

/* ---------------------------------------------------------
   3. APPLICATION STATE
--------------------------------------------------------- */

const startup = {
  ready: false,
  starting: false,
  error: null,
  startedAt: null
};

const $ = id => document.getElementById(id);

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = String(value);
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = String(message);
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3200);
}

/* ---------------------------------------------------------
   4. VALIDATE ENGINE METHODS
--------------------------------------------------------- */

function validateEngines() {
  const required = {
    auth: [
      "initialize",
      "register",
      "login",
      "logout",
      "getCurrentUser"
    ],
    user: [
      "createProfile",
      "getProfile",
      "ensureProfile"
    ],
    database: [
      "readMyProfile",
      "readPosts",
      "readPost"
    ],
    post: [
      "createPost",
      "getFeed",
      "editPost",
      "deletePost"
    ]
  };

  for (const [engineName, methods] of Object.entries(required)) {
    const engine = aynaEngines[engineName];

    if (!engine) {
      throw new Error("Missing engine: " + engineName);
    }

    for (const method of methods) {
      if (typeof engine[method] !== "function") {
        throw new Error(
          `Missing method: ${engineName}.${method}`
        );
      }
    }
  }

  return true;
}

/* ---------------------------------------------------------
   5. STARTUP
--------------------------------------------------------- */

export const aynaReady = (async () => {
  startup.starting = true;

  try {
    console.info("[AYNA] Starting application...");

    await authReady;
    validateEngines();

    await aynaAuth.initialize();
    await aynaCore.start();

    startup.ready = true;
    startup.starting = false;
    startup.error = null;
    startup.startedAt = new Date().toISOString();

    document.documentElement.dataset.aynaStatus = "ready";

    console.info("[AYNA] Application ready.");

    return {
      success: true,
      version: AYNA_APP_VERSION
    };

  } catch (error) {
    startup.ready = false;
    startup.starting = false;
    startup.error = error;

    document.documentElement.dataset.aynaStatus = "error";

    console.error("[AYNA] Startup failed:", error);

    throw error;
  }
})();

/* ---------------------------------------------------------
   6. STATUS API
--------------------------------------------------------- */

export function getAynaAppStatus() {
  return {
    name: "AYNA BOOK",
    version: AYNA_APP_VERSION,
    ready: startup.ready,
    starting: startup.starting,
    authenticated: Boolean(auth.currentUser),
    uid: auth.currentUser?.uid || null,
    error: startup.error?.message || null
  };
}

/* ---------------------------------------------------------
   7. NETWORK CHECK
--------------------------------------------------------- */

export async function refreshNetworkDisplay() {
  setText("networkStatus", "CHECKING");
  setText("internetStatus", "CHECKING");

  const connection =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection ||
    null;

  let reachable = false;
  let ping = null;

  const start = performance.now();
  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    7000
  );

  try {
    const response = await fetch("./", {
      method: "HEAD",
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal
    });

    reachable = response.ok;
    ping = Math.round(performance.now() - start);

  } catch (error) {
    reachable = false;

  } finally {
    clearTimeout(timer);
  }

  const online = navigator.onLine && reachable;

  setText("networkStatus", online ? "ONLINE" : "NOT VERIFIED");

  setText(
    "internetStatus",
    online ? "SERVER REACHABLE" : "UNAVAILABLE"
  );

  setText(
    "connectionType",
    connection?.effectiveType ||
    connection?.type ||
    "NOT REPORTED"
  );

  setText(
    "networkSpeed",
    Number.isFinite(connection?.downlink)
      ? `${connection.downlink} Mbps (ESTIMATED)`
      : "NOT AVAILABLE"
  );

  setText(
    "dataSaverStatus",
    connection?.saveData ? "ENABLED" : "NORMAL"
  );

  setText(
    "connectionLabel",
    online ? "● AYNA SERVER ONLINE" : "● CONNECTION NOT VERIFIED"
  );

  setText("satelliteStatus", "NOT VERIFIED");

  setText(
    "networkMessage",
    online
      ? `AYNA সার্ভারে সংযোগ পাওয়া গেছে। আনুমানিক Ping: ${ping} ms।`
      : "AYNA সার্ভারে সংযোগ পাওয়া যায়নি। Internet পরীক্ষা করুন।"
  );

  return { online, reachable, ping };
}

/* ---------------------------------------------------------
   8. PAGE NAVIGATION
--------------------------------------------------------- */

function navigatePage(page) {
  const target = $(page);

  if (!target || !target.classList.contains("page")) {
    console.warn("[AYNA] Page not found:", page);
    showToast("এই পেজ পাওয়া যায়নি।");
    return false;
  }

  document.querySelectorAll(".page").forEach(section => {
    section.classList.remove("active");
  });

  target.classList.add("active");

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  $("sideMenu")?.classList.remove("open");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  return true;
}

/* ---------------------------------------------------------
   9. SATELLITE STATUS
--------------------------------------------------------- */

function checkSatellite() {
  setText("satelliteStatus", "NOT VERIFIED");

  setText(
    "satelliteDetails",
    "সরাসরি Satellite সংযোগ যাচাই করার Provider API নেই।"
  );

  setText(
    "networkMessage",
    "সাধারণ Internet পরীক্ষা করা যায়; Starlink সক্রিয় করা যায় না।"
  );

  showToast(
    "Satellite পরিষেবা Provider-এর মাধ্যমে যাচাই করতে হবে।"
  );
}

/* ---------------------------------------------------------
   10. EXPLORE FEED
--------------------------------------------------------- */

async function loadExplore() {
  await aynaReady;

  if (!auth.currentUser) {
    throw new Error("পোস্ট দেখতে আগে Login করুন।");
  }

  const posts = await aynaPost.getFeed({ limit: 20 });

  const panel = $("aynaExploreFeed");
  if (!panel) return;

  panel.replaceChildren();

  if (!Array.isArray(posts) || posts.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "এখনো কোনো পোস্ট পাওয়া যায়নি।";
    panel.append(empty);
    return;
  }

  posts.forEach(post => {
    const article = document.createElement("article");
    article.className = "feed-post";

    const author = document.createElement("strong");
    author.textContent = post.authorName || "AYNA MEMBER";

    const content = document.createElement("p");
    content.textContent = post.text || "";

    article.append(author, content);
    panel.append(article);
  });

  showToast(`${posts.length}টি পোস্ট পাওয়া গেছে।`);
}

/* ---------------------------------------------------------
   11. PUBLISH TEXT POST
--------------------------------------------------------- */

async function publishPost() {
  const button = $("publishButton");
  const status = $("publishStatus");
  const input = $("postText");

  const content = input?.value?.trim() || "";

  if (!content) {
    showToast("প্রথমে পোস্ট লিখুন।");
    return;
  }

  if (button) button.disabled = true;
  if (status) status.textContent = "পোস্ট প্রকাশ করা হচ্ছে...";

  try {
    await aynaReady;

    if (!auth.currentUser) {
      throw new Error("পোস্ট প্রকাশের আগে Login করুন।");
    }

    const result = await aynaPost.createPost({
      text: content
    });

    if (input) input.value = "";

    if (status) {
      status.textContent = "পোস্ট প্রকাশ সফল হয়েছে।";
    }

    showToast("পোস্ট প্রকাশিত হয়েছে।");

    console.info("[AYNA] Post created:", result);

  } catch (error) {
    console.error("[AYNA] Publish error:", error);

    if (status) {
      status.textContent = error.message || "পোস্ট প্রকাশ হয়নি।";
    }

    showToast(error.message || "পোস্ট প্রকাশ করা যায়নি।");

  } finally {
    if (button) button.disabled = false;
  }
}

/* ---------------------------------------------------------
   12. MEDIA PREVIEW
   This selects and previews local files only.
   It does NOT upload them to Firebase Storage.
--------------------------------------------------------- */

let selectedMediaType = null;
let previewObjectURL = null;

function openMediaPicker(type) {
  if (type === "live") {
    showToast(
      "Live Video চালাতে Streaming Server ও Token API প্রয়োজন।"
    );
    return;
  }

  const input = $("mediaInput");
  if (!input) {
    showToast("Media input পাওয়া যায়নি।");
    return;
  }

  selectedMediaType = type;

  const accept = {
    photo: "image/jpeg,image/png,image/webp",
    video: "video/mp4,video/webm,video/quicktime",
    audio: "audio/mpeg,audio/mp4,audio/wav,audio/ogg"
  };

  input.accept = accept[type] || "";
  input.value = "";
  input.click();
}

function renderMediaPreview(file) {
  const preview = $("mediaPreview");
  if (!preview) return;

  if (previewObjectURL) {
    URL.revokeObjectURL(previewObjectURL);
    previewObjectURL = null;
  }

  preview.replaceChildren();

  const maxSize = selectedMediaType === "video"
    ? 100 * 1024 * 1024
    : selectedMediaType === "audio"
      ? 20 * 1024 * 1024
      : 5 * 1024 * 1024;

  if (file.size > maxSize) {
    showToast("ফাইলের আকার অনুমোদিত সীমার বেশি।");
    return;
  }

  const allowed = {
    photo: file.type.startsWith("image/"),
    video: file.type.startsWith("video/"),
    audio: file.type.startsWith("audio/")
  };

  if (!allowed[selectedMediaType]) {
    showToast("সঠিক Media File নির্বাচন করুন।");
    return;
  }

  previewObjectURL = URL.createObjectURL(file);

  const label = document.createElement("p");
  label.textContent =
    `${file.name} — ${(file.size / 1024 / 1024).toFixed(2)} MB`;

  preview.append(label);

  let media;

  if (selectedMediaType === "photo") {
    media = document.createElement("img");
    media.alt = "Selected photo preview";
  } else if (selectedMediaType === "video") {
    media = document.createElement("video");
    media.controls = true;
    media.playsInline = true;
  } else {
    media = document.createElement("audio");
    media.controls = true;
  }

  media.src = previewObjectURL;
  preview.append(media);

  showToast("Media Preview তৈরি হয়েছে। Upload এখনো সংযুক্ত নয়।");
}

/* ---------------------------------------------------------
   13. PROFILE PHOTO PREVIEW
--------------------------------------------------------- */

function previewProfilePhoto(file) {
  if (!file) return;

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowed.includes(file.type)) {
    showToast("JPG, PNG অথবা WebP ছবি নির্বাচন করুন।");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showToast("ছবির আকার ৫ MB-এর বেশি হতে পারবে না।");
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    const image = document.createElement("img");
    image.src = reader.result;
    image.alt = "Profile photo preview";

    $("profilePreview")?.replaceChildren(image);

    showToast("ছবির Preview তৈরি হয়েছে। Firebase Upload এখনো সংযুক্ত নয়।");
  };

  reader.onerror = () => {
    showToast("ছবি পড়া যায়নি। আবার চেষ্টা করুন।");
  };

  reader.readAsDataURL(file);
}

/* ---------------------------------------------------------
   14. ACTION HANDLER
--------------------------------------------------------- */

async function handleAction(action) {
  try {
    switch (action) {

      case "load-explore":
        await loadExplore();
        break;

      case "open-messenger":
        setText(
          "chatStatus",
          "Messaging Backend এখনো সংযুক্ত হয়নি।"
        );
        showToast("Messenger Backend প্রয়োজন।");
        break;

      case "load-news":
        setText(
          "newsStatus",
          "News API এখনো সংযুক্ত হয়নি।"
        );
        showToast("News API প্রয়োজন।");
        break;

      case "open-account":
        showToast("Account Settings পেজ এখনো তৈরি হয়নি।");
        break;

      case "security-settings":
        setText(
          "securityStatus",
          "Security Settings Backend প্রয়োজন।"
        );
        showToast("Security service সংযুক্ত হয়নি।");
        break;

      case "notifications":
        showToast("Notification service এখনো সংযুক্ত হয়নি।");
        break;

      default:
        showToast("এই Action এখনো তৈরি করা হয়নি।");
    }

  } catch (error) {
    console.error("[AYNA] Action error:", action, error);
    showToast(error.message || "কাজটি সম্পন্ন হয়নি।");
  }
}

/* ---------------------------------------------------------
   15. PROFILE STATUS
--------------------------------------------------------- */

async function updateProfileStatus() {
  try {
    await aynaReady;

    if (!auth.currentUser) {
      setText("profileName", "GUEST USER");
      setText("profileStatus", "আপনি এখনো Login করেননি।");
      return;
    }

    const profile = await aynaUser.getProfile();

    setText(
      "profileName",
      profile?.fullName ||
      auth.currentUser.displayName ||
      "AYNA BOOK MEMBER"
    );

    setText(
      "profileStatus",
      "Logged in: " + (auth.currentUser.email || "Account active")
    );

  } catch (error) {
    console.warn("[AYNA] Profile status:", error);
    setText("profileStatus", "Profile তথ্য পাওয়া যায়নি।");
  }
}

/* ---------------------------------------------------------
   16. UI INITIALIZATION
--------------------------------------------------------- */

function initializeUI() {
  if (document.documentElement.dataset.aynaUIReady === "true") {
    return;
  }

  document.documentElement.dataset.aynaUIReady = "true";

  /* PAGE NAVIGATION */

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      navigatePage(button.dataset.page);
    });
  });

  /* MENU */

  $("menuToggle")?.addEventListener("click", () => {
    $("sideMenu")?.classList.toggle("open");
  });

  document.addEventListener("click", event => {
    const menu = $("sideMenu");
    const toggle = $("menuToggle");

    if (
      menu?.classList.contains("open") &&
      !menu.contains(event.target) &&
      !toggle?.contains(event.target)
    ) {
      menu.classList.remove("open");
    }
  });

  /* NETWORK */

  $("refreshNetwork")?.addEventListener("click", async () => {
    const button = $("refreshNetwork");
    button.disabled = true;

    try {
      const result = await refreshNetworkDisplay();

      showToast(
        result.online
          ? "Network পরীক্ষা সম্পন্ন।"
          : "Internet সংযোগ যাচাই করা যায়নি।"
      );

    } finally {
      button.disabled = false;
    }
  });

  window.addEventListener("online", refreshNetworkDisplay);
  window.addEventListener("offline", refreshNetworkDisplay);

  /* SATELLITE */

  $("checkSatellite")?.addEventListener("click", checkSatellite);
  $("satellitePageCheck")?.addEventListener("click", checkSatellite);

  /* PROFILE PHOTO */

  $("profilePhotoButton")?.addEventListener("click", () => {
    $("photoInput")?.click();
  });

  $("changePhotoButton")?.addEventListener("click", () => {
    $("photoInput")?.click();
  });

  $("photoInput")?.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (file) previewProfilePhoto(file);
  });

  /* MEDIA PICKER */

  document.querySelectorAll("[data-media]").forEach(button => {
    button.addEventListener("click", () => {
      openMediaPicker(button.dataset.media);
    });
  });

  $("mediaInput")?.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (file) renderMediaPreview(file);
  });

  /* PUBLISH */

  $("publishButton")?.addEventListener("click", publishPost);

  /* QR MODAL */

  $("qrButton")?.addEventListener("click", () => {
    $("qrModal")?.classList.add("show");
    $("qrModal")?.setAttribute("aria-hidden", "false");
    showToast("QR Generator এখনো সংযুক্ত নয়।");
  });

  $("closeQr")?.addEventListener("click", closeQrModal);

  $("qrModal")?.addEventListener("click", event => {
    if (event.target === $("qrModal")) closeQrModal();
  });

  function closeQrModal() {
    $("qrModal")?.classList.remove("show");
    $("qrModal")?.setAttribute("aria-hidden", "true");
  }

  /* AI */

  $("aiSubmit")?.addEventListener("click", () => {
    const prompt = $("aiPrompt")?.value?.trim();

    if (!prompt) {
      showToast("প্রশ্ন লিখুন।");
      return;
    }

    setText(
      "aiResponse",
      "AI Backend/API সংযুক্ত না থাকায় উত্তর তৈরি করা যাচ্ছে না।"
    );

    showToast("AI API প্রয়োজন।");
  });

  /* DATA ACTIONS */

  document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
      handleAction(button.dataset.action);
    });
  });

  /* NOTIFICATION */

  $("notificationButton")?.addEventListener("click", () => {
    handleAction("notifications");
  });

  /* LOGOUT */

  $("logoutButton")?.addEventListener("click", async () => {
    if (!auth.currentUser) {
      showToast("আপনি Login করেননি।");
      return;
    }

    const button = $("logoutButton");
    button.disabled = true;

    try {
      await aynaReady;
      await aynaAuth.logout();

      setText("profileName", "GUEST USER");
      setText("profileStatus", "আপনি Logout করেছেন।");

      showToast("Logout সম্পন্ন হয়েছে।");

    } catch (error) {
      showToast(error.message || "Logout করা যায়নি।");

    } finally {
      button.disabled = false;
    }
  });

  /* INITIAL STATUS */

  refreshNetworkDisplay();
  updateProfileStatus();

  if (auth.onAuthStateChanged) {
    auth.onAuthStateChanged(() => {
      updateProfileStatus();
    });
  }
}

/* ---------------------------------------------------------
   17. PUBLIC AYNA API
--------------------------------------------------------- */

export const AYNA = Object.freeze({
  app,
  auth,
  database,
  storage,

  core: aynaCore,
  authEngine: aynaAuth,
  user: aynaUser,
  databaseEngine: aynaDatabase,
  post: aynaPost,

  engines: aynaEngines,
  ready: aynaReady,

  status: getAynaAppStatus,
  refreshNetwork: refreshNetworkDisplay,

  logout: () => aynaAuth.logout()
});

if (typeof window !== "undefined") {
  window.AYNA = AYNA;
}

/* ---------------------------------------------------------
   18. BOOT
--------------------------------------------------------- */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeUI,
    { once: true }
  );
} else {
  initializeUI();
}

aynaReady
  .then(() => {
    console.info("[AYNA] Ready:", AYNA_APP_VERSION);
    updateProfileStatus();
  })
  .catch(error => {
    console.error("[AYNA] Startup failed:", error);
    showToast("AYNA চালু হতে সমস্যা হয়েছে। Firebase ও Console পরীক্ষা করুন।");
  });

/* END AYNA BOOK APPLICATION */
