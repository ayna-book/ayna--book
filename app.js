
/* =========================================================
   AYNA BOOK
   FILE: app.js
   FIREBASE SDK: 10.12.2

   FEATURES:
   1. Authentication
   2. Live Firestore Feed
   3. Image / Video Posts
   4. Upload Progress
   5. Like / React
   6. Comments
   7. Share
   8. Delete Own Posts
   9. Profile Information
   ========================================================= */

import {
  auth,
  authPersistenceReady,
  db
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  doc,
  getDoc,
  setDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  uploadPostImage,
  uploadPostVideo,
  deleteOwnMedia
} from "./upload.js";

// =========================================================
// 1. GLOBAL VARIABLES
// =========================================================

let currentUser = null;
let feedUnsubscribe = null;
let selectedFile = null;
let selectedType = null;
let isPublishing = false;

const feedElement = document.getElementById("feed");
const postText = document.getElementById("postText");
const publishBtn = document.getElementById("publishBtn");
const imageInput = document.getElementById("postImage");
const videoInput = document.getElementById("postVideo");
const audioInput = document.getElementById("postAudio");
const previewElement = document.getElementById("mediaPreview");
const uploadStatus = document.getElementById("uploadStatus");
const uploadProgress = document.getElementById("uploadProgress");

// =========================================================
// 2. HELPER FUNCTIONS
// =========================================================

function showMessage(message) {
  alert(message);
}

function setStatus(message) {
  if (uploadStatus) {
    uploadStatus.textContent = message;
  }
}

function setProgress(value) {
  if (!uploadProgress) return;

  uploadProgress.hidden = false;
  uploadProgress.value = Math.max(0, Math.min(100, value));
}

function resetProgress() {
  if (uploadProgress) {
    uploadProgress.hidden = true;
    uploadProgress.value = 0;
  }
}

function safeText(value) {
  return String(value ?? "");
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

function formatDate(timestamp) {
  if (!timestamp) return "এইমাত্র";

  const date = timestamp.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function getErrorMessage(error) {
  console.error("AYNA BOOK Error:", error);

  const messages = {
    "permission-denied": "অনুমতি নেই। Firebase Rules পরীক্ষা করুন।",
    "unauthenticated": "আবার লগইন করুন।",
    "storage/unauthorized": "Storage Rules অনুযায়ী আপলোড অনুমোদিত নয়।",
    "storage/quota-exceeded": "Storage সীমা অতিক্রম করেছে।",
    "unavailable": "সার্ভার সাময়িকভাবে পাওয়া যাচ্ছে না।"
  };

  return messages[error.code] ||
    error.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

// =========================================================
// 3. PAGE NAVIGATION
// =========================================================

function openPage(pageId) {
  const target = document.getElementById(pageId);

  if (!target || !target.classList.contains("page")) {
    return;
  }

  document.querySelectorAll(".page").forEach((page) => {
    page.classList.remove("active");
  });

  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.classList.remove("active");
  });

  target.classList.add("active");

  document
    .querySelectorAll(`.nav-btn[data-page="${pageId}"]`)
    .forEach((button) => button.classList.add("active"));

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

document.querySelectorAll(".nav-btn[data-page]").forEach((button) => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

document.getElementById("menuBtn")?.addEventListener("click", () => {
  const pages = [
    "home",
    "explore",
    "community",
    "messenger",
    "video",
    "market",
    "news",
    "ai",
    "profile",
    "technology"
  ];

  const choice = prompt(
    "পেজ নির্বাচন করুন:\n" +
    pages.map((page, index) => `${index + 1}. ${page}`).join("\n")
  );

  const index = Number(choice) - 1;

  if (Number.isInteger(index) && pages[index]) {
    openPage(pages[index]);
  }
});

document.getElementById("headerProfileBtn")?.addEventListener(
  "click",
  () => openPage("profile")
);

document.getElementById("notificationBtn")?.addEventListener(
  "click",
  () => showMessage("নোটিফিকেশন সুবিধা পরবর্তী সংস্করণে যুক্ত হবে।")
);

// =========================================================
// 4. PROFILE
// =========================================================

async function loadProfile(user) {
  const nameElement = document.getElementById("profileName");
  const emailElement = document.getElementById("profileEmail");

  if (!user) {
    if (nameElement) nameElement.textContent = "অতিথি";
    if (emailElement) emailElement.textContent = "লগইন করা হয়নি";
    return;
  }

  if (nameElement) {
    nameElement.textContent =
      user.displayName || user.email || "AYNA BOOK User";
  }

  if (emailElement) {
    emailElement.textContent = user.email || "";
  }

  try {
    const userRef = doc(db, "users", user.uid);
    const snapshot = await getDoc(userRef);

    if (snapshot.exists()) {
      const data = snapshot.data();

      if (nameElement) {
        nameElement.textContent =
          data.fullName ||
          data.displayName ||
          user.displayName ||
          user.email ||
          "AYNA BOOK User";
      }
    }
  } catch (error) {
    console.warn("Profile data could not be loaded:", error);
  }
}

// =========================================================
// 5. MEDIA PREVIEW
// =========================================================

function clearPreview() {
  if (previewElement) {
    previewElement.replaceChildren();
  }
}

function clearSelectedFile() {
  selectedFile = null;
  selectedType = null;

  [imageInput, videoInput, audioInput].forEach((input) => {
    if (input) input.value = "";
  });

  clearPreview();
}

function showPreview(file, type) {
  clearPreview();

  if (!file || !previewElement) return;

  const url = URL.createObjectURL(file);

  if (type === "image") {
    const image = createElement("img");
    image.src = url;
    image.alt = "Post image preview";
    image.onload = () => URL.revokeObjectURL(url);
    previewElement.appendChild(image);
  }

  if (type === "video") {
    const video = createElement("video");
    video.src = url;
    video.controls = true;
    video.preload = "metadata";

    video.addEventListener("loadeddata", () => {
      URL.revokeObjectURL(url);
    }, { once: true });

    previewElement.appendChild(video);
  }
}

function selectMedia(file, type) {
  if (!file) return;

  const limits = {
    image: 10 * 1024 * 1024,
    video: 50 * 1024 * 1024
  };

  const types = {
    image: ["image/jpeg", "image/png", "image/webp"],
    video: ["video/mp4", "video/webm"]
  };

  if (!types[type]?.includes(file.type)) {
    showMessage("এই ফাইলের ধরন সমর্থিত নয়।");
    return;
  }

  if (file.size <= 0 || file.size > limits[type]) {
    showMessage(
      type === "image"
        ? "ছবির সর্বোচ্চ আকার ১০ MB।"
        : "ভিডিওর সর্বোচ্চ আকার ৫০ MB।"
    );
    return;
  }

  selectedFile = file;
  selectedType = type;

  // একই পোস্টে একটি মিডিয়া ফাইল নির্বাচন করা যাবে।
  [imageInput, videoInput, audioInput].forEach((input) => {
    if (input && input.files?.[0] !== file) {
      input.value = "";
    }
  });

  showPreview(file, type);
  setStatus(`${file.name} নির্বাচন করা হয়েছে।`);
}

imageInput?.addEventListener("change", () => {
  selectMedia(imageInput.files?.[0], "image");
});

videoInput?.addEventListener("change", () => {
  selectMedia(videoInput.files?.[0], "video");
});

audioInput?.addEventListener("change", () => {
  if (audioInput.files?.length) {
    audioInput.value = "";
    showMessage(
      "অডিও আপলোড এখনো চালু হয়নি। বর্তমান upload.js শুধু ছবি ও ভিডিও সমর্থন করে।"
    );
  }
});

// =========================================================
// 6. PUBLISH POST
// =========================================================

async function publishPost() {
  if (isPublishing) return;

  if (!currentUser) {
    showMessage("পোস্ট করতে আগে লগইন করুন।");
    return;
  }

  const text = postText?.value.trim() || "";

  if (!text && !selectedFile) {
    showMessage("লেখা অথবা ছবি/ভিডিও নির্বাচন করুন।");
    return;
  }

  isPublishing = true;

  if (publishBtn) {
    publishBtn.disabled = true;
    publishBtn.textContent = "প্রকাশ হচ্ছে...";
  }

  setStatus("পোস্ট প্রস্তুত হচ্ছে...");
  setProgress(0);

  try {
    let media = [];

    if (selectedFile && selectedType) {
      setStatus("মিডিয়া আপলোড হচ্ছে...");

      const progressCallback = (progress) => {
        setProgress(progress);
        setStatus(`আপলোড হচ্ছে: ${progress}%`);
      };

      const result = selectedType === "image"
        ? await uploadPostImage(selectedFile, progressCallback)
        : await uploadPostVideo(selectedFile, progressCallback);

      media.push({
        type: selectedType,
        url: result.url,
        fullPath: result.fullPath,
        name: result.name,
        size: result.size,
        contentType: result.contentType
      });
    }

    const postData = {
      uid: currentUser.uid,
      author:
        currentUser.displayName ||
        currentUser.email ||
        "AYNA BOOK User",
      authorEmail: currentUser.email || "",
      text,
      media,
      createdAt: serverTimestamp()
    };

    await addDoc(collection(db, "posts"), postData);

    if (postText) postText.value = "";

    clearSelectedFile();
    resetProgress();

    setStatus("পোস্ট সফলভাবে প্রকাশ হয়েছে।");

  } catch (error) {
    setStatus(getErrorMessage(error));
    showMessage(getErrorMessage(error));

  } finally {
    isPublishing = false;

    if (publishBtn) {
      publishBtn.disabled = false;
      publishBtn.textContent = "পোস্ট করুন";
    }
  }
}

publishBtn?.addEventListener("click", publishPost);

// =========================================================
// 7. LIKE / REACTION
// =========================================================

async function toggleLike(postId) {
  if (!currentUser) {
    showMessage("লাইক দিতে লগইন করুন।");
    return;
  }

  const likeRef = doc(
    db,
    "posts",
    postId,
    "likes",
    currentUser.uid
  );

  try {
    const snapshot = await getDoc(likeRef);

    if (snapshot.exists()) {
      await deleteDoc(likeRef);
    } else {
      await setDoc(likeRef, {
        uid: currentUser.uid,
        reaction: "like",
        createdAt: serverTimestamp()
      });
    }
  } catch (error) {
    showMessage(getErrorMessage(error));
  }
}

async function reactToPost(postId) {
  if (!currentUser) {
    showMessage("রিয়েক্ট করতে লগইন করুন।");
    return;
  }

  const reaction = prompt(
    "রিয়েক্ট নির্বাচন করুন:\n" +
    "1. Like\n" +
    "2. Love\n" +
    "3. Care\n" +
    "4. Haha\n" +
    "5. Wow\n" +
    "6. Sad\n" +
    "7. Angry"
  );

  const reactions = {
    "1": "like",
    "2": "love",
    "3": "care",
    "4": "haha",
    "5": "wow",
    "6": "sad",
    "7": "angry"
  };

  if (!reactions[reaction]) return;

  try {
    await setDoc(
      doc(db, "posts", postId, "likes", currentUser.uid),
      {
        uid: currentUser.uid,
        reaction: reactions[reaction],
        createdAt: serverTimestamp()
      }
    );
  } catch (error) {
    showMessage(getErrorMessage(error));
  }
}

// =========================================================
// 8. COMMENTS
// =========================================================

async function commentOnPost(postId) {
  if (!currentUser) {
    showMessage("কমেন্ট করতে লগইন করুন।");
    return;
  }

  const comment = prompt("আপনার কমেন্ট লিখুন:");

  if (!comment || !comment.trim()) return;

  const text = comment.trim();

  if (text.length > 2000) {
    showMessage("কমেন্ট সর্বোচ্চ ২০০০ অক্ষরের হতে পারে।");
    return;
  }

  try {
    await addDoc(
      collection(db, "posts", postId, "comments"),
      {
        uid: currentUser.uid,
        author: currentUser.displayName || currentUser.email || "User",
        text,
        createdAt: serverTimestamp()
      }
    );

    showMessage("আপনার কমেন্ট প্রকাশ হয়েছে।");

  } catch (error) {
    showMessage(getErrorMessage(error));
  }
}

// =========================================================
// 9. SHARE POST
// =========================================================

async function sharePost(postId) {
  const shareUrl =
    `${window.location.origin}${window.location.pathname}` +
    `?post=${encodeURIComponent(postId)}`;

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK",
        text: "AYNA BOOK-এর এই পোস্টটি দেখুন।",
        url: shareUrl
      });
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      showMessage("পোস্টের লিংক কপি হয়েছে।");
    } else {
      prompt("পোস্টের লিংক কপি করুন:", shareUrl);
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      showMessage("শেয়ার করা যায়নি।");
    }
  }
}

// =========================================================
// 10. DELETE OWN POST
// =========================================================

async function deletePost(postId, postData) {
  if (!currentUser || postData.uid !== currentUser.uid) {
    showMessage("শুধু নিজের পোস্ট মুছতে পারবেন।");
    return;
  }

  if (!confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) {
    return;
  }

  try {
    await deleteDoc(doc(db, "posts", postId));

    // পোস্ট মুছে যাওয়ার পর নিজের Storage মিডিয়া মুছুন।
    for (const item of (postData.media || [])) {
      if (item.fullPath) {
        try {
          await deleteOwnMedia(item.fullPath);
        } catch (error) {
          console.warn("Media cleanup failed:", error);
        }
      }
    }

    showMessage("পোস্ট মুছে ফেলা হয়েছে।");

  } catch (error) {
    showMessage(getErrorMessage(error));
  }
}

// =========================================================
// 11. RENDER POST
// =========================================================

function renderPost(postId, data) {
  const card = createElement("article", "post-card");

  const header = createElement("div", "post-header");

  const avatar = createElement(
    "div",
    "avatar",
    "👤"
  );

  const authorInfo = createElement("div", "post-author-info");

  const author = createElement(
    "strong",
    "post-author",
    safeText(data.author || "AYNA BOOK User")
  );

  const date = createElement(
    "small",
    "post-date",
    formatDate(data.createdAt)
  );

  authorInfo.append(author, date);
  header.append(avatar, authorInfo);

  if (currentUser && data.uid === currentUser.uid) {
    const deleteButton = createElement(
      "button",
      "delete-post-btn",
      "⋮"
    );

    deleteButton.type = "button";
    deleteButton.title = "পোস্ট মুছুন";

    deleteButton.addEventListener("click", () => {
      deletePost(postId, data);
    });

    header.appendChild(deleteButton);
  }

  card.appendChild(header);

  if (data.text) {
    card.appendChild(
      createElement("p", "post-text", safeText(data.text))
    );
  }

  // POST MEDIA
  if (Array.isArray(data.media)) {
    data.media.forEach((item) => {
      if (!item?.url) return;

      if (item.type === "image") {
        const image = createElement("img", "post-media");
        image.src = item.url;
        image.alt = "AYNA BOOK post image";
        image.loading = "lazy";
        card.appendChild(image);
      }

      if (item.type === "video") {
        const video = createElement("video", "post-media");
        video.src = item.url;
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        card.appendChild(video);
      }
    });
  }

  // POST ACTIONS
  const actions = createElement("div", "post-actions");

  const likeButton = createElement("button", "", "♡ লাইক");
  likeButton.type = "button";
  likeButton.addEventListener("click", () => toggleLike(postId));

  const commentButton = createElement("button", "", "💬 কমেন্ট");
  commentButton.type = "button";
  commentButton.addEventListener("click", () => commentOnPost(postId));

  const reactButton = createElement("button", "", "☺ রিয়েক্ট");
  reactButton.type = "button";
  reactButton.addEventListener("click", () => reactToPost(postId));

  const shareButton = createElement("button", "", "↗ শেয়ার");
  shareButton.type = "button";
  shareButton.addEventListener("click", () => sharePost(postId));

  actions.append(
    likeButton,
    commentButton,
    reactButton,
    shareButton
  );

  card.appendChild(actions);

  return card;
}

// =========================================================
// 12. LIVE FIRESTORE FEED
// =========================================================

function stopFeedListener() {
  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }
}

function startFeedListener() {
  stopFeedListener();

  if (!feedElement) return;

  if (!currentUser) {
    feedElement.replaceChildren(
      createElement(
        "div",
        "empty-feed",
        "পোস্ট দেখতে লগইন করুন।"
      )
    );
    return;
  }

  feedElement.replaceChildren(
    createElement("div", "empty-feed", "পোস্ট লোড হচ্ছে...")
  );

  const postsQuery = query(
    collection(db, "posts"),
    orderBy("createdAt", "desc")
  );

  feedUnsubscribe = onSnapshot(
    postsQuery,

    (snapshot) => {
      feedElement.replaceChildren();

      if (snapshot.empty) {
        feedElement.appendChild(
          createElement(
            "div",
            "empty-feed",
            "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!"
          )
        );
        return;
      }

      snapshot.forEach((postDocument) => {
        const card = renderPost(
          postDocument.id,
          postDocument.data()
        );

        feedElement.appendChild(card);
      });
    },

    (error) => {
      console.error("Feed listener error:", error);

      feedElement.replaceChildren(
        createElement(
          "div",
          "empty-feed",
          `Feed লোড করা যায়নি: ${getErrorMessage(error)}`
        )
      );
    }
  );
}

// =========================================================
// 13. REFRESH FEED
// =========================================================

document.getElementById("refreshFeedBtn")?.addEventListener(
  "click",
  () => {
    if (!currentUser) {
      showMessage("Feed রিফ্রেশ করতে লগইন করুন।");
      return;
    }

    startFeedListener();
  }
);

// =========================================================
// 14. AUTHENTICATION STATE
// =========================================================

async function initializeApp() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async (user) => {
      currentUser = user;

      await loadProfile(user);

      startFeedListener();

      if (user) {
        console.log("AYNA BOOK: User logged in", user.uid);
      } else {
        console.log("AYNA BOOK: Guest session");
      }
    });

  } catch (error) {
    console.error("Authentication initialization failed:", error);

    if (feedElement) {
      feedElement.textContent =
        "অ্যাপ চালু করা যায়নি। Firebase সংযোগ পরীক্ষা করুন।";
    }
  }
}

// =========================================================
// 15. AI PLACEHOLDER
// =========================================================

document.getElementById("aiSendBtn")?.addEventListener(
  "click",
  () => {
    const promptElement = document.getElementById("aiPrompt");
    const responseElement = document.getElementById("aiResponse");

    const promptText = promptElement?.value.trim();

    if (!promptText) {
      showMessage("প্রথমে আপনার প্রশ্ন লিখুন।");
      return;
    }

    if (responseElement) {
      responseElement.textContent =
        "AYNA AI সার্ভিস এখনো সংযুক্ত করা হয়নি। AI API ও নিরাপদ Backend সংযোগ প্রয়োজন।";
    }
  }
);

// =========================================================
// 16. START APPLICATION
// =========================================================

openPage("home");
initializeApp();

console.log("AYNA BOOK App loaded successfully.");
