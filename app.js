
/* ==========================================================
   AYNA BOOK ★
   FILE: app.js
   MAIN APPLICATION CONTROLLER
   8-PAGE NAVIGATION | SEARCH | THEME | AI API BRIDGE
   ========================================================== */

"use strict";

/* ==========================================================
   1. APPLICATION CONFIGURATION
   ========================================================== */

const AYNA_CONFIG = {
  appName: "AYNA BOOK",
  version: "1.0.0",

  /*
   * AI BACKEND ENDPOINT
   * Create a secure server endpoint at /api/ai.
   * Never place a private AI API key in this file.
   */
  aiEndpoint: "/api/ai",

  /*
   * Set true only after a working backend is deployed.
   */
  aiEnabled: true,

  /*
   * Post publishing requires an authenticated backend.
   * This frontend does not pretend local previews are public posts.
   */
  postBackendEndpoint: "/api/posts",

  pages: [
    "home",
    "community",
    "messenger",
    "video",
    "media",
    "services",
    "ai",
    "account"
  ]
};


/* ==========================================================
   2. DOM HELPERS
   ========================================================== */

const $ = (selector, root = document) =>
  root.querySelector(selector);

const $$ = (selector, root = document) =>
  Array.from(root.querySelectorAll(selector));

const getElement = id =>
  document.getElementById(id);

function setText(id, value) {
  const element = getElement(id);

  if (element) {
    element.textContent = String(value ?? "");
  }
}

function setStatus(id, message, type = "info") {
  const element = getElement(id);

  if (!element) return;

  element.textContent = message;
  element.dataset.status = type;
}

function safeText(value) {
  return String(value ?? "").trim();
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
}


/* ==========================================================
   3. APPLICATION STATE
   ========================================================== */

const AYNA_STATE = {
  currentPage: "home",
  theme: "dark",
  menuOpen: false,
  searchOpen: false,
  touchStartX: 0,
  touchStartY: 0,
  isBusy: false
};


/* ==========================================================
   4. PAGE NAVIGATION
   ========================================================== */

function getPageElement(pageName) {
  return getElement(`page-${pageName}`);
}

function showPage(pageName, options = {}) {
  if (!AYNA_CONFIG.pages.includes(pageName)) {
    console.warn("Unknown AYNA BOOK page:", pageName);
    return false;
  }

  const targetPage = getPageElement(pageName);

  if (!targetPage) {
    console.error(`Page element not found: page-${pageName}`);
    return false;
  }

  AYNA_CONFIG.pages.forEach(name => {
    const page = getPageElement(name);

    if (!page) return;

    const isActive = name === pageName;

    page.hidden = !isActive;
    page.classList.toggle("active", isActive);
    page.setAttribute("aria-hidden", String(!isActive));
  });

  $$(".nav-item[data-target]").forEach(button => {
    const isActive = button.dataset.target === pageName;

    button.classList.toggle("active", isActive);

    if (isActive) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  AYNA_STATE.currentPage = pageName;

  closeHeaderMenu();

  if (options.scroll !== false) {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  document.dispatchEvent(
    new CustomEvent("ayna:pagechange", {
      detail: { page: pageName }
    })
  );

  return true;
}


/* ==========================================================
   5. BOTTOM NAVIGATION
   ========================================================== */

function initializeNavigation() {
  $$(".nav-item[data-target]").forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.target);
    });
  });

  /*
   * Open a page from the three-dot menu.
   */
  $$("#headerMenu [data-action]").forEach(button => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;

      const actionPages = {
        profile: "account",
        notifications: "account",
        settings: "account",
        theme: null
      };

      if (action === "theme") {
        toggleTheme();
        closeHeaderMenu();
        return;
      }

      const page = actionPages[action];

      if (page) {
        showPage(page);
      }

      if (action === "notifications") {
        setStatus(
          "accountMessage",
          "Notifications পৃষ্ঠা ও Firebase সংযোগ পরবর্তী ধাপে যুক্ত হবে।"
        );
      }
    });
  });

  showPage("home", { scroll: false });
}


/* ==========================================================
   6. THREE-DOT HEADER MENU
   ========================================================== */

function openHeaderMenu() {
  const menu = getElement("headerMenu");
  const button = getElement("menuButton");

  if (!menu || !button) return;

  menu.hidden = false;
  button.setAttribute("aria-expanded", "true");

  AYNA_STATE.menuOpen = true;
}

function closeHeaderMenu() {
  const menu = getElement("headerMenu");
  const button = getElement("menuButton");

  if (!menu || !button) return;

  menu.hidden = true;
  button.setAttribute("aria-expanded", "false");

  AYNA_STATE.menuOpen = false;
}

function toggleHeaderMenu() {
  if (AYNA_STATE.menuOpen) {
    closeHeaderMenu();
  } else {
    openHeaderMenu();
  }
}

function initializeHeaderMenu() {
  const button = getElement("menuButton");

  if (!button) return;

  button.addEventListener("click", event => {
    event.stopPropagation();
    toggleHeaderMenu();
  });

  document.addEventListener("click", event => {
    const menu = getElement("headerMenu");

    if (!menu || menu.hidden) return;

    if (
      !menu.contains(event.target) &&
      event.target !== button
    ) {
      closeHeaderMenu();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeHeaderMenu();
      closeSearchPanel();
    }
  });
}


/* ==========================================================
   7. DARK / LIGHT THEME
   ========================================================== */

function applyTheme(theme) {
  const selectedTheme =
    theme === "light" ? "light" : "dark";

  AYNA_STATE.theme = selectedTheme;

  document.body.classList.toggle(
    "light-theme",
    selectedTheme === "light"
  );

  document.documentElement.dataset.theme = selectedTheme;

  const themeColor = getElement("theme-color");

  if (themeColor) {
    themeColor.setAttribute(
      "content",
      selectedTheme === "light" ? "#f4f5f8" : "#080808"
    );
  }

  try {
    localStorage.setItem("ayna_theme", selectedTheme);
  } catch (error) {
    console.warn("Theme preference could not be saved.", error);
  }

  document.dispatchEvent(
    new CustomEvent("ayna:themechange", {
      detail: { theme: selectedTheme }
    })
  );
}

function toggleTheme() {
  const nextTheme =
    AYNA_STATE.theme === "dark" ? "light" : "dark";

  applyTheme(nextTheme);
}

function initializeTheme() {
  let savedTheme = "dark";

  try {
    savedTheme = localStorage.getItem("ayna_theme") || "dark";
  } catch (error) {
    console.warn("Theme storage unavailable.", error);
  }

  applyTheme(savedTheme);
}


/* ==========================================================
   8. GLOBAL SEARCH PANEL
   ========================================================== */

function openSearchPanel() {
  const panel = getElement("globalSearchPanel");
  const input = getElement("globalSearchInput");

  if (!panel) return;

  panel.hidden = false;
  AYNA_STATE.searchOpen = true;

  closeHeaderMenu();

  if (input) {
    window.setTimeout(() => input.focus(), 50);
  }
}

function closeSearchPanel() {
  const panel = getElement("globalSearchPanel");

  if (!panel) return;

  panel.hidden = true;
  AYNA_STATE.searchOpen = false;
}

function initializeSearchPanel() {
  const openButton = getElement("globalSearchButton");
  const closeButton = getElement("closeSearchButton");
  const form = getElement("globalSearchForm");
  const input = getElement("globalSearchInput");

  if (openButton) {
    openButton.addEventListener("click", openSearchPanel);
  }

  if (closeButton) {
    closeButton.addEventListener("click", closeSearchPanel);
  }

  if (form) {
    form.addEventListener("submit", event => {
      event.preventDefault();

      const query = safeText(input?.value);

      if (!query) {
        renderSearchMessage("অনুসন্ধানের জন্য কিছু লিখুন।");
        return;
      }

      searchCurrentApplication(query);
    });
  }
}

function renderSearchMessage(message) {
  const results = getElement("searchResults");

  if (!results) return;

  results.replaceChildren(
    createElement("p", "search-message", message)
  );
}

function searchCurrentApplication(query) {
  const results = getElement("searchResults");

  if (!results) return;

  results.replaceChildren();

  const normalizedQuery = query.toLocaleLowerCase("bn");

  const searchableElements = $$(
    ".app-page h1, .app-page h2, .app-page h3, .app-page p, .feature-card"
  );

  const matches = [];

  searchableElements.forEach(element => {
    const text = safeText(element.textContent);

    if (
      text &&
      text.toLocaleLowerCase("bn").includes(normalizedQuery)
    ) {
      matches.push({
        text,
        page: element.closest(".app-page")?.dataset.page || "home"
      });
    }
  });

  if (matches.length === 0) {
    renderSearchMessage(
      "এই পৃষ্ঠার কাঠামোয় কোনো মিল পাওয়া যায়নি। পূর্ণ Global Search-এর জন্য সার্ভার ও ডেটাবেজ সংযোগ প্রয়োজন।"
    );
    return;
  }

  const heading = createElement(
    "p",
    "search-result-count",
    `এই অ্যাপের বর্তমান পৃষ্ঠাগুলোতে ${matches.length}টি মিল পাওয়া গেছে।`
  );

  results.appendChild(heading);

  matches.slice(0, 15).forEach(match => {
    const item = createElement("button", "search-result-item");

    item.type = "button";
    item.textContent = match.text.slice(0, 180);

    item.addEventListener("click", () => {
      showPage(match.page);
      closeSearchPanel();
    });

    results.appendChild(item);
  });
}


/* ==========================================================
   9. POST COMPOSER
   ========================================================== */

function getSelectedPostFiles() {
  const imageInput = getElement("postImages");
  const videoInput = getElement("postVideo");
  const audioInput = getElement("postAudio");

  return {
    images: Array.from(imageInput?.files || []),
    video: videoInput?.files?.[0] || null,
    audio: audioInput?.files?.[0] || null
  };
}

function clearPostComposer() {
  const text = getElement("postText");
  const audience = getElement("postAudience");

  if (text) text.value = "";

  if (audience) audience.value = "public";

  [
    "postImages",
    "postVideo",
    "postAudio"
  ].forEach(id => {
    const input = getElement(id);

    if (input) input.value = "";
  });
}

function validatePost() {
  const text = safeText(getElement("postText")?.value);
  const files = getSelectedPostFiles();

  const hasMedia =
    files.images.length > 0 ||
    Boolean(files.video) ||
    Boolean(files.audio);

  if (!text && !hasMedia) {
    return {
      valid: false,
      message: "পোস্ট করার আগে লেখা অথবা মিডিয়া নির্বাচন করুন।"
    };
  }

  const totalFiles =
    files.images.length +
    (files.video ? 1 : 0) +
    (files.audio ? 1 : 0);

  if (totalFiles > 10) {
    return {
      valid: false,
      message: "একবারে সর্বোচ্চ ১০টি মিডিয়া ফাইল নির্বাচন করুন।"
    };
  }

  const allFiles = [
    ...files.images,
    ...(files.video ? [files.video] : []),
    ...(files.audio ? [files.audio] : [])
  ];

  const maxFileSize = 25 * 1024 * 1024;

  for (const file of allFiles) {
    if (file.size > maxFileSize) {
      return {
        valid: false,
        message: `${file.name}: ফাইলটি ২৫ MB-এর বেশি।`
      };
    }
  }

  return {
    valid: true,
    text,
    files,
    audience: getElement("postAudience")?.value || "public"
  };
}

function createLocalPostPreview(post) {
  const feed = getElement("newsFeed");

  if (!feed) return;

  const card = createElement("article", "card local-post-preview");

  const title = createElement(
    "strong",
    "post-author",
    "Local Preview — আপনার পোস্ট"
  );

  const message = createElement(
    "p",
    "post-content",
    post.text || "মিডিয়া সংযুক্ত পোস্ট"
  );

  const audience = createElement(
    "small",
    "post-audience",
    `Audience: ${post.audience}`
  );

  const note = createElement(
    "p",
    "post-local-note",
    "এটি শুধু এই পৃষ্ঠার সাময়িক Preview। Firebase/Backend সংযুক্ত না হওয়া পর্যন্ত পোস্ট সার্ভারে সংরক্ষিত বা অন্য ব্যবহারকারীর কাছে প্রকাশিত হয়নি।"
  );

  card.append(title, message, audience, note);

  if (feed.querySelector(".empty-state")) {
    feed.replaceChildren();
  }

  feed.prepend(card);
}

async function publishPost() {
  const validation = validatePost();

  if (!validation.valid) {
    setStatus("postStatus", validation.message, "error");
    return;
  }

  /*
   * Do not falsely claim a post is public.
   * Backend endpoint will be integrated in a later step.
   */
  createLocalPostPreview(validation);

  setStatus(
    "postStatus",
    "সাময়িক Preview তৈরি হয়েছে। স্থায়ীভাবে প্রকাশের জন্য নিরাপদ Login, Media Storage ও Posts Backend সংযোগ প্রয়োজন।",
    "warning"
  );

  /*
   * Do not clear files or text automatically:
   * the user may want to review the draft.
   */
}

function initializePostComposer() {
  const button = getElement("publishPostButton");

  if (button) {
    button.addEventListener("click", publishPost);
  }

  const refresh = getElement("refreshFeedButton");

  if (refresh) {
    refresh.addEventListener("click", () => {
      setStatus(
        "postStatus",
        "Feed Refresh-এর জন্য Firebase Posts Query সংযোগ প্রয়োজন।",
        "info"
      );
    });
  }

  const liveButton = getElement("livePostButton");

  if (liveButton) {
    liveButton.addEventListener("click", () => {
      setStatus(
        "postStatus",
        "Live সম্প্রচারের জন্য Camera Permission, WebRTC এবং Streaming Backend প্রয়োজন।",
        "warning"
      );
    });
  }
}


/* ==========================================================
   10. CENTRAL AI REQUEST BRIDGE
   ========================================================== */

async function askAynaAI(prompt, options = {}) {
  const question = safeText(prompt);

  if (!question) {
    throw new Error("প্রথমে আপনার প্রশ্ন লিখুন।");
  }

  if (!AYNA_CONFIG.aiEnabled) {
    throw new Error("AYNA AI বর্তমানে বন্ধ আছে।");
  }

  /*
   * The server must authenticate the user,
   * validate the request and protect its private API key.
   */
  const controller = new AbortController();

  const timeout = window.setTimeout(
    () => controller.abort(),
    45000
  );

  try {
    const response = await fetch(AYNA_CONFIG.aiEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      credentials: "same-origin",
      signal: controller.signal,
      body: JSON.stringify({
        prompt: question,
        page: AYNA_STATE.currentPage,
        language: document.documentElement.lang || "bn",
        context: options.context || null
      })
    });

    let data = {};

    try {
      data = await response.json();
    } catch {
      throw new Error("AI সার্ভার থেকে সঠিক JSON উত্তর পাওয়া যায়নি।");
    }

    if (!response.ok) {
      throw new Error(
        data.message ||
        `AI সার্ভার Error: ${response.status}`
      );
    }

    const answer =
      data.answer ||
      data.response ||
      data.output;

    if (typeof answer !== "string" || !answer.trim()) {
      throw new Error("AI সার্ভার কোনো ব্যবহারযোগ্য উত্তর দেয়নি।");
    }

    return answer.trim();

  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("AI উত্তর দিতে বেশি সময় নিচ্ছে। আবার চেষ্টা করুন।");
    }

    if (
      error instanceof TypeError &&
      location.protocol === "file:"
    ) {
      throw new Error(
        "GitHub Pages বা HTTPS ওয়েবসাইট থেকে অ্যাপটি চালু করুন।"
      );
    }

    throw error;

  } finally {
    window.clearTimeout(timeout);
  }
}


/* ==========================================================
   11. AYNA AI USER INTERFACE
   ========================================================== */

async function submitAIQuestion() {
  const input = getElement("aiPrompt");
  const output = getElement("aiResponse");
  const button = $("#aiForm button[type='submit']");

  const prompt = safeText(input?.value);

  if (!prompt) {
    if (output) {
      output.textContent = "প্রথমে আপনার প্রশ্ন লিখুন।";
    }
    return;
  }

  if (AYNA_STATE.isBusy) return;

  AYNA_STATE.isBusy = true;

  if (button) {
    button.disabled = true;
    button.textContent = "AI উত্তর খুঁজছে...";
  }

  if (output) {
    output.textContent =
      "AYNA AI সার্ভারের সঙ্গে যোগাযোগ করা হচ্ছে...";
  }

  try {
    const answer = await askAynaAI(prompt);

    if (output) {
      output.textContent = answer;
    }

  } catch (error) {
    console.error("AYNA AI error:", error);

    if (output) {
      output.textContent =
        `AI সংযোগ করা যায়নি: ${error.message}\n\nAI Backend/API চালু ও সংযুক্ত আছে কি না পরীক্ষা করুন।`;
    }

  } finally {
    AYNA_STATE.isBusy = false;

    if (button) {
      button.disabled = false;
      button.textContent = "AI-কে জিজ্ঞাসা করুন";
    }
  }
}

function initializeAI() {
  const form = getElement("aiForm");

  if (form) {
    form.addEventListener("submit", event => {
      event.preventDefault();
      submitAIQuestion();
    });
  }

  const voiceButton = getElement("aiVoiceButton");

  if (voiceButton) {
    voiceButton.addEventListener("click", startVoiceRecognition);
  }
}


/* ==========================================================
   12. OPTIONAL BROWSER VOICE INPUT
   ========================================================== */

function startVoiceRecognition() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  const output = getElement("aiResponse");

  if (!SpeechRecognition) {
    if (output) {
      output.textContent =
        "এই ব্রাউজারে Speech Recognition সমর্থিত নয়। Chrome-এর সমর্থিত সংস্করণ ব্যবহার করে চেষ্টা করুন।";
    }
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "bn-BD";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    if (output) {
      output.textContent = "আপনার কথা শুনছি...";
    }
  };

  recognition.onresult = event => {
    const transcript =
      event.results?.[0]?.[0]?.transcript || "";

    const input = getElement("aiPrompt");

    if (input) {
      input.value = transcript;
    }

    if (output) {
      output.textContent =
        "আপনার কথা লেখা হয়েছে। AI উত্তর পেতে Submit করুন।";
    }
  };

  recognition.onerror = event => {
    if (output) {
      output.textContent =
        `Voice Input Error: ${event.error}`;
    }
  };

  recognition.start();
}


/* ==========================================================
   13. REGIONAL MEDIA SELECTOR
   ========================================================== */

function initializeRegionalMedia() {
  const output = getElement("regionalMediaOutput");

  $$("[data-region]").forEach(button => {
    button.addEventListener("click", () => {
      const region = button.dataset.region;

      const regionNames = {
        BD: "Bangladesh",
        IN: "India",
        PK: "Pakistan",
        ASIA: "Asia"
      };

      if (output) {
        output.textContent =
          `${regionNames[region] || region}: অনুমোদিত Radio ও TV Stream-এর তালিকা সংযুক্ত হলে এখানে দেখানো হবে।`;
      }

      $$("[data-region]").forEach(item => {
        item.classList.toggle(
          "active",
          item === button
        );
      });
    });
  });
}


/* ==========================================================
   14. CALL BUTTONS
   ========================================================== */

function initializeCallButtons() {
  const voiceButton = getElement("voiceCallButton");
  const videoButton = getElement("videoCallButton");

  if (voiceButton) {
    voiceButton.addEventListener("click", () => {
      alert(
        "Voice Call চালু করতে WebRTC, Call Signaling Server এবং ব্যবহারকারীর অনুমতি সংযুক্ত করতে হবে।"
      );
    });
  }

  if (videoButton) {
    videoButton.addEventListener("click", () => {
      alert(
        "Video Call চালু করতে WebRTC, Camera/Microphone Permission এবং Call Signaling Server প্রয়োজন।"
      );
    });
  }
}


/* ==========================================================
   15. LOGOUT BUTTON
   ========================================================== */

async function logoutUser() {
  const message = getElement("accountMessage");

  /*
   * Firebase Authentication integration will be connected
   * after the central Firebase files are installed.
   */
  if (message) {
    message.textContent =
      "Logout সম্পূর্ণ করতে Firebase Authentication সংযোগ প্রয়োজন।";
  }

  console.warn(
    "AYNA BOOK: Firebase logout handler is not connected yet."
  );
}

function initializeLogout() {
  const button = getElement("logoutButton");

  if (button) {
    button.addEventListener("click", logoutUser);
  }
}


/* ==========================================================
   16. PROFILE PLACEHOLDER
   ========================================================== */

function initializeGuestProfile() {
  setText("profileName", "Guest User");
  setText("profileEmail", "লগইন করা হয়নি");
  setText("accountStatus", "Guest Account");
}


/* ==========================================================
   17. SWIPE NAVIGATION
   ========================================================== */

function initializeSwipeNavigation() {
  const main = getElement("appMain");

  if (!main) return;

  main.addEventListener(
    "touchstart",
    event => {
      const touch = event.changedTouches[0];

      AYNA_STATE.touchStartX = touch.clientX;
      AYNA_STATE.touchStartY = touch.clientY;
    },
    { passive: true }
  );

  main.addEventListener(
    "touchend",
    event => {
      const touch = event.changedTouches[0];

      const deltaX =
        touch.clientX - AYNA_STATE.touchStartX;

      const deltaY =
        touch.clientY - AYNA_STATE.touchStartY;

      /*
       * Ignore vertical scrolling.
       * Ignore small movements.
       */
      if (
        Math.abs(deltaX) < 75 ||
        Math.abs(deltaX) < Math.abs(deltaY) * 1.25
      ) {
        return;
      }

      const currentIndex =
        AYNA_CONFIG.pages.indexOf(AYNA_STATE.currentPage);

      if (currentIndex < 0) return;

      if (deltaX < 0) {
        const nextIndex = Math.min(
          currentIndex + 1,
          AYNA_CONFIG.pages.length - 1
        );

        showPage(AYNA_CONFIG.pages[nextIndex]);

      } else {
        const previousIndex = Math.max(
          currentIndex - 1,
          0
        );

        showPage(AYNA_CONFIG.pages[previousIndex]);
      }
    },
    { passive: true }
  );
}


/* ==========================================================
   18. FOOTER YEAR
   ========================================================== */

function initializeFooter() {
  setText("currentYear", new Date().getFullYear());
}


/* ==========================================================
   19. SERVICE WORKER REGISTRATION
   ========================================================== */

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  if (location.protocol !== "https:" && location.hostname !== "localhost") {
    return;
  }

  try {
    await navigator.serviceWorker.register("./sw.js");

    console.info("AYNA BOOK Service Worker registered.");

  } catch (error) {
    console.warn(
      "Service Worker registration failed:",
      error
    );
  }
}


/* ==========================================================
   20. GLOBAL ERROR HANDLING
   ========================================================== */

window.addEventListener("error", event => {
  console.error(
    "AYNA BOOK application error:",
    event.message,
    event.filename,
    event.lineno
  );
});

window.addEventListener("unhandledrejection", event => {
  console.error(
    "AYNA BOOK unhandled promise rejection:",
    event.reason
  );
});


/* ==========================================================
   21. PUBLIC APPLICATION BRIDGE
   ========================================================== */

window.AYNA_BOOK = Object.freeze({
  version: AYNA_CONFIG.version,

  navigate: showPage,

  getCurrentPage() {
    return AYNA_STATE.currentPage;
  },

  toggleTheme,

  askAI: askAynaAI,

  getStatus() {
    return {
      app: AYNA_CONFIG.appName,
      version: AYNA_CONFIG.version,
      currentPage: AYNA_STATE.currentPage,
      theme: AYNA_STATE.theme,
      aiEndpoint: AYNA_CONFIG.aiEndpoint,
      aiConfigured: AYNA_CONFIG.aiEnabled
    };
  }
});


/* ==========================================================
   22. APPLICATION INITIALIZATION
   ========================================================== */

function initializeAynaBook() {
  initializeTheme();
  initializeNavigation();
  initializeHeaderMenu();
  initializeSearchPanel();
  initializePostComposer();
  initializeAI();
  initializeRegionalMedia();
  initializeCallButtons();
  initializeLogout();
  initializeGuestProfile();
  initializeSwipeNavigation();
  initializeFooter();

  registerServiceWorker();

  console.info(
    `🌐 ${AYNA_CONFIG.appName} v${AYNA_CONFIG.version} initialized.`
  );

  document.dispatchEvent(
    new CustomEvent("ayna:ready", {
      detail: {
        version: AYNA_CONFIG.version,
        pages: AYNA_CONFIG.pages.length
      }
    })
  );
}


/* ==========================================================
   23. START APPLICATION
   ========================================================== */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeAynaBook,
    { once: true }
  );
} else {
  initializeAynaBook();
}

/* ================= END OF AYNA BOOK APP ================= */
