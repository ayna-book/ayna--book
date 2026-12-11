// =========================================================
// AYNA BOOK — 15-Page Navigation, URL Sync & Module Loader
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
const pages = document.querySelectorAll(".app-page");
const pageIndicator = document.getElementById("pageIndicator");
const prevBtn = document.getElementById("previousPage");
const nextBtn = document.getElementById("nextPage");
const bottomNavButtons = document.querySelectorAll(".bottom-navigation button");

function switchToPage(index, updateUrl = true) {
  const total = pages.length;
  currentPageIndex = ((index % total) + total) % total;

  // শুধু নির্বাচিত ১টি পেজ দেখানো (১৫টি পেজের কনটেন্ট একত্র না করা)
  pages.forEach((page, idx) => {
    page.classList.toggle("active-page", idx === currentPageIndex);
  });

  // পেজ নম্বর আপডেট (01 / 15)
  if (pageIndicator) {
    const formatted = String(currentPageIndex + 1).padStart(2, "0");
    pageIndicator.textContent = `${formatted} / ${total}`;
  }

  // Bottom Navigation সক্রিয় অবস্থা আপডেট
  bottomNavButtons.forEach((btn) => {
    const target = Number(btn.getAttribute("data-page"));
    btn.setAttribute("aria-pressed", String(target === currentPageIndex));
  });

  // প্রতিটি পেজের জন্য নিজস্ব URL আপডেট
  if (updateUrl && window.history && PAGE_SLUGS[currentPageIndex]) {
    const nextUrl = `${window.location.pathname}?page=${PAGE_SLUGS[currentPageIndex]}`;
    window.history.pushState({ pageIndex: currentPageIndex }, "", nextUrl);
  }

  // Menu খোলা থাকলে বন্ধ করা এবং স্ক্রিনের উপরে নেওয়া
  if (menuPanel && !menuPanel.hidden) {
    menuPanel.hidden = true;
    menuButton?.setAttribute("aria-expanded", "false");
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Menu (☰) বাটন টগল
menuButton?.addEventListener("click", () => {
  const isHidden = menuPanel.hidden;
  menuPanel.hidden = !isHidden;
  menuButton.setAttribute("aria-expanded", String(isHidden));
});

// Menu, Top Nav এবং Bottom Nav বাটন ক্লিক ইভেন্ট
document.querySelectorAll("[data-page]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetIndex = Number(btn.getAttribute("data-page"));
    if (!Number.isNaN(targetIndex)) {
      switchToPage(targetIndex);
    }
  });
});

// Previous / Next পেজ বাটন
prevBtn?.addEventListener("click", () => switchToPage(currentPageIndex - 1));
nextBtn?.addEventListener("click", () => switchToPage(currentPageIndex + 1));

// Post Type বাটন সিলেকশন
document.querySelectorAll(".post-type").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".post-type").forEach((b) => {
      b.classList.remove("selected");
      b.setAttribute("aria-pressed", "false");
    });
    btn.classList.add("selected");
    btn.setAttribute("aria-pressed", "true");
  });
});

// URL থেকে পেজ লোড বা ডিফল্ট Home (0) লোড
function initPageFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("page");
  const foundIndex = PAGE_SLUGS.indexOf(slug);
  switchToPage(foundIndex >= 0 ? foundIndex : 0, false);
}

window.addEventListener("popstate", initPageFromUrl);
initPageFromUrl();

// বিদ্যমান post-upload.js মডিউল সংযোগ অক্ষত রাখা
import("./post-upload.js").catch(() => {
  // post-upload.js সংযুক্ত না থাকলে কোনো এরর ছাড়াই চলবে
});