
import {
  auth,
  firestore,
  storage,
  authPersistenceReady
} from "./firebase-init.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

// =====================================
// AYNA BOOK POST SYSTEM
// =====================================

const postForm = document.getElementById("postForm");
const postText = document.getElementById("postText");

const imageInput = document.getElementById("postImage");
const audioInput = document.getElementById("postAudio");
const videoInput = document.getElementById("postVideo");

const publishBtn = document.getElementById("publishBtn");
const uploadProgress = document.getElementById("uploadProgress");
const uploadStatus = document.getElementById("uploadStatus");
const feed = document.getElementById("feed");

let currentUser = null;
let stopFeedListener = null;
let isPublishing = false;

const MAX_SIZE = {
  image: 10 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
  video: 100 * 1024 * 1024
};

const ALLOWED_TYPES = {
  image: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  audio: ["audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg", "audio/webm"],
  video: ["video/mp4", "video/webm", "video/quicktime"]
};

// =====================================
// HELPERS
// =====================================

function setStatus(message, isError = false) {
  if (!uploadStatus) return;

  uploadStatus.textContent = message;
  uploadStatus.style.color = isError ? "#ff7777" : "#fff2a6";
}

function setProgress(value) {
  if (!uploadProgress) return;

  uploadProgress.value = Math.max(
    0,
    Math.min(100, value)
  );
}

function safeFileName(name) {
  return name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(-100);
}

function formatDate(timestamp) {
  if (!timestamp?.toDate) {
    return "এইমাত্র";
  }

  return timestamp.toDate().toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function createElement(tag, text = "", className = "") {
  const element = document.createElement(tag);

  element.textContent = text;

  if (className) {
    element.className = className;
  }

  return element;
}

// =====================================
// SELECTED FILES
// =====================================

function getSelectedFiles() {
  return [
    {
      file: imageInput?.files?.[0],
      type: "image"
    },
    {
      file: audioInput?.files?.[0],
      type: "audio"
    },
    {
      file: videoInput?.files?.[0],
      type: "video"
    }
  ].filter((item) => item.file);
}

function validateFiles(files) {
  for (const item of files) {
    const { file, type } = item;

    if (!ALLOWED_TYPES[type].includes(file.type)) {
      throw new Error(
        `অনুমোদিত ${type} ফাইল নির্বাচন করুন।`
      );
    }

    if (file.size > MAX_SIZE[type]) {
      const sizeMB = MAX_SIZE[type] / (1024 * 1024);

      throw new Error(
        `${type} ফাইলের সর্বোচ্চ সাইজ ${sizeMB} MB।`
      );
    }
  }
}

// =====================================
// UPLOAD ONE FILE
// =====================================

function uploadOneFile(file, type, progressCallback) {
  return new Promise((resolve, reject) => {
    const uid = currentUser.uid;

    const fileName =
      `${Date.now()}_${safeFileName(file.name)}`;

    const folder = {
      image: "postImages",
      audio: "postAudios",
      video: "postVideos"
    }[type];

    const filePath = `${folder}/${uid}/${fileName}`;

    const fileRef = ref(storage, filePath);

    const uploadTask = uploadBytesResumable(
      fileRef,
      file,
      {
        contentType: file.type
      }
    );

    uploadTask.on(
      "state_changed",

      (snapshot) => {
        const percent =
          snapshot.bytesTransferred /
          snapshot.totalBytes * 100;

        progressCallback(percent);
      },

      (error) => {
        reject(error);
      },

      async () => {
        try {
          const downloadURL = await getDownloadURL(
            uploadTask.snapshot.ref
          );

          resolve({
            type,
            url: downloadURL,
            path: filePath,
            name: file.name,
            size: file.size,
            contentType: file.type
          });

        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

// =====================================
// UPLOAD ALL SELECTED MEDIA
// =====================================

async function uploadMedia(files) {
  const uploadedMedia = [];

  try {
    for (let i = 0; i < files.length; i++) {
      const item = files[i];

      setStatus(
        `${item.type} আপলোড হচ্ছে (${i + 1}/${files.length})...`
      );

      const media = await uploadOneFile(
        item.file,
        item.type,
        (percent) => {
          const overallProgress =
            ((i + percent / 100) / files.length) * 100;

          setProgress(overallProgress);
        }
      );

      uploadedMedia.push(media);
    }

    return uploadedMedia;

  } catch (error) {
    // Remove files already uploaded if a later upload fails
    await Promise.allSettled(
      uploadedMedia.map((media) =>
        deleteObject(ref(storage, media.path))
      )
    );

    throw error;
  }
}

// =====================================
// PUBLISH POST
// =====================================

async function publishPost(event) {
  event.preventDefault();

  if (isPublishing) return;

  if (!currentUser) {
    setStatus("পোস্ট প্রকাশ করতে আগে Login করুন।", true);
    return;
  }

  if (!currentUser.emailVerified) {
    setStatus(
      "পোস্ট প্রকাশের আগে আপনার ইমেইল Verify করুন।",
      true
    );
    return;
  }

  const text = postText?.value.trim() || "";
  const files = getSelectedFiles();

  if (!text && files.length === 0) {
    setStatus(
      "লেখা অথবা ছবি, অডিও বা ভিডিও নির্বাচন করুন।",
      true
    );
    return;
  }

  try {
    validateFiles(files);

    isPublishing = true;

    if (publishBtn) {
      publishBtn.disabled = true;
      publishBtn.textContent = "পোস্ট প্রকাশ হচ্ছে...";
    }

    setProgress(0);

    let uploadedMedia = [];

    if (files.length > 0) {
      uploadedMedia = await uploadMedia(files);
    }

    setStatus("পোস্ট Firestore-এ সংরক্ষণ হচ্ছে...");

    const postData = {
      userId: currentUser.uid,
      displayName:
        currentUser.displayName || "AYNA BOOK User",
      email: currentUser.email || "",
      text,
      media: uploadedMedia,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await addDoc(
      collection(firestore, "posts"),
      postData
    );

    // Reset form
    postForm?.reset();

    if (document.getElementById("mediaPreview")) {
      document.getElementById("mediaPreview").replaceChildren();
    }

    setProgress(100);
    setStatus("🎉 আপনার পোস্ট সফলভাবে প্রকাশিত হয়েছে!");

  } catch (error) {
    console.error("Post publish error:", error);

    const messages = {
      "storage/unauthorized":
        "Storage Rules অনুমতি দিচ্ছে না।",
      "storage/canceled":
        "আপলোড বাতিল করা হয়েছে।",
      "permission-denied":
        "Firestore Rules অনুমতি দিচ্ছে না।",
      "unavailable":
        "ইন্টারনেট বা Firebase সার্ভিসে সমস্যা হয়েছে।"
    };

    setStatus(
      messages[error.code] ||
      error.message ||
      "পোস্ট প্রকাশ করা যায়নি।",
      true
    );

  } finally {
    isPublishing = false;

    if (publishBtn) {
      publishBtn.disabled = false;
      publishBtn.textContent = "🚀 পোস্ট প্রকাশ করুন";
    }
  }
}

// =====================================
// RENDER POST
// =====================================

function renderPost(postData, postId) {
  const card = document.createElement("article");

  card.className = "post-card";

  // Required by post-actions.js and post-details.js
  card.dataset.postId = postId;

  const author = createElement(
    "h3",
    postData.displayName || "AYNA BOOK User"
  );

  const date = createElement(
    "small",
    formatDate(postData.createdAt)
  );

  const content = createElement(
    "p",
    postData.text || ""
  );

  card.append(author, date);

  if (postData.text) {
    card.appendChild(content);
  }

  if (Array.isArray(postData.media)) {
    postData.media.forEach((media) => {
      if (!media.url) return;

      let element;

      if (media.type === "image") {
        element = document.createElement("img");
        element.alt = "AYNA BOOK post image";

      } else if (media.type === "video") {
        element = document.createElement("video");
        element.controls = true;
        element.playsInline = true;

      } else if (media.type === "audio") {
        element = document.createElement("audio");
        element.controls = true;
      }

      if (!element) return;

      element.src = media.url;
      element.style.width = "100%";
      element.style.maxHeight = "450px";

      card.appendChild(element);
    });
  }

  // Post action buttons are added by post-actions.js
  return card;
}

// =====================================
// REAL-TIME FEED
// =====================================

function startFeedListener() {
  if (!feed || !currentUser) return;

  if (stopFeedListener) {
    stopFeedListener();
    stopFeedListener = null;
  }

  feed.textContent = "পোস্ট লোড হচ্ছে...";

  const postsQuery = query(
    collection(firestore, "posts"),
    orderBy("createdAt", "desc"),
    limit(30)
  );

  stopFeedListener = onSnapshot(
    postsQuery,

    (snapshot) => {
      feed.replaceChildren();

      if (snapshot.empty) {
        feed.appendChild(
          createElement(
            "p",
            "এখনো কোনো পোস্ট প্রকাশিত হয়নি।"
          )
        );
        return;
      }

      snapshot.forEach((postDocument) => {
        const post = renderPost(
          postDocument.data(),
          postDocument.id
        );

        feed.appendChild(post);
      });
    },

    (error) => {
      console.error("Feed listener error:", error);

      feed.textContent =
        "পোস্ট লোড করা যায়নি। Firebase Rules পরীক্ষা করুন।";
    }
  );
}

// =====================================
// AUTHENTICATION
// =====================================

async function initializePostSystem() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, (user) => {
      currentUser = user;

      if (user) {
        startFeedListener();
      } else {
        if (stopFeedListener) {
          stopFeedListener();
          stopFeedListener = null;
        }

        if (feed) {
          feed.textContent =
            "পোস্ট দেখতে Login করুন।";
        }
      }
    });

  } catch (error) {
    console.error("Post system initialization:", error);
    setStatus("Firebase চালু করা যায়নি।", true);
  }
}

// =====================================
// EVENT LISTENERS
// =====================================

postForm?.addEventListener(
  "submit",
  publishPost
);

// =====================================
// START
// =====================================

initializePostSystem();

console.info("AYNA BOOK Post System Ready.");
