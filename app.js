
/* =====================================================
   AYNA BOOK
   FILE: app.js
   VERSION: 2.0
   Firebase SDK: 10.12.2

   FEATURES:
   1. Page Navigation
   2. Firebase Authentication
   3. Profile Name
   4. Image Upload
   5. Video Upload
   6. Firestore Post Save
   7. Live Feed
   8. Upload Progress
   ===================================================== */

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
  getDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  uploadPostImage,
  uploadPostVideo
} from "./upload.js";

// =====================================================
// 1. PAGE NAVIGATION
// =====================================================

const pages = document.querySelectorAll(".page");
const navButtons = document.querySelectorAll(".nav-btn");

function openPage(pageId) {
  const target = document.getElementById(pageId);
  if (!target) return;

  pages.forEach(page => page.classList.remove("active"));
  target.classList.add("active");

  navButtons.forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

navButtons.forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

// =====================================================
// 2. MENU BUTTON
// =====================================================

const menuBtn = document.getElementById("menuBtn");

if (menuBtn) {
  menuBtn.addEventListener("click", () => {
    const choices = [
      ["হোম", "home"],
      ["এক্সপ্লোর", "explore"],
      ["কমিউনিটি", "community"],
      ["মেসেঞ্জার", "messenger"],
      ["ভিডিও", "video"],
      ["মার্কেট", "market"],
      ["নিউজ", "news"],
      ["AYNA AI", "ai"],
      ["প্রোফাইল", "profile"],
      ["Technology Hub", "technology"]
    ];

    const selected = prompt(
      "কোন পেজে যেতে চান?\n\n" +
      choices.map((item, index) =>
        `${index + 1}. ${item[0]}`
      ).join("\n") +
      "\n\nনম্বর লিখুন:"
    );

    const index = Number(selected) - 1;

    if (index >= 0 && index < choices.length) {
      openPage(choices[index][1]);
    }
  });
}

// =====================================================
// 3. USER PROFILE
// =====================================================

const profileName = document.getElementById("profileName");

let currentUser = null;
let currentUserName = "অতিথি ব্যবহারকারী";

async function loadUserProfile(user) {
  if (!user) {
    currentUserName = "অতিথি ব্যবহারকারী";

    if (profileName) {
      profileName.textContent = currentUserName;
    }
    return;
  }

  let name = user.displayName;

  try {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const data = userSnap.data();
      name = data.fullName || name;
    }
  } catch (error) {
    console.error("Profile loading error:", error);
  }

  currentUserName = name || user.email || "AYNA BOOK User";

  if (profileName) {
    profileName.textContent = currentUserName;
  }
}

// =====================================================
// 4. AUTH STATE
// =====================================================

async function initializeAuth() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async user => {
      currentUser = user;
      await loadUserProfile(user);
    });

  } catch (error) {
    console.error("Authentication error:", error);
  }
}

initializeAuth();

// =====================================================
// 5. MEDIA INPUTS
// =====================================================

const mediaInputs = document.querySelectorAll(
  '.media-option input[type="file"], #postImage, #postVideo'
);

const selectedFiles = new Map();

const composer = document.querySelector(".composer");

let mediaPreview = document.getElementById("mediaPreview");

if (!mediaPreview && composer) {
  mediaPreview = document.createElement("div");
  mediaPreview.id = "mediaPreview";
  composer.appendChild(mediaPreview);
}

function clearPreview() {
  if (mediaPreview) {
    mediaPreview.replaceChildren();
  }
}

function showSelectedMedia(file, input) {
  if (!mediaPreview) return;

  const wrapper = document.createElement("div");
  wrapper.style.cssText = `
    margin-top:12px;
    padding:10px;
    background:#172033;
    border-radius:10px;
  `;

  const url = URL.createObjectURL(file);

  let element;

  if (file.type.startsWith("image/")) {
    element = document.createElement("img");
    element.alt = "নির্বাচিত পোস্টের ছবি";
  } else if (file.type.startsWith("video/")) {
    element = document.createElement("video");
    element.controls = true;
    element.playsInline = true;
  } else {
    URL.revokeObjectURL(url);
    return;
  }

  element.src = url;
  element.style.cssText = `
    width:100%;
    max-height:350px;
    object-fit:contain;
    border-radius:8px;
  `;

  wrapper.appendChild(element);
  mediaPreview.appendChild(wrapper);
}

mediaInputs.forEach(input => {
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return;

    const allowedImage = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    const allowedVideo = [
      "video/mp4",
      "video/webm"
    ];

    if (
      !allowedImage.includes(file.type) &&
      !allowedVideo.includes(file.type)
    ) {
      alert("শুধু JPG, PNG, WebP, MP4 ও WebM ফাইল নির্বাচন করুন।");
      input.value = "";
      return;
    }

    const maxSize = file.type.startsWith("image/")
      ? 10 * 1024 * 1024
      : 50 * 1024 * 1024;

    if (file.size > maxSize) {
      alert("ছবির সর্বোচ্চ সীমা ১০ MB এবং ভিডিওর ৫০ MB।");
      input.value = "";
      return;
    }

    selectedFiles.set(input, file);

    clearPreview();

    selectedFiles.forEach((selectedFile, selectedInput) => {
      showSelectedMedia(selectedFile, selectedInput);
    });
  });
});

// =====================================================
// 6. UPLOAD STATUS
// =====================================================

const publishBtn = document.getElementById("publishBtn");
const postText = document.getElementById("postText");

let uploadStatus = document.getElementById("uploadStatus");
let uploadProgress = document.getElementById("uploadProgress");

if (composer && !uploadStatus) {
  uploadStatus = document.createElement("p");
  uploadStatus.id = "uploadStatus";
  composer.appendChild(uploadStatus);
}

if (composer && !uploadProgress) {
  uploadProgress = document.createElement("progress");
  uploadProgress.id = "uploadProgress";
  uploadProgress.max = 100;
  uploadProgress.value = 0;
  uploadProgress.style.width = "100%";
  composer.appendChild(uploadProgress);
}

function updateUploadProgress(value, message) {
  if (uploadProgress) {
    uploadProgress.value = value;
  }

  if (uploadStatus) {
    uploadStatus.textContent = message;
  }
}

// =====================================================
// 7. CREATE FIRESTORE POST
// =====================================================

async function createPost() {
  if (!currentUser) {
    alert("পোস্ট করতে আগে লগইন করুন।");
    return;
  }

  const text = postText?.value.trim() || "";
  const files = Array.from(selectedFiles.values());

  if (!text && files.length === 0) {
    alert("লেখা, ছবি অথবা ভিডিও যোগ করুন।");
    return;
  }

  if (publishBtn) {
    publishBtn.disabled = true;
    publishBtn.textContent = "প্রকাশ হচ্ছে...";
  }

  try {
    const media = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      updateUploadProgress(
        0,
        `মিডিয়া আপলোড শুরু: ${i + 1}/${files.length}`
      );

      const progressCallback = value => {
        updateUploadProgress(
          value,
          `আপলোড হচ্ছে: ${i + 1}/${files.length} — ${value}%`
        );
      };

      let result;

      if (file.type.startsWith("image/")) {
        result = await uploadPostImage(
          file,
          progressCallback
        );

        media.push({
          type: "image",
          url: result.url,
          path: result.fullPath,
          name: result.name
        });

      } else if (file.type.startsWith("video/")) {
        result = await uploadPostVideo(
          file,
          progressCallback
        );

        media.push({
          type: "video",
          url: result.url,
          path: result.fullPath,
          name: result.name
        });
      }
    }

    updateUploadProgress(100, "পোস্ট সংরক্ষণ হচ্ছে...");

    await addDoc(collection(db, "posts"), {
      uid: currentUser.uid,
      author: currentUserName,
      authorEmail: currentUser.email || "",
      text: text,
      media: media,
      createdAt: serverTimestamp()
    });

    if (postText) {
      postText.value = "";
    }

    selectedFiles.clear();

    mediaInputs.forEach(input => {
      input.value = "";
    });

    clearPreview();

    updateUploadProgress(100, "পোস্ট সফলভাবে প্রকাশ হয়েছে।");

  } catch (error) {
    console.error("Post creation error:", error);

    updateUploadProgress(
      0,
      "পোস্ট করা যায়নি: " + (error.message || "অজানা সমস্যা")
    );

    alert(
      "পোস্ট করা যায়নি। Firebase Rules, লগইন ও Storage সংযোগ পরীক্ষা করুন।\n\n" +
      (error.message || "")
    );

  } finally {
    if (publishBtn) {
      publishBtn.disabled = false;
      publishBtn.textContent = "পোস্ট করুন";
    }
  }
}

if (publishBtn) {
  publishBtn.addEventListener("click", createPost);
}

// =====================================================
// 8. RENDER FIRESTORE FEED
// =====================================================

const feed = document.getElementById("feed");

function renderPosts(posts) {
  if (!feed) return;

  feed.replaceChildren();

  if (posts.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-feed";
    empty.textContent = "এখনো কোনো পোস্ট নেই।";
    feed.appendChild(empty);
    return;
  }

  posts.forEach(post => {
    const card = document.createElement("article");

    card.style.cssText = `
      background:#111827;
      border:1px solid #263247;
      border-radius:14px;
      padding:15px;
      margin-bottom:14px;
      color:white;
    `;

    const header = document.createElement("div");
    header.style.cssText = `
      display:flex;
      align-items:center;
      gap:10px;
      margin-bottom:12px;
    `;

    const avatar = document.createElement("div");
    avatar.textContent = (post.author || "A").charAt(0).toUpperCase();
    avatar.style.cssText = `
      width:40px;
      height:40px;
      flex-shrink:0;
      border-radius:50%;
      background:#d6b65c;
      color:#111;
      display:grid;
      place-items:center;
      font-weight:bold;
    `;

    const author = document.createElement("strong");
    author.textContent = post.author || "AYNA BOOK User";

    const authorArea = document.createElement("div");
    authorArea.appendChild(author);

    const time = document.createElement("small");
    const date = post.createdAt?.toDate?.();

    time.textContent = date
      ? date.toLocaleString("bn-BD")
      : "এইমাত্র";

    time.style.display = "block";
    time.style.color = "#9ca3af";

    authorArea.appendChild(time);
    header.append(avatar, authorArea);

    card.appendChild(header);

    if (post.text) {
      const content = document.createElement("p");
      content.textContent = post.text;
      content.style.cssText = `
        white-space:pre-wrap;
        line-height:1.7;
        margin:0 0 13px;
      `;
      card.appendChild(content);
    }

    (Array.isArray(post.media) ? post.media : []).forEach(item => {
      if (!item.url) return;

      let mediaElement;

      if (item.type === "image") {
        mediaElement = document.createElement("img");
        mediaElement.alt = "AYNA BOOK পোস্টের ছবি";
      } else if (item.type === "video") {
        mediaElement = document.createElement("video");
        mediaElement.controls = true;
        mediaElement.playsInline = true;
      } else {
        return;
      }

      mediaElement.src = item.url;
      mediaElement.style.cssText = `
        display:block;
        width:100%;
        max-height:520px;
        object-fit:contain;
        border-radius:10px;
        margin:10px 0;
        background:#05070b;
      `;

      card.appendChild(mediaElement);
    });

    const actions = document.createElement("div");
    actions.style.cssText = `
      display:flex;
      justify-content:space-around;
      flex-wrap:wrap;
      gap:8px;
      border-top:1px solid #263247;
      padding-top:12px;
      color:#c5cedb;
      font-size:13px;
    `;

    ["♡ লাইক", "💬 কমেন্ট", "☺ রিয়েক্ট", "↗ শেয়ার"].forEach(label => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.style.cssText = `
        color:inherit;
        background:transparent;
        border:0;
        cursor:pointer;
        font-size:inherit;
      `;
      button.addEventListener("click", () => {
        alert("এই সুবিধাটি পরবর্তী ধাপে চালু করা হবে।");
      });
      actions.appendChild(button);
    });

    card.appendChild(actions);
    feed.appendChild(card);
  });
}

// =====================================================
// 9. REALTIME FIRESTORE LISTENER
// =====================================================

let stopFeedListener = null;

function startFeedListener() {
  if (stopFeedListener) {
    stopFeedListener();
  }

  const postsQuery = query(
    collection(db, "posts"),
    orderBy("createdAt", "desc")
  );

  stopFeedListener = onSnapshot(
    postsQuery,

    snapshot => {
      const posts = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      renderPosts(posts);
    },

    error => {
      console.error("Feed loading error:", error);

      if (feed) {
        feed.textContent =
          "Feed লোড করা যায়নি। Firestore Rules পরীক্ষা করুন।";
      }
    }
  );
}

startFeedListener();

// =====================================================
// 10. INITIALIZE
// =====================================================

openPage("home");

console.log("AYNA BOOK Firebase App initialized.");
