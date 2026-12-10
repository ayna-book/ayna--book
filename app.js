/* =========================================================
   AYNA BOOK — SOCIAL APP ENGINE (ENHANCED)
   FILE: app.js
   FIREBASE SDK: 10.12.2

   EXISTING FEATURES:
   1. Firebase Authentication
   2. Firestore Live Social Feed
   3. Text, Image, Video & Audio Upload + Progress
   4. Like / Unlike
   5. Comments (Live Load + Add)
   6. Share & Copy Link
   7. Delete Own Posts
   8. User Profile Display
   9. Responsive Page Navigation

   NEW ADDED IDEAS:
   10. Auto Welcome / Congratulation on New Account
   11. Auto Special-Day Greetings to All Members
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
  getDocs,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import * as Upload from "./upload.js";

const POSTS_COLLECTION = "posts";
const USERS_COLLECTION = "users";
const NOTIFICATIONS_COLLECTION = "notifications";
const GREETINGS_LOG_COLLECTION = "greetings_log";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_AUDIO_SIZE = 20 * 1024 * 1024;

const OFFICIAL_SENDER = {
  uid: "ayna_book_official",
  name: "AYNA BOOK Official Page"
};

let currentUser = null;
let feedUnsubscribe = null;
let notificationsUnsubscribe = null;
let authUnsubscribe = null;
let isPublishing = false;

/* DOM HELPERS */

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

/* NAVIGATION */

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
    if (pageId) showPage(pageId);
  });
}

/* AUTHENTICATION & AUTO WELCOME */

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

    link.href = user
      ? "./profile.html"
      : "./register.html";
  });
}

/**
 * নতুন অ্যাকাউন্ট খুললে AYNA BOOK পেজ থেকে অটো অভিনন্দন বার্তা
 */
async function ensureWelcomeMessage(user, profileData = {}) {
  if (!user) return;

  const userRef = doc(db, USERS_COLLECTION, user.uid);
  const memberName =
    profileData.fullName ||
    user.displayName ||
    user.email ||
    "নতুন সদস্য";

  const alreadyWelcomed = Boolean(profileData.welcomeSent);

  if (!alreadyWelcomed) {
    await setDoc(
      userRef,
      {
        uid: user.uid,
        fullName: memberName,
        email: user.email || "",
        photoURL: profileData.photoURL || user.photoURL || "",
        welcomeSent: true,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    await addDoc(collection(db, NOTIFICATIONS_COLLECTION), {
      recipientUid: user.uid,
      senderName: OFFICIAL_SENDER.name,
      type: "welcome",
      title: "🎉 AYNA BOOK-এ আপনাকে আন্তরিক অভিনন্দন!",
      message:
        `প্রিয় ${memberName}, "আমার পৃথিবী, আমার গল্প" — AYNA BOOK পরিবারে আপনাকে স্বাগতম। আপনার মনের কথা, সৃজনশীলতা ও গল্প সবার সাথে ভাগ করে নিন।`,
      isRead: false,
      createdAt: serverTimestamp()
    });
  }
}

async function loadUserProfile(user) {
  if (!user) return;

  try {
    const userRef = doc(db, USERS_COLLECTION, user.uid);
    const snapshot = await getDoc(userRef);

    const profile = snapshot.exists()
      ? snapshot.data()
      : {};

    await ensureWelcomeMessage(user, profile);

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
    if (profileEmail) profileEmail.textContent = user.email || "";

    if (profilePhoto && photo) {
      profilePhoto.src = photo;
    }

  } catch (error) {
    console.error("Profile loading error:", error);
  }
}

function startNotificationsListener(userId) {
  const box = getElement("notificationsList");
  if (!box || !userId) return;

  if (notificationsUnsubscribe) {
    notificationsUnsubscribe();
    notificationsUnsubscribe = null;
  }

  const q = query(
    collection(db, NOTIFICATIONS_COLLECTION),
    orderBy("createdAt", "desc"),
    limit(20)
  );

  notificationsUnsubscribe = onSnapshot(q, snapshot => {
    box.replaceChildren();

    const items = [];
    snapshot.forEach(d => {
      const data = d.data();
      if (data.recipientUid === userId || data.recipientUid === "ALL_MEMBERS") {
        items.push({ id: d.id, ...data });
      }
    });

    if (!items.length) {
      const p = document.createElement("p");
      p.className = "notice";
      p.textContent = "কোনো নতুন বার্তা বা শুভেচ্ছা নেই।";
      box.appendChild(p);
      return;
    }

    items.forEach(item => {
      const card = document.createElement("div");
      card.className = "notification-card";
      card.style.padding = "12px";
      card.style.marginBottom = "10px";
      card.style.border = "1px solid #ffd700";
      card.style.borderRadius = "10px";

      const title = document.createElement("strong");
      title.textContent = safeText(item.title || "AYNA BOOK বার্তা");
      title.style.display = "block";
      title.style.color = "#ffffff";

      const sender = document.createElement("small");
      sender.textContent = "প্রেরক: " + safeText(item.senderName || OFFICIAL_SENDER.name);
      sender.style.display = "block";
      sender.style.color = "#ffd700";

      const msg = document.createElement("p");
      msg.textContent = safeText(item.message);
      msg.style.color = "#ffffff";
      msg.style.marginTop = "6px";

      card.append(sender, title, msg);
      box.appendChild(card);
    });
  });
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
          startNotificationsListener(currentUser.uid);
        } else if (notificationsUnsubscribe) {
          notificationsUnsubscribe();
          notificationsUnsubscribe = null;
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

/* SPECIAL OCCASION AUTO GREETINGS TO ALL MEMBERS */

function getOccasionTemplate(occasionKey, customTitle = "", customMessage = "") {
  const templates = {
    eid: {
      title: "🌙 ঈদ মোবারক! — AYNA BOOK পরিবার",
      message:
        "সব সদস্যকে জানাই পবিত্র ঈদের আন্তরিক শুভেচ্ছা ও অভিনন্দন। আনন্দ, শান্তি ও ভালোবাসায় ভরে উঠুক সবার জীবন।"
    },
    pohela_boishakh: {
      title: "🌸 শুভ নববর্ষ! — AYNA BOOK পরিবার",
      message:
        "নতুন বছরের আগমনে সব সদস্যকে জানাই প্রাণঢালা শুভেচ্ছা ও অভিনন্দন। মুছে যাক পুরনো দিনের সব গ্লানি।"
    },
    language_day: {
      title: "🇧🇩 আন্তর্জাতিক মাতৃভাষা দিবসের শুভেচ্ছা",
      message:
        "বাংলা ভাষার মর্যাদা ও ভালোবাসায় সব সদস্যকে জানাই আন্তরিক শুভেচ্ছা ও শ্রদ্ধা।"
    },
    victory_independence: {
      title: "✨ জাতীয় দিবসের শুভেচ্ছা ও অভিনন্দন",
      message:
        "সব সদস্যকে জানাই বিশেষ দিবসের আন্তরিক শুভেচ্ছা, শান্তি ও সমৃদ্ধির কামনা।"
    },
    birthday: {
      title: "🎂 জন্মদিনের শুভেচ্ছা ও অভিনন্দন!",
      message:
        "AYNA BOOK পরিবারের পক্ষ থেকে জানাই জন্মদিনের আন্তরিক শুভেচ্ছা ও শুভকামনা।"
    },
    custom: {
      title: customTitle.trim() || "🎉 বিশেষ শুভেচ্ছা — AYNA BOOK",
      message:
        customMessage.trim() ||
        "AYNA BOOK পরিবারের সব সদস্যকে জানাই আন্তরিক শুভেচ্ছা ও অভিনন্দন।"
    }
  };

  return templates[occasionKey] || templates.custom;
}

/**
 * বিশেষ দিনে সব সদস্যদের কাছে অটো শুভেচ্ছা ও অভিনন্দন বার্তা পাঠানো
 */
async function sendAutoGreetingToAllMembers({
  occasionKey = "custom",
  customTitle = "",
  customMessage = "",
  alsoPostToFeed = true
}) {
  if (!currentUser) {
    throw new Error("শুভেচ্ছা পাঠাতে প্রথমে লগইন করুন।");
  }

  const template = getOccasionTemplate(
    occasionKey,
    customTitle,
    customMessage
  );

  const usersSnapshot = await getDocs(collection(db, USERS_COLLECTION));
  const members = [];
  usersSnapshot.forEach(docSnap => {
    members.push({ uid: docSnap.id, ...docSnap.data() });
  });

  if (!members.length) {
    throw new Error("কোনো সদস্যের তথ্য পাওয়া যায়নি।");
  }

  // Firestore batch সীমা (সর্বোচ্চ ৫০০ অপারেশন প্রতি ব্যাচ)
  const CHUNK_SIZE = 400;
  for (let i = 0; i < members.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = members.slice(i, i + CHUNK_SIZE);

    chunk.forEach(member => {
      const notifRef = doc(collection(db, NOTIFICATIONS_COLLECTION));
      batch.set(notifRef, {
        recipientUid: member.uid,
        senderName: OFFICIAL_SENDER.name,
        type: "occasion_greeting",
        occasion: occasionKey,
        title: template.title,
        message: template.message,
        isRead: false,
        createdAt: serverTimestamp()
      });
    });

    await batch.commit();
  }

  if (alsoPostToFeed) {
    await addDoc(collection(db, POSTS_COLLECTION), {
      uid: currentUser.uid,
      authorName: OFFICIAL_SENDER.name,
      authorPhoto: "",
      text: `${template.title}\n\n${template.message}`,
      mediaType: "text",
      mediaUrl: "",
      mediaPath: "",
      likesCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp()
    });
  }

  await addDoc(collection(db, GREETINGS_LOG_COLLECTION), {
    sentByUid: currentUser.uid,
    occasion: occasionKey,
    title: template.title,
    recipientsCount: members.length,
    sentAt: serverTimestamp()
  });

  return {
    recipientsCount: members.length,
    title: template.title
  };
}

function setupAutoGreetingsForm() {
  const sendBtn = getElement("sendAutoGreetingBtn");
  if (!sendBtn) return;

  sendBtn.addEventListener("click", async () => {
    const occasionSelect = getElement("occasionSelect");
    const customTitleInput = getElement("greetingTitleInput");
    const customMsgInput = getElement("greetingMessageInput");
    const postToFeedCheckbox = getElement("greetingPostToFeed");
    const statusEl = getElement("greetingStatus");

    const occasionKey = occasionSelect?.value || "eid";
    const customTitle = customTitleInput?.value || "";
    const customMessage = customMsgInput?.value || "";
    const alsoPostToFeed = postToFeedCheckbox ? postToFeedCheckbox.checked : true;

    setButtonLoading(sendBtn, true, "🎉 সব সদস্যকে শুভেচ্ছা পাঠান");
    showMessage(statusEl, "সব সদস্যের কাছে শুভেচ্ছা পাঠানো হচ্ছে...", "info");

    try {
      const result = await sendAutoGreetingToAllMembers({
        occasionKey,
        customTitle,
        customMessage,
        alsoPostToFeed
      });

      showMessage(
        statusEl,
        `সফল! ${result.recipientsCount} জন সদস্যের কাছে "${result.title}" পৌঁছে গেছে।`,
        "success"
      );

      if (customTitleInput) customTitleInput.value = "";
      if (customMsgInput) customMsgInput.value = "";
    } catch (error) {
      console.error("Auto greeting error:", error);
      showMessage(statusEl, getErrorMessage(error), "error");
    } finally {
      setButtonLoading(sendBtn, false, "🎉 সব সদস্যকে শুভেচ্ছা পাঠান");
    }
  });
}

/* MEDIA VALIDATION */

function validateMedia(file, type) {
  if (!file) return "কোনো ফাইল নির্বাচন করা হয়নি।";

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

    return "ফাইলের সর্বোচ্চ আকার " +
      maxMB + " MB হতে পারবে।";
  }

  return "";
}

/* MEDIA PREVIEW */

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

/* UPLOAD PROGRESS */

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

/* UPLOAD MEDIA */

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

/* CREATE POST */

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

/* POST MEDIA ELEMENT */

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

/* POST CARD */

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

  if (post.text) card.appendChild(text);

  const media = createPostMedia(post);
  if (media) card.appendChild(media);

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

  const copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.textContent = "📋 কপি লিংক";

  copyButton.addEventListener("click", () => {
    copyPostLink(postId);
  });

  actions.append(
    likeButton,
    commentButton,
    shareButton,
    copyButton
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

/* LIVE FIRESTORE FEED */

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
        empty.textContent =
          "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন।";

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

/* LIKE / UNLIKE */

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

/* COMMENTS */

async function loadComments(postId, container) {
  if (!container) return;
  container.replaceChildren();

  try {
    const q = query(
      collection(db, POSTS_COLLECTION, postId, "comments"),
      orderBy("createdAt", "desc"),
      limit(25)
    );
    const snap = await getDocs(q);

    if (snap.empty) {
      const empty = document.createElement("p");
      empty.className = "notice";
      empty.textContent = "এখনো কোনো কমেন্ট নেই।";
      container.appendChild(empty);
      return;
    }

    snap.forEach(cDoc => {
      const c = cDoc.data();
      const item = document.createElement("div");
      item.style.padding = "8px";
      item.style.marginTop = "6px";
      item.style.borderLeft = "2px solid #ffd700";

      const who = document.createElement("strong");
      who.textContent = safeText(c.authorName || "AYNA BOOK User");
      who.style.color = "#ffd700";
      who.style.display = "block";

      const body = document.createElement("p");
      body.textContent = safeText(c.text);
      body.style.color = "#ffffff";

      item.append(who, body);
      container.appendChild(item);
    });
  } catch (err) {
    console.error("Load comments error:", err);
  }
}

function showCommentForm(card, postId) {
  const existing = card.querySelector(".comment-form");

  if (existing) {
    existing.remove();
    return;
  }

  const form = document.createElement("div");
  form.className = "comment-form";

  const commentsList = document.createElement("div");
  commentsList.className = "comments-list";
  loadComments(postId, commentsList);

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
    if (!currentUser) {
      status.textContent = "কমেন্ট করতে লগইন করুন।";
      return;
    }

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
      await loadComments(postId, commentsList);

    } catch (error) {
      console.error("Comment error:", error);
      status.textContent = getErrorMessage(error);

    } finally {
      sendButton.disabled = false;
    }
  });

  form.append(input, sendButton, status, commentsList);
  card.appendChild(form);
}

/* SHARE & COPY POST */

function buildPostUrl(postId) {
  return (
    window.location.origin +
    window.location.pathname +
    "?post=" +
    encodeURIComponent(postId)
  );
}

async function copyPostLink(postId) {
  const shareUrl = buildPostUrl(postId);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      alert("পোস্টের লিংক কপি হয়েছে।");
    } else {
      window.prompt("পোস্ট লিংক কপি করুন:", shareUrl);
    }
  } catch (error) {
    console.error("Copy error:", error);
  }
}

async function sharePost(postId, post) {
  const shareUrl = buildPostUrl(postId);

  const shareData = {
    title: "AYNA BOOK",
    text: safeText(post.text).slice(0, 200),
    url: shareUrl
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else {
      await copyPostLink(postId);
    }
  } catch (error) {
    if (error?.name !== "AbortError") {
      console.error("Share error:", error);
    }
  }
}

/* DELETE OWN POST */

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

    if (
      post.mediaPath &&
      typeof Upload.deleteOwnMedia === "function"
    ) {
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

/* POST DEEP LINK */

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

/* CLEANUP */

window.addEventListener("beforeunload", () => {
  if (feedUnsubscribe) feedUnsubscribe();
  if (notificationsUnsubscribe) notificationsUnsubscribe();
  if (authUnsubscribe) authUnsubscribe();
});

/* APP INITIALIZATION */

async function initializeAynaBook() {
  setupNavigation();
  setupMediaPreview();
  setupPostForm();
  setupAutoGreetingsForm();

  await startAuthentication();

  checkPostLink();

  console.log("AYNA BOOK App initialized.");
}

initializeAynaBook().catch(error => {
  console.error("AYNA BOOK initialization error:", error);
});