
/* =========================================================
   AYNA BOOK ★ GLOBAL SOCIAL MEDIA SUPER APP
   FILE: app.js
   VERSION: 3.0
   ========================================================= */

import {
  auth,
  db
} from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  push,
  set,
  get,
  onValue,
  query,
  orderByChild,
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";


/* =========================================================
   1. APP CONFIGURATION
   ========================================================= */

const APP_NAME = "AYNA BOOK";

const PAGE_NAMES = [
  "welcome",
  "home",
  "explore",
  "community",
  "messenger",
  "video",
  "market",
  "news",
  "ai",
  "profile"
];

let currentPage = 0;
let currentUser = null;
let feedListenerStarted = false;

const $ = (selector) => document.querySelector(selector);

const $$ = (selector) => [...document.querySelectorAll(selector)];

function showMessage(message, type = "info") {
  let box = $("#appMessage");

  if (!box) {
    box = document.createElement("div");
    box.id = "appMessage";
    box.style.cssText = `
      position:fixed;
      left:12px;
      right:12px;
      bottom:20px;
      z-index:99999;
      padding:14px;
      border-radius:12px;
      background:#171717;
      color:white;
      border:1px solid #ffd700;
      text-align:center;
      box-shadow:0 5px 25px #000;
    `;
    document.body.appendChild(box);
  }

  box.textContent = message;
  box.style.borderColor =
    type === "error" ? "#ff4545" : "#ffd700";

  clearTimeout(box._timer);

  box._timer = setTimeout(() => {
    box.remove();
  }, 4000);
}


/* =========================================================
   2. TEN PAGE NAVIGATION
   ========================================================= */

function getPages() {
  return $$(".app-page");
}

function showPage(index, updateHash = true) {
  const pages = getPages();

  if (!pages.length) return;

  index = Math.max(0, Math.min(index, pages.length - 1));

  currentPage = index;

  pages.forEach((page, i) => {
    page.classList.toggle("active", i === index);
    page.setAttribute("aria-hidden", i !== index ? "true" : "false");
  });

  $$(".page-indicator").forEach((item, i) => {
    item.classList.toggle("active", i === index);
  });

  $$(".nav-item").forEach((item) => {
    const target = item.dataset.page;
    item.classList.toggle(
      "active",
      target === PAGE_NAMES[index]
    );
  });

  if (updateHash) {
    history.replaceState(null, "", `#${PAGE_NAMES[index] || index}`);
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  const page = pages[index];

  if (page) {
    page.dispatchEvent(
      new CustomEvent("ayna:page-open", {
        bubbles: true
      })
    );
  }
}

function nextPage() {
  showPage(currentPage + 1);
}

function previousPage() {
  showPage(currentPage - 1);
}

function createPageControls() {
  const pages = getPages();
  const container = $("#pageIndicators");

  if (!container || !pages.length) return;

  container.innerHTML = "";

  pages.forEach((page, index) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "page-indicator";
    button.setAttribute("aria-label", `পাতা ${index + 1}`);
    button.textContent = String(index + 1);

    button.addEventListener("click", () => {
      showPage(index);
    });

    container.appendChild(button);
  });
}


/* =========================================================
   3. SWIPE CONTROL
   ========================================================= */

let touchStartX = 0;
let touchStartY = 0;
let touchEndX = 0;
let touchEndY = 0;

const swipeArea = $("#pageViewport") || document;

swipeArea.addEventListener("touchstart", (event) => {
  const touch = event.changedTouches[0];

  touchStartX = touch.screenX;
  touchStartY = touch.screenY;
}, { passive: true });

swipeArea.addEventListener("touchend", (event) => {
  const touch = event.changedTouches[0];

  touchEndX = touch.screenX;
  touchEndY = touch.screenY;

  const differenceX = touchEndX - touchStartX;
  const differenceY = touchEndY - touchStartY;

  if (
    Math.abs(differenceX) > 80 &&
    Math.abs(differenceX) > Math.abs(differenceY) * 1.3
  ) {
    const target = event.target;

    if (
      target.closest("input, textarea, select, button, a")
    ) return;

    if (differenceX < 0) {
      nextPage();
    } else {
      previousPage();
    }
  }
}, { passive: true });


/* =========================================================
   4. NAVIGATION BUTTONS
   ========================================================= */

document.addEventListener("click", (event) => {
  const nav = event.target.closest("[data-page]");

  if (nav && nav.dataset.page) {
    const index = PAGE_NAMES.indexOf(nav.dataset.page);

    if (index >= 0) {
      showPage(index);
    }
  }

  const next = event.target.closest("[data-next-page]");

  if (next) nextPage();

  const previous = event.target.closest("[data-previous-page]");

  if (previous) previousPage();
});

const nextButton = $("#nextPageButton");
const previousButton = $("#previousPageButton");

nextButton?.addEventListener("click", nextPage);
previousButton?.addEventListener("click", previousPage);


/* =========================================================
   5. DASHBOARD MENU
   ========================================================= */

const menuButton = $("#menuButton");
const dashboardBars = $("#dashboardBars");

menuButton?.addEventListener("click", () => {
  dashboardBars?.classList.toggle("open");
});

dashboardBars?.addEventListener("click", (event) => {
  if (event.target.closest("[data-page]")) {
    dashboardBars.classList.remove("open");
  }
});


/* =========================================================
   6. AUTHENTICATION
   ========================================================= */

function updateAuthUI(user) {
  currentUser = user || null;

  const guestElements = $$("[data-guest-only]");
  const userElements = $$("[data-user-only]");

  guestElements.forEach((element) => {
    element.hidden = !!user;
  });

  userElements.forEach((element) => {
    element.hidden = !user;
  });

  if (user) {
    const name =
      user.displayName ||
      user.email?.split("@")[0] ||
      "AYNA User";

    $$("[data-user-name]").forEach((element) => {
      element.textContent = name;
    });

    $$("[data-user-email]").forEach((element) => {
      element.textContent = user.email || "";
    });
  }
}

onAuthStateChanged(auth, async (user) => {
  updateAuthUI(user);

  if (user) {
    loadUserProfile(user);
    startFeedListener();
  } else {
    feedListenerStarted = false;
  }
});


/* =========================================================
   7. USER PROFILE
   ========================================================= */

async function loadUserProfile(user) {
  try {
    const userRef = ref(db, `users/${user.uid}`);
    const snapshot = await get(userRef);

    const profile = snapshot.val() || {};

    const fullName =
      profile.fullName ||
      user.displayName ||
      user.email?.split("@")[0] ||
      "AYNA User";

    const email = profile.email || user.email || "";

    const nameInput = $("#profileName");
    const emailInput = $("#profileEmail");

    if (nameInput) nameInput.value = fullName;
    if (emailInput) emailInput.value = email;

    $$("[data-user-name]").forEach((element) => {
      element.textContent = fullName;
    });

    $$("[data-user-email]").forEach((element) => {
      element.textContent = email;
    });

    const photo = profile.photoURL || user.photoURL;

    if (photo) {
      $$("[data-profile-photo]").forEach((image) => {
        image.src = photo;
      });
    }

  } catch (error) {
    console.error("Profile loading error:", error);
  }
}


/* =========================================================
   8. SAVE PROFILE
   ========================================================= */

const saveProfileButton = $("#saveProfileButton");

saveProfileButton?.addEventListener("click", async () => {
  if (!currentUser) {
    showMessage("প্রথমে লগইন করুন", "error");
    return;
  }

  const fullName = $("#profileName")?.value.trim();

  if (!fullName) {
    showMessage("আপনার নাম লিখুন", "error");
    return;
  }

  try {
    await set(
      ref(db, `users/${currentUser.uid}/fullName`),
      fullName
    );

    $$("[data-user-name]").forEach((element) => {
      element.textContent = fullName;
    });

    showMessage("প্রোফাইলের নাম সংরক্ষিত হয়েছে");

  } catch (error) {
    console.error(error);
    showMessage("প্রোফাইল সংরক্ষণ করা যায়নি", "error");
  }
});


/* =========================================================
   9. CREATE SOCIAL POST
   ========================================================= */

const publishButton = $("#publishPostButton");

publishButton?.addEventListener("click", async () => {
  if (!currentUser) {
    showMessage("পোস্ট করতে লগইন করুন", "error");
    return;
  }

  const text = $("#postText")?.value.trim();

  if (!text) {
    showMessage("পোস্টের লেখা লিখুন", "error");
    return;
  }

  publishButton.disabled = true;
  publishButton.textContent = "প্রকাশ হচ্ছে...";

  try {
    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      postId: postRef.key,
      uid: currentUser.uid,
      authorName:
        currentUser.displayName ||
        currentUser.email?.split("@")[0] ||
        "AYNA User",
      authorEmail: currentUser.email || "",
      text,
      createdAt: Date.now(),
      audience: $("#postAudience")?.value || "public",
      likesCount: 0,
      commentsCount: 0,
      mediaType: "text"
    });

    $("#postText").value = "";

    showMessage("আপনার পোস্ট প্রকাশিত হয়েছে");

  } catch (error) {
    console.error("Post error:", error);
    showMessage("পোস্ট প্রকাশ করা যায়নি", "error");

  } finally {
    publishButton.disabled = false;
    publishButton.textContent = "প্রকাশ করুন";
  }
});


/* =========================================================
   10. LOAD SOCIAL FEED
   ========================================================= */

function startFeedListener() {
  if (feedListenerStarted) return;

  feedListenerStarted = true;

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  onValue(postsQuery, (snapshot) => {
    const feed = $("#newsFeed");

    if (!feed) return;

    feed.innerHTML = "";

    const posts = [];

    snapshot.forEach((child) => {
      posts.push(child.val());
    });

    posts.reverse();

    if (!posts.length) {
      feed.innerHTML = `
        <div class="card">
          <h3>AYNA BOOK Feed</h3>
          <p>এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন।</p>
        </div>
      `;
      return;
    }

    posts.forEach((post) => {
      const article = document.createElement("article");

      article.className = "card feed-post";

      const heading = document.createElement("h3");
      heading.textContent = post.authorName || "AYNA User";

      const date = document.createElement("small");
      date.textContent = post.createdAt
        ? new Date(post.createdAt).toLocaleString("bn-BD")
        : "";

      const content = document.createElement("p");
      content.textContent = post.text || "";

      const footer = document.createElement("div");
      footer.className = "post-options";

      const likes = document.createElement("span");
      likes.textContent = `♥ ${post.likesCount || 0}`;

      const comments = document.createElement("span");
      comments.textContent = ` মন্তব্য ${post.commentsCount || 0}`;

      footer.append(likes, comments);
      article.append(heading, date, content, footer);

      feed.appendChild(article);
    });

  }, (error) => {
    console.error("Feed error:", error);
    showMessage("Feed লোড করা যায়নি", "error");
  });
}


/* =========================================================
   11. REFRESH FEED
   ========================================================= */

$("#refreshFeedButton")?.addEventListener("click", () => {
  if (!currentUser) {
    showMessage("Feed দেখতে লগইন করুন");
    return;
  }

  showMessage("Feed আপডেট হচ্ছে...");
  feedListenerStarted = false;
  startFeedListener();
});


/* =========================================================
   12. LOGOUT
   ========================================================= */

async function logoutUser() {
  try {
    await signOut(auth);
    showMessage("আপনি লগআউট হয়েছেন");
    window.location.href = "./login.html";
  } catch (error) {
    console.error(error);
    showMessage("লগআউট করা যায়নি", "error");
  }
}

$("#logoutButton")?.addEventListener("click", logoutUser);


/* =========================================================
   13. QR CODE
   Requires QRCode library in index.html
   ========================================================= */

$("#generateQrButton")?.addEventListener("click", () => {
  if (!currentUser) {
    showMessage("QR তৈরি করতে লগইন করুন");
    return;
  }

  const canvas = $("#profileQrCanvas");

  if (!canvas) {
    showMessage("QR Canvas পাওয়া যায়নি", "error");
    return;
  }

  if (typeof QRCode === "undefined") {
    showMessage("QR Code লাইব্রেরি সংযুক্ত নেই", "error");
    return;
  }

  const profileURL =
    `${window.location.origin}${window.location.pathname}` +
    `#profile-${currentUser.uid}`;

  QRCode.toCanvas(
    canvas,
    profileURL,
    {
      width: 220,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#ffffff"
      }
    },
    (error) => {
      if (error) {
        console.error(error);
        showMessage("QR তৈরি করা যায়নি", "error");
      } else {
        showMessage("আপনার QR Code তৈরি হয়েছে");
      }
    }
  );
});


/* =========================================================
   14. AI ASSISTANT INTERFACE
   ========================================================= */

$("#aiForm")?.addEventListener("submit", (event) => {
  event.preventDefault();

  const prompt = $("#aiPrompt")?.value.trim();

  if (!prompt) {
    showMessage("AI-কে একটি প্রশ্ন লিখুন");
    return;
  }

  const response = $("#aiResponse");

  if (response) {
    response.textContent =
      "আপনার প্রশ্ন গ্রহণ করা হয়েছে। AI চালু করতে একটি AI API বা নিজস্ব সার্ভার সংযুক্ত করতে হবে।";
  }

  showMessage("AI সংযোগ এখনো সেটআপ করা হয়নি");
});


/* =========================================================
   15. VOICE INPUT
   ========================================================= */

$("#aiVoiceButton")?.addEventListener("click", () => {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showMessage("এই ব্রাউজারে Voice Recognition নেই", "error");
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "bn-BD";
  recognition.interimResults = false;

  recognition.onresult = (event) => {
    const result = event.results[0][0].transcript;

    const input = $("#aiPrompt");

    if (input) input.value = result;
  };

  recognition.onerror = () => {
    showMessage("ভয়েস শনাক্ত করা যায়নি", "error");
  };

  recognition.start();
});


/* =========================================================
   16. GLOBAL SEARCH
   ========================================================= */

$("#globalSearchButton")?.addEventListener("click", () => {
  const panel = $("#globalSearchPanel");

  if (panel) {
    panel.hidden = !panel.hidden;
  }
});

$("#globalSearchInput")?.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;

  const keyword = event.target.value.trim();

  if (!keyword) return;

  showMessage(
    `আপনার অনুসন্ধান: ${keyword} — সার্চ সার্ভিস সংযুক্ত করতে হবে।`
  );
});


/* =========================================================
   17. MEDIA UPLOAD NOTICE
   ========================================================= */

[
  "postImages",
  "postVideo",
  "postAudio"
].forEach((id) => {
  const input = document.getElementById(id);

  input?.addEventListener("change", () => {
    if (input.files?.length) {
      showMessage(
        "ফাইল নির্বাচন হয়েছে। আপলোড চালু করতে Firebase Storage বা অন্য মিডিয়া সার্ভিস সংযুক্ত করতে হবে।"
      );
    }
  });
});


/* =========================================================
   18. INITIALIZATION
   ========================================================= */

function initializeApp() {
  createPageControls();

  const pages = getPages();

  if (pages.length) {
    showPage(0, false);
  }

  const pageName = window.location.hash.replace("#", "");

  const pageIndex = PAGE_NAMES.indexOf(pageName);

  if (pageIndex >= 0) {
    showPage(pageIndex, false);
  }

  console.log(`${APP_NAME} initialized`);
  console.log("Total pages:", pages.length);
}

document.addEventListener("DOMContentLoaded", initializeApp);


/* =========================================================
   END OF AYNA BOOK APP.JS
   ========================================================= */
