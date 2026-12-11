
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
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

import {
  auth,
  firestore,
  storage,
  authPersistenceReady
} from "./firebase-init.js";

// HTML elements
const postText = document.getElementById("postText");
const imageInput = document.getElementById("postImage");
const videoInput = document.getElementById("postVideo");
const audioInput = document.getElementById("postAudio");

const publishButton = document.getElementById("publishBtn");
const mediaPreview = document.getElementById("mediaPreview");
const uploadProgress = document.getElementById("uploadProgress");
const uploadStatus = document.getElementById("uploadStatus");
const feed = document.getElementById("feed");

let currentUser = null;
let stopFeedListener = null;

// অনুমোদিত ফাইলের ধরন ও সর্বোচ্চ সাইজ
const MEDIA_CONFIG = {
  image: {
    types: ["image/jpeg", "image/png", "image/webp"],
    maxSize: 10 * 1024 * 1024,
    folder: "postImages"
  },
  video: {
    types: ["video/mp4", "video/webm", "video/quicktime"],
    maxSize: 100 * 1024 * 1024,
    folder: "postVideos"
  },
  audio: {
    types: [
      "audio/mpeg",
      "audio/mp4",
      "audio/wav",
      "audio/ogg",
      "audio/webm"
    ],
    maxSize: 20 * 1024 * 1024,
    folder: "postAudios"
  }
};

function showStatus(message, success = false) {
  if (!uploadStatus) return;

  uploadStatus.textContent = message;
  uploadStatus.style.color = success ? "#39d98a" : "#ff6b6b";
}

function getSelectedFiles() {
  return {
    image: imageInput?.files?.[0] || null,
    video: videoInput?.files?.[0] || null,
    audio: audioInput?.files?.[0] || null
  };
}

// ফাইল যাচাই
function validateFile(file, type) {
  const config = MEDIA_CONFIG[type];

  if (!config.types.includes(file.type)) {
    throw new Error(
      `${type} ফাইলের ধরন সঠিক নয়। অনুমোদিত ফাইল ব্যবহার করুন।`
    );
  }

  if (file.size > config.maxSize) {
    throw new Error(
      `${type} ফাইলের সাইজ অনুমোদিত সীমা অতিক্রম করেছে।`
    );
  }
}

// আপলোড প্রগ্রেসসহ Storage-এ ফাইল পাঠানো
function uploadFile(file, type, index, total) {
  return new Promise((resolve, reject) => {
    const config = MEDIA_CONFIG[type];

    const safeName = file.name
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(-100);

    const filePath =
      `${config.folder}/${currentUser.uid}/${Date.now()}_${safeName}`;

    const storageRef = ref(storage, filePath);

    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type
    });

    task.on(
      "state_changed",

      (snapshot) => {
        const fileProgress =
          snapshot.bytesTransferred / snapshot.totalBytes;

        const overallProgress =
          ((index + fileProgress) / total) * 100;

        if (uploadProgress) {
          uploadProgress.value = Math.round(overallProgress);
        }

        showStatus(
          `${type} আপলোড হচ্ছে: ${Math.round(overallProgress)}%`
        );
      },

      (error) => reject(error),

      async () => {
        try {
          const downloadURL = await getDownloadURL(task.snapshot.ref);

          resolve({
            type,
            url: downloadURL,
            path: filePath,
            name: file.name,
            contentType: file.type,
            size: file.size
          });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

// প্রিভিউ তৈরি
function showPreview() {
  if (!mediaPreview) return;

  mediaPreview.replaceChildren();

  const files = getSelectedFiles();

  Object.entries(files).forEach(([type, file]) => {
    if (!file) return;

    const item = document.createElement("div");
    item.className = "media-preview-item";

    const title = document.createElement("p");
    title.textContent = file.name;
    item.appendChild(title);

    const url = URL.createObjectURL(file);

    if (type === "image") {
      const img = document.createElement("img");
      img.src = url;
      img.alt = "Post image preview";
      img.style.maxWidth = "180px";
      item.appendChild(img);
    }

    if (type === "video") {
      const video = document.createElement("video");
      video.src = url;
      video.controls = true;
      video.style.maxWidth = "220px";
      item.appendChild(video);
    }

    if (type === "audio") {
      const audio = document.createElement("audio");
      audio.src = url;
      audio.controls = true;
      item.appendChild(audio);
    }

    mediaPreview.appendChild(item);
  });
}

[imageInput, videoInput, audioInput].forEach((input) => {
  input?.addEventListener("change", showPreview);
});

// পোস্ট প্রকাশ
publishButton?.addEventListener("click", async () => {
  if (!currentUser) {
    showStatus("পোস্ট করতে প্রথমে লগইন করুন।");
    return;
  }

  const text = postText?.value.trim() || "";
  const files = getSelectedFiles();

  const selectedMedia = Object.entries(files)
    .filter(([, file]) => file !== null);

  if (!text && selectedMedia.length === 0) {
    showStatus("লেখা অথবা ছবি, অডিও বা ভিডিও নির্বাচন করুন।");
    return;
  }

  if (text.length > 5000) {
    showStatus("পোস্ট সর্বোচ্চ ৫০০০ অক্ষরের হতে পারবে।");
    return;
  }

  try {
    // সব ফাইল আপলোডের আগে যাচাই
    selectedMedia.forEach(([type, file]) => {
      validateFile(file, type);
    });

    publishButton.disabled = true;
    publishButton.textContent = "পোস্ট প্রকাশ হচ্ছে...";

    if (uploadProgress) {
      uploadProgress.value = 0;
    }

    const uploadedMedia = [];

    for (let i = 0; i < selectedMedia.length; i++) {
      const [type, file] = selectedMedia[i];

      const uploaded = await uploadFile(
        file,
        type,
        i,
        selectedMedia.length
      );

      uploadedMedia.push(uploaded);
    }

    // Firestore-এ পোস্ট সংরক্ষণ
    await addDoc(collection(firestore, "posts"), {
      userId: currentUser.uid,
      displayName: currentUser.displayName || "AYNA BOOK User",
      photoURL: currentUser.photoURL || "",
      text,
      media: uploadedMedia,
      createdAt: serverTimestamp()
    });

    // সফল হলে ইনপুট পরিষ্কার
    if (postText) postText.value = "";
    if (imageInput) imageInput.value = "";
    if (videoInput) videoInput.value = "";
    if (audioInput) audioInput.value = "";

    if (mediaPreview) {
      mediaPreview.replaceChildren();
    }

    if (uploadProgress) {
      uploadProgress.value = 100;
    }

    showStatus("আপনার পোস্ট সফলভাবে প্রকাশ হয়েছে!", true);

  } catch (error) {
    console.error("Post upload error:", error);

    if (error.code === "storage/unauthorized") {
      showStatus("Storage অনুমতি নেই। Storage Rules পরীক্ষা করুন।");
    } else if (error.code === "permission-denied") {
      showStatus("Firestore-এ পোস্ট করার অনুমতি নেই।");
    } else {
      showStatus(error.message || "পোস্ট প্রকাশ করা যায়নি।");
    }

  } finally {
    publishButton.disabled = false;
    publishButton.textContent = "🚀 পোস্ট প্রকাশ করুন";
  }
});

// ফিডে নিরাপদভাবে পোস্ট দেখানো
function renderPost(postData) {
  const card = document.createElement("article");
  card.className = "post-card";

  const header = document.createElement("div");
  header.className = "post-header";

  const name = document.createElement("strong");
  name.textContent = postData.displayName || "AYNA BOOK User";
  header.appendChild(name);

  card.appendChild(header);

  if (postData.text) {
    const textElement = document.createElement("p");
    textElement.textContent = postData.text;
    card.appendChild(textElement);
  }

  if (Array.isArray(postData.media)) {
    postData.media.forEach((media) => {
      if (!media.url) return;

      if (media.type === "image") {
        const img = document.createElement("img");
        img.src = media.url;
        img.alt = "Post image";
        img.loading = "lazy";
        img.style.maxWidth = "100%";
        card.appendChild(img);
      }

      if (media.type === "video") {
        const video = document.createElement("video");
        video.src = media.url;
        video.controls = true;
        video.preload = "metadata";
        video.style.maxWidth = "100%";
        card.appendChild(video);
      }

      if (media.type === "audio") {
        const audio = document.createElement("audio");
        audio.src = media.url;
        audio.controls = true;
        audio.preload = "metadata";
        card.appendChild(audio);
      }
    });
  }

  return card;
}

// রিয়েল-টাইম ফিড
function startFeed() {
  if (stopFeedListener) {
    stopFeedListener();
  }

  const postsQuery = query(
    collection(firestore, "posts"),
    orderBy("createdAt", "desc"),
    limit(30)
  );

  stopFeedListener = onSnapshot(
    postsQuery,

    (snapshot) => {
      if (!feed) return;

      feed.replaceChildren();

      if (snapshot.empty) {
        const emptyMessage = document.createElement("p");
        emptyMessage.textContent = "এখনো কোনো পোস্ট নেই।";
        feed.appendChild(emptyMessage);
        return;
      }

      snapshot.forEach((postDocument) => {
        const card = renderPost(postDocument.data());
        feed.appendChild(card);
      });
    },

    (error) => {
      console.error("Feed loading error:", error);
      showStatus("পোস্ট লোড করা যায়নি।");
    }
  );
}

// Firebase Authentication
async function initializePostSystem() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, (user) => {
      currentUser = user;

      if (stopFeedListener) {
        stopFeedListener();
        stopFeedListener = null;
      }

      if (!user) {
        showStatus("পোস্ট করতে লগইন করুন।");
        return;
      }

      startFeed();
    });

  } catch (error) {
    console.error("Post system initialization error:", error);
    showStatus("পোস্ট সিস্টেম চালু করা যায়নি।");
  }
}

initializePostSystem();
