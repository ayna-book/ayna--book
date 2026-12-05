
/* =========================================================
   AYNA BOOK — DASHBOARD JAVASCRIPT
   File: dashboard.js
   Firebase SDK: 10.12.2
   ========================================================= */

import { auth, firestore } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


/* =========================================================
   1. GLOBAL VARIABLES
   ========================================================= */

let currentUser = null;
let unsubscribeFeed = null;
let allPosts = [];
let currentFeedTab = "global";

const $ = (id) => document.getElementById(id);


/* =========================================================
   2. COMMON HELPERS
   ========================================================= */

function showStatus(message, type = "info") {
  const box = $("dashboardStatus");

  if (!box) return;

  box.textContent = message;
  box.dataset.type = type;

  box.style.display = "block";

  if (type === "error") {
    box.style.color = "#ff7777";
  } else if (type === "success") {
    box.style.color = "#48c78e";
  } else {
    box.style.color = "#f3d477";
  }
}

function clearStatus() {
  const box = $("dashboardStatus");

  if (box) {
    box.textContent = "";
    box.style.display = "none";
  }
}

function setButtonLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "অপেক্ষা করুন..." : normalText;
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

  if (className) {
    element.className = className;
  }

  if (text !== undefined && text !== null) {
    element.textContent = String(text);
  }

  return element;
}

function getDefaultAvatar() {
  return "https://placehold.co/100x100?text=AB";
}

function getUserName() {
  return (
    currentUser?.displayName ||
    currentUser?.email?.split("@")[0] ||
    "AYNA BOOK User"
  );
}


/* =========================================================
   3. NAVIGATION
   ========================================================= */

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


/* =========================================================
   4. AUTHENTICATION CHECK
   ========================================================= */

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace("./index.html");
    return;
  }

  currentUser = user;

  await loadUserProfile();
  setupDashboard();
});


/* =========================================================
   5. LOAD USER PROFILE
   ========================================================= */

async function loadUserProfile() {
  if (!currentUser) return;

  try {
    const userRef = doc(firestore, "users", currentUser.uid);
    const userSnapshot = await getDoc(userRef);

    let profileData = {};

    if (userSnapshot.exists()) {
      profileData = userSnapshot.data();
    }

    const name =
      profileData.name ||
      currentUser.displayName ||
      "AYNA BOOK User";

    const email =
      profileData.email ||
      currentUser.email ||
      "";

    const phone =
      profileData.phone ||
      "";

    const photo =
      profileData.photoURL ||
      currentUser.photoURL ||
      getDefaultAvatar();

    if ($("headerUser")) {
      $("headerUser").textContent = name;
    }

    if ($("profileName")) {
      $("profileName").textContent = name;
    }

    if ($("profileEmail")) {
      $("profileEmail").textContent = email;
    }

    if ($("profilePhoto")) {
      $("profilePhoto").src = photo;
    }

    if ($("largeAvatar")) {
      $("largeAvatar").src = photo;
    }

    if ($("composerAvatar")) {
      $("composerAvatar").src = photo;
    }

    if ($("profilePageAvatar")) {
      $("profilePageAvatar").src = photo;
    }

    if ($("nameValue")) {
      $("nameValue").textContent = name;
    }

    if ($("emailValue")) {
      $("emailValue").textContent = email;
    }

    if ($("phoneValue")) {
      $("phoneValue").textContent = phone;
    }

    if ($("editName")) {
      $("editName").value = name;
    }

    if ($("editPhone")) {
      $("editPhone").value = phone;
    }

  } catch (error) {
    console.error("Profile loading error:", error);
    showStatus(
      "প্রোফাইল লোড করা যায়নি: " + error.message,
      "error"
    );
  }
}


/* =========================================================
   6. DASHBOARD INITIALIZATION
   ========================================================= */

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
  setupAIMessage();
  setupQR();

  startGlobalFeed();

  const year = new Date().getFullYear();

  if ($("year")) {
    $("year").textContent = year;
  }

  if ($("footerYear")) {
    $("footerYear").textContent = year;
  }

  showStatus(
    "AYNA BOOK-এ আপনাকে স্বাগতম!",
    "success"
  );
}


/* =========================================================
   7. CREATE POST
   ========================================================= */

function setupPostForms() {
  const mainForm = $("postForm");
  const createForm = $("createPostForm");

  if (mainForm) {
    mainForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const text = $("postText")?.value.trim();
      const isPublic = $("postPublic")?.checked ?? true;

      await publishPost(text, isPublic, "publishBtn");

      if ($("postText")) {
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

      await publishPost(text, isPublic, null);

      if ($("createPostText")) {
        $("createPostText").value = "";
      }

      openView("home");
    });
  }
}

async function publishPost(text, isPublic, buttonId) {
  if (!currentUser) {
    showStatus("প্রথমে লগইন করুন।", "error");
    return;
  }

  if (!text) {
    showStatus("পোস্ট লেখার ঘর খালি রাখা যাবে না।", "error");
    return;
  }

  if (text.length > 3000) {
    showStatus("পোস্ট সর্বোচ্চ ৩০০০ অক্ষরের হতে পারবে।", "error");
    return;
  }

  const button = buttonId ? $(buttonId) : null;

  const oldText = button?.textContent || "পোস্ট করুন";

  setButtonLoading(button, true, oldText);

  try {
    await addDoc(collection(firestore, "posts"), {
      uid: currentUser.uid,
      authorName: getUserName(),
      authorPhoto: currentUser.photoURL || "",
      text: text,
      isPublic: Boolean(isPublic),
      createdAt: serverTimestamp()
    });

    showStatus("আপনার পোস্ট প্রকাশিত হয়েছে।", "success");

  } catch (error) {
    console.error("Post publishing error:", error);

    showStatus(
      "পোস্ট প্রকাশ করা যায়নি। Firebase Firestore Rules পরীক্ষা করুন। " +
      error.message,
      "error"
    );

  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = oldText;
    }
  }
}


/* =========================================================
   8. GLOBAL FEED
   ========================================================= */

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
      console.error("Feed loading error:", error);

      const message =
        "পোস্ট লোড করা যায়নি। Firestore Rules এবং Index পরীক্ষা করুন।";

      if ($("feedList")) {
        $("feedList").textContent = message;
      }

      if ($("globalFeedList")) {
        $("globalFeedList").textContent = message;
      }

      showStatus(message + " " + error.message, "error");
    }
  );
}


/* =========================================================
   9. RENDER FEED
   ========================================================= */

function renderFeed() {
  const feed = $("feedList");
  const globalFeed = $("globalFeedList");

  const visiblePosts = allPosts.filter((post) => {
    if (currentFeedTab === "friends") {
      return post.uid === currentUser?.uid;
    }

    if (currentFeedTab === "topfans") {
      return false;
    }

    return true;
  });

  if (feed) {
    feed.replaceChildren();

    if (visiblePosts.length === 0) {
      feed.appendChild(
        makeElement(
          "div",
          "empty-feed",
          currentFeedTab === "topfans"
            ? "Top Fans তালিকা এখনো তৈরি হয়নি।"
            : "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!"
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


/* =========================================================
   10. CREATE POST CARD
   ========================================================= */

function createPostCard(post) {
  const card = makeElement("article", "post-card");

  const header = makeElement("div", "post-header");

  const avatar = document.createElement("img");

  avatar.src = post.authorPhoto || getDefaultAvatar();
  avatar.alt = "Profile picture";

  avatar.onerror = () => {
    avatar.src = getDefaultAvatar();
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

  const likeButton = makeElement(
    "button",
    "",
    "👍 Like"
  );

  const commentButton = makeElement(
    "button",
    "",
    "💬 Comment"
  );

  const shareButton = makeElement(
    "button",
    "",
    "↗ Share"
  );

  likeButton.type = "button";
  commentButton.type = "button";
  shareButton.type = "button";

  likeButton.addEventListener("click", () => {
    showStatus(
      "Like সুবিধা চালু করতে Firestore-এর likes Rules ও সিস্টেম পরবর্তী ধাপে যুক্ত করতে হবে।"
    );
  });

  commentButton.addEventListener("click", () => {
    showStatus(
      "Comment সুবিধা চালু করতে Firestore-এর comments সিস্টেম পরবর্তী ধাপে যুক্ত করতে হবে।"
    );
  });

  shareButton.addEventListener("click", async () => {
    const shareText =
      "AYNA BOOK পোস্ট:\n" + (post.text || "");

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
        showStatus("এই ব্রাউজারে Share সুবিধা পাওয়া যাচ্ছে না।");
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


/* =========================================================
   11. FEED TABS
   ========================================================= */

function setupFeedTabs() {
  document.querySelectorAll("[data-feed-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      currentFeedTab = button.dataset.feedTab;

      document.querySelectorAll("[data-feed-tab]").forEach((tab) => {
        tab.classList.toggle(
          "active",
          tab === button
        );
      });

      renderFeed();
    });
  });
}


/* =========================================================
   12. SEARCH
   ========================================================= */

function setupSearch() {
  const searchInput = $("globalSearch");
  const searchButton = $("searchBtn");

  if (!searchInput) return;

  const performSearch = () => {
    const term = searchInput.value.trim().toLowerCase();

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
          "আপনার অনুসন্ধানের সঙ্গে মেলে এমন পোস্ট পাওয়া যায়নি।"
        )
      );

      return;
    }

    results.forEach((post) => {
      feed.appendChild(createPostCard(post));
    });

    openView("home");
  };

  if (searchButton) {
    searchButton.addEventListener("click", performSearch);
  }

  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      performSearch();
    }
  });
}


/* =========================================================
   13. LOGOUT
   ========================================================= */

function setupLogout() {
  const logoutButton = $("logoutBtn");

  if (!logoutButton) return;

  logoutButton.addEventListener("click", async () => {
    const confirmed = window.confirm(
      "আপনি কি AYNA BOOK থেকে লগআউট করতে চান?"
    );

    if (!confirmed) return;

    try {
      await signOut(auth);
      window.location.replace("./index.html");
    } catch (error) {
      console.error("Logout error:", error);

      showStatus(
        "লগআউট করা যায়নি: " + error.message,
        "error"
      );
    }
  });
}


/* =========================================================
   14. PROFILE UPDATE
   ========================================================= */

function setupProfileUpdate() {
  const saveButton = $("saveProfileBtn");

  if (!saveButton) return;

  saveButton.addEventListener("click", async () => {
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

    const originalText = saveButton.textContent;

    setButtonLoading(saveButton, true, originalText);

    try {
      await updateProfile(currentUser, {
        displayName: name
      });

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
        "প্রোফাইল আপডেট করা যায়নি: " + error.message,
        "error"
      );

    } finally {
      saveButton.disabled = false;
      saveButton.textContent = originalText;
    }
  });
}


/* =========================================================
   15. NEWS
   ========================================================= */

function setupNews() {
  const loadButton = $("loadNewsBtn");
  const pageButton = $("loadNewsPageBtn");

  const loadNews = () => {
    const message =
      "লাইভ সংবাদ দেখানোর জন্য একটি নির্ভরযোগ্য News API এবং সার্ভার সংযোগ প্রয়োজন। এই সংস্করণে News API সংযুক্ত নেই।";

    if ($("newsList")) {
      $("newsList").textContent = message;
    }

    if ($("newsPageList")) {
      $("newsPageList").textContent = message;
    }

    showStatus(message);
  };

  if (loadButton) {
    loadButton.addEventListener("click", loadNews);
  }

  if (pageButton) {
    pageButton.addEventListener("click", loadNews);
  }
}


/* =========================================================
   16. TRANSLATOR
   ========================================================= */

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
      showStatus(
        "উৎস ও লক্ষ্য ভাষা একই। অন্য ভাষা নির্বাচন করুন।",
        "error"
      );
      return;
    }

    const originalText = button.textContent;

    setButtonLoading(button, true, originalText);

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

      const translated =
        data?.responseData?.translatedText;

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
      button.textContent = originalText;
    }
  });
}


/* =========================================================
   17. LOCATION
   ========================================================= */

function setupLocation() {
  const button = $("locateBtn");

  if (!button) return;

  button.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showStatus(
        "আপনার ব্রাউজারে Location সুবিধা নেই।",
        "error"
      );
      return;
    }

    $("locationText").textContent =
      "আপনার অবস্থান নেওয়া হচ্ছে...";

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        $("locationText").textContent =
          "Latitude: " + latitude.toFixed(6) +
          " | Longitude: " + longitude.toFixed(6);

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

        showStatus(
          "আপনার অবস্থান পাওয়া গেছে।",
          "success"
        );
      },

      (error) => {
        console.error("Location error:", error);

        $("locationText").textContent =
          "অবস্থান পাওয়া যায়নি: " + error.message;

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


/* =========================================================
   18. AI ASSISTANT
   ========================================================= */

function setupAIMessage() {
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
        "AI সার্ভার এখনো সংযুক্ত হয়নি। নিরাপদ Backend API সংযোগ করার পর AI উত্তর চালু হবে।";
    }

    showStatus(
      "AI সুবিধা চালু করতে নিরাপদ Backend API প্রয়োজন।"
    );
  });
}


/* =========================================================
   19. QR CODE
   ========================================================= */

function setupQR() {
  const qrBox = $("accountQr");

  if (!qrBox) return;

  qrBox.replaceChildren();

  const accountURL = window.location.origin +
    "/index.html";

  if ($("qrLabel")) {
    $("qrLabel").textContent =
      "AYNA BOOK — " + getUserName();
  }

  if (window.QRCode) {
    new window.QRCode(qrBox, {
      text: accountURL,
      width: 180,
      height: 180,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.H
    });
  } else {
    qrBox.textContent =
      "QR Code লাইব্রেরি লোড হয়নি।";
  }
}


/* =========================================================
   20. PAGE CLEANUP
   ========================================================= */

window.addEventListener("beforeunload", () => {
  if (unsubscribeFeed) {
    unsubscribeFeed();
  }
});


/* =========================================================
   END OF AYNA BOOK DASHBOARD JAVASCRIPT
   ========================================================= */
