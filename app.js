
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: app.js
   10 PAGE NAVIGATION + SOCIAL FEED + FIREBASE
   Firebase SDK: 10.12.2
   ============================================================ */

import {
  auth,
  db,
  authPersistenceReady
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
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";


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
    const isActive = page.dataset.page === pageName;

    page.classList.toggle("active", isActive);
    page.setAttribute("aria-hidden", String(!isActive));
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

    const nextIndex = Math.max(
      0,
      currentPageIndex - 1
    );

    showPage(PAGE_ORDER[nextIndex]);
  });

document.getElementById("nextPageButton")
  ?.addEventListener("click", () => {

    const nextIndex = Math.min(
      PAGE_ORDER.length - 1,
      currentPageIndex + 1
    );

    showPage(PAGE_ORDER[nextIndex]);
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

  const differenceX = endX - touchStartX;
  const differenceY = endY - touchStartY;

  if (
    Math.abs(differenceX) < 90 ||
    Math.abs(differenceX) < Math.abs(differenceY)
  ) {
    return;
  }

  if (differenceX < 0) {
    if (currentPageIndex < PAGE_ORDER.length - 1) {
      showPage(PAGE_ORDER[currentPageIndex + 1]);
    }
  } else {
    if (currentPageIndex > 0) {
      showPage(PAGE_ORDER[currentPageIndex - 1]);
    }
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

    if (number >= 1 && number <= 9) {
      showPage(choices[number - 1]);
    }
  });


/* ============================================================
   5. SEARCH
   ============================================================ */

const searchButton =
  document.getElementById("globalSearchButton");

const searchPanel =
  document.getElementById("globalSearchPanel");

const searchInput =
  document.getElementById("globalSearchInput");

searchButton?.addEventListener("click", () => {
  if (searchPanel) {
    searchPanel.hidden = !searchPanel.hidden;

    if (!searchPanel.hidden) {
      searchInput?.focus();
    }
  }
});


/* ============================================================
   6. AUTHENTICATION
   ============================================================ */

const profileName =
  document.getElementById("profileName");

const profileEmail =
  document.getElementById("profileEmail");

const logoutButton =
  document.getElementById("logoutButton");

let currentUser = null;
let feedUnsubscribe = null;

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
    const snapshot = await get(
      ref(db, `users/${user.uid}`)
    );

    if (snapshot.exists()) {
      const data = snapshot.val();

      if (profileName && data.fullName) {
        profileName.textContent = data.fullName;
      }

      const photoArea =
        document.getElementById("profilePhotoArea");

      if (photoArea && data.photoURL) {
        photoArea.innerHTML = "";

        const image = document.createElement("img");
        image.src = data.photoURL;
        image.alt = "Profile Photo";

        photoArea.appendChild(image);
      }
    }
  } catch (error) {
    console.error("Profile load error:", error);
  }
}

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (user) {
    await loadProfile(user);
    startFeedListener();
  } else {
    if (feedUnsubscribe) {
      feedUnsubscribe();
      feedUnsubscribe = null;
    }

    if (profileName) {
      profileName.textContent = "অতিথি ব্যবহারকারী";
    }

    if (profileEmail) {
      profileEmail.textContent = "Login করুন";
    }

    showPage("welcome");
  }
});


/* ============================================================
   7. LOGOUT
   ============================================================ */

logoutButton?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    alert("আপনি সফলভাবে Logout করেছেন।");
    showPage("welcome");
  } catch (error) {
    console.error(error);
    alert("Logout করা যায়নি: " + error.message);
  }
});


/* ============================================================
   8. POST MEDIA SELECTION
   ============================================================ */

const postImages =
  document.getElementById("postImages");

const postVideo =
  document.getElementById("postVideo");

const postAudio =
  document.getElementById("postAudio");

const mediaPreview =
  document.getElementById("postMediaPreview");

function previewSelectedMedia() {
  if (!mediaPreview) return;

  mediaPreview.innerHTML = "";

  const inputs = [
    postImages,
    postVideo,
    postAudio
  ];

  inputs.forEach(input => {
    if (!input) return;

    Array.from(input.files || []).forEach(file => {
      const url = URL.createObjectURL(file);

      let element;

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
      }
    });
  });
}

postImages?.addEventListener("change", previewSelectedMedia);
postVideo?.addEventListener("change", previewSelectedMedia);
postAudio?.addEventListener("change", previewSelectedMedia);


/* ============================================================
   9. PUBLISH TEXT POST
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

  if (!text && selectedFiles.length === 0) {
    alert("লেখা অথবা ছবি/ভিডিও/অডিও নির্বাচন করুন।");
    return;
  }

  /*
    This initial publisher supports TEXT ONLY.

    Media files are previewed locally, but are NOT
    uploaded or saved until Firebase Storage upload
    and Storage Rules are configured.
  */

  if (selectedFiles.length > 0) {
    alert(
      "মিডিয়া নির্বাচন হয়েছে। তবে Firebase Storage Upload " +
      "এখনো সংযুক্ত হয়নি। আপাতত শুধু Text Post প্রকাশ করা যাবে।"
    );

    if (!text) return;
  }

  publishButton.disabled = true;
  publishButton.textContent = "প্রকাশ হচ্ছে...";

  try {
    await authPersistenceReady;

    const postsRef = ref(db, "posts");
    const newPostRef = push(postsRef);

    await set(newPostRef, {
      uid: currentUser.uid,
      authorName:
        currentUser.displayName || "AYNA BOOK User",
      text: text,
      audience: postAudience?.value || "public",
      createdAt: serverTimestamp(),
      postType: "text"
    });

    if (postText) postText.value = "";

    if (postImages) postImages.value = "";
    if (postVideo) postVideo.value = "";
    if (postAudio) postAudio.value = "";

    if (mediaPreview) mediaPreview.innerHTML = "";

    alert("আপনার পোস্ট প্রকাশ হয়েছে।");

  } catch (error) {
    console.error("Post publishing error:", error);

    alert(
      "পোস্ট প্রকাশ হয়নি। Firebase Rules ও Database URL পরীক্ষা করুন।\n" +
      error.message
    );

  } finally {
    publishButton.disabled = false;
    publishButton.textContent = "পোস্ট Publish করুন";
  }
});


/* ============================================================
   10. FEED LISTENER
   ============================================================ */

function startFeedListener() {

  if (!currentUser || !newsFeed) return;

  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(50)
  );

  feedUnsubscribe = onValue(
    postsQuery,

    snapshot => {
      newsFeed.innerHTML = "";

      if (!snapshot.exists()) {
        newsFeed.innerHTML =
          "<p>এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন।</p>";
        return;
      }

      const posts = [];

      snapshot.forEach(child => {
        posts.push({
          id: child.key,
          ...child.val()
        });
      });

      posts.reverse();

      posts.forEach(post => {

        if (
          post.audience === "private" &&
          post.uid !== currentUser.uid
        ) {
          return;
        }

        const card = document.createElement("article");
        card.className = "feed-post";

        const name = document.createElement("h3");
        name.textContent = post.authorName || "AYNA BOOK User";

        const content = document.createElement("p");
        content.textContent = post.text || "";

        const time = document.createElement("small");
        time.textContent = post.createdAt
          ? new Date(post.createdAt).toLocaleString()
          : "Just now";

        card.append(name, content, time);

        newsFeed.appendChild(card);
      });
    },

    error => {
      console.error("Feed error:", error);

      newsFeed.textContent =
        "Feed লোড হয়নি। Database Rules পরীক্ষা করুন।";
    }
  );
}


/* ============================================================
   11. REFRESH FEED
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
   12. QR CODE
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

    const qrContainer = document.createElement("div");

    if (typeof QRCode === "undefined") {
      alert("QR Library লোড হয়নি।");
      return;
    }

    const profileURL =
      new URL(
        `./profile-view.html?uid=${encodeURIComponent(currentUser.uid)}`,
        window.location.href
      ).href;

    new QRCode(qrContainer, {
      text: profileURL,
      width: 180,
      height: 180
    });

    const image = qrContainer.querySelector("img");

    if (image) {
      image.onload = () => {
        const context = canvas.getContext("2d");

        canvas.width = 180;
        canvas.height = 180;

        context.clearRect(0, 0, 180, 180);
        context.drawImage(image, 0, 0, 180, 180);
      };
    }
  });


/* ============================================================
   13. AI FORM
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
   14. VOICE INPUT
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
      const transcript =
        event.results[0][0].transcript;

      const input =
        document.getElementById("aiPrompt");

      if (input) {
        input.value = transcript;
      }
    };

    recognition.onerror = event => {
      alert("Voice Input Error: " + event.error);
    };

    recognition.start();
  });


/* ============================================================
   15. SEARCH PLACEHOLDER
   ============================================================ */

searchInput?.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    alert(
      "Global Search Backend এখনো সংযুক্ত হয়নি।"
    );
  }
});


/* ============================================================
   16. START APPLICATION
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

    console.info(
      "AYNA BOOK Master Edition started."
    );

  } catch (error) {
    console.error("AYNA BOOK initialization error:", error);
    alert("Firebase initialization error: " + error.message);
  }
}

startAynaBook();


/* ============================================================
   END OF AYNA BOOK APP.JS
   ============================================================ */
