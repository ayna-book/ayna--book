
/* =========================================================
   AYNA BOOK — MAIN APPLICATION ENGINE
   Version: 3.0.0
   Firebase SDK: 13.5.0

   CONNECTED MODULES:
   - firebase.js
   - auth-engine.js
   - user-engine.js
   - core-engine.js

   HTML: index.html
========================================================= */

"use strict";

/* =========================================================
   1. IMPORT CENTRAL ENGINES
========================================================= */

import {
  app,
  auth,
  database,
  storage,
  firestore,
  authReady,
  getFirebaseStatus
} from "./firebase.js";

import {
  createAynaAuthEngine
} from "./auth-engine.js";

import {
  createAynaUserEngine
} from "./user-engine.js";

import {
  createAynaCore
} from "./core-engine.js";

/* =========================================================
   2. CREATE AUTH ENGINE
========================================================= */

export const aynaAuth = createAynaAuthEngine({
  auth,
  language: "bn"
});

/* =========================================================
   3. CREATE USER ENGINE
========================================================= */

export const aynaUser = createAynaUserEngine({
  auth,
  database,
  aynaAuth
});

/* =========================================================
   4. CREATE CORE ENGINE
========================================================= */

export const aynaCore = createAynaCore({
  auth: aynaAuth.adapter,
  navigatorRef: globalThis.navigator,
  eventTarget: globalThis.window
});

/* =========================================================
   5. CENTRAL APPLICATION READY
========================================================= */

export const aynaReady = (async () => {
  try {
    const firebaseResult = await authReady;

    await aynaAuth.initialize();

    await aynaCore.start();

    console.info("[AYNA] All core engines ready.");

    return Object.freeze({
      ready: true,
      firebase: firebaseResult,
      auth: true,
      user: true,
      core: true
    });

  } catch (error) {
    console.error(
      "[AYNA] Application initialization failed:",
      error
    );

    throw error;
  }
})();

/* =========================================================
   6. APPLICATION CONFIGURATION
========================================================= */

const AYNA_APP = {
  name: "AYNA BOOK",
  version: "3.0.0",

  pages: [
    "home",
    "explore",
    "create",
    "chat",
    "profile",
    "education",
    "ai",
    "satellite",
    "humanity",
    "news",
    "safety"
  ],

  currentPage: "home"
};

if (typeof window !== "undefined") {
  window.AYNA_APP = AYNA_APP;
}

/* =========================================================
   7. DOM HELPERS
========================================================= */

const $ = (selector, root = document) =>
  root.querySelector(selector);

const $$ = (selector, root = document) =>
  [...root.querySelectorAll(selector)];

function getElement(id) {
  return document.getElementById(id);
}

/* =========================================================
   8. TOAST MESSAGE
========================================================= */

function showToast(message, duration = 3000) {
  const toast = getElement("toast");

  if (!toast) {
    console.info("[AYNA]", message);
    return;
  }

  toast.textContent = String(message);
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, duration);
}

/* =========================================================
   9. PAGE NAVIGATION
========================================================= */

function openPage(pageName) {
  if (!AYNA_APP.pages.includes(pageName)) {
    showToast("এই পেজটি পাওয়া যায়নি।");
    return;
  }

  const targetPage = getElement(pageName);

  if (!targetPage || !targetPage.classList.contains("page")) {
    showToast("পেজের HTML পাওয়া যায়নি: " + pageName);
    return;
  }

  AYNA_APP.currentPage = pageName;

  $$(".page").forEach(page => {
    const active = page.id === pageName;

    page.classList.toggle("active", active);
    page.hidden = !active;
  });

  $$("[data-page]").forEach(button => {
    const active = button.dataset.page === pageName;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  const sideMenu = getElement("sideMenu");

  if (sideMenu) {
    sideMenu.classList.remove("open");
    sideMenu.setAttribute("aria-hidden", "true");
  }

  const menuButton = getElement("menuToggle");

  if (menuButton) {
    menuButton.setAttribute("aria-expanded", "false");
  }

  window.dispatchEvent(
    new CustomEvent("ayna:page-change", {
      detail: { page: pageName }
    })
  );

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

/* =========================================================
   10. MENU CONTROL
========================================================= */

function toggleMenu() {
  const menu = getElement("sideMenu");

  if (!menu) return;

  const isOpen = menu.classList.toggle("open");

  menu.setAttribute("aria-hidden", String(!isOpen));

  const button = getElement("menuToggle");

  if (button) {
    button.setAttribute(
      "aria-expanded",
      String(isOpen)
    );
  }
}

/* =========================================================
   11. NETWORK STATUS
========================================================= */

function updateNetworkStatus() {
  const connection =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection;

  const online = navigator.onLine;

  const status = getElement("networkStatus");
  const type = getElement("connectionType");
  const speed = getElement("networkSpeed");
  const saver = getElement("dataSaverStatus");
  const internet = getElement("internetStatus");
  const message = getElement("networkMessage");

  if (status) {
    status.textContent = online ? "ONLINE" : "OFFLINE";
  }

  if (internet) {
    internet.textContent = online
      ? "ইন্টারনেট সংযুক্ত"
      : "ইন্টারনেট সংযোগ নেই";
  }

  if (connection) {
    if (type) {
      type.textContent =
        connection.effectiveType || "তথ্য নেই";
    }

    if (speed) {
      speed.textContent =
        connection.downlink != null
          ? `${connection.downlink} Mbps (আনুমানিক)`
          : "গতি নির্ণয় করা যায়নি";
    }

    if (saver) {
      saver.textContent = connection.saveData
        ? "চালু"
        : "বন্ধ";
    }

  } else {
    if (type) type.textContent = "তথ্য পাওয়া যায়নি";
    if (speed) speed.textContent = "পরিমাপ সমর্থিত নয়";
    if (saver) saver.textContent = "তথ্য পাওয়া যায়নি";
  }

  if (message) {
    message.textContent = online
      ? "আপনার ডিভাইস ইন্টারনেটে সংযুক্ত।"
      : "ইন্টারনেট সংযোগ পরীক্ষা করুন।";
  }

  aynaCore.refreshNetwork();
}

window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);

/* =========================================================
   12. SATELLITE INFORMATION
========================================================= */

function checkSatellite() {
  const status = getElement("satelliteStatus");
  const details = getElement("satelliteDetails");

  const message =
    "এই ওয়েবসাইট একা ফোনের Satellite-to-Mobile সংযোগ " +
    "চালু বা নিশ্চিত করতে পারে না। অপারেটর, ফোনের সমর্থন " +
    "এবং সংশ্লিষ্ট স্যাটেলাইট সেবার অনুমোদন প্রয়োজন।";

  if (status) {
    status.textContent = "যাচাই প্রয়োজন";
  }

  if (details) {
    details.textContent = message;
  }

  showToast("স্যাটেলাইট সংযোগের তথ্য দেখানো হয়েছে।");

  window.dispatchEvent(
    new CustomEvent("ayna:satellite-check")
  );
}

/* =========================================================
   13. MEDIA SELECTION
========================================================= */

let selectedMedia = null;
let selectedMediaURL = null;

const mediaInput = getElement("mediaInput");
const mediaPreview = getElement("mediaPreview");

function clearMediaPreview() {
  if (selectedMediaURL) {
    URL.revokeObjectURL(selectedMediaURL);
    selectedMediaURL = null;
  }

  if (mediaPreview) {
    mediaPreview.replaceChildren();
  }

  selectedMedia = null;
}

function openMediaPicker(type) {
  if (!mediaInput) {
    showToast("মিডিয়া ইনপুট পাওয়া যায়নি।");
    return;
  }

  const acceptedTypes = {
    photo: "image/*",
    video: "video/*",
    audio: "audio/*"
  };

  if (type === "live") {
    showToast(
      "লাইভ ভিডিও চালুর জন্য স্ট্রিমিং সার্ভার প্রয়োজন।"
    );

    window.dispatchEvent(
      new CustomEvent("ayna:live-request")
    );

    return;
  }

  if (!acceptedTypes[type]) return;

  mediaInput.value = "";
  mediaInput.accept = acceptedTypes[type];
  mediaInput.dataset.mediaType = type;
  mediaInput.click();
}

if (mediaInput) {
  mediaInput.addEventListener("change", () => {
    const file = mediaInput.files?.[0];

    if (!file) return;

    const type = mediaInput.dataset.mediaType;

    const validTypes = {
      photo: file.type.startsWith("image/"),
      video: file.type.startsWith("video/"),
      audio: file.type.startsWith("audio/")
    };

    if (!validTypes[type]) {
      showToast("নির্বাচিত ফাইলের ধরন সঠিক নয়।");
      mediaInput.value = "";
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      showToast("ফাইলটি ৫০ MB-এর বেশি।");
      mediaInput.value = "";
      return;
    }

    clearMediaPreview();

    selectedMedia = {
      file,
      type,
      name: file.name,
      size: file.size,
      mimeType: file.type
    };

    if (mediaPreview) {
      selectedMediaURL = URL.createObjectURL(file);

      let preview;

      if (type === "photo") {
        preview = document.createElement("img");
        preview.alt = "নির্বাচিত ছবির প্রিভিউ";

      } else if (type === "video") {
        preview = document.createElement("video");
        preview.controls = true;

      } else {
        preview = document.createElement("audio");
        preview.controls = true;
      }

      preview.src = selectedMediaURL;
      preview.style.maxWidth = "100%";
      preview.style.maxHeight = "260px";

      mediaPreview.appendChild(preview);

      const fileName = document.createElement("p");
      fileName.textContent = file.name;

      mediaPreview.appendChild(fileName);
    }

    showToast("মিডিয়া নির্বাচন সম্পন্ন হয়েছে।");
  });
}

/* =========================================================
   14. PUBLISH POST REQUEST
========================================================= */

function publishPost() {
  const postText = getElement("postText");
  const publishStatus = getElement("publishStatus");

  const text = postText?.value.trim() || "";

  if (!text && !selectedMedia) {
    showToast("লেখা অথবা মিডিয়া নির্বাচন করুন।");
    return;
  }

  const postData = {
    text,
    media: selectedMedia,
    createdAt: new Date().toISOString()
  };

  if (publishStatus) {
    publishStatus.textContent =
      "পোস্ট প্রস্তুত। প্রকাশের জন্য Post Backend প্রয়োজন।";
  }

  const event = new CustomEvent("ayna:post-request", {
    detail: postData,
    cancelable: true
  });

  window.dispatchEvent(event);

  if (!event.defaultPrevented) {
    showToast(
      "পোস্ট প্রস্তুত হয়েছে; এখনো সার্ভারে সংরক্ষিত হয়নি।"
    );
  }
}

/* =========================================================
   15. PROFILE PHOTO PREVIEW
========================================================= */

function chooseProfilePhoto() {
  const input = getElement("photoInput");

  if (!input) {
    showToast("ছবি নির্বাচন করার ইনপুট পাওয়া যায়নি।");
    return;
  }

  input.accept = "image/jpeg,image/png,image/webp";
  input.click();
}

const photoInput = getElement("photoInput");

if (photoInput) {
  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("শুধু ছবি নির্বাচন করুন।");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast("ছবির আকার ৫ MB-এর মধ্যে রাখুন।");
      return;
    }

    const url = URL.createObjectURL(file);

    const profilePreview = getElement("profilePreview");
    const profilePhotoButton = getElement("profilePhotoButton");

    if (profilePreview) {
      profilePreview.replaceChildren();

      const image = document.createElement("img");
      image.src = url;
      image.alt = "Profile photo";
      image.style.maxWidth = "100%";
      image.style.maxHeight = "180px";

      profilePreview.appendChild(image);
    }

    if (profilePhotoButton) {
      profilePhotoButton.style.backgroundImage =
        `url("${url}")`;
      profilePhotoButton.style.backgroundSize = "cover";
      profilePhotoButton.style.backgroundPosition = "center";
    }

    window.dispatchEvent(
      new CustomEvent("ayna:profile-photo-selected", {
        detail: { file, url }
      })
    );

    showToast(
      "ছবির প্রিভিউ তৈরি হয়েছে। স্থায়ী সংরক্ষণের জন্য Storage Engine প্রয়োজন।"
    );
  });
}

/* =========================================================
   16. QR MODAL
========================================================= */

function openQR() {
  const modal = getElement("qrModal");

  if (!modal) {
    showToast("QR উইন্ডো পাওয়া যায়নি।");
    return;
  }

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");

  const display = getElement("qrDisplay");

  if (display) {
    display.textContent =
      "QR Generator সংযুক্ত হলে আপনার অ্যাকাউন্ট QR এখানে দেখাবে।";
  }

  window.dispatchEvent(
    new CustomEvent("ayna:qr-request")
  );
}

function closeQR() {
  const modal = getElement("qrModal");

  if (!modal) return;

  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

/* =========================================================
   17. GENERAL ACTION BUTTONS
========================================================= */

function runAction(action) {
  const actions = {
    "load-explore": () => openPage("explore"),
    "open-messenger": () => openPage("chat"),
    "open-account": () => openPage("profile"),
    "load-news": () => {
      openPage("news");
      showToast("News service এখনো সংযুক্ত হয়নি।");
    },
    "security-settings": () => openPage("safety")
  };

  if (actions[action]) {
    actions[action]();
    return;
  }

  showToast("এই কার্যক্রমটি এখনো সংযুক্ত হয়নি।");
}

/* =========================================================
   18. AI REQUEST
========================================================= */

function submitAIRequest() {
  const prompt = getElement("aiPrompt");
  const response = getElement("aiResponse");

  const question = prompt?.value.trim();

  if (!question) {
    showToast("প্রথমে আপনার প্রশ্ন লিখুন।");
    return;
  }

  if (response) {
    response.textContent =
      "AI Backend এখনো সংযুক্ত হয়নি। প্রকৃত AI উত্তর পেতে নিরাপদ AI API ও Backend প্রয়োজন।";
  }

  window.dispatchEvent(
    new CustomEvent("ayna:ai-request", {
      detail: { prompt: question }
    })
  );
}

/* =========================================================
   19. AUTHENTICATION UI
========================================================= */

async function updateProfileUI(user) {
  const nameElement = getElement("profileName");
  const statusElement = getElement("profileStatus");

  if (!user) {
    if (nameElement) {
      nameElement.textContent = "AYNA BOOK MEMBER";
    }

    if (statusElement) {
      statusElement.textContent = "আপনি Login করেননি।";
    }

    return;
  }

  if (nameElement) {
    nameElement.textContent =
      user.displayName || user.email || "AYNA MEMBER";
  }

  if (statusElement) {
    statusElement.textContent =
      user.emailVerified
        ? "Email Verified"
        : "Email Verification প্রয়োজন";
  }

  try {
    const profile = await aynaUser.getProfile(user.uid);

    if (profile) {
      if (nameElement) {
        nameElement.textContent = profile.fullName;
      }

      if (statusElement) {
        statusElement.textContent =
          `AYNA ID: ${profile.aynaId} · ${profile.plan.toUpperCase()}`;
      }
    }
  } catch (error) {
    console.warn(
      "[AYNA] Profile could not be loaded:",
      error
    );
  }
}

async function initializeAuthUI() {
  try {
    await aynaReady;

    aynaAuth.observeAuth(
      user => {
        updateProfileUI(user);
      },
      error => {
        console.error(
          "[AYNA] Auth state error:",
          error
        );

        showToast(error.message);
      }
    );

  } catch (error) {
    showToast(
      "Firebase সংযোগ প্রস্তুত হয়নি: " + error.message,
      5000
    );
  }
}

/* =========================================================
   20. LOGOUT
========================================================= */

async function logoutUserFromApp() {
  try {
    await aynaReady;

    if (!aynaAuth.getCurrentUser()) {
      showToast("আপনি ইতিমধ্যে Logout অবস্থায় আছেন।");
      return;
    }

    await aynaAuth.logout();

    showToast("আপনি নিরাপদে Logout করেছেন।");

    await updateProfileUI(null);

  } catch (error) {
    console.error("[AYNA] Logout error:", error);
    showToast(error.message);
  }
}

/* =========================================================
   21. EVENT LISTENERS
========================================================= */

document.addEventListener("click", event => {
  const target = event.target;

  if (!(target instanceof Element)) return;

  const pageButton = target.closest("[data-page]");

  if (pageButton) {
    openPage(pageButton.dataset.page);
    return;
  }

  const mediaButton = target.closest("[data-media]");

  if (mediaButton) {
    openMediaPicker(mediaButton.dataset.media);
    return;
  }

  const actionButton = target.closest("[data-action]");

  if (actionButton) {
    runAction(actionButton.dataset.action);
  }
});

getElement("menuToggle")?.addEventListener(
  "click",
  toggleMenu
);

getElement("refreshNetwork")?.addEventListener(
  "click",
  updateNetworkStatus
);

getElement("checkSatellite")?.addEventListener(
  "click",
  checkSatellite
);

getElement("satellitePageCheck")?.addEventListener(
  "click",
  checkSatellite
);

getElement("publishButton")?.addEventListener(
  "click",
  publishPost
);

getElement("profilePhotoButton")?.addEventListener(
  "click",
  chooseProfilePhoto
);

getElement("changePhotoButton")?.addEventListener(
  "click",
  chooseProfilePhoto
);

getElement("qrButton")?.addEventListener(
  "click",
  openQR
);

getElement("closeQr")?.addEventListener(
  "click",
  closeQR
);

getElement("aiSubmit")?.addEventListener(
  "click",
  submitAIRequest
);

getElement("notificationButton")?.addEventListener(
  "click",
  () => showToast(
    "Notification Engine সংযুক্ত হলে এখানে দেখা যাবে।"
  )
);

getElement("logoutButton")?.addEventListener(
  "click",
  logoutUserFromApp
);

/* =========================================================
   22. MODAL AND KEYBOARD
========================================================= */

getElement("qrModal")?.addEventListener(
  "click",
  event => {
    if (event.target.id === "qrModal") {
      closeQR();
    }
  }
);

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeQR();

    const menu = getElement("sideMenu");

    if (menu?.classList.contains("open")) {
      toggleMenu();
    }
  }
});

/* =========================================================
   23. APPLICATION STARTUP
========================================================= */

async function initializeAYNA() {
  openPage("home");

  updateNetworkStatus();

  document.documentElement.dataset.aynaReady = "loading";

  try {
    await aynaReady;

    await initializeAuthUI();

    document.documentElement.dataset.aynaReady = "true";

    console.info(
      `${AYNA_APP.name} v${AYNA_APP.version} initialized.`
    );

    window.dispatchEvent(
      new CustomEvent("ayna:app-ready")
    );

  } catch (error) {
    document.documentElement.dataset.aynaReady = "error";

    console.error(
      "[AYNA] Startup failed:",
      error
    );

    showToast(
      "AYNA চালু হতে সমস্যা হয়েছে: " + error.message,
      6000
    );
  }
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeAYNA,
    { once: true }
  );
} else {
  initializeAYNA();
}

/* =========================================================
   24. PUBLIC GLOBAL ACCESS
========================================================= */

if (typeof window !== "undefined") {
  window.AYNA = Object.freeze({
    app: AYNA_APP,
    auth: aynaAuth,
    user: aynaUser,
    core: aynaCore,
    ready: aynaReady,
    firebaseStatus: getFirebaseStatus
  });
}

/* =========================================================
   END — AYNA BOOK APP.JS 3.0.0
========================================================= */
