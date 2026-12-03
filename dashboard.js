
// =====================================================
// AYNA BOOK — DASHBOARD.JS
// Authentication, Posts, Media, Profile, Feed & Features
// =====================================================

import { auth, db, storage } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  push,
  set,
  onValue,
  update,
  remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// -----------------------------------------------------
// HTML ELEMENTS
// -----------------------------------------------------

const $ = (id) => document.getElementById(id);

const logoutBtn = $("logoutBtn");
const postForm = $("postForm");
const postText = $("postText");
const mediaFile = $("mediaFile");
const videoFile = $("videoFile");
const audioFile = $("audioFile");
const publishBtn = $("publishBtn");
const cancelPostBtn = $("cancelPostBtn");
const feed = $("feed");
const statusBox = $("status");
const uploadProgress = $("uploadProgress");

let currentUser = null;
let editingPostId = null;
let editingPostData = null;
let unsubscribeFeed = null;

// -----------------------------------------------------
// MESSAGE
// -----------------------------------------------------

function showStatus(message, type = "info") {
  if (!statusBox) return;

  statusBox.textContent = message;

  if (type === "success") {
    statusBox.style.color = "#7CFFB2";
  } else if (type === "error") {
    statusBox.style.color = "#ff8585";
  } else {
    statusBox.style.color = "#fff0a6";
  }
}

function showNewsStatus(message) {
  const element = $("newsStatus");
  if (element) element.textContent = message;
}

function showElementMessage(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

// -----------------------------------------------------
// AUTHENTICATION
// -----------------------------------------------------

onAuthStateChanged(auth, (user) => {
  if (!user) {
    if (unsubscribeFeed) {
      unsubscribeFeed();
      unsubscribeFeed = null;
    }

    currentUser = null;
    window.location.replace("./index.html");
    return;
  }

  currentUser = user;

  showUserProfile(user);
  loadPosts();
  generateProfileQR(user);
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    const confirmed = confirm("আপনি কি লগআউট করতে চান?");
    if (!confirmed) return;

    try {
      await signOut(auth);
      window.location.replace("./index.html");
    } catch (error) {
      console.error("Logout error:", error);
      alert("লগআউট করা যায়নি। আবার চেষ্টা করুন।");
    }
  });
}

// -----------------------------------------------------
// PROFILE INFORMATION
// -----------------------------------------------------

function showUserProfile(user) {
  const name = user.displayName || "AYNA BOOK User";
  const email = user.email || "";

  if ($("profileName")) $("profileName").textContent = name;
  if ($("profileEmail")) $("profileEmail").textContent = email;

  if ($("myName")) $("myName").textContent = name;
  if ($("myEmail")) $("myEmail").textContent = email;

  if ($("qrDisplayName")) {
    $("qrDisplayName").textContent = name;
  }

  setAvatar("sideAvatar", "sideAvatarPlaceholder", user.photoURL);
  setAvatar("myAvatar", "myAvatarPlaceholder", user.photoURL);
  setAvatar("publicAvatar", "publicAvatarPlaceholder", user.photoURL);

  if ($("publicName")) {
    $("publicName").textContent = name;
  }

  // ব্যক্তিগত ইমেইলকে Public Bio হিসেবে দেখানো হচ্ছে না।
  if ($("publicBio")) {
    $("publicBio").textContent = "";
  }

  const profileUrl = getProfileUrl(user.uid);

  if ($("profileShareUrl")) {
    $("profileShareUrl").textContent = profileUrl;
  }
}

function setAvatar(imageId, placeholderId, url) {
  const image = $(imageId);
  const placeholder = $(placeholderId);

  if (!image || !placeholder) return;

  if (url) {
    image.src = url;
    image.classList.remove("hidden");
    placeholder.classList.add("hidden");
  } else {
    image.removeAttribute("src");
    image.classList.add("hidden");
    placeholder.classList.remove("hidden");
  }
}

function getProfileUrl(uid) {
  const url = new URL("./profile.html", window.location.href);
  url.searchParams.set("uid", uid);
  return url.href;
}

// -----------------------------------------------------
// PROFILE QR CODE
// -----------------------------------------------------

function generateProfileQR(user) {
  const qrContainer = $("qrCode");
  if (!qrContainer) return;

  qrContainer.replaceChildren();

  if (typeof window.QRCode === "undefined") {
    qrContainer.textContent = "QR Code library লোড হয়নি।";
    return;
  }

  const profileUrl = getProfileUrl(user.uid);

  try {
    new window.QRCode(qrContainer, {
      text: profileUrl,
      width: 160,
      height: 160,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.H
    });
  } catch (error) {
    console.error("QR Code error:", error);
    qrContainer.textContent = "QR Code তৈরি করা যায়নি।";
  }
}

// -----------------------------------------------------
// PROFILE SHARE
// -----------------------------------------------------

if ($("copyProfileBtn")) {
  $("copyProfileBtn").addEventListener("click", async () => {
    if (!currentUser) return;

    const url = getProfileUrl(currentUser.uid);

    try {
      await navigator.clipboard.writeText(url);
      showElementMessage("shareStatus", "প্রোফাইল লিংক কপি হয়েছে।");
    } catch (error) {
      console.error(error);
      showElementMessage(
        "shareStatus",
        "লিংক কপি করা যায়নি। ব্রাউজারের অনুমতি পরীক্ষা করুন।"
      );
    }
  });
}

async function shareProfile() {
  if (!currentUser) return;

  const url = getProfileUrl(currentUser.uid);

  if (navigator.share) {
    try {
      await navigator.share({
        title: "AYNA BOOK Profile",
        text: "আমার AYNA BOOK প্রোফাইল দেখুন।",
        url
      });
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error(error);
      }
    }
  } else {
    try {
      await navigator.clipboard.writeText(url);
      alert("প্রোফাইল লিংক কপি হয়েছে।");
    } catch (error) {
      alert("শেয়ার করা যায়নি।");
    }
  }
}

if ($("shareProfileBtn")) {
  $("shareProfileBtn").addEventListener("click", shareProfile);
}

if ($("publicShareBtn")) {
  $("publicShareBtn").addEventListener("click", shareProfile);
}

if ($("viewPublicProfile")) {
  $("viewPublicProfile").addEventListener("click", () => {
    if (!currentUser) return;
    window.location.href = getProfileUrl(currentUser.uid);
  });
}

// -----------------------------------------------------
// PROFILE PHOTO UPLOAD
// -----------------------------------------------------

if ($("profilePhotoInput")) {
  $("profilePhotoInput").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];

    if (!file || !currentUser) return;

    const status = $("profilePhotoStatus");

    if (!file.type.startsWith("image/")) {
      if (status) status.textContent = "শুধু ছবির ফাইল নির্বাচন করুন।";
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      if (status) status.textContent = "ছবির সাইজ ৫ MB-এর কম হতে হবে।";
      event.target.value = "";
      return;
    }

    if (status) status.textContent = "ছবি আপলোড হচ্ছে...";

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path =
        `profilePhotos/${currentUser.uid}/${Date.now()}_${safeName}`;

      const fileRef = storageRef(storage, path);
      const snapshot = await uploadBytesResumable(fileRef, file);
      const photoURL = await getDownloadURL(snapshot.ref);

      await updateProfile(currentUser, { photoURL });

      showUserProfile(currentUser);

      if (status) {
        status.textContent = "প্রোফাইল ছবি সফলভাবে পরিবর্তন হয়েছে।";
      }

    } catch (error) {
      console.error("Profile photo error:", error);

      if (status) {
        status.textContent =
          "ছবি আপলোড হয়নি। Firebase Storage Rules পরীক্ষা করুন।";
      }

    } finally {
      event.target.value = "";
    }
  });
}

// -----------------------------------------------------
// MEDIA FILE SELECTION
// -----------------------------------------------------

function getSelectedMedia() {
  const files = [
    mediaFile?.files?.[0],
    videoFile?.files?.[0],
    audioFile?.files?.[0]
  ].filter(Boolean);

  if (files.length > 1) {
    throw new Error("একবারে একটি মিডিয়া ফাইল নির্বাচন করুন।");
  }

  return files[0] || null;
}

function clearMediaInputs() {
  if (mediaFile) mediaFile.value = "";
  if (videoFile) videoFile.value = "";
  if (audioFile) audioFile.value = "";

  if ($("fileName")) {
    $("fileName").textContent = "";
  }
}

[mediaFile, videoFile, audioFile].forEach((input) => {
  if (!input) return;

  input.addEventListener("change", () => {
    const file = input.files?.[0];

    if ($("fileName")) {
      $("fileName").textContent = file
        ? `নির্বাচিত ফাইল: ${file.name}`
        : "";
    }

    [mediaFile, videoFile, audioFile].forEach((otherInput) => {
      if (otherInput && otherInput !== input) {
        otherInput.value = "";
      }
    });
  });
});

// -----------------------------------------------------
// MEDIA VALIDATION
// -----------------------------------------------------

function validateMediaFile(file) {
  if (!file) return true;

  if (file.size > 100 * 1024 * 1024) {
    throw new Error("ফাইলের সাইজ ১০০ MB-এর বেশি হতে পারবে না।");
  }

  const allowed =
    file.type.startsWith("image/") ||
    file.type.startsWith("video/") ||
    file.type.startsWith("audio/");

  if (!allowed) {
    throw new Error("শুধু ছবি, ভিডিও অথবা অডিও ফাইল নির্বাচন করুন।");
  }

  return true;
}

// -----------------------------------------------------
// UPLOAD MEDIA TO FIREBASE STORAGE
// -----------------------------------------------------

function uploadMedia(file, userId) {
  return new Promise((resolve, reject) => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `posts/${userId}/${Date.now()}_${safeName}`;

    const fileRef = storageRef(storage, path);
    const task = uploadBytesResumable(fileRef, file);

    task.on(
      "state_changed",

      (snapshot) => {
        const percent = snapshot.totalBytes
          ? Math.round(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100
            )
          : 0;

        if (uploadProgress) {
          uploadProgress.textContent = `মিডিয়া আপলোড হচ্ছে: ${percent}%`;
        }
      },

      (error) => reject(error),

      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);

          resolve({
            mediaUrl: url,
            mediaPath: path,
            mediaType: file.type
          });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

// -----------------------------------------------------
// STORAGE CLEANUP
// -----------------------------------------------------

async function deleteStoredMedia(path) {
  if (!path) return;

  try {
    await deleteObject(storageRef(storage, path));
  } catch (error) {
    // File may already be missing. Do not fail the post operation.
    console.warn("Storage cleanup warning:", error);
  }
}

// -----------------------------------------------------
// CREATE OR UPDATE POST
// -----------------------------------------------------

if (postForm) {
  postForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser) {
      showStatus("প্রথমে লগইন করুন।", "error");
      return;
    }

    const text = postText?.value.trim() || "";

    let file;

    try {
      file = getSelectedMedia();
      validateMediaFile(file);
    } catch (error) {
      showStatus(error.message, "error");
      return;
    }

    if (!text && !file && !editingPostId) {
      showStatus(
        "পোস্টে কিছু লিখুন অথবা মিডিয়া নির্বাচন করুন।",
        "error"
      );
      return;
    }

    if (!text && !file && editingPostId) {
      showStatus(
        "পোস্ট খালি রাখা যাবে না। লেখা অথবা মিডিয়া রাখুন।",
        "error"
      );
      return;
    }

    if (publishBtn) {
      publishBtn.disabled = true;
      publishBtn.textContent = "প্রকাশ হচ্ছে...";
    }

    showStatus("পোস্ট তৈরি করা হচ্ছে...");

    let uploadedMedia = null;

    try {
      if (file) {
        uploadedMedia = await uploadMedia(file, currentUser.uid);
      }

      const postData = {
        userId: currentUser.uid,
        displayName: currentUser.displayName || "AYNA BOOK User",
        text,
        updatedAt: Date.now()
      };

      // Public post-এ userEmail সংরক্ষণ করা হচ্ছে না।
      // এতে ব্যবহারকারীর ইমেইল অপ্রয়োজনীয়ভাবে প্রকাশ পাবে না।

      if (editingPostId && editingPostData) {
        const oldMediaPath = editingPostData.mediaPath || "";

        const updatedData = {
          ...editingPostData,
          ...postData
        };

        // নতুন মিডিয়া থাকলে আগের মিডিয়ার তথ্য বদলানো হবে।
        if (uploadedMedia) {
          updatedData.mediaUrl = uploadedMedia.mediaUrl;
          updatedData.mediaPath = uploadedMedia.mediaPath;
          updatedData.mediaType = uploadedMedia.mediaType;
        }

        // আগের পোস্টের createdAt অপরিবর্তিত থাকবে।
        updatedData.createdAt = editingPostData.createdAt || Date.now();

        await update(
          ref(db, `posts/${editingPostId}`),
          updatedData
        );

        // Database update সফল হওয়ার পর পুরোনো মিডিয়া মুছুন।
        if (
          uploadedMedia &&
          oldMediaPath &&
          oldMediaPath !== uploadedMedia.mediaPath
        ) {
          await deleteStoredMedia(oldMediaPath);
        }

        showStatus("পোস্ট সম্পাদনা সফল হয়েছে।", "success");

      } else {
        postData.createdAt = Date.now();

        if (uploadedMedia) {
          postData.mediaUrl = uploadedMedia.mediaUrl;
          postData.mediaPath = uploadedMedia.mediaPath;
          postData.mediaType = uploadedMedia.mediaType;
        }

        const newPostRef = push(ref(db, "posts"));

        await set(newPostRef, postData);

        showStatus("আপনার পোস্ট প্রকাশ হয়েছে।", "success");
      }

      resetPostForm();

    } catch (error) {
      console.error("Post error:", error);

      // Database-এ পোস্ট সেভ না হলে নতুন আপলোড করা মিডিয়া পরিষ্কার করুন।
      if (uploadedMedia?.mediaPath) {
        await deleteStoredMedia(uploadedMedia.mediaPath);
      }

      showStatus(
        "পোস্ট প্রকাশ হয়নি। ইন্টারনেট, Database Rules ও Storage Rules পরীক্ষা করুন।",
        "error"
      );

    } finally {
      if (publishBtn) {
        publishBtn.disabled = false;
        publishBtn.textContent = "Publish Post";
      }

      if (uploadProgress) {
        uploadProgress.textContent = "";
      }
    }
  });
}

// -----------------------------------------------------
// RESET POST FORM
// -----------------------------------------------------

function resetPostForm() {
  if (postForm) postForm.reset();

  clearMediaInputs();

  editingPostId = null;
  editingPostData = null;

  if (publishBtn) {
    publishBtn.textContent = "Publish Post";
  }

  // Cancel বাটন সাধারণত শুধু Edit mode-এ দেখানো হবে।
  if (cancelPostBtn) {
    cancelPostBtn.classList.add("hidden");
  }
}

if (cancelPostBtn) {
  cancelPostBtn.addEventListener("click", () => {
    resetPostForm();
    showStatus("পোস্ট লেখা বাতিল হয়েছে।");
  });
}

// -----------------------------------------------------
// TEXT CASE BUTTONS
// -----------------------------------------------------

function changePostText(transform) {
  if (!postText) return;

  const start = postText.selectionStart;
  const end = postText.selectionEnd;

  const selected = postText.value.substring(start, end);

  if (!selected) {
    showStatus("প্রথমে লেখার অংশ নির্বাচন করুন।");
    return;
  }

  const changed = transform(selected);

  postText.setRangeText(changed, start, end, "select");
  postText.focus();
}

if ($("upperBtn")) {
  $("upperBtn").addEventListener("click", () => {
    changePostText((text) => text.toUpperCase());
  });
}

if ($("lowerBtn")) {
  $("lowerBtn").addEventListener("click", () => {
    changePostText((text) => text.toLowerCase());
  });
}

if ($("titleBtn")) {
  $("titleBtn").addEventListener("click", () => {
    changePostText((text) =>
      text.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase())
    );
  });
}

if ($("sentenceBtn")) {
  $("sentenceBtn").addEventListener("click", () => {
    changePostText((text) =>
      text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()
    );
  });
}

// -----------------------------------------------------
// LOAD GLOBAL FEED
// -----------------------------------------------------

function loadPosts() {
  if (unsubscribeFeed) {
    unsubscribeFeed();
    unsubscribeFeed = null;
  }

  const postsRef = ref(db, "posts");

  unsubscribeFeed = onValue(
    postsRef,

    (snapshot) => {
      if (!feed) return;

      feed.replaceChildren();

      if (!snapshot.exists()) {
        const empty = document.createElement("p");
        empty.textContent =
          "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!";
        feed.appendChild(empty);
        return;
      }

      const posts = [];

      snapshot.forEach((child) => {
        posts.push({
          id: child.key,
          ...child.val()
        });
      });

      posts.sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );

      posts.forEach((post) => {
        feed.appendChild(createPostElement(post));
      });
    },

    (error) => {
      console.error("Feed error:", error);

      if (feed) {
        feed.textContent =
          "পোস্ট লোড হয়নি। Firebase Database Rules পরীক্ষা করুন।";
      }
    }
  );
}

// -----------------------------------------------------
// CREATE POST ELEMENT SAFELY
// -----------------------------------------------------

function createPostElement(post) {
  const article = document.createElement("article");
  article.className = "feed-post";

  const author = document.createElement("h3");
  author.textContent = post.displayName || "AYNA BOOK User";
  article.appendChild(author);

  const date = document.createElement("small");

  date.textContent = post.createdAt
    ? new Date(post.createdAt).toLocaleString()
    : "";

  article.appendChild(date);

  const text = document.createElement("p");
  text.textContent = post.text || "";
  article.appendChild(text);

  if (post.mediaUrl) {
    let mediaElement;

    if (post.mediaType?.startsWith("image/")) {
      mediaElement = document.createElement("img");
      mediaElement.alt = "Post image";
      mediaElement.loading = "lazy";

    } else if (post.mediaType?.startsWith("video/")) {
      mediaElement = document.createElement("video");
      mediaElement.controls = true;
      mediaElement.preload = "metadata";
      mediaElement.playsInline = true;

    } else if (post.mediaType?.startsWith("audio/")) {
      mediaElement = document.createElement("audio");
      mediaElement.controls = true;
      mediaElement.preload = "metadata";

    } else {
      mediaElement = document.createElement("a");
      mediaElement.textContent = "মিডিয়া ফাইল দেখুন";
      mediaElement.href = post.mediaUrl;
      mediaElement.target = "_blank";
      mediaElement.rel = "noopener noreferrer";
    }

    if (mediaElement.tagName !== "A") {
      mediaElement.src = post.mediaUrl;
    }

    article.appendChild(mediaElement);
  }

  if (currentUser && post.userId === currentUser.uid) {
    const actions = document.createElement("div");
    actions.className = "composer-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "✏️ Edit";

    editButton.addEventListener("click", () => {
      editPost(post);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "🗑️ Delete";

    deleteButton.addEventListener("click", () => {
      deletePost(post);
    });

    actions.append(editButton, deleteButton);
    article.appendChild(actions);
  }

  return article;
}

// -----------------------------------------------------
// EDIT POST
// -----------------------------------------------------

function editPost(post) {
  if (!currentUser || post.userId !== currentUser.uid) return;

  if (!postForm) {
    showStatus("পোস্ট লেখার ফর্ম পাওয়া যায়নি।", "error");
    return;
  }

  editingPostId = post.id;
  editingPostData = post;

  if (postText) {
    postText.value = post.text || "";
    postText.focus();
  }

  clearMediaInputs();

  if (publishBtn) {
    publishBtn.textContent = "Update Post";
  }

  if (cancelPostBtn) {
    cancelPostBtn.classList.remove("hidden");
  }

  showStatus(
    "পোস্ট সম্পাদনা করুন। নতুন মিডিয়া দিলে সেটি আগের মিডিয়ার পরিবর্তে যুক্ত হবে।"
  );

  window.scrollTo({
    top: postForm.getBoundingClientRect().top + window.scrollY - 100,
    behavior: "smooth"
  });
}

// -----------------------------------------------------
// DELETE POST
// -----------------------------------------------------

async function deletePost(post) {
  if (!currentUser || post.userId !== currentUser.uid) return;

  const confirmed = confirm("আপনি কি এই পোস্টটি মুছে ফেলতে চান?");
  if (!confirmed) return;

  try {
    await remove(ref(db, `posts/${post.id}`));

    if (post.mediaPath) {
      await deleteStoredMedia(post.mediaPath);
    }

    showStatus("পোস্ট মুছে ফেলা হয়েছে।", "success");

  } catch (error) {
    console.error("Delete post error:", error);
    showStatus("পোস্ট মুছে ফেলা যায়নি।", "error");
  }
}

// -----------------------------------------------------
// AI WRITING
// Requires backend endpoint: /api/ai-writing
// -----------------------------------------------------

if ($("aiWriteBtn")) {
  $("aiWriteBtn").addEventListener("click", async () => {
    const text = postText?.value.trim();

    if (!text) {
      showElementMessage(
        "aiStatus",
        "AI Writing-এর জন্য আগে কিছু লিখুন।"
      );
      return;
    }

    $("aiWriteBtn").disabled = true;
    showElementMessage("aiStatus", "AI উত্তর তৈরি করছে...");

    try {
      const response = await fetch("/api/ai-writing", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ text })
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`);
      }

      const data = await response.json();

      if (!data.text) {
        throw new Error("AI থেকে কোনো লেখা পাওয়া যায়নি।");
      }

      if (postText) postText.value = data.text;

      showElementMessage("aiStatus", "AI লেখা তৈরি হয়েছে।");

    } catch (error) {
      console.error("AI writing error:", error);

      showElementMessage(
        "aiStatus",
        "AI সার্ভার এখনো সংযুক্ত নেই অথবা কাজ করছে না।"
      );

    } finally {
      $("aiWriteBtn").disabled = false;
    }
  });
}

// -----------------------------------------------------
// NEWS
// Requires backend endpoint: /api/news
// -----------------------------------------------------

async function loadNews() {
  const country = $("newsCountry")?.value || "world";
  const language = $("newsLanguage")?.value || "bn";
  const category = $("newsCategory")?.value || "all";

  const newsList = $("newsList");

  if (!newsList) return;

  showNewsStatus("সংবাদ লোড হচ্ছে...");
  newsList.replaceChildren();

  try {
    const params = new URLSearchParams({
      country,
      language,
      category
    });

    const response = await fetch(`/api/news?${params}`);

    if (!response.ok) {
      throw new Error("News server unavailable");
    }

    const data = await response.json();

    const articles = Array.isArray(data.articles)
      ? data.articles
      : [];

    if (!articles.length) {
      showNewsStatus("এই মুহূর্তে কোনো সংবাদ পাওয়া যায়নি।");
      return;
    }

    articles.forEach((item) => {
      const card = document.createElement("article");
      card.className = "feed-post";

      const heading = document.createElement("h3");
      heading.textContent = item.title || "সংবাদের শিরোনাম";
      card.appendChild(heading);

      const description = document.createElement("p");
      description.textContent = item.description || "";
      card.appendChild(description);

      if (item.url) {
        try {
          const url = new URL(item.url);

          if (
            url.protocol === "https:" ||
            url.protocol === "http:"
          ) {
            const link = document.createElement("a");

            link.href = url.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "সম্পূর্ণ সংবাদ পড়ুন";
            link.style.color = "#fff0a6";

            card.appendChild(link);
          }
        } catch {
          // Ignore invalid URLs.
        }
      }

      newsList.appendChild(card);
    });

    showNewsStatus("সংবাদ আপডেট হয়েছে।");

  } catch (error) {
    console.error("News error:", error);

    showNewsStatus(
      "সংবাদ সার্ভার সংযুক্ত নেই। /api/news ব্যাকএন্ড প্রয়োজন।"
    );
  }
}

if ($("refreshNewsBtn")) {
  $("refreshNewsBtn").addEventListener("click", loadNews);
}

["newsCountry", "newsLanguage", "newsCategory"].forEach((id) => {
  if ($(id)) {
    $(id).addEventListener("change", loadNews);
  }
});

// -----------------------------------------------------
// TRANSLATION
// Requires backend endpoint: /api/translate
// -----------------------------------------------------

if ($("translateBtn")) {
  $("translateBtn").addEventListener("click", async () => {
    const text = $("translateText")?.value.trim();
    const targetLanguage = $("targetLanguage")?.value;

    if (!text) {
      showElementMessage(
        "translationResult",
        "অনুবাদ করার জন্য লেখা লিখুন।"
      );
      return;
    }

    $("translateBtn").disabled = true;

    showElementMessage("translationResult", "অনুবাদ হচ্ছে...");

    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text,
          targetLanguage
        })
      });

      if (!response.ok) {
        throw new Error("Translation server unavailable");
      }

      const data = await response.json();

      showElementMessage(
        "translationResult",
        data.translation || "অনুবাদ পাওয়া যায়নি।"
      );

    } catch (error) {
      console.error("Translation error:", error);

      showElementMessage(
        "translationResult",
        "অনুবাদ সার্ভার এখনো সংযুক্ত করা হয়নি।"
      );

    } finally {
      $("translateBtn").disabled = false;
    }
  });
}

// -----------------------------------------------------
// LOCATION
// -----------------------------------------------------

if ($("locationBtn")) {
  $("locationBtn").addEventListener("click", () => {
    if (!navigator.geolocation) {
      showElementMessage(
        "locationStatus",
        "আপনার ব্রাউজারে Location সুবিধা নেই।"
      );
      return;
    }

    showElementMessage(
      "locationStatus",
      "আপনার অনুমতির অপেক্ষায়..."
    );

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        const status = $("locationStatus");
        if (!status) return;

        status.textContent =
          `Latitude: ${latitude.toFixed(5)}, Longitude: ${longitude.toFixed(5)}`;

        const mapUrl =
          `https://www.google.com/maps?q=${latitude},${longitude}`;

        const link = document.createElement("a");

        link.href = mapUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "আমার অবস্থান মানচিত্রে দেখুন";
        link.style.display = "block";
        link.style.color = "#fff0a6";

        status.appendChild(link);
      },

      (error) => {
        console.error("Location error:", error);

        showElementMessage(
          "locationStatus",
          "লোকেশন পাওয়া যায়নি। ব্রাউজারের Location Permission চালু করুন।"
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

if ($("satelliteBtn")) {
  $("satelliteBtn").addEventListener("click", () => {
    window.open(
      "https://www.google.com/maps",
      "_blank",
      "noopener,noreferrer"
    );
  });
}

// -----------------------------------------------------
// FEATURE NAVIGATION
// -----------------------------------------------------

function showSection(sectionName) {
  const sections = document.querySelectorAll(
    ".main-content > section"
  );

  sections.forEach((section) => {
    section.classList.add("hidden");
  });

  const target = $(`${sectionName}Section`);

  if (target) {
    target.classList.remove("hidden");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  } else {
    $("homeSection")?.classList.remove("hidden");
  }
}

document.querySelectorAll("[data-section]").forEach((button) => {
  button.addEventListener("click", () => {
    showSection(button.dataset.section);
  });
});

// -----------------------------------------------------
// SEARCH
// -----------------------------------------------------

if ($("searchInput")) {
  $("searchInput").addEventListener("input", () => {
    const query = $("searchInput").value.trim().toLowerCase();

    document.querySelectorAll("#feed .feed-post").forEach((post) => {
      const content = post.textContent.toLowerCase();

      post.style.display = content.includes(query) ? "" : "none";
    });
  });
}

// -----------------------------------------------------
// INITIAL MESSAGE
// -----------------------------------------------------

resetPostForm();

console.log("AYNA BOOK Dashboard JavaScript loaded.");
