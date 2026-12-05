
/* =====================================================
   🌐 AYNA BOOK
   DASHBOARD JAVASCRIPT
   File: dashboard.js
   Firebase SDK: 10.12.2
   ===================================================== */

import {
  auth,
  database,
  firestore
} from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  reload,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get,
  update
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// =====================================================
// GLOBAL VARIABLES
// =====================================================

const $ = (id) => document.getElementById(id);

let currentUser = null;
let profileData = {};
let unsubscribeFeed = null;
let allPosts = [];
let currentFeedTab = "global";
let dashboardStarted = false;

const DEFAULT_AVATAR =
  "https://placehold.co/100x100?text=AYNA";

// =====================================================
// MESSAGE
// =====================================================

function showStatus(message, type = "info") {
  const box = $("dashboardStatus");

  if (!box) return;

  box.textContent = message;
  box.dataset.type = type;
  box.style.display = "block";

  box.style.color =
    type === "error" ? "#ff7777" :
    type === "success" ? "#48c78e" :
    "#f3d477";
}

function clearStatus() {
  const box = $("dashboardStatus");

  if (!box) return;

  box.textContent = "";
  box.style.display = "none";
}

// =====================================================
// HELPERS
// =====================================================

function safeText(value, fallback = "") {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return fallback;
  }

  return String(value);
}

function getUserName() {
  return (
    profileData.fullName ||
    profileData.name ||
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "AYNA BOOK User"
  );
}

function getUserPhoto() {
  return (
    profileData.photoURL ||
    currentUser?.photoURL ||
    DEFAULT_AVATAR
  );
}

function safeDate(timestamp) {
  if (!timestamp) return "এইমাত্র";

  try {
    const date = timestamp.toDate
      ? timestamp.toDate()
      : new Date(timestamp);

    return date.toLocaleString("bn-BD");
  } catch {
    return "সময় অজানা";
  }
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) element.className = className;

  if (text !== undefined && text !== null) {
    element.textContent = String(text);
  }

  return element;
}

function setButtonLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading
    ? "অপেক্ষা করুন..."
    : normalText;
}

// =====================================================
// NAVIGATION
// =====================================================

function openView(viewName) {
  const target = $("view-" + viewName);

  if (!target) {
    showStatus("এই পেজটি পাওয়া যায়নি।", "error");
    return;
  }

  document.querySelectorAll(".view").forEach((view) => {
    view.classList.remove("active");
  });

  target.classList.add("active");

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.view === viewName
    );
  });

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  clearStatus();
}

function setupNavigation() {
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      openView(button.dataset.view);
    });
  });
}

// =====================================================
// LOAD USER PROFILE
// =====================================================

async function loadUserProfile() {
  if (!currentUser) return;

  try {
    const userRef = ref(
      database,
      "users/" + currentUser.uid
    );

    const snapshot = await get(userRef);

    profileData = snapshot.exists()
      ? snapshot.val() || {}
      : {};

    // Firestore fallback for older records
    if (!profileData.fullName && !profileData.name) {
      try {
        const firestoreUser = await getDoc(
          doc(firestore, "users", currentUser.uid)
        );

        if (firestoreUser.exists()) {
          profileData = {
            ...firestoreUser.data(),
            ...profileData
          };
        }
      } catch (error) {
        console.warn("Firestore profile fallback:", error);
      }
    }

    const name = getUserName();

    const email = safeText(
      currentUser.email || profileData.email
    );

    const phone = safeText(
      profileData.phone || currentUser.phoneNumber
    );

    const photo = getUserPhoto();

    const imageIds = [
      "profilePhoto",
      "largeAvatar",
      "composerAvatar",
      "profilePageAvatar"
    ];

    imageIds.forEach((id) => {
      const image = $(id);

      if (!image) return;

      image.onerror = () => {
        image.onerror = null;
        image.src = DEFAULT_AVATAR;
      };

      image.src = photo;
    });

    const textValues = {
      headerUser: name,
      profileName: name,
      profileEmail: email,
      nameValue: name,
      emailValue: email,
      phoneValue: phone
    };

    Object.entries(textValues).forEach(([id, value]) => {
      if ($(id)) $(id).textContent = value;
    });

    if ($("editName")) {
      $("editName").value = name;
    }

    if ($("editPhone")) {
      $("editPhone").value = phone;
    }

  } catch (error) {
    console.error("Profile loading error:", error);

    showStatus(
      "প্রোফাইল লোড করা যায়নি। Database Rules পরীক্ষা করুন।",
      "error"
    );
  }
}

// =====================================================
// AUTHENTICATION
// =====================================================

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace("./index.html");
    return;
  }

  try {
    await reload(user);

    currentUser = auth.currentUser;

    if (!currentUser) {
      window.location.replace("./index.html");
      return;
    }

    if (!currentUser.emailVerified) {
      window.location.replace("./verify-email.html");
      return;
    }

    await loadUserProfile();

    if (!dashboardStarted) {
      dashboardStarted = true;
      setupDashboard();
    }

  } catch (error) {
    console.error("Authentication error:", error);

    showStatus(
      "অ্যাকাউন্ট যাচাই করা যায়নি। আবার Login করুন।",
      "error"
    );
  }
});

// =====================================================
// DASHBOARD INITIALIZATION
// =====================================================

function setupDashboard() {
  setupNavigation();
  setupPostForms();
  setupFeedTabs();
  setupSearch();
  setupLogout();
  setupProfileUpdate();
  setupNews();
  setupTranslator();
  setupLocation();
  setupAI();
  setupQR();

  startGlobalFeed();

  const year = new Date().getFullYear();

  if ($("year")) $("year").textContent = year;
  if ($("footerYear")) $("footerYear").textContent = year;

  showStatus(
    "AYNA BOOK-এ আপনাকে স্বাগতম!",
    "success"
  );
}

// =====================================================
// CREATE POSTS
// =====================================================

function setupPostForms() {
  const mainForm = $("postForm");
  const createForm = $("createPostForm");

  if (mainForm) {
    mainForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const text = $("postText")?.value.trim();
      const isPublic = $("postPublic")?.checked ?? true;

      const success = await publishPost(
        text,
        isPublic,
        $("publishBtn")
      );

      if (success && $("postText")) {
        $("postText").value = "";
      }
    });
  }

  if (createForm) {
    createForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const text = $("createPostText")?.value.trim();

      const isPublic =
        $("createPostPublic")?.checked ?? true;

      const success = await publishPost(
        text,
        isPublic,
        createForm.querySelector('button[type="submit"]')
      );

      if (success) {
        $("createPostText").value = "";
        openView("home");
      }
    });
  }
}

async function publishPost(text, isPublic, button) {
  if (!currentUser) {
    showStatus("প্রথমে Login করুন।", "error");
    return false;
  }

  if (!text) {
    showStatus("পোস্ট লেখার ঘর খালি রাখা যাবে না।", "error");
    return false;
  }

  if (text.length > 3000) {
    showStatus("পোস্ট সর্বোচ্চ ৩০০০ অক্ষরের হতে পারবে।", "error");
    return false;
  }

  const oldText = button?.textContent || "পোস্ট করুন";

  setButtonLoading(button, true, oldText);

  try {
    await addDoc(collection(firestore, "posts"), {
      uid: currentUser.uid,
      authorName: getUserName(),
      authorPhoto: getUserPhoto(),
      text: text,
      isPublic: Boolean(isPublic),
      createdAt: serverTimestamp()
    });

    showStatus("আপনার পোস্ট প্রকাশিত হয়েছে।", "success");
    return true;

  } catch (error) {
    console.error("Post publishing error:", error);

    showStatus(
      "পোস্ট প্রকাশ করা যায়নি। Firestore Rules পরীক্ষা করুন।",
      "error"
    );

    return false;

  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = oldText;
    }
  }
}

// =====================================================
// GLOBAL FEED
// =====================================================

function startGlobalFeed() {
  if (unsubscribeFeed) {
    unsubscribeFeed();
    unsubscribeFeed = null;
  }

  const feedQuery = query(
    collection(firestore, "posts"),
    where("isPublic", "==", true),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  unsubscribeFeed = onSnapshot(
    feedQuery,

    (snapshot) => {
      allPosts = snapshot.docs.map((postDoc) => ({
        id: postDoc.id,
        ...postDoc.data()
      }));

      renderFeed();
    },

    (error) => {
      console.error("Feed error:", error);

      const message =
        "পোস্ট লোড করা যায়নি। Firestore Rules অথবা Index পরীক্ষা করুন।";

      if ($("feedList")) {
        $("feedList").textContent = message;
      }

      if ($("globalFeedList")) {
        $("globalFeedList").textContent = message;
      }

      showStatus(message, "error");
    }
  );
}

// =====================================================
// RENDER FEED
// =====================================================

function renderFeed() {
  const feed = $("feedList");
  const globalFeed = $("globalFeedList");

  let visiblePosts = allPosts;

  if (currentFeedTab === "friends") {
    visiblePosts = allPosts.filter(
      (post) => post.uid === currentUser?.uid
    );
  }

  if (currentFeedTab === "topfans") {
    visiblePosts = [];
  }

  if (feed) {
    feed.replaceChildren();

    if (visiblePosts.length === 0) {
      feed.appendChild(
        makeElement(
          "div",
          "empty-feed",
          currentFeedTab === "topfans"
            ? "Top Fans তালিকা এখনো তৈরি হয়নি।"
            : "এখনো কোনো পোস্ট নেই।"
        )
      );
    } else {
      visiblePosts.forEach((post) => {
        feed.appendChild(createPostCard(post));
      });
    }
  }

  if (globalFeed) {
    globalFeed.replaceChildren();

    if (allPosts.length === 0) {
      globalFeed.appendChild(
        makeElement(
          "div",
          "empty-feed",
          "এখনো কোনো প্রকাশ্য পোস্ট নেই।"
        )
      );
    } else {
      allPosts.forEach((post) => {
        globalFeed.appendChild(createPostCard(post));
      });
    }
  }
}

// =====================================================
// POST CARD
// =====================================================

function createPostCard(post) {
  const card = makeElement("article", "post-card");

  const header = makeElement("div", "post-header");

  const avatar = document.createElement("img");

  avatar.src = post.authorPhoto || DEFAULT_AVATAR;
  avatar.alt = "Profile";

  avatar.onerror = () => {
    avatar.src = DEFAULT_AVATAR;
  };

  const author = makeElement("div", "post-author");

  author.appendChild(
    makeElement(
      "strong",
      "",
      post.authorName || "AYNA BOOK User"
    )
  );

  author.appendChild(
    makeElement(
      "small",
      "",
      safeDate(post.createdAt)
    )
  );

  header.appendChild(avatar);
  header.appendChild(author);

  const content = makeElement(
    "div",
    "post-content",
    post.text || ""
  );

  const actions = makeElement("div", "post-actions");

  const likeButton = makeElement("button", "", "👍 Like");
  const commentButton = makeElement("button", "", "💬 Comment");
  const shareButton = makeElement("button", "", "↗ Share");

  [likeButton, commentButton, shareButton].forEach((button) => {
    button.type = "button";
  });

  likeButton.addEventListener("click", () => {
    showStatus(
      "Like সিস্টেম পরবর্তী ধাপে সংযুক্ত হবে।"
    );
  });

  commentButton.addEventListener("click", () => {
    showStatus(
      "Comment সিস্টেম পরবর্তী ধাপে সংযুক্ত হবে।"
    );
  });

  shareButton.addEventListener("click", async () => {
    const shareText = "AYNA BOOK পোস্ট:\n" + (post.text || "");

    try {
      if (navigator.share) {
        await navigator.share({
          title: "AYNA BOOK",
          text: shareText,
          url: window.location.href
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        showStatus("পোস্টের লেখা কপি হয়েছে।", "success");
      } else {
        showStatus("Share সুবিধা পাওয়া যাচ্ছে না।", "error");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        showStatus("Share করা যায়নি।", "error");
      }
    }
  });

  actions.appendChild(likeButton);
  actions.appendChild(commentButton);
  actions.appendChild(shareButton);

  card.appendChild(header);
  card.appendChild(content);
  card.appendChild(actions);

  return card;
}

// =====================================================
// FEED TABS
// =====================================================

function setupFeedTabs() {
  document.querySelectorAll("[data-feed-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      currentFeedTab = button.dataset.feedTab;

      document.querySelectorAll("[data-feed-tab]").forEach((tab) => {
        tab.classList.toggle("active", tab === button);
      });

      renderFeed();
    });
  });
}

// =====================================================
// SEARCH
// =====================================================

function setupSearch() {
  const input = $("globalSearch");
  const button = $("searchBtn");

  if (!input) return;

  function performSearch() {
    const term = input.value.trim().toLowerCase();

    if (!term) {
      renderFeed();
      return;
    }

    const results = allPosts.filter((post) => {
      const text = (post.text || "").toLowerCase();
      const name = (post.authorName || "").toLowerCase();

      return text.includes(term) || name.includes(term);
    });

    const feed = $("feedList");

    if (!feed) return;

    feed.replaceChildren();

    if (results.length === 0) {
      feed.appendChild(
        makeElement(
          "div",
          "empty-feed",
          "কোনো মিল পাওয়া যায়নি।"
        )
      );
    } else {
      results.forEach((post) => {
        feed.appendChild(createPostCard(post));
      });
    }

    openView("home");
  }

  if (button) {
    button.addEventListener("click", performSearch);
  }

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      performSearch();
    }
  });
}

// =====================================================
// LOGOUT
// =====================================================

function setupLogout() {
  const button = $("logoutBtn");

  if (!button) return;

  button.addEventListener("click", async () => {
    const confirmed = confirm(
      "আপনি কি AYNA BOOK থেকে Logout করতে চান?"
    );

    if (!confirmed) return;

    button.disabled = true;

    try {
      await signOut(auth);
      window.location.replace("./index.html");

    } catch (error) {
      console.error("Logout error:", error);

      showStatus("Logout করা যায়নি। আবার চেষ্টা করুন।", "error");

      button.disabled = false;
    }
  });
}

// =====================================================
// PROFILE UPDATE
// =====================================================

function setupProfileUpdate() {
  const button = $("saveProfileBtn");

  if (!button) return;

  button.addEventListener("click", async () => {
    if (!currentUser) return;

    const name = $("editName")?.value.trim() || "";
    const phone = $("editPhone")?.value.trim() || "";

    if (name.length < 2 || name.length > 60) {
      showStatus(
        "নাম ২ থেকে ৬০ অক্ষরের মধ্যে লিখুন।",
        "error"
      );
      return;
    }

    if (phone && !/^[+0-9()\-\s]{7,20}$/.test(phone)) {
      showStatus("সঠিক ফোন নম্বর লিখুন।", "error");
      return;
    }

    const oldText = button.textContent;

    setButtonLoading(button, true, oldText);

    try {
      await updateProfile(currentUser, {
        displayName: name
      });

      // Save to Realtime Database
      await update(
        ref(database, "users/" + currentUser.uid),
        {
          fullName: name,
          phone: phone,
          updatedAt: Date.now()
        }
      );

      // Save to Firestore for dashboard data
      await setDoc(
        doc(firestore, "users", currentUser.uid),
        {
          uid: currentUser.uid,
          name: name,
          email: currentUser.email || "",
          phone: phone,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );

      await loadUserProfile();

      showStatus(
        "আপনার প্রোফাইল সংরক্ষণ হয়েছে।",
        "success"
      );

    } catch (error) {
      console.error("Profile update error:", error);

      showStatus(
        "প্রোফাইল আপডেট করা যায়নি। Firebase Rules পরীক্ষা করুন।",
        "error"
      );

    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  });
}

// =====================================================
// NEWS
// =====================================================

function setupNews() {
  const message =
    "লাইভ সংবাদ চালু করতে নির্ভরযোগ্য News API এবং Backend সংযোগ প্রয়োজন।";

  function loadNews() {
    if ($("newsList")) {
      $("newsList").textContent = message;
    }

    if ($("newsPageList")) {
      $("newsPageList").textContent = message;
    }

    showStatus(message);
  }

  if ($("loadNewsBtn")) {
    $("loadNewsBtn").addEventListener("click", loadNews);
  }

  if ($("loadNewsPageBtn")) {
    $("loadNewsPageBtn").addEventListener("click", loadNews);
  }
}

// =====================================================
// TRANSLATOR
// =====================================================

function setupTranslator() {
  const button = $("translateBtn");

  if (!button) return;

  button.addEventListener("click", async () => {
    const text = $("translateInput")?.value.trim();
    const source = $("sourceLang")?.value || "auto";
    const target = $("targetLang")?.value || "en";

    if (!text) {
      showStatus("অনুবাদের জন্য লেখা দিন।", "error");
      return;
    }

    if (source === target) {
      showStatus("দুটি আলাদা ভাষা নির্বাচন করুন।", "error");
      return;
    }

    const oldText = button.textContent;

    setButtonLoading(button, true, oldText);

    try {
      const url =
        "https://api.mymemory.translated.net/get?q=" +
        encodeURIComponent(text) +
        "&langpair=" +
        encodeURIComponent(source + "|" + target);

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Translation service unavailable");
      }

      const data = await response.json();

      const translated = data?.responseData?.translatedText;

      if (!translated) {
        throw new Error("অনুবাদ পাওয়া যায়নি।");
      }

      if ($("translationResult")) {
        $("translationResult").textContent = translated;
      }

    } catch (error) {
      console.error("Translation error:", error);

      if ($("translationResult")) {
        $("translationResult").textContent =
          "অনুবাদ করা যায়নি: " + error.message;
      }

    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  });
}

// =====================================================
// LOCATION
// =====================================================

function setupLocation() {
  const button = $("locateBtn");

  if (!button) return;

  button.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showStatus("আপনার ব্রাউজারে Location নেই।", "error");
      return;
    }

    if ($("locationText")) {
      $("locationText").textContent =
        "আপনার অবস্থান নেওয়া হচ্ছে...";
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        if ($("locationText")) {
          $("locationText").textContent =
            "Latitude: " + latitude.toFixed(6) +
            " | Longitude: " + longitude.toFixed(6);
        }

        const bbox = [
          longitude - 0.02,
          latitude - 0.02,
          longitude + 0.02,
          latitude + 0.02
        ].join(",");

        if ($("mapFrame")) {
          $("mapFrame").src =
            "https://www.openstreetmap.org/export/embed.html?bbox=" +
            encodeURIComponent(bbox) +
            "&layer=mapnik&marker=" +
            encodeURIComponent(latitude + "," + longitude);
        }

        showStatus("আপনার অবস্থান পাওয়া গেছে।", "success");
      },

      (error) => {
        console.error("Location error:", error);

        if ($("locationText")) {
          $("locationText").textContent =
            "অবস্থান পাওয়া যায়নি: " + error.message;
        }

        showStatus(
          "Location Permission অনুমতি দিন এবং HTTPS ব্যবহার করুন।",
          "error"
        );
      },

      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      }
    );
  });
}

// =====================================================
// AI ASSISTANT
// =====================================================

function setupAI() {
  const button = $("askAiBtn");

  if (!button) return;

  button.addEventListener("click", () => {
    const question = $("aiQuestion")?.value.trim();

    if (!question) {
      showStatus("AI-কে প্রশ্ন লিখুন।", "error");
      return;
    }

    if ($("aiAnswer")) {
      $("aiAnswer").textContent =
        "AI সার্ভার এখনো সংযুক্ত হয়নি। নিরাপদ Backend API সংযোগ প্রয়োজন।";
    }

    showStatus(
      "AI সুবিধা চালু করতে নিরাপদ Backend API প্রয়োজন।"
    );
  });
}

// =====================================================
// QR CODE
// =====================================================

function setupQR() {
  const box = $("accountQr");

  if (!box) return;

  box.replaceChildren();

  const accountURL = window.location.origin + "/index.html";

  if ($("qrLabel")) {
    $("qrLabel").textContent =
      "AYNA BOOK — " + getUserName();
  }

  if (window.QRCode) {
    new window.QRCode(box, {
      text: accountURL,
      width: 180,
      height: 180,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.H
    });
  } else {
    box.textContent = "QR Code লাইব্রেরি লোড হয়নি।";
  }
}

// =====================================================
// CLEANUP
// =====================================================

window.addEventListener("beforeunload", () => {
  if (unsubscribeFeed) {
    unsubscribeFeed();
    unsubscribeFeed = null;
  }
});

console.log("🌐 AYNA BOOK Dashboard Loaded");
