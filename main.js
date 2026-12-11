
import {
  auth,
  authPersistenceReady
} from "./firebase-init.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

// =====================================
// AYNA BOOK MAIN CONTROLLER
// =====================================

const TOTAL_PAGES = 15;

let currentPage = 0;
let currentPostType = "text";
let currentUser = null;

const pageTrack = document.getElementById("pageTrack");
const pageViewport = document.getElementById("pageViewport");
const pageIndicator = document.getElementById("pageIndicator");

const previousButton = document.getElementById("previousPage");
const nextButton = document.getElementById("nextPage");

const menuButton = document.getElementById("menuButton");
const menuPanel = document.getElementById("menuPanel");

const navButtons = document.querySelectorAll(".nav-button");
const menuLinks = document.querySelectorAll(".menu-panel button");
const postTypeButtons = document.querySelectorAll(".post-type");

const uploadStatus = document.getElementById("uploadStatus");

// =====================================
// PAGE NAVIGATION
// =====================================

function showPage(pageNumber) {
  if (!pageTrack) return;

  const page = Math.max(
    0,
    Math.min(TOTAL_PAGES - 1, Number(pageNumber))
  );

  currentPage = page;

  pageTrack.style.transform =
    `translate3d(-${currentPage * 100}%, 0, 0)`;

  if (pageIndicator) {
    pageIndicator.textContent =
      `${String(currentPage + 1).padStart(2, "0")} / ${TOTAL_PAGES}`;
  }

  if (previousButton) {
    previousButton.disabled = currentPage === 0;
  }

  if (nextButton) {
    nextButton.disabled = currentPage === TOTAL_PAGES - 1;
  }

  // Main navigation active state
  navButtons.forEach((button) => {
    const targetPage = Number(button.dataset.page);

    button.classList.toggle(
      "active",
      targetPage === currentPage
    );
  });

  // Screen reader support
  document.querySelectorAll(".app-page").forEach((section, index) => {
    section.setAttribute(
      "aria-hidden",
      index === currentPage ? "false" : "true"
    );
  });

  closeMenu();
}

// =====================================
// PREVIOUS / NEXT
// =====================================

previousButton?.addEventListener("click", () => {
  showPage(currentPage - 1);
});

nextButton?.addEventListener("click", () => {
  showPage(currentPage + 1);
});

// =====================================
// TOP NAVIGATION
// =====================================

navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// =====================================
// MENU OPEN / CLOSE
// =====================================

function closeMenu() {
  if (!menuPanel || !menuButton) return;

  menuPanel.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
}

function toggleMenu() {
  if (!menuPanel || !menuButton) return;

  menuPanel.hidden = !menuPanel.hidden;

  menuButton.setAttribute(
    "aria-expanded",
    String(!menuPanel.hidden)
  );
}

menuButton?.addEventListener("click", toggleMenu);

menuLinks.forEach((button) => {
  button.addEventListener("click", () => {
    const pageNumber = Number(button.dataset.page);

    if (Number.isInteger(pageNumber)) {
      showPage(pageNumber);
    }
  });
});

// Outside click closes menu
document.addEventListener("click", (event) => {
  if (!menuPanel || menuPanel.hidden) return;

  if (
    !menuPanel.contains(event.target) &&
    !menuButton?.contains(event.target)
  ) {
    closeMenu();
  }
});

// =====================================
// KEYBOARD PAGE NAVIGATION
// =====================================

document.addEventListener("keydown", (event) => {
  const tag = event.target?.tagName?.toLowerCase();

  if (
    tag === "input" ||
    tag === "textarea" ||
    event.target?.isContentEditable
  ) {
    return;
  }

  if (event.key === "ArrowRight") {
    showPage(currentPage + 1);
  }

  if (event.key === "ArrowLeft") {
    showPage(currentPage - 1);
  }

  if (event.key === "Escape") {
    closeMenu();
  }
});

// =====================================
// FULL PAGE SWIPE SYSTEM
// =====================================

let startX = 0;
let startY = 0;
let pointerActive = false;

const SWIPE_THRESHOLD = 65;

function isInteractiveElement(target) {
  return Boolean(
    target.closest(
      "button, input, textarea, select, a, video, audio, label"
    )
  );
}

pageViewport?.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" && event.button !== 0) {
    return;
  }

  if (isInteractiveElement(event.target)) {
    return;
  }

  startX = event.clientX;
  startY = event.clientY;

  pointerActive = true;
});

pageViewport?.addEventListener("pointerup", (event) => {
  if (!pointerActive) return;

  pointerActive = false;

  const differenceX = event.clientX - startX;
  const differenceY = event.clientY - startY;

  // Vertical movement should not change pages
  if (Math.abs(differenceY) > Math.abs(differenceX)) {
    return;
  }

  if (Math.abs(differenceX) < SWIPE_THRESHOLD) {
    return;
  }

  if (differenceX < 0) {
    showPage(currentPage + 1);
  } else {
    showPage(currentPage - 1);
  }
});

pageViewport?.addEventListener("pointercancel", () => {
  pointerActive = false;
});

// =====================================
// POST TYPE SELECTION
// =====================================

postTypeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentPostType = button.dataset.postType || "text";

    postTypeButtons.forEach((item) => {
      item.classList.remove("selected");
    });

    button.classList.add("selected");

    const postText = document.getElementById("postText");
    const postImage = document.getElementById("postImage");
    const postAudio = document.getElementById("postAudio");
    const postVideo = document.getElementById("postVideo");

    if (postText) {
      postText.focus();
    }

    if (currentPostType === "live") {
      if (uploadStatus) {
        uploadStatus.textContent =
          "লাইভ ভিডিও চালুর জন্য Live Streaming Service সংযোগ প্রয়োজন।";
      }
      return;
    }

    if (uploadStatus) {
      const labels = {
        text: "লেখা পোস্ট নির্বাচন করা হয়েছে।",
        audio: "অডিও পোস্ট নির্বাচন করা হয়েছে।",
        video: "ভিডিও পোস্ট নির্বাচন করা হয়েছে।"
      };

      uploadStatus.textContent =
        labels[currentPostType] || "";
    }

    // Highlight the relevant media field
    if (currentPostType === "audio") {
      postAudio?.focus();
    } else if (currentPostType === "video") {
      postVideo?.focus();
    } else if (currentPostType === "text") {
      postText?.focus();
    }

    // Image selection remains available for all normal posts
    void postImage;
  });
});

// =====================================
// MEDIA PREVIEW
// =====================================

const mediaInputs = [
  {
    id: "postImage",
    type: "image"
  },
  {
    id: "postAudio",
    type: "audio"
  },
  {
    id: "postVideo",
    type: "video"
  }
];

const mediaPreview = document.getElementById("mediaPreview");

function renderMediaPreview() {
  if (!mediaPreview) return;

  mediaPreview.replaceChildren();

  mediaInputs.forEach(({ id, type }) => {
    const input = document.getElementById(id);
    const file = input?.files?.[0];

    if (!file) return;

    const url = URL.createObjectURL(file);

    let element;

    if (type === "image") {
      element = document.createElement("img");
      element.alt = "Post preview";
    } else if (type === "video") {
      element = document.createElement("video");
      element.controls = true;
      element.playsInline = true;
    } else {
      element = document.createElement("audio");
      element.controls = true;
    }

    element.src = url;
    element.dataset.previewUrl = url;

    mediaPreview.appendChild(element);
  });
}

mediaInputs.forEach(({ id }) => {
  document.getElementById(id)?.addEventListener(
    "change",
    renderMediaPreview
  );
});

// =====================================
// FIREBASE AUTHENTICATION
// =====================================

async function initializeFirebaseFeatures() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async (user) => {
      currentUser = user;

      if (uploadStatus) {
        if (user) {
          uploadStatus.textContent =
            user.emailVerified
              ? "আপনি লগইন করেছেন। পোস্ট প্রকাশ করতে পারবেন।"
              : "আপনার ইমেইল ভেরিফিকেশন সম্পন্ন করুন।";
        } else {
          uploadStatus.textContent =
            "পোস্ট প্রকাশ করতে লগইন করুন।";
        }
      }
    });

    // Load Firebase post uploader
    await import("./post-upload.js");

    console.info("AYNA BOOK post uploader loaded.");

  } catch (error) {
    console.error("Firebase initialization error:", error);

    if (uploadStatus) {
      uploadStatus.textContent =
        "Firebase সংযোগে সমস্যা হয়েছে। Configuration ও নেটওয়ার্ক পরীক্ষা করুন।";
    }
  }
}

// =====================================
// INITIALIZE APP
// =====================================

showPage(0);

initializeFirebaseFeatures();

console.info("AYNA BOOK Main System Initialized.");

