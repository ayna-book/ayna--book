
/* =========================================================
   AYNA BOOK ★
   FILE: app.js
   VERSION: FOUNDATION 3
   FEATURES:
   1. Ten-page navigation
   2. Mobile swipe navigation
   3. Firebase authentication
   4. Text, image, video and audio posts
   5. Realtime news feed
   6. Profile and logout
   7. Search panel
   ========================================================= */

import { auth, db, storage } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  push,
  set,
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


/* =========================================================
   1. GLOBAL SETTINGS
   ========================================================= */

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

let currentPageIndex = 0;
let currentUser = null;
let feedUnsubscribe = null;
let touchStartX = 0;
let touchStartY = 0;

const $ = (id) => document.getElementById(id);

function showMessage(message, type = "info") {
  let box = $("appGlobalMessage");

  if (!box) {
    box = document.createElement("div");
    box.id = "appGlobalMessage";
    box.style.cssText = `
      position:fixed;
      left:12px;
      right:12px;
      bottom:75px;
      z-index:9999;
      padding:13px;
      border-radius:10px;
      text-align:center;
      color:white;
      background:#14284a;
      border:1px solid #ffd700;
      font-size:15px;
    `;
    document.body.appendChild(box);
  }

  box.textContent = message;
  box.style.background =
    type === "error" ? "#8b2020" :
    type === "success" ? "#145b35" :
    "#14284a";

  box.hidden = false;

  clearTimeout(box.hideTimer);
  box.hideTimer = setTimeout(() => {
    box.hidden = true;
  }, 4500);
}


/* =========================================================
   2. PAGE NAVIGATION
   ========================================================= */

function showPage(pageName) {
  const index = PAGE_NAMES.indexOf(pageName);

  if (index === -1) return;

  currentPageIndex = index;

  document.querySelectorAll(".app-page").forEach(page => {
    const active = page.dataset.page === pageName;
    page.classList.toggle("active", active);
    page.setAttribute("aria-hidden", String(!active));
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    if (button.tagName === "BUTTON") {
      button.classList.toggle(
        "active",
        button.dataset.page === pageName
      );
    }
  });

  const indicator = $("pageIndicators");

  if (indicator) {
    indicator.textContent =
      `Page ${currentPageIndex + 1} / ${PAGE_NAMES.length}`;
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function nextPage() {
  const next = Math.min(
    currentPageIndex + 1,
    PAGE_NAMES.length - 1
  );

  showPage(PAGE_NAMES[next]);
}

function previousPage() {
  const previous = Math.max(currentPageIndex - 1, 0);
  showPage(PAGE_NAMES[previous]);
}

document.addEventListener("click", event => {
  const target = event.target.closest("[data-page]");

  if (target) {
    event.preventDefault();
    showPage(target.dataset.page);
  }
});

$("nextPageButton")?.addEventListener("click", nextPage);
$("previousPageButton")?.addEventListener("click", previousPage);


/* =========================================================
   3. MOBILE SWIPE NAVIGATION
   ========================================================= */

const pageViewport = $("pageViewport");

pageViewport?.addEventListener("touchstart", event => {
  if (!event.touches.length) return;

  touchStartX = event.touches[0].clientX;
  touchStartY = event.touches[0].clientY;
}, { passive: true });

pageViewport?.addEventListener("touchend", event => {
  if (!event.changedTouches.length) return;

  const endX = event.changedTouches[0].clientX;
  const endY = event.changedTouches[0].clientY;

  const differenceX = endX - touchStartX;
  const differenceY = endY - touchStartY;

  // Ignore vertical scrolling and small movements.
  if (
    Math.abs(differenceX) < 80 ||
    Math.abs(differenceX) < Math.abs(differenceY)
  ) {
    return;
  }

  if (differenceX < 0) {
    nextPage();
  } else {
    previousPage();
  }
}, { passive: true });


/* =========================================================
   4. MENU BUTTON
   ========================================================= */

$("menuButton")?.addEventListener("click", () => {
  const nav = document.querySelector(".bottom-navigation");

  if (nav) {
    nav.scrollIntoView({
      behavior: "smooth",
      block: "end"
    });
  }
});


/* =========================================================
   5. GLOBAL SEARCH PANEL
   ========================================================= */

$("globalSearchButton")?.addEventListener("click", () => {
  const panel = $("globalSearchPanel");

  if (!panel) return;

  panel.hidden = !panel.hidden;

  if (!panel.hidden) {
    $("globalSearchInput")?.focus();
  }
});


/* =========================================================
   6. AUTHENTICATION STATE
   ========================================================= */

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (user) {
    await loadUserProfile(user);
    startFeedListener();
  } else {
    stopFeedListener();

    if ($("profileName")) {
      $("profileName").textContent = "অতিথি";
    }

    if ($("profileEmail")) {
      $("profileEmail").textContent = "লগইন করা নেই";
    }
  }
});


/* =========================================================
   7. LOAD USER PROFILE
   ========================================================= */

async function loadUserProfile(user) {
  if ($("profileName")) {
    $("profileName").textContent =
      user.displayName || "AYNA BOOK User";
  }

  if ($("profileEmail")) {
    $("profileEmail").textContent = user.email || "";
  }

  try {
    const { get } = await import(
      "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js"
    );

    const snapshot = await get(ref(db, `users/${user.uid}`));

    if (snapshot.exists()) {
      const profile = snapshot.val();

      if ($("profileName")) {
        $("profileName").textContent =
          profile.fullName || user.displayName || "AYNA BOOK User";
      }

      if ($("profileEmail")) {
        $("profileEmail").textContent =
          profile.email || user.email || "";
      }
    }
  } catch (error) {
    console.error("Profile loading error:", error);
  }
}


/* =========================================================
   8. MEDIA FILE VALIDATION
   ========================================================= */

function getSelectedMedia() {
  const files = [];

  const imageInput = $("postImages");
  const videoInput = $("postVideo");
  const audioInput = $("postAudio");

  if (imageInput?.files) {
    files.push(...Array.from(imageInput.files));
  }

  if (videoInput?.files?.[0]) {
    files.push(videoInput.files[0]);
  }

  if (audioInput?.files?.[0]) {
    files.push(audioInput.files[0]);
  }

  return files;
}

function validateMedia(files) {
  const maxFileSize = 20 * 1024 * 1024;
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
    "audio/mpeg",
    "audio/mp4",
    "audio/wav",
    "audio/ogg",
    "audio/webm"
  ];

  for (const file of files) {
    if (!allowedTypes.includes(file.type)) {
      throw new Error(
        `এই ফাইলের ধরন সমর্থিত নয়: ${file.name}`
      );
    }

    if (file.size > maxFileSize) {
      throw new Error(
        `${file.name}: ফাইল ২০ MB-এর বেশি।`
      );
    }
  }
}


/* =========================================================
   9. UPLOAD MEDIA TO FIREBASE STORAGE
   ========================================================= */

async function uploadPostMedia(files, postId) {
  const uploadedFiles = [];

  for (const file of files) {
    const safeName = file.name.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );

    const filePath =
      `post-media/${currentUser.uid}/${postId}/${Date.now()}_${safeName}`;

    const fileReference = storageRef(storage, filePath);

    const uploadResult = await uploadBytes(
      fileReference,
      file,
      {
        contentType: file.type
      }
    );

    const downloadURL = await getDownloadURL(
      uploadResult.ref
    );

    let mediaType = "file";

    if (file.type.startsWith("image/")) {
      mediaType = "image";
    } else if (file.type.startsWith("video/")) {
      mediaType = "video";
    } else if (file.type.startsWith("audio/")) {
      mediaType = "audio";
    }

    uploadedFiles.push({
      name: file.name,
      type: mediaType,
      contentType: file.type,
      size: file.size,
      url: downloadURL,
      storagePath: filePath
    });
  }

  return uploadedFiles;
}


/* =========================================================
   10. PUBLISH POST
   ========================================================= */

const publishButton = $("publishPostButton");

publishButton?.addEventListener("click", async () => {
  if (!currentUser) {
    showMessage("পোস্ট করতে আগে Login করুন।", "error");
    return;
  }

  const text = $("postText")?.value.trim() || "";
  const audience = $("postAudience")?.value || "public";
  const files = getSelectedMedia();

  if (!text && files.length === 0) {
    showMessage("লেখা অথবা ছবি/ভিডিও/অডিও নির্বাচন করুন।", "error");
    return;
  }

  if (files.length > 10) {
    showMessage("একটি পোস্টে সর্বোচ্চ ১০টি মিডিয়া ফাইল দিন।", "error");
    return;
  }

  try {
    validateMedia(files);

    publishButton.disabled = true;
    publishButton.textContent = "পোস্ট তৈরি হচ্ছে...";

    // Create a post reference first.
    const postReference = push(ref(db, "posts"));
    const postId = postReference.key;

    // Upload selected media.
    let media = [];

    if (files.length > 0) {
      showMessage("মিডিয়া আপলোড হচ্ছে...");
      media = await uploadPostMedia(files, postId);
    }

    // Save post information in Realtime Database.
    const postData = {
      postId,
      uid: currentUser.uid,
      authorName:
        currentUser.displayName || "AYNA BOOK User",
      authorEmail: currentUser.email || "",
      text,
      audience,
      media,
      createdAt: serverTimestamp(),
      likesCount: 0,
      commentsCount: 0
    };

    await set(postReference, postData);

    if ($("postText")) $("postText").value = "";
    if ($("postImages")) $("postImages").value = "";
    if ($("postVideo")) $("postVideo").value = "";
    if ($("postAudio")) $("postAudio").value = "";

    const preview = $("postMediaPreview");
    if (preview) preview.innerHTML = "";

    showMessage("আপনার পোস্ট সফলভাবে প্রকাশিত হয়েছে!", "success");

    showPage("home");

  } catch (error) {
    console.error("Post publishing error:", error);

    showMessage(
      error.message || "পোস্ট প্রকাশ করা যায়নি। Firebase সেটিংস পরীক্ষা করুন।",
      "error"
    );

  } finally {
    publishButton.disabled = false;
    publishButton.textContent = "পোস্ট Publish করুন";
  }
});


/* =========================================================
   11. REALTIME FEED LISTENER
   ========================================================= */

function stopFeedListener() {
  if (typeof feedUnsubscribe === "function") {
    feedUnsubscribe();
  }

  feedUnsubscribe = null;
}

function startFeedListener() {
  stopFeedListener();

  const feedElement = $("newsFeed");

  if (!feedElement) return;

  feedElement.textContent = "পোস্ট লোড হচ্ছে...";

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  feedUnsubscribe = onValue(
    postsQuery,
    snapshot => {
      feedElement.innerHTML = "";

      if (!snapshot.exists()) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!";
        feedElement.appendChild(empty);
        return;
      }

      const posts = [];

      snapshot.forEach(child => {
        posts.push(child.val());
      });

      posts.reverse();

      posts.forEach(post => {
        // Private posts are only visible to their owner.
        if (
          post.audience === "private" &&
          post.uid !== currentUser?.uid
        ) {
          return;
        }

        if (
          post.audience === "friends" &&
          post.uid !== currentUser?.uid
        ) {
          return;
        }

        const article = document.createElement("article");
        article.className = "feed-post";

        const author = document.createElement("h3");
        author.textContent = post.authorName || "AYNA BOOK User";

        const content = document.createElement("p");
        content.textContent = post.text || "";

        const mediaContainer = document.createElement("div");
        mediaContainer.className = "media-preview";

        (post.media || []).forEach(item => {
          let element;

          if (item.type === "image") {
            element = document.createElement("img");
            element.alt = item.name || "Post image";
            element.loading = "lazy";
          } else if (item.type === "video") {
            element = document.createElement("video");
            element.controls = true;
            element.preload = "metadata";
          } else if (item.type === "audio") {
            element = document.createElement("audio");
            element.controls = true;
          } else {
            return;
          }

          element.src = item.url;
          mediaContainer.appendChild(element);
        });

        const footer = document.createElement("small");
        footer.className = "muted";
        footer.textContent =
          post.audience === "public" ? "🌍 Public" :
          post.audience === "friends" ? "👥 Friends" :
          "🔒 Only Me";

        article.appendChild(author);

        if (post.text) {
          article.appendChild(content);
        }

        article.appendChild(mediaContainer);
        article.appendChild(footer);

        feedElement.appendChild(article);
      });

    },
    error => {
      console.error("Feed error:", error);
      feedElement.textContent =
        "Feed লোড হয়নি। Firebase Database Rules পরীক্ষা করুন।";
    }
  );
}


/* =========================================================
   12. REFRESH FEED
   ========================================================= */

$("refreshFeedButton")?.addEventListener("click", () => {
  if (!currentUser) {
    showMessage("Feed দেখতে Login করুন।", "error");
    return;
  }

  startFeedListener();
  showMessage("Feed Refresh করা হচ্ছে...");
});


/* =========================================================
   13. LOGOUT
   ========================================================= */

$("logoutButton")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    stopFeedListener();
    showMessage("আপনি Logout করেছেন।", "success");
    showPage("welcome");
  } catch (error) {
    console.error("Logout error:", error);
    showMessage("Logout করা যায়নি।", "error");
  }
});


/* =========================================================
   14. AI FORM - UI PLACEHOLDER
   ========================================================= */

$("aiForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const prompt = $("aiPrompt")?.value.trim();
  const response = $("aiResponse");

  if (!prompt) {
    showMessage("AI-কে প্রশ্ন লিখুন।", "error");
    return;
  }

  if (response) {
    response.textContent =
      "AYNA AI সংযোগ এখনো সেটআপ করা হয়নি। AI API/Backend যুক্ত হলে উত্তর পাওয়া যাবে।";
  }
});


/* =========================================================
   15. VOICE INPUT - BROWSER SUPPORT
   ========================================================= */

$("aiVoiceButton")?.addEventListener("click", () => {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    showMessage("এই ব্রাউজারে Voice Recognition সমর্থিত নয়।", "error");
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "bn-BD";
  recognition.interimResults = false;

  recognition.onresult = event => {
    const result = event.results[0][0].transcript;

    if ($("aiPrompt")) {
      $("aiPrompt").value = result;
    }
  };

  recognition.onerror = () => {
    showMessage("Voice input পাওয়া যায়নি।", "error");
  };

  recognition.start();
});


/* =========================================================
   16. QR CODE
   ========================================================= */

$("generateQrButton")?.addEventListener("click", () => {
  if (!currentUser) {
    showMessage("QR তৈরি করতে Login করুন।", "error");
    return;
  }

  const canvas = $("profileQrCanvas");

  if (!canvas) return;

  if (typeof QRCode === "undefined") {
    showMessage("QR Code library লোড হয়নি।", "error");
    return;
  }

  const temporaryBox = document.createElement("div");

  new QRCode(temporaryBox, {
    text: `${location.origin}${location.pathname.replace(
      /index\.html$/,
      ""
    )}profile-view.html?uid=${encodeURIComponent(currentUser.uid)}`,
    width: 180,
    height: 180
  });

  const qrImage = temporaryBox.querySelector("img");

  if (qrImage) {
    qrImage.onload = () => {
      const context = canvas.getContext("2d");
      canvas.width = 180;
      canvas.height = 180;
      context.drawImage(qrImage, 0, 0, 180, 180);
    };
  } else {
    const qrCanvas = temporaryBox.querySelector("canvas");

    if (qrCanvas) {
      canvas.width = 180;
      canvas.height = 180;
      canvas.getContext("2d").drawImage(qrCanvas, 0, 0);
    }
  }
});


/* =========================================================
   17. INITIAL PAGE
   ========================================================= */

showPage("welcome");

console.log("AYNA BOOK app.js loaded successfully.");
