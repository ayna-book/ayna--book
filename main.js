
/* =====================================================
   AYNA BOOK — MAIN APPLICATION CONTROLLER
   Version: 1.0
   15 Pages | Smart Navigation | Four-way Swipe
===================================================== */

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

const TOTAL_PAGES = PAGE_SLUGS.length;

const SELECTORS = {
  pages: ".app-page",
  pageButtons: "[data-page]",
  viewport: "#pageViewport",
  track: "#pageTrack",
  indicator: "#pageIndicator",
  previous: "#previousPage",
  next: "#nextPage",
  menuButton: "#menuButton",
  menuPanel: "#menuPanel"
};

let currentPage = 0;
let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;

const SWIPE_THRESHOLD = 55;
const SWIPE_MAX_TIME = 700;
const SWIPE_DOMINANCE = 1.15;

const pages = [...document.querySelectorAll(SELECTORS.pages)];
const pageButtons = [
  ...document.querySelectorAll(SELECTORS.pageButtons)
];

const viewport = document.querySelector(SELECTORS.viewport);
const track = document.querySelector(SELECTORS.track);
const indicator = document.querySelector(SELECTORS.indicator);

const previousButton = document.querySelector(SELECTORS.previous);
const nextButton = document.querySelector(SELECTORS.next);

const menuButton = document.querySelector(SELECTORS.menuButton);
const menuPanel = document.querySelector(SELECTORS.menuPanel);


/* =====================================================
   INITIAL VALIDATION
===================================================== */

if (pages.length !== TOTAL_PAGES) {
  console.error(
    `AYNA BOOK: Expected ${TOTAL_PAGES} pages, found ${pages.length}.`
  );
}

if (!viewport || !track) {
  console.error("AYNA BOOK: Page viewport or page track is missing.");
}


/* =====================================================
   PAGE NAVIGATION
===================================================== */

function normalizePage(index) {
  const number = Number(index);

  if (!Number.isInteger(number)) {
    return 0;
  }

  return Math.max(0, Math.min(TOTAL_PAGES - 1, number));
}

function updatePageButtons() {
  pageButtons.forEach(button => {
    const buttonPage = Number(button.dataset.page);
    const active = buttonPage === currentPage;

    button.classList.toggle("active", active);

    button.setAttribute(
      "aria-pressed",
      active ? "true" : "false"
    );
  });
}

function updatePageIndicator() {
  if (!indicator) return;

  indicator.textContent =
    `${String(currentPage + 1).padStart(2, "0")} / ${TOTAL_PAGES}`;
}

function closeMenu() {
  if (!menuPanel || !menuButton) return;

  menuPanel.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
}

function savePageInHistory() {
  const slug = PAGE_SLUGS[currentPage];
  const url = new URL(window.location.href);

  url.searchParams.set("page", slug);

  window.history.pushState(
    { page: currentPage },
    "",
    url
  );
}

function showPage(index, options = {}) {
  const {
    updateHistory = true,
    scrollToTop = true
  } = options;

  currentPage = normalizePage(index);

  pages.forEach((page, index) => {
    const active = index === currentPage;

    page.hidden = !active;
    page.classList.toggle("active-page", active);

    page.setAttribute(
      "aria-hidden",
      active ? "false" : "true"
    );
  });

  updatePageButtons();
  updatePageIndicator();
  closeMenu();

  if (scrollToTop) {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

    if (viewport) {
      viewport.scrollTop = 0;
    }
  }

  if (updateHistory) {
    savePageInHistory();
  }

  document.dispatchEvent(
    new CustomEvent("ayna:pagechange", {
      detail: {
        page: currentPage,
        slug: PAGE_SLUGS[currentPage]
      }
    })
  );
}

function nextPage() {
  const next = (currentPage + 1) % TOTAL_PAGES;
  showPage(next);
}

function previousPage() {
  const previous =
    (currentPage - 1 + TOTAL_PAGES) % TOTAL_PAGES;

  showPage(previous);
}


/* =====================================================
   MENU CONTROL
===================================================== */

function toggleMenu() {
  if (!menuPanel || !menuButton) return;

  const willOpen = menuPanel.hidden;

  menuPanel.hidden = !willOpen;

  menuButton.setAttribute(
    "aria-expanded",
    willOpen ? "true" : "false"
  );
}

menuButton?.addEventListener("click", toggleMenu);


/* =====================================================
   ALL PAGE BUTTONS
===================================================== */

pageButtons.forEach(button => {
  button.addEventListener("click", () => {
    const pageIndex = Number(button.dataset.page);

    if (
      Number.isInteger(pageIndex) &&
      pageIndex >= 0 &&
      pageIndex < TOTAL_PAGES
    ) {
      showPage(pageIndex);
    }
  });
});

previousButton?.addEventListener("click", previousPage);
nextButton?.addEventListener("click", nextPage);


/* =====================================================
   FOUR-DIRECTION SWIPE NAVIGATION

   Swipe left  = Next
   Swipe right = Previous
   Swipe up    = Next
   Swipe down  = Previous

   Normal vertical scrolling is preserved.
===================================================== */

function canScrollVertically(target, deltaY) {
  let element = target;

  while (
    element &&
    element !== document.body &&
    element !== document.documentElement
  ) {
    if (element instanceof HTMLElement) {
      const style = window.getComputedStyle(element);

      const canOverflow =
        /(auto|scroll|overlay)/.test(
          style.overflowY
        );

      if (
        canOverflow &&
        element.scrollHeight > element.clientHeight + 2
      ) {
        if (deltaY < 0) {
          // Finger moves up: content scrolls down.
          if (
            element.scrollTop + element.clientHeight <
            element.scrollHeight - 2
          ) {
            return true;
          }
        } else {
          // Finger moves down: content scrolls up.
          if (element.scrollTop > 2) {
            return true;
          }
        }
      }
    }

    element = element.parentElement;
  }

  return false;
}

function onTouchStart(event) {
  if (!event.touches || event.touches.length !== 1) {
    return;
  }

  const touch = event.touches[0];

  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
  touchStartTime = Date.now();
}

function onTouchEnd(event) {
  if (!event.changedTouches || event.changedTouches.length !== 1) {
    return;
  }

  const touch = event.changedTouches[0];

  const deltaX = touch.clientX - touchStartX;
  const deltaY = touch.clientY - touchStartY;

  const elapsed = Date.now() - touchStartTime;

  if (elapsed > SWIPE_MAX_TIME) return;

  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  // Ignore small movements.
  if (Math.max(absX, absY) < SWIPE_THRESHOLD) {
    return;
  }

  // Horizontal swipe.
  if (absX > absY * SWIPE_DOMINANCE) {
    if (deltaX < 0) {
      nextPage();
    } else {
      previousPage();
    }

    return;
  }

  // Vertical swipe.
  if (absY > absX * SWIPE_DOMINANCE) {
    const target = event.target;

    // Do not change page while scrolling a content area.
    if (canScrollVertically(target, deltaY)) {
      return;
    }

    if (deltaY < 0) {
      nextPage();
    } else {
      previousPage();
    }
  }
}

if (viewport) {
  viewport.addEventListener(
    "touchstart",
    onTouchStart,
    { passive: true }
  );

  viewport.addEventListener(
    "touchend",
    onTouchEnd,
    { passive: true }
  );
}


/* =====================================================
   KEYBOARD NAVIGATION
===================================================== */

document.addEventListener("keydown", event => {
  const target = event.target;

  const isTyping =
    target instanceof HTMLElement &&
    (
      target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
    );

  if (isTyping || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }

  if (event.key === "ArrowRight") {
    nextPage();
  }

  if (event.key === "ArrowLeft") {
    previousPage();
  }
});


/* =====================================================
   BROWSER BACK / FORWARD
===================================================== */

window.addEventListener("popstate", () => {
  const url = new URL(window.location.href);
  const slug = url.searchParams.get("page");

  const pageIndex = PAGE_SLUGS.indexOf(slug);

  showPage(
    pageIndex >= 0 ? pageIndex : 0,
    {
      updateHistory: false
    }
  );
});


/* =====================================================
   INITIAL PAGE
===================================================== */

function initializeNavigation() {
  const url = new URL(window.location.href);
  const requestedSlug = url.searchParams.get("page");

  const requestedIndex = PAGE_SLUGS.indexOf(
    requestedSlug
  );

  showPage(
    requestedIndex >= 0 ? requestedIndex : 0,
    {
      updateHistory: false,
      scrollToTop: false
    }
  );
}

initializeNavigation();


/* =====================================================
   POST TYPE VISUAL SELECTION
===================================================== */

const postTypeButtons = [
  ...document.querySelectorAll("[data-post-type]")
];

postTypeButtons.forEach(button => {
  button.addEventListener("click", () => {
    postTypeButtons.forEach(item => {
      const selected = item === button;

      item.classList.toggle("selected", selected);
      item.setAttribute(
        "aria-pressed",
        selected ? "true" : "false"
      );
    });

    document.dispatchEvent(
      new CustomEvent("ayna:posttypechange", {
        detail: {
          type: button.dataset.postType
        }
      })
    );
  });
});


/* =====================================================
   LOAD POST UPLOAD MODULE
===================================================== */

import("./post-upload.js")
  .then(() => {
    console.info("AYNA BOOK: Post upload module loaded.");
  })
  .catch(error => {
    console.error(
      "AYNA BOOK: Post upload module could not load.",
      error
    );
  });


/* =====================================================
   APPLICATION READY
===================================================== */

document.documentElement.classList.add("ayna-ready");

console.info(
  "AYNA BOOK Main Controller initialized."
);
