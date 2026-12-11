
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
const SWIPE_THRESHOLD = 65;

let currentPage = 0;
let currentPostType = "text";
let currentUser = null;
let uploaderLoaded = false;

const pageTrack = document.getElementById("pageTrack");
const pageViewport = document.getElementById("pageViewport");
const pageIndicator = document.getElementById("pageIndicator");

const previousButton = document.getElementById("previousPage");
const nextButton = document.getElementById("nextPage");

const menuButton = document.getElementById("menuButton");
const menuPanel = document.getElementById("menuPanel");

const navButtons = document.querySelectorAll(".nav-button");
const menuLinks = document.querySelectorAll(".menu-panel button");
const bottomButtons = document.querySelectorAll(
  ".bottom-navigation button"
);

const postTypeButtons = document.querySelectorAll(".post-type");

const uploadStatus = document.getElementById("uploadStatus");
const mediaPreview = document.getElementById("mediaPreview");

const pageSections = document.querySelectorAll(".app-page");

// =====================================
// PAGE NAVIGATION
// =====================================

function showPage(pageNumber) {
  if (!pageTrack) return;

  const requestedPage = Number(pageNumber);

  if (!Number.isFinite(requestedPage)) return;

  const page = Math.max(
    0,
    Math.min(TOTAL_PAGES - 1, Math.trunc(requestedPage))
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

  navButtons.forEach((button) => {
    const active =
      Number(button.dataset.page) === currentPage;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  bottomButtons.forEach((button) => {
    const active =
      Number(button.dataset.page) === currentPage;

    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });

  pageSections.forEach((section, index) => {
    section.setAttribute(
      "aria-hidden",
      index === currentPage ? "false" : "true"
    );
  });

  closeMenu();
}

// =====================================
// MENU
// =====================================

function closeMenu() {
  if (!menuPanel || !menuButton) return;

  menuPanel.hidden = true;

  menuButton.setAttribute("aria-expanded", "false");
}

function toggleMenu() {
  if (!menuPanel || !menuButton) return;

  const willOpen = menuPanel.hidden;

  menuPanel.hidden = !willOpen;

  menuButton.setAttribute(
    "aria-expanded",
    String(willOpen)
  );
}

menuButton?.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleMenu();
});

menuLinks.forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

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
// PAGE BUTTONS
// =====================================

previousButton?.addEventListener("click", () => {
  showPage(currentPage - 1);
});

nextButton?.addEventListener("click", () => {
  showPage(currentPage + 1);
});

navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

bottomButtons.forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// =====================================
// KEYBOARD NAVIGATION
// =====================================

document.addEventListener("keydown", (event) => {
  const target = event.target;
  const tag = target?.tagName?.toLowerCase();

  if (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target?.isContentEditable
  ) {
    return;
  }

  if (event.key === "Escape") {
    closeMenu();
    return;
  }

  if (event.key === "ArrowRight") {
    showPage(currentPage + 1);
  }

  if (event.key === "ArrowLeft") {
    showPage(currentPage - 1);
  }
});

// =====================================
// MOBILE SWIPE
// =====================================

let startX = 0;
let startY = 0;
let pointerActive = false;
let activePointerId = null;

function isInteractiveElement(target) {
  if (!(target instanceof Element)) return true;

  return Boolean(
    target.closest(
      "button, input, textarea, select, a, video, audio, label, [contenteditable='true']"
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
  activePointerId = event.pointerId;
});

pageViewport?.addEventListener("pointerup", (event) => {
  if (!pointerActive || event.pointerId !== activePointerId) {
    return;
  }

  pointerActive = false;
  activePointerId = null;

  const differenceX = event.clientX - startX;
  const differenceY = event.clientY - startY;

  if (
    Math.abs(differenceY) > Math.abs(differenceX) ||
    Math.abs(differenceX) < SWIPE_THRESHOLD
  ) {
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
  activePointerId = null;
});

// =====================================
// POST TYPE SELECTION
// =====================================

postTypeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentPostType = button.dataset.postType || "text";

    postTypeButtons.forEach((item) => {
      const selected = item === button;

      item.classList.toggle("selected", selected);

      item.setAttribute(
        "aria-pressed",
        String(selected)
      );
    });

    const postText = document.getElementById("postText");
    const postAudio = document.getElementById("postAudio");
    const postVideo = document.getElementById("postVideo");

    if (currentPostType === "live") {
      if (uploadStatus) {
        uploadStatus.textContent =
          "লাইভ ভিডিও চালুর জন্য Live Streaming Service সংযোগ প্রয়োজন।";
      }

      return;
    }

    const labels = {
      text: "লেখা পোস্ট নির্বাচন করা হয়েছে।",
      audio: "অডিও পোস্ট নির্বাচন করা হয়েছে।",
      video: "ভিডিও পোস্ট নির্বাচন করা হয়েছে।"
    };

    if (uploadStatus) {
      uploadStatus.textContent =
        labels[currentPostType] || "";
    }

    // Do not open the file picker automatically.
    // The user can select the relevant file below.

    if (currentPostType === "audio") {
      postAudio?.focus();
    } else if (currentPostType === "video") {
      postVideo?.focus();
    } else {
      postText?.focus();
    }
  });
});

// =====================================
// MEDIA PREVIEW
// =====================================

const mediaInputs = [
  { id: "postImage", type: "image" },
  { id: "postAudio", type: "audio" },
  { id: "postVideo", type: "video" }
];

const previewUrls = new Set();

function clearMediaPreview() {
  previewUrls.forEach((url) => {
    URL.revokeObjectURL(url);
  });

  previewUrls.clear();

  mediaPreview?.replaceChildren();
}

function renderMediaPreview() {
  if (!mediaPreview) return;

  clearMediaPreview();

  mediaInputs.forEach(({ id, type }) => {
    const input = document.getElementById(id);
    const file = input?.files?.[0];

    if (!file) return;

    const url = URL.createObjectURL(file);
    previewUrls.add(url);

    let element;

    if (type === "image") {
      element = document.createElement("img");
      element.alt = "Post image preview";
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
        if (!user) {
          uploadStatus.textContent =
            "পোস্ট প্রকাশ করতে লগইন করুন।";
        } else if (!user.emailVerified) {
          uploadStatus.textContent =
            "পোস্ট প্রকাশের আগে আপনার ইমেইল ভেরিফাই করুন।";
        } else {
          uploadStatus.textContent =
            "আপনি লগইন করেছেন। পোস্ট প্রকাশ করতে পারবেন।";
        }
      }

      if (!uploaderLoaded) {
        try {
          await import("./post-upload.js");

          uploaderLoaded = true;

          console.info(
            "AYNA BOOK post uploader loaded."
          );

        } catch (error) {
          console.error(
            "Post uploader loading error:",
            error
          );

          if (uploadStatus) {
            uploadStatus.textContent =
              "পোস্ট সিস্টেম লোড হয়নি। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।";
          }
        }
      }
    });

  } catch (error) {
    console.error(
      "Firebase initialization error:",
      error
    );

    if (uploadStatus) {
      uploadStatus.textContent =
        "Firebase সংযোগে সমস্যা হয়েছে। Configuration ও নেটওয়ার্ক পরীক্ষা করুন।";
    }
  }
}

// =====================================
// CLEANUP
// =====================================

window.addEventListener("pagehide", () => {
  clearMediaPreview();
});

// =====================================
// INITIALIZE APP
// =====================================

closeMenu();
showPage(0);

initializeFirebaseFeatures();

console.info(
  "AYNA BOOK Main System Initialized."
);
