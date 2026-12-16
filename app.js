
/* =========================================================
   AYNA BOOK — CENTRAL APPLICATION ENGINE
   Version: 5.0.0
   Firebase SDK: 13.5.0
   Compatible with existing AYNA engines
========================================================= */

import {
  app,
  auth,
  database,
  storage,
  authReady
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import { createAynaCore } from "./core-engine.js";
import { createAynaAuthEngine } from "./auth-engine.js";
import { createAynaUserEngine } from "./user-engine.js";
import { createAynaDatabaseEngine } from "./database-engine.js";
import { createAynaPostEngine } from "./post-engine.js";
import {
  createAynaMasterControlEngine
} from "./ayna-master-control-engine.js";

/* =========================================================
   1. FIREBASE VALIDATION
========================================================= */

if (!app || !auth || !database || !storage) {
  throw new Error("AYNA: Firebase services unavailable.");
}

export const AYNA_APP_VERSION = "5.0.0";

const $ = id => document.getElementById(id);

function setText(id, value) {
  const element = $(id);

  if (element) {
    element.textContent = String(value ?? "");
  }
}

function safeError(error) {
  return error?.message || "কাজটি সম্পন্ন করা যায়নি।";
}

/* =========================================================
   2. TOAST MESSAGE
========================================================= */

let toastTimer = null;

function showToast(message) {
  const toast = $("toast");

  if (!toast) {
    console.info("[AYNA]", message);
    return;
  }

  toast.textContent = String(message);
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3200);
}

/* =========================================================
   3. CREATE CORE ENGINES
========================================================= */

export const aynaAuth = createAynaAuthEngine({
  auth,
  rememberUser: true,
  language: "bn"
});

export const aynaCore = createAynaCore({
  auth: aynaAuth.adapter,
  navigatorRef: globalThis.navigator,
  eventTarget: globalThis.window,

  onStateChange(state) {
    document.documentElement.dataset.aynaPhase =
      state?.phase || "unknown";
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

/* =========================================================
   4. MASTER CONTROL
========================================================= */

export const aynaMaster = createAynaMasterControlEngine({
  appName: "AYNA BOOK",
  version: "1.1.0",

  getCoreState: () => aynaCore.getState(),

  services: {
    auth,
    database,
    storage
  }
});

/* Register Core */

aynaMaster.registerEngine(
  "core",
  aynaCore,
  ["start", "stop", "getState", "subscribe"]
);

/* Register Authentication */

aynaMaster.registerEngine(
  "auth",
  aynaAuth,
  [
    "initialize",
    "register",
    "login",
    "logout",
    "getCurrentUser",
    "observeAuth"
  ]
);

/* Register User */

aynaMaster.registerEngine(
  "user",
  aynaUser,
  [
    "createProfile",
    "ensureProfile",
    "getProfile",
    "updateProfileName"
  ]
);

/* Register Database */

aynaMaster.registerEngine(
  "database",
  aynaDatabase,
  [
    "readMyProfile",
    "readPosts",
    "readPost",
    "updateMyProfileName"
  ]
);

/* Register Posts */

aynaMaster.registerEngine(
  "post",
  aynaPost,
  [
    "createPost",
    "getFeed",
    "getPost",
    "editPost",
    "deletePost",
    "observeFeed"
  ]
);

/* =========================================================
   5. APPLICATION STATE
========================================================= */

const startup = {
  ready: false,
  starting: false,
  error: null,
  startedAt: null
};

/* =========================================================
   6. ENGINE DIAGNOSTICS
========================================================= */

export function validateEngines() {
  const report = aynaMaster.runDiagnostics({
    documentRef: null
  });

  const failed = report.engines.filter(
    item => !item.healthy
  );

  if (failed.length > 0) {
    throw new Error(
      "Engine validation failed: " +
      failed.map(item => item.name).join(", ")
    );
  }

  if (report.missingServices.length > 0) {
    throw new Error(
      "Required Firebase service missing: " +
      report.missingServices.join(", ")
    );
  }

  return report;
}

/* =========================================================
   7. APPLICATION STARTUP
========================================================= */

export const aynaReady = (async () => {
  if (startup.starting) {
    return { success: false, message: "Already starting." };
  }

  startup.starting = true;

  try {
    console.info("[AYNA] Starting application...");

    await authReady;

    await aynaAuth.initialize();

    validateEngines();

    await aynaCore.start();

    startup.ready = true;
    startup.starting = false;
    startup.error = null;
    startup.startedAt = new Date().toISOString();

    document.documentElement.dataset.aynaStatus = "ready";

    const report = aynaMaster.start();

    console.info("[AYNA MASTER] Startup diagnostics:", report);

    return {
      success: true,
      version: AYNA_APP_VERSION,
      diagnostics: report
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

/* =========================================================
   8. PUBLIC STATUS
========================================================= */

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

/* =========================================================
   9. NETWORK CHECK
========================================================= */

export async function refreshNetworkDisplay() {
  setText("networkStatus", "CHECKING");
  setText("internetStatus", "CHECKING");

  const nav = globalThis.navigator;

  const connection =
    nav?.connection ||
    nav?.mozConnection ||
    nav?.webkitConnection ||
    null;

  let reachable = false;
  let ping = null;

  const startedAt = performance.now();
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
    ping = Math.round(performance.now() - startedAt);

  } catch (error) {
    console.warn("[AYNA] Network check:", error);

  } finally {
    clearTimeout(timer);
  }

  const online = Boolean(nav?.onLine && reachable);

  setText(
    "networkStatus",
    online ? "ONLINE" : "NOT VERIFIED"
  );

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
    online
      ? "● AYNA SERVER ONLINE"
      : "● CONNECTION NOT VERIFIED"
  );

  setText("satelliteStatus", "NOT VERIFIED");

  setText(
    "networkMessage",
    online
      ? `AYNA সার্ভারে সংযোগ পাওয়া গেছে। Ping: ${ping} ms।`
      : "AYNA সার্ভারে সংযোগ যাচাই করা যায়নি।"
  );

  return {
    online,
    reachable,
    ping,
    connectionType: connection?.effectiveType || "unknown"
  };
}

/* =========================================================
   10. PAGE NAVIGATION
========================================================= */

export function navigatePage(page) {
  const target = $(page);

  if (!target || !target.classList.contains("page")) {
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

/* =========================================================
   11. SATELLITE INFORMATION
========================================================= */

function checkSatellite() {
  setText("satelliteStatus", "NOT VERIFIED");

  setText(
    "satelliteDetails",
    "Satellite Provider API সংযুক্ত নেই।"
  );

  setText(
    "networkMessage",
    "সাধারণ Internet পরীক্ষা করা যায়; এই বাটন ফোনে Satellite চালু করে না।"
  );

  showToast(
    "Satellite সংযোগ যাচাই করতে Provider-এর অনুমোদিত ব্যবস্থা প্রয়োজন।"
  );

  return {
    verified: false,
    reason: "Provider API not connected"
  };
}

/* =========================================================
   12. EXPLORE POSTS
========================================================= */

async function loadExplore() {
  await aynaReady;

  if (!auth.currentUser) {
    throw new Error("পোস্ট দেখতে আগে Login করুন।");
  }

  const posts = await aynaPost.getFeed({
    limit: 20
  });

  const panel = $("aynaExploreFeed");

  if (!panel) {
    throw new Error("Explore Feed HTML পাওয়া যায়নি।");
  }

  panel.replaceChildren();

  if (!Array.isArray(posts) || posts.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "এখনো কোনো পোস্ট পাওয়া যায়নি।";
    panel.append(empty);
    return [];
  }

  posts.forEach(post => {
    const article = document.createElement("article");
    article.className = "feed-post";

    const author = document.createElement("strong");
    author.textContent =
      post.authorName || "AYNA BOOK MEMBER";

    const content = document.createElement("p");
    content.textContent = post.text || "";

    article.append(author, content);
    panel.append(article);
  });

  showToast(`${posts.length}টি পোস্ট পাওয়া গেছে।`);

  return posts;
}

/* =========================================================
   13. CREATE TEXT POST
========================================================= */

async function publishPost() {
  const button = $("publishButton");
  const status = $("publishStatus");
  const input = $("postText");

  const content = input?.value?.trim() || "";

  if (!content) {
    showToast("প্রথমে পোস্ট লিখুন।");
    return false;
  }

  if (!auth.currentUser) {
    showToast("Post প্রকাশের আগে Login করুন।");
    return false;
  }

  if (button) button.disabled = true;

  if (status) {
    status.textContent = "পোস্ট প্রকাশ করা হচ্ছে...";
  }

  try {
    await aynaReady;

    const result = await aynaPost.createPost({
      text: content
    });

    input.value = "";

    if (status) {
      status.textContent = "পোস্ট প্রকাশ সফল হয়েছে।";
    }

    showToast("পোস্ট প্রকাশিত হয়েছে।");

    console.info("[AYNA] Post created:", result);

    return result;

  } catch (error) {
    if (status) {
      status.textContent = safeError(error);
    }

    showToast(safeError(error));

    console.error("[AYNA] Publish error:", error);

    return false;

  } finally {
    if (button) button.disabled = false;
  }
}

/* =========================================================
   14. MEDIA PREVIEW
   Note: Preview only. Firebase upload is not connected.
========================================================= */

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

  if (!preview || !file) return;

  if (previewObjectURL) {
    URL.revokeObjectURL(previewObjectURL);
    previewObjectURL = null;
  }

  preview.replaceChildren();

  const maxSize =
    selectedMediaType === "video"
      ? 100 * 1024 * 1024
      : selectedMediaType === "audio"
        ? 20 * 1024 * 1024
        : 5 * 1024 * 1024;

  if (file.size > maxSize) {
    showToast("ফাইলের আকার অনুমোদিত সীমার বেশি।");
    return;
  }

  const validType = {
    photo: file.type.startsWith("image/"),
    video: file.type.startsWith("video/"),
    audio: file.type.startsWith("audio/")
  };

  if (!validType[selectedMediaType]) {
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

  showToast(
    "Media Preview তৈরি হয়েছে। Firebase Upload এখনো সংযুক্ত নয়।"
  );
}

/* =========================================================
   15. PROFILE PHOTO PREVIEW
========================================================= */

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

    showToast(
      "ছবির Preview তৈরি হয়েছে। Firebase Upload সংযুক্ত নয়।"
    );
  };

  reader.onerror = () => {
    showToast("ছবি পড়া যায়নি।");
  };

  reader.readAsDataURL(file);
}

/* =========================================================
   16. MASTER ACTIONS
========================================================= */

async function handleAction(action) {
  switch (action) {

    case "load-explore":
      return loadExplore();

    case "open-messenger":
      setText(
        "chatStatus",
        "Messaging Backend এখনো সংযুক্ত হয়নি।"
      );
      showToast("Messenger Backend প্রয়োজন।");
      return false;

    case "load-news":
      setText(
        "newsStatus",
        "News API এখনো সংযুক্ত হয়নি।"
      );
      showToast("News API প্রয়োজন।");
      return false;

    case "open-account":
      showToast("Account Settings পেজ এখনো তৈরি হয়নি।");
      return false;

    case "security-settings":
      setText(
        "securityStatus",
        "Security Settings Backend প্রয়োজন।"
      );
      showToast("Security service সংযুক্ত হয়নি।");
      return false;

    case "notifications":
      showToast("Notification service এখনো সংযুক্ত হয়নি।");
      return false;

    default:
      throw new Error("Action পাওয়া যায়নি: " + action);
  }
}

const masterActions = [
  "load-explore",
  "open-messenger",
  "load-news",
  "open-account",
  "security-settings",
  "notifications"
];

for (const action of masterActions) {
  aynaMaster.registerAction(
    action,
    () => handleAction(action)
  );
}

/* =========================================================
   17. PROFILE STATUS
========================================================= */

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
      "Logged in: " +
      (auth.currentUser.email || "Account active")
    );

  } catch (error) {
    console.warn("[AYNA] Profile status:", error);

    setText(
      "profileStatus",
      "Profile তথ্য পাওয়া যায়নি।"
    );
  }
}

/* =========================================================
   18. INITIALIZE USER INTERFACE
========================================================= */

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

  /* MENU OPEN / CLOSE */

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

  /* NETWORK REFRESH */

  $("refreshNetwork")?.addEventListener("click", async () => {
    const button = $("refreshNetwork");

    if (button) button.disabled = true;

    try {
      const result = await refreshNetworkDisplay();

      showToast(
        result.online
          ? "Network পরীক্ষা সম্পন্ন।"
          : "Internet সংযোগ যাচাই করা যায়নি।"
      );

    } catch (error) {
      showToast(safeError(error));

    } finally {
      if (button) button.disabled = false;
    }
  });

  window.addEventListener(
    "online",
    () => refreshNetworkDisplay()
  );

  window.addEventListener(
    "offline",
    () => refreshNetworkDisplay()
  );

  /* SATELLITE */

  $("checkSatellite")?.addEventListener(
    "click",
    checkSatellite
  );

  $("satellitePageCheck")?.addEventListener(
    "click",
    checkSatellite
  );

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

  /* PUBLISH POST */

  $("publishButton")?.addEventListener("click", () => {
    publishPost();
  });

  /* QR MODAL */

  $("qrButton")?.addEventListener("click", () => {
    $("qrModal")?.classList.add("show");
    $("qrModal")?.setAttribute("aria-hidden", "false");

    showToast("QR Generator এখনো সংযুক্ত নয়।");
  });

  function closeQrModal() {
    $("qrModal")?.classList.remove("show");
    $("qrModal")?.setAttribute("aria-hidden", "true");
  }

  $("closeQr")?.addEventListener("click", closeQrModal);

  $("qrModal")?.addEventListener("click", event => {
    if (event.target === $("qrModal")) {
      closeQrModal();
    }
  });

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

  /* MASTER ACTION BUTTONS */

  document.querySelectorAll("[data-action]").forEach(button => {
    const action = button.dataset.action;

    button.dataset.masterAction = action;

    button.addEventListener("click", async () => {
      try {
        await aynaMaster.runAction(action);

      } catch (error) {
        console.error("[AYNA MASTER]", error);
        showToast(safeError(error));
      }
    });
  });

  /* NOTIFICATION */

  const notificationButton = $("notificationButton");

  if (notificationButton) {
    notificationButton.dataset.masterAction = "notifications";

    notificationButton.addEventListener("click", async () => {
      try {
        await aynaMaster.runAction("notifications");

      } catch (error) {
        showToast(safeError(error));
      }
    });
  }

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
      showToast(safeError(error));

    } finally {
      button.disabled = false;
    }
  });

  /* AUTH STATE LISTENER */

  onAuthStateChanged(
    auth,

    () => {
      updateProfileStatus();
    },

    error => {
      console.error("[AYNA] Auth state error:", error);
      setText("profileStatus", "Login status যাচাই করা যায়নি।");
    }
  );

  /* INITIAL STATUS */

  refreshNetworkDisplay().catch(error => {
    console.warn("[AYNA] Network display:", error);
  });

  updateProfileStatus();

  /* BUTTON AUDIT */

  const report = aynaMaster.runDiagnostics();

  console.info(
    "[AYNA MASTER] Button audit:",
    report.buttons
  );
}

/* =========================================================
   19. PUBLIC AYNA API
========================================================= */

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

  master: aynaMaster,
  engines: aynaEngines,

  ready: aynaReady,

  status: getAynaAppStatus,

  diagnostics: () => aynaMaster.runDiagnostics(),

  refreshNetwork: refreshNetworkDisplay,

  navigate: navigatePage,

  logout: () => aynaAuth.logout()

});

if (typeof window !== "undefined") {
  window.AYNA = AYNA;
}

/* =========================================================
   20. APPLICATION BOOT
========================================================= */

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeUI,
      { once: true }
    );
  } else {
    initializeUI();
  }
}

aynaReady
  .then(() => {
    console.info("[AYNA] Ready:", AYNA_APP_VERSION);
    updateProfileStatus();
  })
  .catch(error => {
    console.error("[AYNA] Startup failed:", error);

    showToast(
      "AYNA চালু হতে সমস্যা হয়েছে। Firebase ও Console পরীক্ষা করুন।"
    );
  });

/* =========================================================
   END — AYNA BOOK CENTRAL APPLICATION ENGINE
========================================================= */
