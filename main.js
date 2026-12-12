
// =========================================================
// AYNA BOOK — 15-Page Navigation & Existing Module Bridge
// File: main.js
// =========================================================

const PAGE_SLUGS = [
  "home",
  "viral-news-explore",
  "video-world",
  "radio-tv",
  "ayna-messenger",
  "global-community",
  "ayna-ai",
  "world-technology",
  "quantum-hub",
  "global-market",
  "global-education",
  "weather-earth",
  "radar-gps",
  "aviation-space",
  "profile-settings"
];

let currentPageIndex = 0;

const menuButton = document.getElementById("menuButton");
const menuPanel = document.getElementById("menuPanel");
const pages = Array.from(document.querySelectorAll(".app-page"));
const pageIndicator = document.getElementById("pageIndicator");
const prevBtn = document.getElementById("previousPage");
const nextBtn = document.getElementById("nextPage");

const bottomNavButtons = document.querySelectorAll(
  ".bottom-navigation button[data-page]"
);

// পেজ পরিবর্তন
function switchToPage(index, updateUrl = true) {
  const total = pages.length;

  if (total === 0) {
    console.error("AYNA BOOK: কোনো .app-page পাওয়া যায়নি।");
    return;
  }

  // ১৫টি পেজের বাইরে গেলে সঠিক পেজে ফিরিয়ে আনা
  currentPageIndex = ((index % total) + total) % total;

  pages.forEach((page, idx) => {
    const isActive = idx === currentPageIndex;

    page.classList.toggle("active-page", isActive);
    page.hidden = !isActive;
    page.setAttribute("aria-hidden", String(!isActive));
  });

  // পেজ নম্বর
  if (pageIndicator) {
    pageIndicator.textContent =
      `${String(currentPageIndex + 1).padStart(2, "0")} / ${total}`;
  }

  // Previous / Next বাটনের অবস্থা
  if (prevBtn) {
    prevBtn.disabled = false;
  }

  if (nextBtn) {
    nextBtn.disabled = false;
  }

  // Bottom navigation active state
  bottomNavButtons.forEach((btn) => {
    const target = Number(btn.dataset.page);
    const active = target === currentPageIndex;

    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  // Menu এবং Top Navigation active state
  document.querySelectorAll("[data-page]").forEach((btn) => {
    const target = Number(btn.dataset.page);

    btn.classList.toggle("active", target === currentPageIndex);

    if (btn.tagName === "BUTTON") {
      btn.setAttribute(
        "aria-current",
        target === currentPageIndex ? "page" : "false"
      );
    }
  });

  // URL update
  if (updateUrl && PAGE_SLUGS[currentPageIndex]) {
    const url = new URL(window.location.href);
    url.searchParams.set("page", PAGE_SLUGS[currentPageIndex]);

    window.history.pushState(
      { pageIndex: currentPageIndex },
      "",
      url
    );
  }

  // Menu বন্ধ
  if (menuPanel && !menuPanel.hidden) {
    menuPanel.hidden = true;
    menuButton?.setAttribute("aria-expanded", "false");
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// Menu toggle
menuButton?.addEventListener("click", () => {
  if (!menuPanel) return;

  const willOpen = menuPanel.hidden;

  menuPanel.hidden = !willOpen;
  menuButton.setAttribute("aria-expanded", String(willOpen));
});

// Menu, Top Navigation ও Bottom Navigation
document.querySelectorAll("[data-page]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetIndex = Number(btn.dataset.page);

    if (
      Number.isInteger(targetIndex) &&
      targetIndex >= 0 &&
      targetIndex < pages.length
    ) {
      switchToPage(targetIndex);
    }
  });
});

// Previous / Next
prevBtn?.addEventListener("click", () => {
  switchToPage(currentPageIndex - 1);
});

nextBtn?.addEventListener("click", () => {
  switchToPage(currentPageIndex + 1);
});

// Post Type selection
document.querySelectorAll(".post-type").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".post-type").forEach((item) => {
      item.classList.remove("selected");
      item.setAttribute("aria-pressed", "false");
    });

    btn.classList.add("selected");
    btn.setAttribute("aria-pressed", "true");
  });
});

// URL থেকে পেজ নির্ধারণ
function initPageFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("page");

  const foundIndex = PAGE_SLUGS.indexOf(slug);

  switchToPage(foundIndex >= 0 ? foundIndex : 0, false);
}

// Browser Back / Forward
window.addEventListener("popstate", initPageFromUrl);

// শুরুতে পেজ চালু
initPageFromUrl();

// বিদ্যমান Post Upload Module লোড
import("./post-upload.js")
  .then(() => {
    console.info("AYNA BOOK: post-upload.js loaded.");
  })
  .catch((error) => {
    console.error("AYNA BOOK: post-upload.js load failed.", error);
  });
