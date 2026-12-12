
/* ========================================================
   AYNA BOOK — POST UPLOAD SYSTEM
   File: post-upload.js
   Firebase SDK: 11.10.0
======================================================== */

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


/* ========================================================
   DOM ELEMENTS
======================================================== */

const postForm = document.getElementById("postForm");
const postText = document.getElementById("postText");

const imageInput = document.getElementById("postImage");
const audioInput = document.getElementById("postAudio");
const videoInput = document.getElementById("postVideo");

const publishBtn = document.getElementById("publishBtn");
const uploadProgress = document.getElementById("uploadProgress");
const uploadStatus = document.getElementById("uploadStatus");
const mediaPreview = document.getElementById("mediaPreview");
const feed = document.getElementById("feed");


/* ========================================================
   CONFIGURATION
======================================================== */

const MAX_SIZE = {
  image: 10 * 1024 * 1024,
  audio: 20 * 1024 * 1024,
  video: 100 * 1024 * 1024
};

const ALLOWED_TYPES = {
  image: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif"
  ],

  audio: [
    "audio/mpeg",
    "audio/mp4",
    "audio/wav",
    "audio/x-wav",
    "audio/ogg",
    "audio/webm"
  ],

  video: [
    "video/mp4",
    "video/webm",
    "video/quicktime"
  ]
};

const MAX_POST_TEXT_LENGTH = 10000;
const FEED_LIMIT = 30;


/* ========================================================
   STATE
======================================================== */

let currentUser = null;
let stopFeedListener = null;
let unsubscribeAuth = null;
let isPublishing = false;


/* ========================================================
   HELPERS
======================================================== */

function setStatus(message, isError = false) {
  if (!uploadStatus) return;

  uploadStatus.textContent = message;

  // সব লেখা সাদা রাখার ডিজাইন নির্দেশনা অনুসরণ
  uploadStatus.style.color = "#FFFFFF";

  uploadStatus.dataset.status = isError
    ? "error"
    : "success";
}

function setProgress(value) {
  if (!uploadProgress) return;

  uploadProgress.value = Math.max(
    0,
    Math.min(100, Number(value) || 0)
  );
}

function setPublishingState(state) {
  isPublishing = state;

  if (!publishBtn) return;

  publishBtn.disabled = state;

  publishBtn.textContent = state
    ? "পোস্ট প্রকাশ হচ্ছে..."
    : "🚀 পোস্ট প্রকাশ করুন";
}

function createElement(tag, text = "", className = "") {
  const element = document.createElement(tag);

  element.textContent = text;

  if (className) {
    element.className = className;
  }

  return element;
}

function formatDate(timestamp) {
  if (!timestamp || typeof timestamp.toDate !== "function") {
    return "এইমাত্র";
  }

  return timestamp.toDate().toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function safeFileName(name) {
  return String(name)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(-100);
}

function getFirebaseErrorMessage(error) {
  const messages = {
    "storage/unauthorized":
      "Storage Rules অনুমতি দিচ্ছে না।",

    "storage/canceled":
      "ফাইল আপলোড বাতিল হয়েছে।",

    "storage/quota-exceeded":
      "Firebase Storage-এর জায়গা শেষ হয়েছে।",

    "permission-denied":
      "Firestore Rules অনুমতি দিচ্ছে না।",

    "unavailable":
      "ইন্টারনেট অথবা Firebase সার্ভিসে সমস্যা হয়েছে।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };

  return messages[error?.code] ||
    error?.message ||
    "পোস্ট প্রকাশ করা যায়নি।";
}


/* ========================================================
   SELECTED FILES
======================================================== */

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


/* ========================================================
   VALIDATE FILES
======================================================== */

function validateFiles(files) {
  for (const item of files) {
    const { file, type } = item;

    if (!ALLOWED_TYPES[type]) {
      throw new Error("অজানা মিডিয়া ফাইলের ধরন।");
    }

    if (!ALLOWED_TYPES[type].includes(file.type)) {
      throw new Error(
        `অনুমোদিত ${type} ফাইল নির্বাচন করুন।`
      );
    }

    if (file.size <= 0) {
      throw new Error("খালি ফাইল আপলোড করা যাবে না।");
    }

    if (file.size > MAX_SIZE[type]) {
      const sizeMB = MAX_SIZE[type] / (1024 * 1024);

      throw new Error(
        `${type} ফাইলের সর্বোচ্চ সাইজ ${sizeMB} MB।`
      );
    }
  }
}


/* ========================================================
   UPLOAD ONE FILE
======================================================== */

function uploadOneFile(file, type, progressCallback) {
  return new Promise((resolve, reject) => {
    if (!currentUser) {
      reject(new Error("আপনাকে আবার Login করতে হবে।"));
      return;
    }

    const uid = currentUser.uid;

    const fileName =
      `${Date.now()}_${crypto.randomUUID()}_${safeFileName(file.name)}`;

    const folders = {
      image: "postImages",
      audio: "postAudios",
      video: "postVideos"
    };

    const filePath =
      `${folders[type]}/${uid}/${fileName}`;

    const fileRef = ref(storage, filePath);

    const uploadTask = uploadBytesResumable(
      fileRef,
      file,
      {
        contentType: file.type,
        customMetadata: {
          ownerUid: uid,
          mediaType: type
        }
      }
    );

    uploadTask.on(
      "state_changed",

      (snapshot) => {
        const percent =
          snapshot.totalBytes > 0
            ? (snapshot.bytesTransferred /
                snapshot.totalBytes) * 100
            : 0;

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


/* ========================================================
   DELETE UPLOADED FILES
======================================================== */

async function cleanupUploadedMedia(mediaList) {
  if (!Array.isArray(mediaList) || mediaList.length === 0) {
    return;
  }

  const results = await Promise.allSettled(
    mediaList.map((media) => {
      if (!media.path) return Promise.resolve();

      return deleteObject(
        ref(storage, media.path)
      );
    })
  );

  results.forEach((result) => {
    if (result.status === "rejected") {
      console.warn(
        "Uploaded media cleanup failed:",
        result.reason
      );
    }
  });
}


/* ========================================================
   UPLOAD ALL SELECTED MEDIA
======================================================== */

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
    await cleanupUploadedMedia(uploadedMedia);
    throw error;
  }
}


/* ========================================================
   PUBLISH POST
======================================================== */

async function publishPost(event) {
  event.preventDefault();

  if (isPublishing) return;

  if (!currentUser) {
    setStatus(
      "পোস্ট প্রকাশ করতে আগে Login করুন।",
      true
    );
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

  if (text.length > MAX_POST_TEXT_LENGTH) {
    setStatus(
      `পোস্টের লেখা সর্বোচ্চ ${MAX_POST_TEXT_LENGTH} অক্ষর হতে পারবে।`,
      true
    );
    return;
  }

  if (!text && files.length === 0) {
    setStatus(
      "লেখা অথবা ছবি, অডিও বা ভিডিও নির্বাচন করুন।",
      true
    );
    return;
  }

  let uploadedMedia = [];
  let postSaved = false;

  setPublishingState(true);
  setProgress(0);

  try {
    validateFiles(files);

    // ব্যবহারকারীর বর্তমান Auth অবস্থা যাচাই
    if (!auth.currentUser ||
        auth.currentUser.uid !== currentUser.uid) {
      throw new Error("আপনাকে আবার Login করতে হবে।");
    }

    if (files.length > 0) {
      uploadedMedia = await uploadMedia(files);
    }

    setStatus("পোস্ট Firestore-এ সংরক্ষণ হচ্ছে...");

    const postData = {
      userId: currentUser.uid,

      displayName:
        currentUser.displayName || "AYNA BOOK User",

      text,

      media: uploadedMedia,

      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await addDoc(
      collection(firestore, "posts"),
      postData
    );

    postSaved = true;

    // সফল পোস্টের পর ফর্ম পরিষ্কার
    postForm?.reset();
    mediaPreview?.replaceChildren();

    setProgress(100);

    setStatus(
      "🎉 আপনার পোস্ট সফলভাবে প্রকাশিত হয়েছে!"
    );

  } catch (error) {
    console.error(
      "AYNA BOOK Post Publish Error:",
      error
    );

    // Firestore save ব্যর্থ হলে Storage ফাইল পরিষ্কার
    if (!postSaved && uploadedMedia.length > 0) {
      await cleanupUploadedMedia(uploadedMedia);
    }

    setStatus(
      getFirebaseErrorMessage(error),
      true
    );

  } finally {
    setPublishingState(false);
  }
}


/* ========================================================
   RENDER POST
======================================================== */

function renderPost(postData, postId) {
  const card = document.createElement("article");

  card.className = "post-card";
  card.dataset.postId = postId;

  const author = createElement(
    "h3",
    postData.displayName || "AYNA BOOK User"
  );

  const date = createElement(
    "small",
    formatDate(postData.createdAt)
  );

  card.append(author, date);

  if (postData.text) {
    const content = createElement(
      "p",
      postData.text
    );

    card.appendChild(content);
  }

  if (Array.isArray(postData.media)) {
    postData.media.forEach((media) => {
      if (!media?.url) return;

      let element;

      if (media.type === "image") {
        element = document.createElement("img");
        element.alt = "AYNA BOOK post image";
        element.loading = "lazy";

      } else if (media.type === "video") {
        element = document.createElement("video");
        element.controls = true;
        element.playsInline = true;
        element.preload = "metadata";

      } else if (media.type === "audio") {
        element = document.createElement("audio");
        element.controls = true;
        element.preload = "metadata";
      }

      if (!element) return;

      element.src = media.url;

      element.style.width = "100%";
      element.style.maxHeight = "450px";
      element.style.objectFit = "contain";

      card.appendChild(element);
    });
  }

  // post-actions.js চাইলে এই postId ব্যবহার করতে পারবে
  return card;
}


/* ========================================================
   REAL-TIME FEED
======================================================== */

function stopCurrentFeedListener() {
  if (typeof stopFeedListener === "function") {
    stopFeedListener();
    stopFeedListener = null;
  }
}

function startFeedListener() {
  if (!feed || !currentUser) return;

  stopCurrentFeedListener();

  feed.textContent = "পোস্ট লোড হচ্ছে...";

  const postsQuery = query(
    collection(firestore, "posts"),
    orderBy("createdAt", "desc"),
    limit(FEED_LIMIT)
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
      console.error(
        "AYNA BOOK Feed Listener Error:",
        error
      );

      feed.textContent =
        "পোস্ট লোড করা যায়নি। Firebase Rules ও Index পরীক্ষা করুন।";
    }
  );
}


/* ========================================================
   AUTHENTICATION
======================================================== */

async function initializePostSystem() {
  try {
    await authPersistenceReady;

    unsubscribeAuth = onAuthStateChanged(
      auth,

      (user) => {
        currentUser = user;

        if (user) {
          startFeedListener();
        } else {
          stopCurrentFeedListener();

          if (feed) {
            feed.textContent =
              "পোস্ট দেখতে Login করুন।";
          }

          setStatus(
            "পোস্ট প্রকাশ করতে Login করুন।"
          );
        }
      },

      (error) => {
        console.error(
          "AYNA BOOK Auth State Error:",
          error
        );

        setStatus(
          "Login অবস্থা পরীক্ষা করা যায়নি।",
          true
        );
      }
    );

  } catch (error) {
    console.error(
      "AYNA BOOK Post Initialization Error:",
      error
    );

    setStatus(
      "Firebase চালু করা যায়নি। firebase-init.js পরীক্ষা করুন।",
      true
    );
  }
}


/* ========================================================
   EVENT LISTENERS
======================================================== */

postForm?.addEventListener(
  "submit",
  publishPost
);


/* ========================================================
   START SYSTEM
======================================================== */

initializePostSystem();

console.info(
  "AYNA BOOK Post Upload System Ready."
);


/* ========================================================
   OPTIONAL CLEANUP
======================================================== */

window.addEventListener("pagehide", () => {
  stopCurrentFeedListener();

  if (typeof unsubscribeAuth === "function") {
    unsubscribeAuth();
    unsubscribeAuth = null;
  }
});
