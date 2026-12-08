
/* =========================================================
   AYNA BOOK — SOCIAL APP ENGINE
   FILE: app.js
   FIREBASE SDK: 10.12.2

   FEATURES:
   1. Firebase Authentication
   2. Firestore Live Social Feed
   3. Text Posts
   4. Image Upload
   5. Video Upload
   6. Audio Upload (when upload.js supports it)
   7. Upload Progress
   8. Like / Unlike
   9. Comments
   10. Share Posts
   11. Delete Own Posts
   12. User Profile Display
   13. Responsive Page Navigation
   ========================================================= */

import {
  auth,
  authPersistenceReady,
  db
} from "./firebase.js";

import * as AuthSDK from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  increment,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import * as Upload from "./upload.js";

/* =========================================================
   1. CONFIGURATION
   ========================================================= */

const POSTS_COLLECTION = "posts";
const USERS_COLLECTION = "users";
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_AUDIO_SIZE = 20 * 1024 * 1024;

let currentUser = null;
let feedUnsubscribe = null;
let authUnsubscribe = null;
let isPublishing = false;

const likedPostIds = new Set();

/* =========================================================
   2. DOM HELPERS
   ========================================================= */

function getElement(id) {
  return document.getElementById(id);
}

function safeText(value) {
  return String(value ?? "");
}

function showMessage(element, message, type = "info") {
  if (!element) return;

  element.textContent = message;
  element.className = "";

  if (type === "success") {
    element.classList.add("status-success");
  } else if (type === "error") {
    element.classList.add("status-error");
  } else {
    element.classList.add("status-warning");
  }
}

function setButtonLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "অপেক্ষা করুন..." : normalText;
}

function getErrorMessage(error) {
  const code = error?.code || "";

  const messages = {
    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/user-not-found":
      "ব্যবহারকারীর অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/permission-denied":
      "আপনার এই কাজের অনুমতি নেই।",

    "permission-denied":
      "Firebase Rules এই কাজটি অনুমোদন করেনি।",

    "storage/unauthorized":
      "Storage Rules ফাইল আপলোড অনুমোদন করেনি।",

    "storage/canceled":
      "ফাইল আপলোড বাতিল হয়েছে।",

    "storage/quota-exceeded":
      "Storage সীমা অতিক্রম হয়েছে।",

    "unavailable":
      "সার্ভার সাময়িকভাবে পাওয়া যাচ্ছে না।"
  };

  return messages[code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

/* =========================================================
   3. NAVIGATION
   ========================================================= */

function showPage(pageId) {
  if (!pageId) return;

  const target = getElement(pageId);

  if (!target || !target.classList.contains("page")) {
    return;
  }

  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  target.classList.add("active");

  document.querySelectorAll(".nav-btn[data-page]").forEach(button => {
    const active = button.dataset.page === pageId;
    button.classList.toggle("active", active);
  });

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function setupNavigation() {
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-page]");

    if (!button) return;

    const pageId = button.dataset.page;

    if (pageId) {
      showPage(pageId);
    }
  });
}

/* =========================================================
   4. AUTHENTICATION STATE
   ========================================================= */

function updateAuthUI(user) {
  const loginLinks = document.querySelectorAll(
    'a[href="./login.html"]'
  );

  const registerLinks = document.querySelectorAll(
    'a[href="./register.html"]'
  );

  loginLinks.forEach(link => {
    link.textContent = user ? "অ্যাকাউন্ট" : "লগইন";
  });

  registerLinks.forEach(link => {
    link.textContent = user ? "প্রোফাইল" : "রেজিস্ট্রেশন";

    if (user) {
      link.href = "./profile.html";
    } else {
      link.href = "./register.html";
    }
  });
}

async function loadUserProfile(user) {
  if (!user) return;

  try {
    const userRef = doc(db, USERS_COLLECTION, user.uid);
    const snapshot = await getDoc(userRef);

    const profile = snapshot.exists()
      ? snapshot.data()
      : {};

    const name =
      profile.fullName ||
      user.displayName ||
      user.email ||
      "AYNA BOOK User";

    const photo =
      profile.photoURL ||
      user.photoURL ||
      "";

    const profileName = getElement("profileName");
    const profileEmail = getElement("profileEmail");
    const profilePhoto = getElement("profilePhoto");

    if (profileName) profileName.textContent = name;

    if (profileEmail) {
      profileEmail.textContent = user.email || "";
    }

    if (profilePhoto && photo) {
      profilePhoto.src = photo;
    }

  } catch (error) {
    console.error("Profile loading error:", error);
  }
}

async function startAuthentication() {
  try {
    await authPersistenceReady;

    authUnsubscribe = AuthSDK.onAuthStateChanged(
      auth,
      async user => {
        currentUser = user || null;

        updateAuthUI(currentUser);

        if (currentUser) {
          await loadUserProfile(currentUser);
        }

        updateComposerAccess();

        startFeedListener();
      }
    );

  } catch (error) {
    console.error("Authentication error:", error);
  }
}

function updateComposerAccess() {
  const publishButton = getElement("publishBtn");
  const postText = getElement("postText");

  if (!currentUser) {
    if (publishButton) {
      publishButton.disabled = true;
      publishButton.textContent = "পোস্ট করতে লগইন করুন";
    }

    if (postText) {
      postText.placeholder =
        "পোস্ট করতে প্রথমে লগইন করুন...";
    }

    return;
  }

  if (publishButton) {
    publishButton.disabled = false;
    publishButton.textContent = "🚀 পোস্ট প্রকাশ করুন";
  }

  if (postText) {
    postText.placeholder = "আপনার মনের কথা লিখুন...";
  }
}

/* =========================================================
   5. MEDIA FILE VALIDATION
   ========================================================= */

function validateMedia(file, type) {
  if (!file) {
    return "কোনো ফাইল নির্বাচন করা হয়নি।";
  }

  const limits = {
    image: MAX_IMAGE_SIZE,
    video: MAX_VIDEO_SIZE,
    audio: MAX_AUDIO_SIZE
  };

  if (!file.type.startsWith(type + "/")) {
    return "সঠিক " + type + " ফাইল নির্বাচন করুন।";
  }

  if (file.size <= 0 || file.size > limits[type]) {
    const maxMB = limits[type] / (1024 * 1024);

    return "ফাইলের সর্বোচ্চ আকার " + maxMB + " MB হতে পারবে।";
  }

  return "";
}

/* =========================================================
   6. MEDIA PREVIEW
   ========================================================= */

function clearMediaPreview() {
  const preview = getElement("mediaPreview");

  if (!preview) return;

  preview.replaceChildren();
}

function showMediaPreview(file, type) {
  const preview = getElement("mediaPreview");

  if (!preview || !file) return;

  clearMediaPreview();

  const url = URL.createObjectURL(file);
  let media;

  if (type === "image") {
    media = document.createElement("img");
    media.alt = "Post image preview";

  } else if (type === "video") {
    media = document.createElement("video");
    media.controls = true;
    media.playsInline = true;

  } else {
    media = document.createElement("audio");
    media.controls = true;
  }

  media.src = url;

  media.addEventListener("loadeddata", () => {
    // Preview loaded.
  }, { once: true });

  preview.appendChild(media);
}

function setupMediaPreview() {
  const imageInput = getElement("postImage");
  const videoInput = getElement("postVideo");
  const audioInput = getElement("postAudio");

  const inputs = [
    [imageInput, "image"],
    [videoInput, "video"],
    [audioInput, "audio"]
  ];

  inputs.forEach(([input, type]) => {
    if (!input) return;

    input.addEventListener("change", () => {
      const file = input.files?.[0];

      if (!file) {
        clearMediaPreview();
        return;
      }

      const error = validateMedia(file, type);

      if (error) {
        showMessage(
          getElement("uploadStatus"),
          error,
          "error"
        );

        input.value = "";
        clearMediaPreview();
        return;
      }

      // একসঙ্গে এক ধরনের মিডিয়া নির্বাচন
      inputs.forEach(([otherInput]) => {
        if (otherInput && otherInput !== input) {
          otherInput.value = "";
        }
      });

      showMediaPreview(file, type);

      showMessage(
        getElement("uploadStatus"),
        "ফাইল প্রস্তুত: " + file.name,
        "success"
      );
    });
  });
}

/* =========================================================
   7. UPLOAD PROGRESS
   ========================================================= */

function updateUploadProgress(percent) {
  const progress = getElement("uploadProgress");

  if (!progress) return;

  progress.hidden = false;
  progress.value = Math.max(0, Math.min(100, percent));
}

function resetUploadProgress() {
  const progress = getElement("uploadProgress");

  if (!progress) return;

  progress.value = 0;
  progress.hidden = true;
}

/* =========================================================
   8. UPLOAD MEDIA
   ========================================================= */

async function uploadSelectedMedia(file, type) {
  if (!file) {
    return {
      url: "",
      fullPath: "",
      type: "text"
    };
  }

  const progressCallback = percent => {
    updateUploadProgress(percent);
  };

  let result;

  if (type === "image") {
    if (typeof Upload.uploadPostImage !== "function") {
      throw new Error("uploadPostImage() পাওয়া যায়নি।");
    }

    result = await Upload.uploadPostImage(
      file,
      progressCallback
    );

  } else if (type === "video") {
    if (typeof Upload.uploadPostVideo !== "function") {
      throw new Error("uploadPostVideo() পাওয়া যায়নি।");
    }

    result = await Upload.uploadPostVideo(
      file,
      progressCallback
    );

  } else if (type === "audio") {
    if (typeof Upload.uploadPostAudio !== "function") {
      throw new Error(
        "upload.js-এ uploadPostAudio() এখনো যুক্ত করা হয়নি।"
      );
    }

    result = await Upload.uploadPostAudio(
      file,
      progressCallback
    );

  } else {
    throw new Error("অজানা মিডিয়া ফাইল।");
  }

  if (!result?.url) {
    throw new Error("আপলোড URL পাওয়া যায়নি।");
  }

  return {
    url: result.url,
    fullPath: result.fullPath || "",
    type
  };
}

/* =========================================================
   9. CREATE POST
   ========================================================= */

function getSelectedMedia() {
  const image = getElement("postImage")?.files?.[0];
  const video = getElement("postVideo")?.files?.[0];
  const audio = getElement("postAudio")?.files?.[0];

  if (image) return { file: image, type: "image" };
  if (video) return { file: video, type: "video" };
  if (audio) return { file: audio, type: "audio" };

  return { file: null, type: "text" };
}

async function publishPost() {
  if (isPublishing) return;

  if (!currentUser) {
    showMessage(
      getElement("uploadStatus"),
      "পোস্ট করতে প্রথমে লগইন করুন।",
      "error"
    );

    return;
  }

  const text = safeText(
    getElement("postText")?.value
  ).trim();

  const selected = getSelectedMedia();

  if (!text && !selected.file) {
    showMessage(
      getElement("uploadStatus"),
      "লেখা অথবা ছবি/ভিডিও/অডিও যোগ করুন।",
      "error"
    );

    return;
  }

  if (selected.file) {
    const error = validateMedia(
      selected.file,
      selected.type
    );

    if (error) {
      showMessage(
        getElement("uploadStatus"),
        error,
        "error"
      );

      return;
    }
  }

  const publishButton = getElement("publishBtn");

  isPublishing = true;

  setButtonLoading(
    publishButton,
    true,
    "🚀 পোস্ট প্রকাশ করুন"
  );

  showMessage(
    getElement("uploadStatus"),
    "পোস্ট প্রস্তুত করা হচ্ছে...",
    "info"
  );

  try {
    const user = currentUser;

    const profileSnapshot = await getDoc(
      doc(db, USERS_COLLECTION, user.uid)
    );

    const profile = profileSnapshot.exists()
      ? profileSnapshot.data()
      : {};

    let media = {
      url: "",
      fullPath: "",
      type: "text"
    };

    if (selected.file) {
      showMessage(
        getElement("uploadStatus"),
        "মিডিয়া আপলোড হচ্ছে...",
        "info"
      );

      media = await uploadSelectedMedia(
        selected.file,
        selected.type
      );
    }

    const postData = {
      uid: user.uid,

      authorName:
        profile.fullName ||
        user.displayName ||
        user.email ||
        "AYNA BOOK User",

      authorPhoto:
        profile.photoURL ||
        user.photoURL ||
        "",

      text,

      mediaType: media.type,
      mediaUrl: media.url,
      mediaPath: media.fullPath,

      likesCount: 0,
      commentsCount: 0,

      createdAt: serverTimestamp()
    };

    await addDoc(
      collection(db, POSTS_COLLECTION),
      postData
    );

    const postText = getElement("postText");
    const imageInput = getElement("postImage");
    const videoInput = getElement("postVideo");
    const audioInput = getElement("postAudio");

    if (postText) postText.value = "";
    if (imageInput) imageInput.value = "";
    if (videoInput) videoInput.value = "";
    if (audioInput) audioInput.value = "";

    clearMediaPreview();
    resetUploadProgress();

    showMessage(
      getElement("uploadStatus"),
      "আপনার পোস্ট সফলভাবে প্রকাশ হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Publish post error:", error);

    showMessage(
      getElement("uploadStatus"),
      getErrorMessage(error),
      "error"
    );

  } finally {
    isPublishing = false;

    setButtonLoading(
      publishButton,
      !currentUser,
      "🚀 পোস্ট প্রকাশ করুন"
    );
  }
}

function setupPostForm() {
  const button = getElement("publishBtn");

  if (!button) return;

  button.addEventListener("click", publishPost);
}

/* =========================================================
   10. SAFE POST MEDIA ELEMENT
   ========================================================= */

function createPostMedia(post) {
  if (!post.mediaUrl) return null;

  let element;

  if (post.mediaType === "image") {
    element = document.createElement("img");
    element.alt = "Post image";
    element.loading = "lazy";

  } else if (post.mediaType === "video") {
    element = document.createElement("video");
    element.controls = true;
    element.playsInline = true;
    element.preload = "metadata";

  } else if (post.mediaType === "audio") {
    element = document.createElement("audio");
    element.controls = true;
    element.preload = "metadata";

  } else {
    return null;
  }

  element.src = post.mediaUrl;

  return element;
}

/* =========================================================
   11. POST CARD
   ========================================================= */

function createPostCard(postId, post) {
  const card = document.createElement("article");
  card.className = "post-card";
  card.dataset.postId = postId;

  const header = document.createElement("div");
  header.className = "post-header";

  const author = document.createElement("strong");
  author.textContent =
    post.authorName || "AYNA BOOK User";

  author.style.color = "#ffd700";

  const date = document.createElement("small");
  date.textContent = formatPostDate(post.createdAt);
  date.style.display = "block";
  date.style.color = "#bfc5d0";

  header.append(author, date);
  card.appendChild(header);

  const text = document.createElement("p");
  text.textContent = safeText(post.text);
  text.style.whiteSpace = "pre-wrap";

  if (post.text) {
    card.appendChild(text);
  }

  const media = createPostMedia(post);

  if (media) {
    card.appendChild(media);
  }

  const actions = document.createElement("div");
  actions.className = "post-actions";

  const likeButton = document.createElement("button");
  likeButton.type = "button";
  likeButton.textContent =
    "👍 লাইক (" + Number(post.likesCount || 0) + ")";

  likeButton.addEventListener("click", () => {
    toggleLike(postId, likeButton);
  });

  const commentButton = document.createElement("button");
  commentButton.type = "button";
  commentButton.textContent =
    "💬 কমেন্ট (" + Number(post.commentsCount || 0) + ")";

  commentButton.addEventListener("click", () => {
    showCommentForm(card, postId);
  });

  const shareButton = document.createElement("button");
  shareButton.type = "button";
  shareButton.textContent = "🔗 শেয়ার";

  shareButton.addEventListener("click", () => {
    sharePost(postId, post);
  });

  actions.append(
    likeButton,
    commentButton,
    shareButton
  );

  if (currentUser && currentUser.uid === post.uid) {
    const deleteButton = document.createElement("button");

    deleteButton.type = "button";
    deleteButton.textContent = "🗑️ মুছুন";

    deleteButton.addEventListener("click", () => {
      deleteOwnPost(postId, post);
    });

    actions.appendChild(deleteButton);
  }

  card.appendChild(actions);

  return card;
}

function formatPostDate(timestamp) {
  if (!timestamp) return "এইমাত্র";

  try {
    const date = timestamp.toDate
      ? timestamp.toDate()
      : new Date(timestamp);

    return date.toLocaleString("bn-BD");

  } catch {
    return "";
  }
}

/* =========================================================
   12. LIVE FIRESTORE FEED
   ========================================================= */

function startFeedListener() {
  const feed = getElement("feed");

  if (!feed) return;

  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }

  feed.replaceChildren();

  const loading = document.createElement("p");
  loading.className = "notice";
  loading.textContent = "পোস্ট লোড হচ্ছে...";

  feed.appendChild(loading);

  const postsQuery = query(
    collection(db, POSTS_COLLECTION),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  feedUnsubscribe = onSnapshot(
    postsQuery,

    snapshot => {
      feed.replaceChildren();

      if (snapshot.empty) {
        const empty = document.createElement("p");
        empty.className = "notice";
        empty.textContent = "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন।";
        feed.appendChild(empty);
        return;
      }

      snapshot.forEach(postSnapshot => {
        const post = postSnapshot.data();

        const card = createPostCard(
          postSnapshot.id,
          post
        );

        feed.appendChild(card);
      });

    },

    error => {
      console.error("Feed listener error:", error);

      feed.replaceChildren();

      const message = document.createElement("p");
      message.className = "notice status-error";
      message.textContent =
        "পোস্ট লোড করা যায়নি: " + getErrorMessage(error);

      feed.appendChild(message);
    }
  );
}

/* =========================================================
   13. LIKE / UNLIKE
   ========================================================= */

async function toggleLike(postId, button) {
  if (!currentUser) {
    alert("লাইক দিতে লগইন করুন।");
    return;
  }

  button.disabled = true;

  try {
    const uid = currentUser.uid;

    const postRef = doc(
      db,
      POSTS_COLLECTION,
      postId
    );

    const likeRef = doc(
      db,
      POSTS_COLLECTION,
      postId,
      "likes",
      uid
    );

    const likeSnapshot = await getDoc(likeRef);

    if (likeSnapshot.exists()) {
      await deleteDoc(likeRef);

      await updateDoc(postRef, {
        likesCount: increment(-1)
      });

    } else {
      await setDoc(likeRef, {
        uid,
        createdAt: serverTimestamp()
      });

      await updateDoc(postRef, {
        likesCount: increment(1)
      });
    }

  } catch (error) {
    console.error("Like error:", error);

    alert(getErrorMessage(error));

  } finally {
    button.disabled = false;
  }
}

/* =========================================================
   14. COMMENTS
   ========================================================= */

function showCommentForm(card, postId) {
  if (!currentUser) {
    alert("কমেন্ট করতে লগইন করুন।");
    return;
  }

  const existing = card.querySelector(".comment-form");

  if (existing) {
    existing.remove();
    return;
  }

  const form = document.createElement("div");
  form.className = "comment-form";

  const input = document.createElement("textarea");
  input.className = "form-control";
  input.placeholder = "আপনার কমেন্ট লিখুন...";
  input.maxLength = 2000;

  const sendButton = document.createElement("button");
  sendButton.type = "button";
  sendButton.className = "gold-button";
  sendButton.textContent = "কমেন্ট পাঠান";

  const status = document.createElement("p");
  status.className = "notice";

  sendButton.addEventListener("click", async () => {
    const commentText = input.value.trim();

    if (!commentText) {
      status.textContent = "কমেন্ট লিখুন।";
      return;
    }

    sendButton.disabled = true;

    try {
      const commentData = {
        uid: currentUser.uid,
        authorName:
          currentUser.displayName ||
          currentUser.email ||
          "AYNA BOOK User",
        text: commentText,
        createdAt: serverTimestamp()
      };

      await addDoc(
        collection(
          db,
          POSTS_COLLECTION,
          postId,
          "comments"
        ),
        commentData
      );

      await updateDoc(
        doc(db, POSTS_COLLECTION, postId),
        {
          commentsCount: increment(1)
        }
      );

      input.value = "";
      status.textContent = "কমেন্ট প্রকাশ হয়েছে।";

    } catch (error) {
      console.error("Comment error:", error);
      status.textContent = getErrorMessage(error);

    } finally {
      sendButton.disabled = false;
    }
  });

  form.append(input, sendButton, status);

  card.appendChild(form);
}

/* =========================================================
   15. SHARE POST
   ========================================================= */

async function sharePost(postId, post) {
  const shareUrl =
    window.location.origin +
    window.location.pathname +
    "?post=" +
    encodeURIComponent(postId);

  const shareData = {
    title: "AYNA BOOK",
    text: safeText(post.text).slice(0, 200),
    url: shareUrl
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);

    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      alert("পোস্টের লিংক কপি হয়েছে।");

    } else {
      window.prompt("পোস্ট লিংক কপি করুন:", shareUrl);
    }

  } catch (error) {
    if (error?.name !== "AbortError") {
      console.error("Share error:", error);
    }
  }
}

/* =========================================================
   16. DELETE OWN POST
   ========================================================= */

async function deleteOwnPost(postId, post) {
  if (!currentUser || currentUser.uid !== post.uid) {
    alert("শুধু নিজের পোস্ট মুছতে পারবেন।");
    return;
  }

  const confirmed = window.confirm(
    "আপনি কি নিশ্চিত এই পোস্টটি মুছতে চান?"
  );

  if (!confirmed) return;

  try {
    const postRef = doc(
      db,
      POSTS_COLLECTION,
      postId
    );

    await deleteDoc(postRef);

    // Storage media delete is best-effort.
    if (post.mediaPath &&
        typeof Upload.deleteOwnMedia === "function") {
      try {
        await Upload.deleteOwnMedia(post.mediaPath);
      } catch (mediaError) {
        console.warn(
          "Media delete warning:",
          mediaError
        );
      }
    }

    alert("পোস্ট মুছে ফেলা হয়েছে।");

  } catch (error) {
    console.error("Delete post error:", error);
    alert(getErrorMessage(error));
  }
}

/* =========================================================
   17. POST DEEP LINK
   ========================================================= */

function checkPostLink() {
  const params = new URLSearchParams(window.location.search);
  const postId = params.get("post");

  if (!postId) return;

  showPage("home");

  const feed = getElement("feed");

  if (!feed) return;

  const observer = new MutationObserver(() => {
    const card = feed.querySelector(
      `[data-post-id="${CSS.escape(postId)}"]`
    );

    if (card) {
      card.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

      card.style.outline = "2px solid #ffd700";

      observer.disconnect();
    }
  });

  observer.observe(feed, {
    childList: true,
    subtree: true
  });
}

/* =========================================================
   18. CLEANUP
   ========================================================= */

window.addEventListener("beforeunload", () => {
  if (feedUnsubscribe) {
    feedUnsubscribe();
  }

  if (authUnsubscribe) {
    authUnsubscribe();
  }
});

/* =========================================================
   19. APP INITIALIZATION
   ========================================================= */

async function initializeAynaBook() {
  setupNavigation();
  setupMediaPreview();
  setupPostForm();

  await startAuthentication();

  checkPostLink();

  console.log("AYNA BOOK App initialized.");
}

initializeAynaBook().catch(error => {
  console.error("AYNA BOOK initialization error:", error);
});
