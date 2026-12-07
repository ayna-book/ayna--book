
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: app.js
   FIREBASE: CLOUD FIRESTORE ONLY
   SDK: 10.12.2

   Features:
   1. 10 Page Navigation
   2. Mobile Swipe Navigation
   3. Firebase Authentication State
   4. Firestore User Profile
   5. Firestore Text Posts
   6. Live Social Feed
   7. Public + Own Private Posts
   8. Logout
   9. QR Code
   10. AI Voice Input Interface

   NOTE:
   Image/Video/Audio upload requires a separate
   file-storage service. This file does not upload media.
   ============================================================ */

import {
  auth,
  db,
  authPersistenceReady,
  doc,
  getDoc,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp
} from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* ============================================================
   1. PAGE SYSTEM
   ============================================================ */

const PAGE_ORDER = [
  "welcome",
  "home",
  "profile",
  "messenger",
  "video",
  "news",
  "community",
  "market",
  "ai",
  "settings"
];

let currentPageIndex = 0;

const pages = Array.from(
  document.querySelectorAll(".app-page")
);

const pageIndicator =
  document.getElementById("pageIndicators");

function showPage(pageName) {
  const index = PAGE_ORDER.indexOf(pageName);

  if (index === -1) {
    console.warn("Unknown page:", pageName);
    return;
  }

  currentPageIndex = index;

  pages.forEach(page => {
    const active = page.dataset.page === pageName;

    page.classList.toggle("active", active);
    page.setAttribute("aria-hidden", String(!active));
  });

  if (pageIndicator) {
    pageIndicator.textContent =
      `Page ${index + 1} / ${PAGE_ORDER.length}`;
  }

  document.querySelectorAll(
    ".bottom-navigation [data-page]"
  ).forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  history.replaceState(null, "", `#${pageName}`);
}


/* ============================================================
   2. PAGE BUTTONS
   ============================================================ */

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

document.getElementById("previousPageButton")
  ?.addEventListener("click", () => {
    showPage(
      PAGE_ORDER[Math.max(0, currentPageIndex - 1)]
    );
  });

document.getElementById("nextPageButton")
  ?.addEventListener("click", () => {
    showPage(
      PAGE_ORDER[
        Math.min(PAGE_ORDER.length - 1, currentPageIndex + 1)
      ]
    );
  });


/* ============================================================
   3. MOBILE SWIPE NAVIGATION
   ============================================================ */

let touchStartX = 0;
let touchStartY = 0;

const viewport =
  document.getElementById("pageViewport");

viewport?.addEventListener("touchstart", event => {
  touchStartX = event.changedTouches[0].screenX;
  touchStartY = event.changedTouches[0].screenY;
}, { passive: true });

viewport?.addEventListener("touchend", event => {
  const endX = event.changedTouches[0].screenX;
  const endY = event.changedTouches[0].screenY;

  const dx = endX - touchStartX;
  const dy = endY - touchStartY;

  if (Math.abs(dx) < 90 || Math.abs(dx) < Math.abs(dy)) {
    return;
  }

  if (dx < 0 && currentPageIndex < PAGE_ORDER.length - 1) {
    showPage(PAGE_ORDER[currentPageIndex + 1]);
  } else if (dx > 0 && currentPageIndex > 0) {
    showPage(PAGE_ORDER[currentPageIndex - 1]);
  }
}, { passive: true });


/* ============================================================
   4. MENU BUTTON
   ============================================================ */

document.getElementById("menuButton")
  ?.addEventListener("click", () => {

    const choices = [
      "home",
      "profile",
      "messenger",
      "video",
      "news",
      "community",
      "market",
      "ai",
      "settings"
    ];

    const selected = prompt(
      "AYNA BOOK PAGE:\n" +
      "1. Social Feed\n" +
      "2. Profile\n" +
      "3. Messenger\n" +
      "4. Video\n" +
      "5. Live TV & News\n" +
      "6. Community\n" +
      "7. Marketplace\n" +
      "8. AYNA AI\n" +
      "9. Settings\n\n" +
      "১-৯ লিখুন:"
    );

    const number = Number(selected);

    if (Number.isInteger(number) && number >= 1 && number <= 9) {
      showPage(choices[number - 1]);
    }
  });


/* ============================================================
   5. SEARCH PANEL
   ============================================================ */

const searchButton =
  document.getElementById("globalSearchButton");

const searchPanel =
  document.getElementById("globalSearchPanel");

const searchInput =
  document.getElementById("globalSearchInput");

searchButton?.addEventListener("click", () => {
  if (!searchPanel) return;

  searchPanel.hidden = !searchPanel.hidden;

  if (!searchPanel.hidden) {
    searchInput?.focus();
  }
});


/* ============================================================
   6. AUTHENTICATION + PROFILE
   ============================================================ */

const profileName =
  document.getElementById("profileName");

const profileEmail =
  document.getElementById("profileEmail");

const logoutButton =
  document.getElementById("logoutButton");

let currentUser = null;

let publicFeedUnsubscribe = null;
let ownFeedUnsubscribe = null;

let publicPosts = new Map();
let ownPosts = new Map();

let authObserverStarted = false;


function stopFeedListeners() {
  if (publicFeedUnsubscribe) {
    publicFeedUnsubscribe();
    publicFeedUnsubscribe = null;
  }

  if (ownFeedUnsubscribe) {
    ownFeedUnsubscribe();
    ownFeedUnsubscribe = null;
  }

  publicPosts.clear();
  ownPosts.clear();
}


async function loadProfile(user) {
  if (!user) return;

  if (profileName) {
    profileName.textContent =
      user.displayName || "AYNA BOOK User";
  }

  if (profileEmail) {
    profileEmail.textContent = user.email || "";
  }

  try {
    const userRef = doc(db, "users", user.uid);
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {
      console.info("Firestore profile document not found.");
      return;
    }

    const data = snapshot.data();

    if (profileName && data.fullName) {
      profileName.textContent = data.fullName;
    }

    const photoArea =
      document.getElementById("profilePhotoArea");

    if (photoArea && data.photoURL) {
      photoArea.replaceChildren();

      const image = document.createElement("img");
      image.src = data.photoURL;
      image.alt = "Profile Photo";
      image.loading = "lazy";

      photoArea.appendChild(image);
    }

  } catch (error) {
    console.error("Firestore profile error:", error);
  }
}


/* ============================================================
   7. AUTH STATE LISTENER
   ============================================================ */

async function startAuthObserver() {
  if (authObserverStarted) return;

  authObserverStarted = true;

  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async user => {
      currentUser = user;

      if (user) {
        await loadProfile(user);
        startFeedListener();
      } else {
        stopFeedListeners();

        if (profileName) {
          profileName.textContent = "অতিথি ব্যবহারকারী";
        }

        if (profileEmail) {
          profileEmail.textContent = "Login করুন";
        }

        const photoArea =
          document.getElementById("profilePhotoArea");

        if (photoArea) {
          photoArea.replaceChildren();
        }

        showPage("welcome");
      }
    });

  } catch (error) {
    console.error("Authentication initialization error:", error);
    alert("Firebase Auth চালু হয়নি: " + error.message);
  }
}


/* ============================================================
   8. LOGOUT
   ============================================================ */

logoutButton?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    alert("আপনি সফলভাবে Logout করেছেন।");
    showPage("welcome");
  } catch (error) {
    console.error("Logout error:", error);
    alert("Logout করা যায়নি: " + error.message);
  }
});


/* ============================================================
   9. MEDIA SELECTION PREVIEW
   MEDIA UPLOAD IS NOT ENABLED
   ============================================================ */

const postImages =
  document.getElementById("postImages");

const postVideo =
  document.getElementById("postVideo");

const postAudio =
  document.getElementById("postAudio");

const mediaPreview =
  document.getElementById("postMediaPreview");

function clearMediaPreview() {
  if (!mediaPreview) return;

  mediaPreview.querySelectorAll("[data-preview-url]").forEach(element => {
    URL.revokeObjectURL(element.dataset.previewUrl);
  });

  mediaPreview.replaceChildren();
}

function previewSelectedMedia() {
  if (!mediaPreview) return;

  clearMediaPreview();

  const inputs = [postImages, postVideo, postAudio];

  inputs.forEach(input => {
    if (!input) return;

    Array.from(input.files || []).forEach(file => {
      const url = URL.createObjectURL(file);
      let element = null;

      if (file.type.startsWith("image/")) {
        element = document.createElement("img");
        element.alt = file.name;
      } else if (file.type.startsWith("video/")) {
        element = document.createElement("video");
        element.controls = true;
      } else if (file.type.startsWith("audio/")) {
        element = document.createElement("audio");
        element.controls = true;
      }

      if (element) {
        element.src = url;
        element.dataset.previewUrl = url;
        mediaPreview.appendChild(element);
      } else {
        URL.revokeObjectURL(url);
      }
    });
  });
}

postImages?.addEventListener("change", previewSelectedMedia);
postVideo?.addEventListener("change", previewSelectedMedia);
postAudio?.addEventListener("change", previewSelectedMedia);


/* ============================================================
   10. PUBLISH FIRESTORE TEXT POST
   ============================================================ */

const publishButton =
  document.getElementById("publishPostButton");

const postText =
  document.getElementById("postText");

const postAudience =
  document.getElementById("postAudience");

const newsFeed =
  document.getElementById("newsFeed");


publishButton?.addEventListener("click", async () => {
  if (!currentUser) {
    alert("পোস্ট করতে আগে Login করুন।");
    window.location.href = "./login.html";
    return;
  }

  const text = postText?.value.trim() || "";

  const selectedFiles = [
    ...(postImages?.files || []),
    ...(postVideo?.files || []),
    ...(postAudio?.files || [])
  ];

  if (selectedFiles.length > 0) {
    alert(
      "ছবি/ভিডিও/অডিও আপলোড এখনো চালু হয়নি। " +
      "এই সংস্করণে শুধু Text Post প্রকাশ করা যাবে।"
    );
    return;
  }

  if (!text) {
    alert("পোস্টের লেখা লিখুন।");
    return;
  }

  const audience = postAudience?.value || "public";

  if (!["public", "private"].includes(audience)) {
    alert("সঠিক Post Audience নির্বাচন করুন।");
    return;
  }

  publishButton.disabled = true;
  publishButton.textContent = "প্রকাশ হচ্ছে...";

  try {
    await authPersistenceReady;

    const postData = {
      uid: currentUser.uid,
      authorName: currentUser.displayName || "AYNA BOOK User",
      authorEmail: currentUser.email || "",
      text,
      audience,
      postType: "text",
      createdAt: serverTimestamp()
    };

    await addDoc(collection(db, "posts"), postData);

    if (postText) postText.value = "";

    if (postImages) postImages.value = "";
    if (postVideo) postVideo.value = "";
    if (postAudio) postAudio.value = "";

    clearMediaPreview();

    alert("আপনার পোস্ট Firestore-এ প্রকাশ হয়েছে।");

  } catch (error) {
    console.error("Firestore post publishing error:", error);

    alert(
      "পোস্ট প্রকাশ হয়নি। Firestore Rules এবং Firebase Config পরীক্ষা করুন।\n\n" +
      error.code + "\n" + error.message
    );

  } finally {
    publishButton.disabled = false;
    publishButton.textContent = "পোস্ট Publish করুন";
  }
});


/* ============================================================
   11. FEED RENDERER
   ============================================================ */

function getPostDate(post) {
  if (post.createdAt?.toDate) {
    return post.createdAt.toDate();
  }

  if (post.createdAt instanceof Date) {
    return post.createdAt;
  }

  return null;
}


function renderFeed() {
  if (!newsFeed) return;

  const combined = new Map([
    ...publicPosts,
    ...ownPosts
  ]);

  const posts = Array.from(combined.values());

  posts.sort((a, b) => {
    const dateA = getPostDate(a)?.getTime() || 0;
    const dateB = getPostDate(b)?.getTime() || 0;
    return dateB - dateA;
  });

  newsFeed.replaceChildren();

  if (posts.length === 0) {
    const empty = document.createElement("p");
    empty.textContent =
      "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন।";

    newsFeed.appendChild(empty);
    return;
  }

  posts.forEach(post => {
    const card = document.createElement("article");
    card.className = "feed-post";

    const name = document.createElement("h3");
    name.textContent = post.authorName || "AYNA BOOK User";

    const content = document.createElement("p");
    content.textContent = post.text || "";

    const time = document.createElement("small");
    const date = getPostDate(post);

    time.textContent = date
      ? date.toLocaleString()
      : "এইমাত্র";

    card.append(name, content, time);

    newsFeed.appendChild(card);
  });
}


/* ============================================================
   12. FIRESTORE LIVE FEED
   PUBLIC POSTS + CURRENT USER'S OWN POSTS
   ============================================================ */

function startFeedListener() {
  if (!currentUser || !newsFeed) return;

  stopFeedListeners();

  newsFeed.textContent = "পোস্ট লোড হচ্ছে...";

  const postsCollection = collection(db, "posts");

  // Public feed query
  const publicQuery = query(
    postsCollection,
    where("audience", "==", "public"),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  // Current user's posts, including private posts
  const ownQuery = query(
    postsCollection,
    where("uid", "==", currentUser.uid),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  publicFeedUnsubscribe = onSnapshot(
    publicQuery,

    snapshot => {
      publicPosts.clear();

      snapshot.forEach(documentSnapshot => {
        publicPosts.set(documentSnapshot.id, {
          id: documentSnapshot.id,
          ...documentSnapshot.data()
        });
      });

      renderFeed();
    },

    error => {
      console.error("Public Firestore feed error:", error);
      newsFeed.textContent =
        "Public Feed লোড হয়নি। Firestore Rules বা Index পরীক্ষা করুন।";
    }
  );

  ownFeedUnsubscribe = onSnapshot(
    ownQuery,

    snapshot => {
      ownPosts.clear();

      snapshot.forEach(documentSnapshot => {
        ownPosts.set(documentSnapshot.id, {
          id: documentSnapshot.id,
          ...documentSnapshot.data()
        });
      });

      renderFeed();
    },

    error => {
      console.error("Own Firestore feed error:", error);
      newsFeed.textContent =
        "আপনার পোস্ট লোড হয়নি। Firestore Rules বা Index পরীক্ষা করুন।";
    }
  );
}


/* ============================================================
   13. REFRESH FEED
   ============================================================ */

document.getElementById("refreshFeedButton")
  ?.addEventListener("click", () => {
    if (!currentUser) {
      alert("Feed দেখতে Login করুন।");
      return;
    }

    startFeedListener();
  });


/* ============================================================
   14. QR CODE
   ============================================================ */

document.getElementById("generateQrButton")
  ?.addEventListener("click", () => {
    if (!currentUser) {
      alert("QR তৈরি করতে Login করুন।");
      return;
    }

    const canvas =
      document.getElementById("profileQrCanvas");

    if (!canvas) return;

    if (typeof QRCode === "undefined") {
      alert("QR Library লোড হয়নি।");
      return;
    }

    const container = document.createElement("div");

    const profileURL = new URL(
      `./profile-view.html?uid=${encodeURIComponent(currentUser.uid)}`,
      window.location.href
    ).href;

    new QRCode(container, {
      text: profileURL,
      width: 180,
      height: 180
    });

    const image = container.querySelector("img");

    if (!image) {
      alert("QR তৈরি করা যায়নি।");
      return;
    }

    image.onload = () => {
      const context = canvas.getContext("2d");

      canvas.width = 180;
      canvas.height = 180;

      context.clearRect(0, 0, 180, 180);
      context.drawImage(image, 0, 0, 180, 180);
    };
  });


/* ============================================================
   15. AI FORM PLACEHOLDER
   ============================================================ */

document.getElementById("aiForm")
  ?.addEventListener("submit", event => {
    event.preventDefault();

    const prompt =
      document.getElementById("aiPrompt")?.value.trim();

    const response =
      document.getElementById("aiResponse");

    if (!prompt || !response) return;

    response.textContent =
      "AYNA AI Backend এখনো সংযুক্ত হয়নি। " +
      "AI API ও নিরাপদ Backend যুক্ত হলে এখানে উত্তর দেখা যাবে।";
  });


/* ============================================================
   16. VOICE INPUT
   ============================================================ */

document.getElementById("aiVoiceButton")
  ?.addEventListener("click", () => {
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
      const transcript = event.results[0][0].transcript;
      const input = document.getElementById("aiPrompt");

      if (input) input.value = transcript;
    };

    recognition.onerror = event => {
      alert("Voice Input Error: " + event.error);
    };

    recognition.start();
  });


/* ============================================================
   17. GLOBAL SEARCH PLACEHOLDER
   ============================================================ */

searchInput?.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    alert("Global Search Backend এখনো সংযুক্ত হয়নি।");
  }
});


/* ============================================================
   18. APPLICATION START
   ============================================================ */

async function startAynaBook() {
  try {
    await authPersistenceReady;

    const requestedPage =
      window.location.hash.replace("#", "");

    if (PAGE_ORDER.includes(requestedPage)) {
      showPage(requestedPage);
    } else {
      showPage("welcome");
    }

    await startAuthObserver();

    console.info("AYNA BOOK Master Edition started.");
    console.info("Database: Cloud Firestore");

  } catch (error) {
    console.error("AYNA BOOK initialization error:", error);
    alert("Firebase initialization error: " + error.message);
  }
}

startAynaBook();


/* ============================================================
   END OF AYNA BOOK APP.JS
   ============================================================ */
