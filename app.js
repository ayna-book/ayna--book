
/* =========================================================
   AYNA BOOK ★ GLOBAL AI SUPER APP
   FILE: app.js
   Dashboard Controller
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
  update,
  query,
  orderByChild,
  limitToLast,
  onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

/* =========================
   BASIC HELPERS
========================= */

const $ = (id) => document.getElementById(id);

const safeText = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);

const setMessage = (id, message) => {
  const element = $(id);
  if (element) element.textContent = message;
};

let currentUser = null;
let feedUnsubscribe = null;
let selectedMedia = [];
let selectedProfilePhoto = null;

/* =========================
   YEAR
========================= */

if ($("currentYear")) {
  $("currentYear").textContent = new Date().getFullYear();
}

/* =========================
   DASHBOARD NAVIGATION
========================= */

const dashboardBars = $("dashboardBars");
const menuButton = $("menuButton");

function openMenu() {
  if (!dashboardBars) return;

  dashboardBars.classList.add("open");
  menuButton?.setAttribute("aria-expanded", "true");
}

function closeMenu() {
  dashboardBars?.classList.remove("open");
  menuButton?.setAttribute("aria-expanded", "false");
}

menuButton?.addEventListener("click", () => {
  if (dashboardBars?.classList.contains("open")) {
    closeMenu();
  } else {
    openMenu();
  }
});

function showPage(pageName) {
  const allowedPages = ["home", "profile", "qr", "features"];

  if (!allowedPages.includes(pageName)) return;

  document.querySelectorAll(".app-page").forEach((page) => {
    const active = page.dataset.page === pageName;
    page.classList.toggle("active", active);
    page.hidden = !active;
  });

  document.querySelectorAll(".nav-item").forEach((button) => {
    const active = button.dataset.target === pageName;
    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  closeMenu();
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (pageName === "qr") {
    updateQRInformation();
  }
}

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.target);
  });
});

document.querySelectorAll('[data-target="profile"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    showPage("profile");
  });
});

document.addEventListener("click", (event) => {
  if (
    dashboardBars?.classList.contains("open") &&
    !dashboardBars.contains(event.target) &&
    !menuButton?.contains(event.target)
  ) {
    closeMenu();
  }
});

/* =========================
   GLOBAL SEARCH
========================= */

const searchPanel = $("globalSearchPanel");

$("globalSearchButton")?.addEventListener("click", () => {
  if (!searchPanel) return;

  searchPanel.hidden = !searchPanel.hidden;

  if (!searchPanel.hidden) {
    $("globalSearchInput")?.focus();
  }
});

$("closeSearchButton")?.addEventListener("click", () => {
  if (searchPanel) searchPanel.hidden = true;
});

$("globalSearchForm")?.addEventListener("submit", (event) => {
  event.preventDefault();

  const term = $("globalSearchInput")?.value.trim();

  if (!term) {
    setMessage("searchResults", "অনুসন্ধানের জন্য কিছু লিখুন।");
    return;
  }

  setMessage(
    "searchResults",
    `আপনার অনুসন্ধান: ${term}\nসার্চ সার্ভিস সংযুক্ত হলে ফলাফল দেখাবে।`
  );
});

/* =========================
   CREATE POST SHORTCUT
========================= */

$("createPostButton")?.addEventListener("click", () => {
  showPage("home");
  $("postText")?.focus();

  $("postComposer")?.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
});

$("openPostComposer")?.addEventListener("click", () => {
  $("postText")?.focus();
});

/* =========================
   MEDIA FILE SELECTION
========================= */

function addSelectedMedia(inputId, type) {
  const input = $(inputId);

  input?.addEventListener("change", () => {
    const files = Array.from(input.files || []);

    for (const file of files) {
      if (!file.type.startsWith(type + "/")) continue;

      selectedMedia.push({
        file,
        type
      });
    }

    if (selectedMedia.length > 0) {
      setMessage(
        "postStatus",
        `${selectedMedia.length}টি মিডিয়া ফাইল নির্বাচিত হয়েছে।`
      );
    }
  });
}

addSelectedMedia("postImages", "image");
addSelectedMedia("postVideo", "video");
addSelectedMedia("postAudio", "audio");

/* =========================
   MEDIA STORAGE
========================= */

/*
  RTDB-তে বড় Base64 মিডিয়া সংরক্ষণ করা নিরাপদ বা
  কার্যকর নয়। এই কোড ইচ্ছাকৃতভাবে বড় মিডিয়া আপলোড
  করার ভান করে না।

  Production media upload-এর জন্য Firebase Storage
  অথবা অনুমোদিত media hosting service প্রয়োজন।
*/

async function prepareMediaForPost() {
  if (selectedMedia.length === 0) return [];

  throw new Error(
    "মিডিয়া আপলোড সার্ভিস এখনো সংযুক্ত নয়। ছবি, ভিডিও ও অডিও প্রকাশের আগে Firebase Storage বা অন্য মিডিয়া সার্ভিস সংযুক্ত করুন।"
  );
}

/* =========================
   PUBLISH POST
========================= */

async function publishPost() {
  if (!currentUser) {
    setMessage("postStatus", "পোস্ট করতে আগে Login করুন।");
    return;
  }

  const text = $("postText")?.value.trim() || "";
  const audience = $("postAudience")?.value || "public";

  if (!text && selectedMedia.length === 0) {
    setMessage("postStatus", "লেখা বা মিডিয়া যোগ করুন।");
    return;
  }

  const button = $("publishPostButton");
  if (button) button.disabled = true;

  try {
    const media = await prepareMediaForPost();

    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      postId: postRef.key,
      uid: currentUser.uid,
      name: currentUser.displayName || "AYNA BOOK User",
      email: currentUser.email || "",
      text,
      audience,
      media,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    $("postText").value = "";
    $("postImages").value = "";
    $("postVideo").value = "";
    $("postAudio").value = "";
    selectedMedia = [];

    setMessage("postStatus", "আপনার পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    console.error("Post error:", error);
    setMessage("postStatus", error.message || "পোস্ট প্রকাশ করা যায়নি।");
  } finally {
    if (button) button.disabled = false;
  }
}

$("publishPostButton")?.addEventListener("click", publishPost);

/* =========================
   LIVE POST NOTICE
========================= */

$("livePostButton")?.addEventListener("click", () => {
  alert(
    "Live Video চালুর জন্য WebRTC, ক্যামেরা-মাইক্রোফোন অনুমতি এবং Live Streaming সার্ভার সংযুক্ত করতে হবে।"
  );
});

/* =========================
   NEWS FEED
========================= */

function renderFeed(posts) {
  const feed = $("newsFeed");
  if (!feed) return;

  feed.replaceChildren();

  const entries = Object.entries(posts || {})
    .map(([key, value]) => ({ ...value, key }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const visiblePosts = entries.filter((post) => {
    if (post.audience === "public") return true;
    return currentUser && post.uid === currentUser.uid;
  });

  if (!visiblePosts.length) {
    const empty = document.createElement("article");
    empty.className = "card empty-state";

    const heading = document.createElement("h3");
    heading.textContent = "AYNA BOOK News Feed";

    const paragraph = document.createElement("p");
    paragraph.textContent = "এখনো কোনো পোস্ট নেই।";

    empty.append(heading, paragraph);
    feed.appendChild(empty);
    return;
  }

  visiblePosts.forEach((post) => {
    const article = document.createElement("article");
    article.className = "card feed-post";

    const author = document.createElement("h3");
    author.textContent = post.name || "AYNA BOOK User";

    const time = document.createElement("p");
    time.textContent = post.createdAt
      ? new Date(post.createdAt).toLocaleString()
      : "";

    const content = document.createElement("p");
    content.textContent = post.text || "";

    const audience = document.createElement("p");
    audience.textContent = `Audience: ${post.audience || "public"}`;

    article.append(author, time, content, audience);
    feed.appendChild(article);
  });
}

function listenToFeed() {
  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  feedUnsubscribe = onValue(
    postsQuery,
    (snapshot) => {
      renderFeed(snapshot.val() || {});
    },
    (error) => {
      console.error("Feed error:", error);
      setMessage("postStatus", "Feed লোড করা যায়নি। Database Rules পরীক্ষা করুন।");
    }
  );
}

$("refreshFeedButton")?.addEventListener("click", () => {
  listenToFeed();
});

/* =========================
   PROFILE PHOTO PREVIEW
========================= */

$("profilePhotoInput")?.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const allowed = ["image/jpeg", "image/png", "image/webp"];

  if (!allowed.includes(file.type)) {
    setMessage("accountMessage", "JPG, PNG অথবা WebP ছবি নির্বাচন করুন।");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    setMessage("accountMessage", "ছবির সর্বোচ্চ সাইজ 5 MB।");
    event.target.value = "";
    return;
  }

  selectedProfilePhoto = file;

  const previewURL = URL.createObjectURL(file);

  ["profilePhotoPreview", "profileAvatar", "composerAvatar", "qrProfileAvatar"]
    .forEach((id) => {
      const image = $(id);
      if (image) image.src = previewURL;
    });

  setMessage(
    "accountMessage",
    "ছবির Preview দেখানো হয়েছে। স্থায়ীভাবে সংরক্ষণের জন্য Media Storage প্রয়োজন।"
  );
});

/* =========================
   LOAD PROFILE
========================= */

async function loadProfile(user) {
  if (!user) return;

  $("profileName").textContent =
    user.displayName || "AYNA BOOK User";

  $("profileEmail").textContent =
    user.email || "Email unavailable";

  $("profileGmail").value = user.email || "";

  const userRef = ref(db, `users/${user.uid}`);

  try {
    const snapshot = await get(userRef);
    const data = snapshot.val() || {};

    $("profileFullName").value =
      data.fullName || user.displayName || "";

    $("profilePhone").value = data.phone || "";
    $("profileProfession").value = data.profession || "";
    $("profileMaritalStatus").value = data.maritalStatus || "";
    $("profileBloodGroup").value = data.bloodGroup || "";

    $("profileCurrentAddress").value = data.currentAddress || "";
    $("profilePreviousAddress").value = data.previousAddress || "";
    $("profileEducation").value = data.education || "";
    $("profileSchool").value = data.school || "";
    $("profileCollege").value = data.college || "";
    $("profileUniversity").value = data.university || "";
    $("profileResearch").value = data.research || "";

    $("appLanguage").value = data.settings?.language || "bn";
    $("appFontSize").value = data.settings?.fontSize || "normal";
    $("appTheme").value = "black-gold";

    $("notificationSetting").value =
      data.settings?.notifications || "enabled";

    $("profileVisibility").value =
      data.settings?.visibility || "public";

    if (data.profilePhotoURL) {
      ["profileAvatar", "composerAvatar",
       "profilePhotoPreview", "qrProfileAvatar"]
        .forEach((id) => {
          if ($(id)) $(id).src = data.profilePhotoURL;
        });
    }

    $("accountStatus").textContent =
      user.emailVerified ? "Verified Account" : "Email Not Verified";

  } catch (error) {
    console.error("Profile loading error:", error);
    setMessage("accountMessage", "প্রোফাইল লোড করা যায়নি।");
  }
}

/* =========================
   SAVE PROFILE
========================= */

async function saveProfile() {
  if (!currentUser) {
    setMessage("accountMessage", "আগে Login করুন।");
    return;
  }

  if (selectedProfilePhoto) {
    setMessage(
      "accountMessage",
      "প্রোফাইলের তথ্য সংরক্ষণ করা যাবে, কিন্তু ছবিটি স্থায়ীভাবে সংরক্ষণ করতে Storage সংযোগ প্রয়োজন।"
    );
  }

  const data = {
    fullName: $("profileFullName").value.trim(),
    phone: $("profilePhone").value.trim(),
    profession: $("profileProfession").value.trim(),
    maritalStatus: $("profileMaritalStatus").value,
    bloodGroup: $("profileBloodGroup").value,
    currentAddress: $("profileCurrentAddress").value.trim(),
    previousAddress: $("profilePreviousAddress").value.trim(),
    education: $("profileEducation").value.trim(),
    school: $("profileSchool").value.trim(),
    college: $("profileCollege").value.trim(),
    university: $("profileUniversity").value.trim(),
    research: $("profileResearch").value.trim(),

    settings: {
      language: $("appLanguage").value,
      fontSize: $("appFontSize").value,
      theme: $("appTheme").value,
      notifications: $("notificationSetting").value,
      visibility: $("profileVisibility").value
    },

    updatedAt: Date.now()
  };

  try {
    await update(ref(db, `users/${currentUser.uid}`), data);

    $("profileName").textContent =
      data.fullName || "AYNA BOOK User";

    setMessage("accountMessage", "Profile & Settings সংরক্ষণ হয়েছে।");

  } catch (error) {
    console.error("Save profile error:", error);
    setMessage("accountMessage", "সংরক্ষণ ব্যর্থ। Firebase Rules পরীক্ষা করুন।");
  }
}

$("saveProfileButton")?.addEventListener("click", saveProfile);

/* =========================
   ACCOUNT QR CODE
========================= */

function getProfileURL() {
  if (!currentUser) return "";

  return new URL(
    `./profile.html?uid=${encodeURIComponent(currentUser.uid)}`,
    window.location.href
  ).href;
}

function updateQRInformation() {
  if (!currentUser) {
    setMessage("qrStatus", "QR তৈরি করতে Login করুন।");
    return;
  }

  $("qrProfileName").textContent =
    $("profileFullName")?.value ||
    currentUser.displayName ||
    "AYNA BOOK User";

  $("qrProfileLinkText").textContent = getProfileURL();
}

async function generateQR() {
  if (!currentUser) {
    setMessage("qrStatus", "QR তৈরি করতে Login করুন।");
    return;
  }

  const canvas = $("profileQrCanvas");
  const url = getProfileURL();

  if (!canvas) return;

  try {
    if (!window.QRCode) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src =
          "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }

    const container = document.createElement("div");
    container.style.position = "absolute";
    container.style.left = "-9999px";
    document.body.appendChild(container);

    new window.QRCode(container, {
      text: url,
      width: 280,
      height: 280,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.H
    });

    await new Promise((resolve) => setTimeout(resolve, 300));

    const generatedCanvas = container.querySelector("canvas");

    if (!generatedCanvas) {
      throw new Error("QR Canvas তৈরি হয়নি।");
    }

    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(generatedCanvas, 0, 0, 280, 280);

    container.remove();

    setMessage("qrStatus", "আপনার Account QR Code তৈরি হয়েছে।");

  } catch (error) {
    console.error("QR error:", error);
    setMessage("qrStatus", "QR তৈরি করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।");
  }
}

$("generateQrButton")?.addEventListener("click", generateQR);

$("downloadQrButton")?.addEventListener("click", () => {
  const canvas = $("profileQrCanvas");

  if (!canvas) return;

  const link = document.createElement("a");
  link.download = "ayna-book-account-qr.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
});

$("shareQrButton")?.addEventListener("click", async () => {
  const canvas = $("profileQrCanvas");

  if (!canvas) return;

  try {
    if (navigator.share && canvas.toBlob) {
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );

      if (!blob) throw new Error("QR image তৈরি হয়নি।");

      const file = new File([blob], "ayna-book-qr.png", {
        type: "image/png"
      });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: "AYNA BOOK Account",
          files: [file]
        });
      } else {
        await navigator.share({
          title: "AYNA BOOK Account",
          url: getProfileURL()
        });
      }
    } else {
      await navigator.clipboard.writeText(getProfileURL());
      setMessage("qrStatus", "Profile Link কপি হয়েছে।");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      console.error("Share error:", error);
      setMessage("qrStatus", "Share করা যায়নি।");
    }
  }
});

$("copyProfileLinkButton")?.addEventListener("click", async () => {
  if (!currentUser) return;

  try {
    await navigator.clipboard.writeText(getProfileURL());
    setMessage("qrStatus", "Profile Link কপি হয়েছে।");
  } catch {
    setMessage("qrStatus", "Link কপি করা যায়নি।");
  }
});

/* =========================
   AI FORM
========================= */

$("aiForm")?.addEventListener("submit", (event) => {
  event.preventDefault();

  const prompt = $("aiPrompt")?.value.trim();

  if (!prompt) {
    setMessage("aiResponse", "আপনার প্রশ্ন লিখুন।");
    return;
  }

  setMessage(
    "aiResponse",
    "AYNA AI সার্ভার/API এখনো সংযুক্ত নয়। AI উত্তর পেতে নিরাপদ Backend এবং AI Provider API প্রয়োজন।"
  );
});

/* =========================
   VOICE INPUT
========================= */

$("aiVoiceButton")?.addEventListener("click", () => {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    setMessage("aiResponse", "এই ব্রাউজারে Voice Recognition সমর্থিত নয়।");
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "bn-BD";
  recognition.interimResults = false;

  recognition.onresult = (event) => {
    $("aiPrompt").value =
      event.results[0][0].transcript;
  };

  recognition.onerror = () => {
    setMessage("aiResponse", "Voice Input কাজ করেনি।");
  };

  recognition.start();
});

/* =========================
   LOGOUT
========================= */

$("logoutButton")?.addEventListener("click", async () => {
  if (!currentUser) {
    window.location.href = "./login.html";
    return;
  }

  const confirmed = confirm("আপনি কি AYNA BOOK থেকে Logout করতে চান?");

  if (!confirmed) return;

  try {
    await signOut(auth);
    window.location.href = "./login.html";
  } catch (error) {
    console.error("Logout error:", error);
    setMessage("accountMessage", "Logout করা যায়নি।");
  }
});

/* =========================
   FIREBASE AUTH STATE
========================= */

onAuthStateChanged(auth, async (user) => {
  currentUser = user || null;

  if (user) {
    await loadProfile(user);
    listenToFeed();
    updateQRInformation();
  } else {
    if (feedUnsubscribe) {
      feedUnsubscribe();
      feedUnsubscribe = null;
    }

    $("profileName").textContent = "Guest User";
    $("profileEmail").textContent = "লগইন করা হয়নি";
    $("accountStatus").textContent = "Guest Account";

    renderFeed({});
  }
});

/* =========================
   INITIAL PAGE
========================= */

showPage("home");

console.log("AYNA BOOK Dashboard initialized.");
