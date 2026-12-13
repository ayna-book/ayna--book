
import { auth, database, storage } from "./app.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  push,
  set,
  onValue,
  update,
  get
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

const $ = id => document.getElementById(id);

let currentUser = null;
let selectedImage = null;
let currentPage = 0;
let startX = 0;
let startY = 0;
let pointerDown = false;

// SAFE HTML
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

window.showMessage = function(message) {
  $("statusMessage").textContent = message;
};

window.addFeeling = function() {
  $("postText").value += " 😊";
  $("postText").focus();
};

// AUTHENTICATION
onAuthStateChanged(auth, async user => {
  if (!user) {
    location.replace("./login.html");
    return;
  }

  currentUser = user;

  try {
    const snapshot = await get(ref(database, "users/" + user.uid));
    const data = snapshot.val() || {};

    const name = data.fullName || user.displayName || "AYNA MEMBER";
    const photo = data.photoURL || data.profilePhoto || user.photoURL;

    $("myName").textContent = name;
    $("myAynaId").textContent = data.aynaId || "AYNA MEMBER";
    $("accountName").textContent = name;
    $("accountId").textContent = data.aynaId || user.uid;
    $("accountEmail").textContent = user.email || "";

    if (photo) $("myPhoto").src = photo;

    // UNIQUE MEMBER QR
    $("accountQR").innerHTML = "";

    if (window.QRCode) {
      new QRCode($("accountQR"), {
        text: location.origin + location.pathname +
          "?member=" + encodeURIComponent(data.aynaId || user.uid),
        width: 94,
        height: 94,
        correctLevel: QRCode.CorrectLevel.M
      });
    }

    loadFeed();

  } catch (error) {
    showMessage("Account loading error: " + error.message);
  }
});

// IMAGE SELECTION
$("postImage").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showMessage("শুধু ছবি নির্বাচন করুন।");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showMessage("ছবির সাইজ ৫ MB-এর কম হতে হবে।");
    return;
  }

  selectedImage = file;
  const preview = $("imagePreview");
  preview.innerHTML = "";

  const image = document.createElement("img");
  image.alt = "Post preview";
  image.src = URL.createObjectURL(file);
  preview.appendChild(image);
});

// PUBLISH POST
window.publishPost = async function() {
  if (!currentUser) return;

  const text = $("postText").value.trim();

  if (!text && !selectedImage) {
    showMessage("পোস্টের লেখা অথবা ছবি দিন।");
    return;
  }

  const button = $("publishButton");
  button.disabled = true;
  button.innerHTML = "WAIT";

  try {
    let imageURL = "";

    if (selectedImage) {
      const path = "posts/" + currentUser.uid +
        "/" + Date.now() + "_" + selectedImage.name;

      const fileRef = storageRef(storage, path);

      const uploaded = await uploadBytes(fileRef, selectedImage);
      imageURL = await getDownloadURL(uploaded.ref);
    }

    const profile = await get(
      ref(database, "users/" + currentUser.uid)
    );

    const data = profile.val() || {};

    const postRef = push(ref(database, "posts"));

    await set(postRef, {
      postId: postRef.key,
      uid: currentUser.uid,
      author: data.fullName || currentUser.displayName || "AYNA MEMBER",
      aynaId: data.aynaId || "",
      photoURL: data.photoURL || data.profilePhoto || "",
      text: text,
      imageURL: imageURL,
      createdAt: Date.now(),
      visibility: "public",
      likes: {},
      reactions: {},
      comments: {}
    });

    $("postText").value = "";
    $("postImage").value = "";
    $("imagePreview").innerHTML = "";
    selectedImage = null;

    showMessage("আপনার পোস্ট প্রকাশিত হয়েছে!");

  } catch (error) {
    showMessage("Post failed: " + error.message);
  } finally {
    button.disabled = false;
    button.innerHTML = "<span>✎</span><b>POST</b>";
  }
};

// LOAD REALTIME FEED
function loadFeed() {
  onValue(ref(database, "posts"), snapshot => {
    const posts = [];

    snapshot.forEach(child => {
      posts.push(child.val());
    });

    posts.sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0));

    $("feed").innerHTML = posts.map(post => renderPost(post)).join("")
      || '<p class="loading">এখনো কোনো পোস্ট নেই।</p>';

  }, error => {
    $("feed").textContent = "Feed error: " + error.message;
  });
}

// RENDER POST
function renderPost(post) {
  const id = safe(post.postId);
  const name = safe(post.author);
  const text = safe(post.text).replace(/\n/g, "<br>");
  const photo = safe(post.photoURL || "https://placehold.co/100x100");
  const image = post.imageURL
    ? `<img class="post-image" src="${safe(post.imageURL)}" alt="Post image">`
    : "";

  const liked = !!post.likes?.[currentUser.uid];

  const reactions = post.reactions
    ? Object.keys(post.reactions).length
    : 0;

  const comments = post.comments
    ? Object.keys(post.comments).length
    : 0;

  return `
  <article class="post-card" data-post="${id}">
    <div class="post-header">
      <img class="post-avatar" src="${photo}" alt="">
      <div class="post-author">
        <strong>${name}</strong>
        <small>🌐 Public · ${new Date(post.createdAt || Date.now()).toLocaleString()}</small>
      </div>
      <button class="action-button" onclick="morePost('${id}')">•••</button>
    </div>

    <div class="post-text">${text}</div>
    ${image}

    <div class="post-actions">
      <button class="action-button ${liked ? "active" : ""}"
        onclick="likePost('${id}')">
        <span class="action-icon">👍</span>Like
      </button>

      <button class="action-button"
        onclick="commentPost('${id}')">
        <span class="action-icon">💬</span>Comment
      </button>

      <button class="action-button"
        onclick="savePost('${id}')">
        <span class="action-icon">🔖</span>Save
      </button>

      <button class="action-button"
        onclick="sharePost('${id}')">
        <span class="action-icon">↗</span>Share
      </button>

      <button class="action-button"
        onclick="reactPost('${id}')">
        <span class="action-icon">😍</span>React
      </button>

      <button class="action-button"
        onclick="morePost('${id}')">
        <span class="action-icon">•••</span>More
      </button>
    </div>

    <div class="comment-area">
      <button onclick="commentPost('${id}')">
        💬 View all ${comments} comments
      </button>
    </div>
  </article>`;
}

// LIKE
window.likePost = async function(id) {
  if (!currentUser) return;

  const path = "posts/" + id + "/likes/" + currentUser.uid;

  try {
    const snapshot = await get(ref(database, path));

    if (snapshot.exists()) {
      await set(ref(database, path), null);
    } else {
      await set(ref(database, path), true);
    }
  } catch(error) {
    showMessage(error.message);
  }
};

// COMMENT
window.commentPost = async function(id) {
  if (!currentUser) return;

  const message = prompt("আপনার মন্তব্য লিখুন:");
  if (!message?.trim()) return;

  try {
    const commentRef = push(
      ref(database, "posts/" + id + "/comments")
    );

    await set(commentRef, {
      uid: currentUser.uid,
      name: currentUser.displayName || "AYNA MEMBER",
      text: message.trim(),
      createdAt: Date.now()
    });
  } catch(error) {
    showMessage(error.message);
  }
};

// SAVE
window.savePost = async function(id) {
  if (!currentUser) return;

  try {
    const path = "users/" + currentUser.uid +
      "/savedPosts/" + id;

    const snapshot = await get(ref(database, path));

    await set(ref(database, path),
      snapshot.exists() ? null : {
        postId: id,
        savedAt: Date.now()
      });

    showMessage("Saved Posts আপডেট হয়েছে।");
  } catch(error) {
    showMessage(error.message);
  }
};

// SHARE
window.sharePost = async function(id) {
  const url = location.origin + location.pathname +
    "?post=" + encodeURIComponent(id);

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK",
        text: "See this post on AYNA BOOK",
        url
      });
    } else {
      await navigator.clipboard.writeText(url);
      showMessage("Post link copied.");
    }
  } catch(error) {
    if (error.name !== "AbortError") showMessage(error.message);
  }
};

// REACT
window.reactPost = async function(id) {
  if (!currentUser) return;

  const emoji = prompt("আপনার Reaction দিন: ❤️ 😍 😂 😮 😢 😡");
  if (!emoji) return;

  try {
    await set(
      ref(database, "posts/" + id + "/reactions/" + currentUser.uid),
      {
        emoji: emoji,
        createdAt: Date.now()
      }
    );
  } catch(error) {
    showMessage(error.message);
  }
};

window.morePost = function(id) {
  const choice = prompt(
    "Post Options:\n1. Copy post ID\n2. Delete my post"
  );

  if (choice === "1") {
    navigator.clipboard?.writeText(id);
    showMessage("Post ID copied.");
  }

  if (choice === "2") {
    deleteMyPost(id);
  }
};

// DELETE OWN POST
async function deleteMyPost(id) {
  const snapshot = await get(ref(database, "posts/" + id));

  if (snapshot.val()?.uid !== currentUser.uid) {
    showMessage("আপনি অন্যের পোস্ট মুছতে পারবেন না।");
    return;
  }

  if (!confirm("আপনার পোস্ট মুছবেন?")) return;

  try {
    await set(ref(database, "posts/" + id), null);
  } catch(error) {
    showMessage(error.message);
  }
}

// NAVIGATION
window.goPage = function(index) {
  const pages = document.querySelectorAll(".page");
  if (index < 0 || index >= pages.length) return;

  currentPage = index;

  $("pageTrack").style.transform =
    `translateX(-${index * 100}%)`;

  pages[index].scrollTop = 0;

  document.querySelectorAll(".bottom-nav button")
    .forEach((button, i) => {
      button.classList.toggle("active", i === index);
    });

  $("menuPanel").classList.remove("open");
};

window.toggleMenu = function() {
  $("menuPanel").classList.toggle("open");
};

// FOUR-DIRECTION SWIPE
const viewport = $("viewport");

viewport.addEventListener("pointerdown", event => {
  if (event.target.closest("button, input, textarea, label")) return;

  startX = event.clientX;
  startY = event.clientY;
  pointerDown = true;
});

viewport.addEventListener("pointerup", event => {
  if (!pointerDown) return;
  pointerDown = false;

  const dx = event.clientX - startX;
  const dy = event.clientY - startY;

  if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    goPage(currentPage + (dx < 0 ? 1 : -1));
  }

  // Vertical swipe: native page scrolling.
});

viewport.addEventListener("pointercancel", () => {
  pointerDown = false;
});

// LOGOUT
window.logout = async function() {
  if (!confirm("আপনি কি Logout করতে চান?")) return;

  try {
    await signOut(auth);
    location.replace("./login.html");
  } catch(error) {
    showMessage(error.message);
  }
};
