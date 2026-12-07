
/* ============================================================
   AYNA BOOK ★
   FILE #3: app.js
   GLOBAL AI DIGITAL SUPER APP
   Dashboard + 4 Bars + Profile + QR + Firebase Feed
   Firebase initializer: firebase-init.js
   ============================================================ */

import {
  auth,
  database
} from "./firebase-init.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  push,
  set,
  onValue,
  query,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

/* ============================================================
   1. GLOBAL SETTINGS
   ============================================================ */

const AYNA = {
  name: "AYNA BOOK",
  version: "1.0.0",
  postsPath: "posts",
  qrLibrary:
    "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"
};

const $ = (selector, parent = document) =>
  parent.querySelector(selector);

const $$ = (selector, parent = document) =>
  [...parent.querySelectorAll(selector)];

let currentUser = null;
let feedUnsubscribe = null;
let qrLibraryPromise = null;

/* ============================================================
   2. SAFE HTML HELPERS
   ============================================================ */

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;

  return element;
}

function showMessage(element, message, color = "#FFD700") {
  if (!element) return;

  element.textContent = message;
  element.style.color = color;
}

function getUserName(user) {
  return (
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "AYNA BOOK Member"
  );
}

/* ============================================================
   3. CREATE THE FOUR DASHBOARD BARS
   ============================================================ */

function createDashboardBars() {
  if ($("#aynaFourBars")) return;

  const header = $(".app-header");
  if (!header) return;

  const wrapper = createElement("nav");
  wrapper.id = "aynaFourBars";
  wrapper.className = "dashboard-bars";
  wrapper.setAttribute("aria-label", "AYNA BOOK Dashboard");

  const bars = [
    {
      id: "dashboard",
      icon: "▣",
      title: "Dashboard",
      target: "home"
    },
    {
      id: "profile-settings",
      icon: "👤",
      title: "Profile & App Settings",
      target: "account"
    },
    {
      id: "account-qr",
      icon: "▦",
      title: "Account QR Code",
      target: "qr"
    },
    {
      id: "all-features",
      icon: "✦",
      title: "All Features",
      target: "services"
    }
  ];

  bars.forEach((item, index) => {
    const button = createElement("button");
    button.type = "button";
    button.className = "dashboard-bar";
    button.dataset.target = item.target;

    if (index === 0) button.classList.add("active");

    const icon = createElement("span", "bar-icon", item.icon);
    const title = createElement("span", "bar-title", item.title);
    const arrow = createElement("span", "bar-arrow", "›");

    button.append(icon, title, arrow);

    button.addEventListener("click", () => {
      if (item.target === "qr") {
        showQRPage();
      } else {
        showPage(item.target);
      }

      $$(".dashboard-bar", wrapper).forEach(bar => {
        bar.classList.toggle(
          "active",
          bar.dataset.target === item.target
        );
      });
    });

    wrapper.appendChild(button);
  });

  header.parentNode.insertBefore(wrapper, header);
}

/* ============================================================
   4. PAGE NAVIGATION
   ============================================================ */

function showPage(pageName) {
  const page = $(`#page-${pageName}`);

  if (!page) {
    console.warn("AYNA BOOK page not found:", pageName);
    return;
  }

  $$(".app-page").forEach(section => {
    section.hidden = section !== page;
    section.classList.toggle("active", section === page);
  });

  $$(".nav-item").forEach(button => {
    const active = button.dataset.target === pageName;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function setupNavigation() {
  $("#bottomNavigation")?.addEventListener("click", event => {
    const button = event.target.closest("[data-target]");
    if (!button) return;

    const target = button.dataset.target;

    if (target === "qr") {
      showQRPage();
      return;
    }

    showPage(target);

    $$(".dashboard-bar").forEach(bar => {
      bar.classList.toggle(
        "active",
        bar.dataset.target === target
      );
    });
  });
}

/* ============================================================
   5. CREATE ACCOUNT QR PAGE
   ============================================================ */

function createQRPage() {
  if ($("#page-qr")) return $("#page-qr");

  const page = createElement("section", "app-page");
  page.id = "page-qr";
  page.dataset.page = "qr";
  page.hidden = true;

  const heading = createElement("div", "page-heading");
  const headingText = createElement("div");

  const eyebrow = createElement(
    "span",
    "eyebrow",
    "YOUR DIGITAL IDENTITY"
  );

  const title = createElement("h1", "", "Account QR Code");

  const description = createElement(
    "p",
    "",
    "আপনার AYNA BOOK প্রোফাইল QR কোড"
  );

  headingText.append(eyebrow, title, description);

  const headingIcon = createElement("span", "page-icon", "▦");
  heading.append(headingText, headingIcon);

  const card = createElement("div", "card qr-card");

  const photo = createElement("img", "profile-photo-square large");
  photo.id = "qrProfilePhoto";
  photo.alt = "AYNA BOOK Profile Photo";

  const name = createElement("h2", "", "AYNA BOOK Member");
  name.id = "qrProfileName";

  const email = createElement("p", "");
  email.id = "qrProfileEmail";

  const qrContainer = createElement("div", "qr-code-container");
  qrContainer.id = "profileQrCanvas";

  const status = createElement("p");
  status.id = "qrStatus";
  status.textContent = "QR Code তৈরি করার জন্য প্রস্তুত";

  qrContainer.appendChild(status);

  const actions = createElement("div", "qr-actions");

  const downloadButton = createElement(
    "button",
    "",
    "⬇ QR Download"
  );
  downloadButton.type = "button";
  downloadButton.id = "downloadQrButton";

  const copyButton = createElement(
    "button",
    "",
    "🔗 Profile Link Copy"
  );
  copyButton.type = "button";
  copyButton.id = "copyProfileLinkButton";

  actions.append(downloadButton, copyButton);

  const privacy = createElement(
    "p",
    "privacy-note",
    "আপনার QR কোডে শুধু পাবলিক প্রোফাইল লিংক থাকবে। পাসওয়ার্ড, ফোন নম্বর বা ব্যক্তিগত তথ্য থাকবে না।"
  );

  card.append(photo, name, email, qrContainer, actions, privacy);
  page.append(heading, card);

  $("#appMain")?.appendChild(page);

  downloadButton.addEventListener("click", downloadQR);
  copyButton.addEventListener("click", copyProfileLink);

  return page;
}

function getPublicProfileURL() {
  if (!currentUser) return "";

  const baseURL = new URL("./public-profile.html", location.href);

  baseURL.searchParams.set("uid", currentUser.uid);

  return baseURL.href;
}

function loadQRCodeLibrary() {
  if (window.QRCode) return Promise.resolve();

  if (qrLibraryPromise) return qrLibraryPromise;

  qrLibraryPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");

    script.src = AYNA.qrLibrary;
    script.async = true;

    script.onload = () => {
      if (window.QRCode) {
        resolve();
      } else {
        reject(new Error("QR library did not initialize."));
      }
    };

    script.onerror = () => {
      reject(new Error("QR library could not load."));
    };

    document.head.appendChild(script);
  });

  return qrLibraryPromise;
}

async function generateAccountQR() {
  const container = $("#profileQrCanvas");
  const status = $("#qrStatus");

  if (!container) return;

  container.replaceChildren();

  if (!currentUser) {
    showMessage(status, "QR তৈরি করতে লগইন করুন.", "#ff7777");
    return;
  }

  try {
    showMessage(status, "QR তৈরি হচ্ছে...");

    await loadQRCodeLibrary();

    const profileURL = getPublicProfileURL();

    container.replaceChildren();

    new window.QRCode(container, {
      text: profileURL,
      width: 260,
      height: 260,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.H
    });

    showMessage(status, "আপনার QR Code তৈরি হয়েছে।", "#168b48");

  } catch (error) {
    console.error("QR error:", error);

    showMessage(
      status,
      "QR তৈরি করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।",
      "#ff7777"
    );
  }
}

function showQRPage() {
  createQRPage();
  showPage("qr");
  updateQRProfile();
  generateAccountQR();
}

function updateQRProfile() {
  $("#qrProfileName").textContent = getUserName(currentUser);
  $("#qrProfileEmail").textContent =
    currentUser?.email || "লগইন করা হয়নি";

  const photo = $("#qrProfilePhoto");

  if (currentUser?.photoURL) {
    photo.src = currentUser.photoURL;
  } else {
    photo.removeAttribute("src");
  }
}

async function downloadQR() {
  const container = $("#profileQrCanvas");
  const canvas = container?.querySelector("canvas");
  const image = container?.querySelector("img");

  let dataURL = canvas?.toDataURL("image/png");

  if (!dataURL && image?.src) {
    dataURL = image.src;
  }

  if (!dataURL) {
    showMessage($("#qrStatus"), "আগে QR তৈরি করুন।", "#ff7777");
    return;
  }

  const link = document.createElement("a");
  link.href = dataURL;
  link.download = "ayna-book-account-qr.png";
  link.click();
}

async function copyProfileLink() {
  const url = getPublicProfileURL();

  if (!url) {
    showMessage($("#qrStatus"), "আগে লগইন করুন।", "#ff7777");
    return;
  }

  try {
    await navigator.clipboard.writeText(url);
    showMessage($("#qrStatus"), "প্রোফাইল লিংক কপি হয়েছে।", "#168b48");
  } catch {
    showMessage($("#qrStatus"), "লিংক কপি করা যায়নি।", "#ff7777");
  }
}

/* ============================================================
   6. AUTHENTICATION & PROFILE
   ============================================================ */

function updateAccountUI(user) {
  currentUser = user;

  const name = getUserName(user);

  if ($("#profileName")) {
    $("#profileName").textContent = name;
  }

  if ($("#profileEmail")) {
    $("#profileEmail").textContent =
      user?.email || "লগইন করা হয়নি";
  }

  if ($("#accountStatus")) {
    $("#accountStatus").textContent =
      user ? "Authenticated Account" : "Guest Account";
  }

  if ($("#composerAvatar")) {
    $("#composerAvatar").textContent = user ? "👤" : "👤";
  }

  updateQRProfile();

  const logoutButton = $("#logoutButton");

  if (logoutButton) {
    logoutButton.disabled = !user;
  }
}

function setupAuthentication() {
  onAuthStateChanged(auth, user => {
    updateAccountUI(user);

    if (user) {
      startFeedListener();
    } else {
      stopFeedListener();
      renderSignedOutFeed();
    }
  });
}

/* ============================================================
   7. PUBLISH TEXT POSTS TO FIREBASE
   ============================================================ */

async function publishPost() {
  const textInput = $("#postText");
  const status = $("#postStatus");
  const publishButton = $("#publishPostButton");

  const text = textInput?.value.trim() || "";

  if (!currentUser) {
    showMessage(status, "পোস্ট করতে আগে লগইন করুন।", "#ff7777");
    return;
  }

  if (!text) {
    showMessage(status, "কমপক্ষে একটি শব্দ লিখুন।", "#ff7777");
    textInput?.focus();
    return;
  }

  if (text.length > 5000) {
    showMessage(status, "পোস্ট ৫০০০ অক্ষরের মধ্যে রাখুন।", "#ff7777");
    return;
  }

  const audience = $("#postAudience")?.value || "public";

  try {
    publishButton.disabled = true;
    showMessage(status, "পোস্ট প্রকাশ হচ্ছে...");

    const postRef = push(ref(database, AYNA.postsPath));

    await set(postRef, {
      uid: currentUser.uid,
      authorName: getUserName(currentUser),
      authorPhoto: currentUser.photoURL || "",
      text,
      audience,
      mediaType: "text",
      createdAt: serverTimestamp(),
      status: "published"
    });

    textInput.value = "";

    showMessage(status, "আপনার পোস্ট প্রকাশ হয়েছে।", "#21bd72");

  } catch (error) {
    console.error("Post publish error:", error);

    showMessage(
      status,
      "পোস্ট প্রকাশ হয়নি। Firebase Database Rules পরীক্ষা করুন।",
      "#ff7777"
    );

  } finally {
    publishButton.disabled = false;
  }
}

/* ============================================================
   8. RENDER POSTS SAFELY
   ============================================================ */

function createPostCard(post, postId) {
  const article = createElement("article", "feed-post");
  article.dataset.postId = postId;

  const header = createElement("div", "feed-post-header");

  const avatar = createElement("div", "avatar-placeholder", "👤");

  if (post.authorPhoto) {
    const image = createElement("img", "profile-photo-square");
    image.src = post.authorPhoto;
    image.alt = "Profile photo";
    avatar.replaceWith(image);
  }

  const authorInfo = createElement("div");
  const author = createElement(
    "strong",
    "",
    post.authorName || "AYNA BOOK Member"
  );

  const audience = createElement(
    "small",
    "",
    post.audience || "public"
  );

  authorInfo.append(author, audience);
  header.append(avatar, authorInfo);

  const content = createElement("div", "feed-post-content", post.text || "");

  const actions = createElement("div", "feed-post-actions");

  [
    ["♡ Like", "like"],
    ["Comment", "comment"],
    ["React", "react"],
    ["Share", "share"],
    ["Copy", "copy"],
    ["Save", "save"]
  ].forEach(([label, action]) => {
    const button = createElement("button", "", label);
    button.type = "button";
    button.dataset.action = action;

    button.addEventListener("click", () => {
      handlePostAction(action, post, postId);
    });

    actions.appendChild(button);
  });

  article.append(header, content, actions);

  return article;
}

function renderFeed(posts) {
  const feed = $("#newsFeed");
  if (!feed) return;

  feed.replaceChildren();

  if (!posts.length) {
    const empty = createElement("article", "card empty-state");

    empty.append(
      createElement("div", "empty-icon", "🌐"),
      createElement("h3", "", "আপনার News Feed"),
      createElement(
        "p",
        "",
        "এখনো কোনো পোস্ট নেই। আপনার প্রথম পোস্টটি প্রকাশ করুন।"
      )
    );

    feed.appendChild(empty);
    return;
  }

  posts.forEach(({ id, data }) => {
    feed.appendChild(createPostCard(data, id));
  });
}

function renderSignedOutFeed() {
  renderFeed([]);
}

function startFeedListener() {
  stopFeedListener();

  const postsQuery = query(
    ref(database, AYNA.postsPath),
    limitToLast(50)
  );

  feedUnsubscribe = onValue(
    postsQuery,
    snapshot => {
      const posts = [];

      snapshot.forEach(child => {
        const data = child.val();

        if (!data) return;

        // Public posts are visible in the global feed.
        // Private and friends-only filtering needs a complete
        // friends/followers permission system.
        if (data.audience === "public" || data.uid === currentUser?.uid) {
          posts.push({
            id: child.key,
            data
          });
        }
      });

      posts.reverse();
      renderFeed(posts);
    },
    error => {
      console.error("Feed read error:", error);

      const feed = $("#newsFeed");
      if (feed) {
        feed.replaceChildren(
          createElement(
            "p",
            "status-message",
            "Feed লোড হয়নি। Database Rules ও সংযোগ পরীক্ষা করুন।"
          )
        );
      }
    }
  );
}

function stopFeedListener() {
  if (typeof feedUnsubscribe === "function") {
    feedUnsubscribe();
  }

  feedUnsubscribe = null;
}

/* ============================================================
   9. POST ACTIONS
   ============================================================ */

async function handlePostAction(action, post, postId) {
  if (action === "copy") {
    try {
      await navigator.clipboard.writeText(post.text || "");
      alert("পোস্টের লেখা কপি হয়েছে।");
    } catch {
      alert("কপি করা যায়নি।");
    }

    return;
  }

  if (action === "share") {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "AYNA BOOK",
          text: post.text || "",
          url: location.href
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error(error);
        }
      }
    } else {
      alert("এই ডিভাইসে Share সুবিধা পাওয়া যাচ্ছে না।");
    }

    return;
  }

  if (action === "save") {
    alert("Save Post ফিচারটি পরবর্তী সংস্করণে যুক্ত হবে।");
    return;
  }

  if (action === "like") {
    alert("Like সংরক্ষণের জন্য Likes Database সংযোগ প্রয়োজন।");
    return;
  }

  if (action === "comment") {
    alert("Comment ফিচারের জন্য Comments Database সংযোগ প্রয়োজন।");
    return;
  }

  if (action === "react") {
    alert("Reaction ফিচার পরবর্তী ধাপে যুক্ত হবে।");
  }
}

/* ============================================================
   10. GLOBAL SEARCH
   ============================================================ */

function setupSearch() {
  const searchButton = $("#globalSearchButton");
  const searchPanel = $("#globalSearchPanel");
  const closeButton = $("#closeSearchButton");
  const form = $("#globalSearchForm");

  searchButton?.addEventListener("click", () => {
    if (searchPanel) {
      searchPanel.hidden = !searchPanel.hidden;

      if (!searchPanel.hidden) {
        $("#globalSearchInput")?.focus();
      }
    }
  });

  closeButton?.addEventListener("click", () => {
    if (searchPanel) searchPanel.hidden = true;
  });

  form?.addEventListener("submit", event => {
    event.preventDefault();

    const term = $("#globalSearchInput")?.value.trim();

    if (!term) return;

    const output = $("#searchResults");

    if (output) {
      output.textContent =
        `“${term}” অনুসন্ধান করতে সার্ভারভিত্তিক Global Search সংযোগ প্রয়োজন।`;
    }
  });
}

/* ============================================================
   11. HEADER MENU
   ============================================================ */

function setupHeaderMenu() {
  const menuButton = $("#menuButton");
  const menu = $("#headerMenu");

  menuButton?.addEventListener("click", () => {
    if (!menu) return;

    menu.hidden = !menu.hidden;

    menuButton.setAttribute(
      "aria-expanded",
      String(!menu.hidden)
    );
  });

  menu?.addEventListener("click", event => {
    const actionButton = event.target.closest("[data-action]");
    if (!actionButton) return;

    const action = actionButton.dataset.action;
    menu.hidden = true;

    if (action === "profile" || action === "settings") {
      showPage("account");
    }

    if (action === "notifications") {
      location.href = "./notifications.html";
    }

    if (action === "theme") {
      document.body.classList.toggle("gold-light-mode");
    }
  });

  document.addEventListener("click", event => {
    if (
      menu &&
      !menu.hidden &&
      !menu.contains(event.target) &&
      !menuButton?.contains(event.target)
    ) {
      menu.hidden = true;
      menuButton?.setAttribute("aria-expanded", "false");
    }
  });
}

/* ============================================================
   12. MEDIA INPUT PREVIEW
   ============================================================ */

function setupMediaInputs() {
  const imageInput = $("#postImages");
  const videoInput = $("#postVideo");
  const audioInput = $("#postAudio");

  [imageInput, videoInput, audioInput].forEach(input => {
    input?.addEventListener("change", () => {
      const files = [...(input.files || [])];

      if (!files.length) return;

      const status = $("#postStatus");

      showMessage(
        status,
        `${files.length}টি ফাইল নির্বাচিত হয়েছে। স্থায়ী মিডিয়া আপলোডের জন্য নিরাপদ Storage Service প্রয়োজন।`
      );
    });
  });

  $("#livePostButton")?.addEventListener("click", () => {
    alert(
      "Live Video চালু করতে Camera Permission, WebRTC এবং Live Streaming Backend প্রয়োজন।"
    );
  });
}

/* ============================================================
   13. AI ASSISTANT INTERFACE
   ============================================================ */

function setupAI() {
  const form = $("#aiForm");

  form?.addEventListener("submit", event => {
    event.preventDefault();

    const prompt = $("#aiPrompt")?.value.trim();
    const response = $("#aiResponse");

    if (!prompt) {
      showMessage(response, "প্রথমে আপনার প্রশ্ন লিখুন।", "#ff7777");
      return;
    }

    showMessage(
      response,
      "AYNA AI-এর উত্তর পেতে নিরাপদ AI API ও Backend সংযোগ করতে হবে। এই পেজ এখনো AI সার্ভারের সঙ্গে যুক্ত নয়।"
    );
  });

  $("#aiVoiceButton")?.addEventListener("click", () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("এই ব্রাউজারে Voice Recognition সমর্থিত নয়।");
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "bn-BD";
    recognition.interimResults = false;

    recognition.onresult = event => {
      $("#aiPrompt").value =
        event.results[0][0].transcript;
    };

    recognition.onerror = () => {
      alert("ভয়েস শোনা যায়নি। আবার চেষ্টা করুন।");
    };

    recognition.start();
  });
}

/* ============================================================
   14. REGIONAL MEDIA BUTTONS
   ============================================================ */

function setupRegionalMedia() {
  $$(".region-buttons [data-region]").forEach(button => {
    button.addEventListener("click", () => {
      const region = button.dataset.region;
      const output = $("#regionalMediaOutput");

      if (output) {
        output.textContent =
          `${region} অঞ্চলের অনুমোদিত রেডিও ও টিভি তালিকার জন্য Media Directory সংযোগ প্রয়োজন।`;
      }
    });
  });
}

/* ============================================================
   15. ACCOUNT LOGOUT
   ============================================================ */

function setupLogout() {
  $("#logoutButton")?.addEventListener("click", async () => {
    const message = $("#accountMessage");

    if (!currentUser) {
      showMessage(message, "আপনি ইতিমধ্যে লগআউট অবস্থায় আছেন।");
      return;
    }

    const confirmed = confirm("আপনি কি AYNA BOOK থেকে Logout করতে চান?");

    if (!confirmed) return;

    try {
      const { signOut } = await import(
        "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js"
      );

      await signOut(auth);

      showMessage(message, "সফলভাবে Logout হয়েছে।", "#21bd72");

      location.href = "./login.html";

    } catch (error) {
      console.error("Logout error:", error);

      showMessage(
        message,
        "Logout করা যায়নি। আবার চেষ্টা করুন।",
        "#ff7777"
      );
    }
  });
}

/* ============================================================
   16. REFRESH FEED
   ============================================================ */

function setupRefresh() {
  $("#refreshFeedButton")?.addEventListener("click", () => {
    if (currentUser) {
      startFeedListener();
    } else {
      renderSignedOutFeed();
    }
  });
}

/* ============================================================
   17. APP INITIALIZATION
   ============================================================ */

function initializeAYNABook() {
  createDashboardBars();
  createQRPage();

  setupNavigation();
  setupAuthentication();
  setupSearch();
  setupHeaderMenu();
  setupMediaInputs();
  setupAI();
  setupRegionalMedia();
  setupLogout();
  setupRefresh();

  $("#publishPostButton")?.addEventListener(
    "click",
    publishPost
  );

  const year = $("#currentYear");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  console.info(
    `${AYNA.name} ${AYNA.version} initialized.`
  );
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeAYNABook,
    { once: true }
  );
} else {
  initializeAYNABook();
}

/* ============================================================
   END OF AYNA BOOK app.js
   ============================================================ */
