
/* =====================================================
   AYNA BOOK — MAIN APPLICATION ENGINE
   Version: 2.2.0
   Firebase SDK: 13.5.0

   Existing engines:
   Firebase, Core, Auth, User, Database, Post
===================================================== */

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

/* 1. FIREBASE VALIDATION */

if (!app || !auth || !database || !storage) {
  throw new Error("AYNA: Firebase services are unavailable.");
}

export const AYNA_APP_VERSION = "2.2.0";

/* 2. AUTH ENGINE */

export const aynaAuth = createAynaAuthEngine({
  auth,
  rememberUser: true,
  language: "bn"
});

/* 3. CORE ENGINE */

export const aynaCore = createAynaCore({
  auth: aynaAuth.adapter,
  navigatorRef: typeof navigator !== "undefined" ? navigator : null,
  eventTarget: typeof window !== "undefined" ? window : null,

  onStateChange(state) {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.aynaPhase = state.phase;
    }
  }
});

/* 4. USER ENGINE */

export const aynaUser = createAynaUserEngine({
  auth,
  database,
  aynaAuth,
  aynaCore
});

/* 5. DATABASE ENGINE */

export const aynaDatabase = createAynaDatabaseEngine({
  auth,
  database,
  aynaAuth,
  aynaCore
});

/* 6. POST ENGINE */

export const aynaPost = createAynaPostEngine({
  auth,
  database,
  aynaAuth,
  aynaUser,
  aynaDatabase,
  aynaCore
});

/* 7. ENGINE REGISTRY */

export const aynaEngines = Object.freeze({
  core: aynaCore,
  auth: aynaAuth,
  user: aynaUser,
  database: aynaDatabase,
  post: aynaPost
});

/* 8. STARTUP STATE */

const startup = {
  ready: false,
  starting: false,
  error: null,
  startedAt: null
};

/* 9. ENGINE VALIDATION */

function validateEngines() {
  const required = {
    auth: ["initialize", "register", "login", "logout", "getCurrentUser"],
    user: ["createProfile", "getProfile", "ensureProfile"],
    database: ["readMyProfile", "readPosts", "readPost"],
    post: ["createPost", "getFeed", "editPost", "deletePost"]
  };

  for (const [engineName, methods] of Object.entries(required)) {
    const engine = aynaEngines[engineName];

    if (!engine) {
      throw new Error("Missing engine: " + engineName);
    }

    for (const method of methods) {
      if (typeof engine[method] !== "function") {
        throw new Error(
          "Missing method: " + engineName + "." + method
        );
      }
    }
  }

  return true;
}

/* 10. START APPLICATION */

export const aynaReady = (async () => {
  try {
    startup.starting = true;

    console.info("[AYNA] Starting...");

    await authReady;
    validateEngines();

    await aynaAuth.initialize();
    await aynaCore.start();

    startup.ready = true;
    startup.starting = false;
    startup.error = null;
    startup.startedAt = Date.now();

    if (typeof document !== "undefined") {
      document.documentElement.dataset.aynaStatus = "ready";
    }

    console.info("[AYNA] Application ready.");

    return {
      success: true,
      version: AYNA_APP_VERSION
    };

  } catch (error) {
    startup.ready = false;
    startup.starting = false;
    startup.error = error;

    if (typeof document !== "undefined") {
      document.documentElement.dataset.aynaStatus = "error";
    }

    console.error("[AYNA] Startup failed:", error);
    throw error;
  }
})();

/* 11. APPLICATION STATUS */

export function getAynaAppStatus() {
  const state = aynaCore.getState?.() || {};

  return Object.freeze({
    name: "AYNA BOOK",
    version: AYNA_APP_VERSION,
    ready: startup.ready,
    starting: startup.starting,
    authenticated: Boolean(auth.currentUser),
    uid: auth.currentUser?.uid || null,
    online: state.online ?? null,
    lowData: state.lowData ?? false,
    error: startup.error?.message || null
  });
}

/* 12. NETWORK API */

export function getAynaNetworkStatus() {
  return aynaCore.refreshNetwork();
}

/* 13. LOGOUT */

export async function aynaLogout() {
  await aynaReady;
  return aynaAuth.logout();
}

/* 14. CURRENT PROFILE */

export async function getAynaCurrentProfile() {
  await aynaReady;

  if (!auth.currentUser) return null;

  return aynaUser.getProfile();
}

/* 15. NETWORK DISPLAY */

async function refreshNetworkDisplay() {
  const $ = id => document.getElementById(id);

  const set = (id, value) => {
    const el = $(id);
    if (el) el.textContent = value;
  };

  set("networkStatus", "CHECKING");
  set("internetStatus", "CHECKING");
  set("connectionType", "CHECKING");
  set("networkSpeed", "CHECKING");

  const connection =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection ||
    null;

  let reachable = false;
  const start = performance.now();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    const response = await fetch(new URL("./", location.href), {
      method: "HEAD",
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal
    });

    clearTimeout(timer);
    reachable = response.ok;

  } catch (error) {
    reachable = false;
  }

  const ping = Math.round(performance.now() - start);
  const online = Boolean(navigator.onLine && reachable);

  set("networkStatus", online ? "ONLINE" : "NOT VERIFIED");
  set("internetStatus", online ? "SERVER REACHABLE" : "UNAVAILABLE");

  set(
    "connectionType",
    connection?.effectiveType ||
    connection?.type ||
    "NOT REPORTED"
  );

  set(
    "networkSpeed",
    Number.isFinite(connection?.downlink)
      ? connection.downlink + " Mbps (ESTIMATED)"
      : "NOT AVAILABLE"
  );

  set(
    "dataSaverStatus",
    connection?.saveData ? "ENABLED" : "NORMAL"
  );

  set(
    "connectionLabel",
    online ? "● AYNA SERVER ONLINE" : "● CONNECTION CHECK"
  );

  set("satelliteStatus", "NOT VERIFIED");

  set(
    "networkMessage",
    online
      ? "AYNA সার্ভারে সংযোগ পাওয়া গেছে। আনুমানিক Ping: " +
        ping + " ms. Satellite status আলাদাভাবে যাচাই করতে হবে।"
      : "AYNA সার্ভারে সংযোগ পাওয়া যায়নি। Mobile Data অথবা Wi-Fi পরীক্ষা করুন।"
  );

  return { online, reachable, ping };
}

/* 16. PAGE NAVIGATION */

function navigatePage(page) {
  const target = document.getElementById(page);

  if (!target || !target.classList.contains("page")) {
    console.warn("[AYNA] Page not found:", page);
    return;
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

  document.getElementById("sideMenu")?.classList.remove("open");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* 17. SATELLITE STATUS */

function checkSatellite() {
  const set = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  set("satelliteStatus", "NOT VERIFIED");

  set(
    "satelliteDetails",
    "Banglalink/Mukto provider verification is required."
  );

  set(
    "networkMessage",
    "সাধারণ Internet connection দিয়ে Starlink সংযোগ নিশ্চিত করা যায় না।"
  );

  showToast(
    "স্যাটেলাইট সংযোগ Mukto অথবা Banglalink থেকে যাচাই করুন।"
  );
}

/* 18. TOAST MESSAGE */

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3500);
}

/* 19. EXPLORE FEED */

async function loadExplore() {
  await aynaReady;

  if (!auth.currentUser) {
    throw new Error("পোস্ট দেখতে আগে Login করুন।");
  }

  const posts = await aynaPost.getFeed({ limit: 20 });

  const panel = document.getElementById("aynaExploreFeed");
  if (!panel) return;

  panel.replaceChildren();

  if (!posts.length) {
    panel.textContent = "এখনো কোনো পোস্ট নেই।";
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

  showToast(posts.length + "টি পোস্ট পাওয়া গেছে।");
}

/* 20. EVENT ACTION HANDLER */

async function handleAction(action, detail = {}) {
  try {
    switch (action) {

      case "publish-post": {
        await aynaReady;

        if (!auth.currentUser) {
          throw new Error("পোস্ট প্রকাশের আগে Login করুন।");
        }

        const content = String(detail.content || "").trim();

        if (!content) {
          throw new Error("পোস্টের লেখা লিখুন।");
        }

        const result = await aynaPost.createPost({
          text: content
        });

        const status = document.getElementById("publishStatus");

        if (status) {
          status.textContent =
            "পোস্ট প্রকাশিত হয়েছে। ID: " + result.postId;
        }

        const input = document.getElementById("postText");
        if (input) input.value = "";

        showToast("পোস্ট সফলভাবে প্রকাশিত হয়েছে।");
        break;
      }

      case "load-explore":
        await loadExplore();
        break;

      case "check-satellite":
        checkSatellite();
        break;

      case "refresh-network":
        await refreshNetworkDisplay();
        break;

      case "ai-request":
        throw new Error(
          "AI backend/API এখনো সংযুক্ত করা হয়নি।"
        );

      case "open-messenger":
        throw new Error(
          "Messenger-এর জন্য messaging backend প্রয়োজন।"
        );

      case "load-news":
        throw new Error(
          "News API এখনো সংযুক্ত করা হয়নি।"
        );

      case "open-education":
        showToast("Education section খুলুন।");
        break;

      case "open-account":
        showToast("Account settings service এখনো তৈরি হয়নি।");
        break;

      case "security-settings":
        showToast("Security settings service এখনো তৈরি হয়নি।");
        break;

      case "notifications":
        showToast("Notification service এখনো সংযুক্ত হয়নি।");
        break;

      default:
        showToast("এই ফিচারের সার্ভিস এখনো সংযুক্ত নয়।");
    }

  } catch (error) {
    console.error("[AYNA] Action failed:", error);

    const status = document.getElementById("publishStatus");

    if (action === "publish-post" && status) {
      status.textContent = error.message;
    }

    showToast(error.message || "কাজটি সম্পন্ন হয়নি।");
  }
}

/* 21. USER INTERFACE INITIALIZATION */

function initializeUI() {
  if (document.documentElement.dataset.aynaUIReady === "true") {
    return;
  }

  document.documentElement.dataset.aynaUIReady = "true";

  /* Navigation */

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      navigatePage(button.dataset.page);
    });
  });

  /* Menu */

  document.getElementById("menuToggle")?.addEventListener("click", () => {
    document.getElementById("sideMenu")?.classList.toggle("open");
  });

  /* Network */

  document.getElementById("refreshNetwork")?.addEventListener(
    "click",
    async () => {
      const button = document.getElementById("refreshNetwork");
      button.disabled = true;

      try {
        await refreshNetworkDisplay();
        showToast("Network পরীক্ষা সম্পন্ন।");
      } finally {
        button.disabled = false;
      }
    }
  );

  window.addEventListener("online", refreshNetworkDisplay);
  window.addEventListener("offline", refreshNetworkDisplay);

  /* Satellite */

  document.getElementById("checkSatellite")?.addEventListener(
    "click",
    checkSatellite
  );

  document.getElementById("satellitePageCheck")?.addEventListener(
    "click",
    checkSatellite
  );

  /* Profile photo */

  const photoInput = document.getElementById("photoInput");

  document.getElementById("profilePhotoButton")?.addEventListener(
    "click",
    () => photoInput?.click()
  );

  document.getElementById("changePhotoButton")?.addEventListener(
    "click",
    () => photoInput?.click()
  );

  photoInput?.addEventListener("change", event => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      showToast("৫ MB-এর মধ্যে JPG, PNG অথবা WebP ছবি নির্বাচন করুন।");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const image = document.createElement("img");
      image.src = reader.result;
      image.alt = "Profile preview";

      document.getElementById("profilePreview")?.replaceChildren(image);

      showToast("ছবির Preview তৈরি হয়েছে।");
    };

    reader.readAsDataURL(file);
  });

  /* QR modal */

  const qrModal = document.getElementById("qrModal");

  document.getElementById("qrButton")?.addEventListener("click", () => {
    qrModal?.classList.add("show");
  });

  document.getElementById("closeQr")?.addEventListener("click", () => {
    qrModal?.classList.remove("show");
  });

  qrModal?.addEventListener("click", event => {
    if (event.target === qrModal) {
      qrModal.classList.remove("show");
    }
  });

  /* Publish */

  document.getElementById("publishButton")?.addEventListener(
    "click",
    () => {
      const content =
        document.getElementById("postText")?.value?.trim() || "";

      if (!content) {
        showToast("প্রথমে পোস্ট লিখুন।");
        return;
      }

      handleAction("publish-post", { content });
    }
  );

  /* AI */

  document.getElementById("aiSubmit")?.addEventListener("click", () => {
    const prompt =
      document.getElementById("aiPrompt")?.value?.trim() || "";

    if (!prompt) {
      showToast("প্রশ্ন লিখুন।");
      return;
    }

    handleAction("ai-request", { prompt });
  });

  /* Feature buttons */

  document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
      handleAction(button.dataset.action);
    });
  });

  /* Notifications */

  document.getElementById("notificationButton")?.addEventListener(
    "click",
    () => handleAction("notifications")
  );

  refreshNetworkDisplay();
}

/* 22. PUBLIC APPLICATION API */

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

  logout: aynaLogout,

  getCurrentProfile: getAynaCurrentProfile,

  getNetworkStatus: getAynaNetworkStatus,

  refreshNetwork: refreshNetworkDisplay
});

/* 23. BROWSER ACCESS */

if (typeof window !== "undefined") {
  window.AYNA = AYNA;

  window.AYNA_NETWORK = Object.freeze({
    refresh: refreshNetworkDisplay,
    getStatus: getAynaAppStatus
  });

  window.addEventListener("ayna:action", event => {
    handleAction(event.detail?.action, event.detail || {});
  });
}

/* 24. BOOT */

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeUI, {
      once: true
    });
  } else {
    initializeUI();
  }
}

aynaReady.catch(error => {
  console.error("[AYNA] Startup error:", error);
  showToast("AYNA চালু হতে সমস্যা হয়েছে। Console পরীক্ষা করুন।");
});

/* END AYNA BOOK APP */
