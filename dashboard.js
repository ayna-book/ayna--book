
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
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// =====================================
// AYNA BOOK DASHBOARD
// =====================================

const $ = (id) => document.getElementById(id);

let currentUser = null;
let currentProfile = {};
let postsCache = {};
let uploadTask = null;
let editingPostId = null;

function showStatus(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatDate(value) {
  if (!value) return "এখন";
  return new Date(value).toLocaleString("bn-BD");
}

function setAvatar(imgId, placeholderId, url, name = "A") {
  const img = $(imgId);
  const placeholder = $(placeholderId);

  if (!img || !placeholder) return;

  if (url) {
    img.src = url;
    img.hidden = false;
    placeholder.hidden = true;
  } else {
    img.hidden = true;
    placeholder.hidden = false;
    placeholder.textContent =
      (name.trim().charAt(0) || "A").toUpperCase();
  }
}

// =====================================
// USER PROFILE
// =====================================

function renderUser(user, profile = {}) {
  const name =
    profile.name ||
    user.displayName ||
    "AYNA BOOK User";

  const photo =
    profile.photoURL ||
    user.photoURL ||
    "";

  if ($("headerUser")) {
    $("headerUser").textContent = name;
  }

  if ($("profileName")) {
    $("profileName").textContent = name;
  }

  if ($("profileEmail")) {
    $("profileEmail").textContent = user.email || "";
  }

  if ($("myName")) {
    $("myName").textContent = name;
  }

  if ($("myEmail")) {
    $("myEmail").textContent = user.email || "";
  }

  if ($("qrDisplayName")) {
    $("qrDisplayName").textContent = name;
  }

  setAvatar("sideAvatar", "sideAvatarPlaceholder", photo, name);
  setAvatar("myAvatar", "myAvatarPlaceholder", photo, name);

  // This is an account URL, not a public profile page.
  const profileUrl =
    `${location.origin}${location.pathname.replace(/dashboard\.html$/, "")}dashboard.html?uid=${encodeURIComponent(user.uid)}`;

  if ($("profileShareUrl")) {
    $("profileShareUrl").textContent = profileUrl;
  }

  if ($("qrCode")) {
    $("qrCode").innerHTML = "";

    if (window.QRCode) {
      new QRCode($("qrCode"), {
        text: profileUrl,
        width: 180,
        height: 180,
        colorDark: "#080a10",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M
      });
    } else {
      $("qrCode").textContent = "QR Code library লোড হয়নি।";
    }
  }
}

function loadProfile(user) {
  onValue(
    ref(db, `users/${user.uid}`),
    snapshot => {
      currentProfile = snapshot.val() || {};
      renderUser(user, currentProfile);
    },
    error => {
      showStatus("status", error.message);
    }
  );
}

// =====================================
// POST MEDIA
// =====================================

function mediaMarkup(media) {
  if (!media || !media.url) return "";

  const url = escapeHTML(media.url);
  const type = media.type || "";

  if (type.startsWith("image/")) {
    return `
      <img
        class="post-media"
        src="${url}"
        alt="Post image"
        loading="lazy">
    `;
  }

  if (type.startsWith("video/")) {
    return `
      <video class="post-media" controls preload="metadata">
        <source src="${url}" type="${escapeHTML(type)}">
      </video>
    `;
  }

  if (type.startsWith("audio/")) {
    return `
      <audio class="post-audio" controls preload="metadata">
        <source src="${url}" type="${escapeHTML(type)}">
      </audio>
    `;
  }

  return "";
}

// =====================================
// RENDER GLOBAL FEED
// =====================================

function renderFeed() {
  const feed = $("feed");
  if (!feed) return;

  const entries = Object.entries(postsCache)
    .sort((a, b) =>
      (b[1].createdAt || 0) - (a[1].createdAt || 0)
    );

  if (!entries.length) {
    feed.innerHTML = `
      <div class="empty">
        এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি লিখুন।
      </div>
    `;
    return;
  }

  feed.innerHTML = entries.map(([id, post]) => {
    const liked =
      Boolean(post.likes?.[currentUser.uid]);

    const likes =
      Object.keys(post.likes || {}).length;

    const comments =
      Object.entries(post.comments || {})
        .map(([commentId, comment]) => `
          <div class="comment">
            <b>${escapeHTML(comment.name || "User")}</b>
            <p>${escapeHTML(comment.text || "")}</p>
            <small>${escapeHTML(formatDate(comment.createdAt))}</small>
          </div>
        `).join("");

    const owner =
      post.uid === currentUser.uid;

    return `
      <article class="post" data-post="${escapeHTML(id)}">

        <div class="post-head">
          <b>${escapeHTML(post.authorName || "AYNA BOOK User")}</b>
          <small>
            ${escapeHTML(formatDate(post.createdAt))}
            ${post.editedAt ? " · সম্পাদিত" : ""}
          </small>
        </div>

        <div class="post-text">
          ${escapeHTML(post.text || "").replace(/\n/g, "<br>")}
        </div>

        ${mediaMarkup(post.media)}

        <div class="post-actions">

          <button
            class="reaction-btn ${liked ? "active" : ""}"
            data-action="like">
            ❤️ ${likes}
          </button>

          <button
            class="reaction-btn"
            data-action="share">
            🔗 Share
          </button>

          ${owner ? `
            <button class="reaction-btn" data-action="edit">
              ✏️ Edit
            </button>

            <button class="reaction-btn" data-action="delete">
              🗑️ Delete
            </button>
          ` : ""}

        </div>

        <div class="comment-box">
          <input
            data-comment
            maxlength="1000"
            placeholder="মন্তব্য লিখুন…">

          <button class="secondary" data-action="comment">
            Send
          </button>
        </div>

        ${comments}

      </article>
    `;
  }).join("");
}

// =====================================
// SUBSCRIBE TO FEED
// =====================================

function subscribeFeed() {
  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  onValue(
    postsQuery,
    snapshot => {
      postsCache = snapshot.val() || {};
      renderFeed();
    },
    error => {
      const feed = $("feed");
      if (feed) {
        feed.textContent =
          `পোস্ট লোড করা যায়নি: ${error.message}`;
      }
    }
  );
}

// =====================================
// UPLOAD MEDIA
// =====================================

async function uploadMedia(file, uid) {
  if (!file) return null;

  const limits = {
    image: 20 * 1024 * 1024,
    audio: 50 * 1024 * 1024,
    video: 200 * 1024 * 1024
  };

  const kind = file.type.split("/")[0];

  if (!limits[kind]) {
    throw new Error("শুধু ছবি, অডিও অথবা ভিডিও ফাইল দিন।");
  }

  if (file.size > limits[kind]) {
    throw new Error("ফাইলটি অনুমোদিত সীমার চেয়ে বড়।");
  }

  const safeName = file.name.replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  );

  const fileReference = storageRef(
    storage,
    `post-media/${uid}/${Date.now()}_${safeName}`
  );

  return new Promise((resolve, reject) => {
    uploadTask = uploadBytesResumable(
      fileReference,
      file,
      { contentType: file.type }
    );

    uploadTask.on(
      "state_changed",

      snapshot => {
        const progress = $("uploadProgress");

        if (progress) {
          progress.hidden = false;
          progress.value =
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        }
      },

      error => reject(error),

      async () => {
        try {
          const url = await getDownloadURL(
            uploadTask.snapshot.ref
          );

          resolve({
            url,
            type: file.type,
            name: file.name
          });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

// =====================================
// CREATE / EDIT POST
// =====================================

const postForm = $("postForm");

if (postForm) {
  postForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) return;

    const text = $("postText")?.value.trim() || "";
    const file = $("mediaFile")?.files?.[0] || null;

    if (!text && !file) {
      showStatus("status", "লেখা অথবা মিডিয়া ফাইল দিন।");
      return;
    }

    const publishButton = $("publishBtn");

    if (publishButton) {
      publishButton.disabled = true;
      publishButton.textContent = "প্রকাশ হচ্ছে...";
    }

    showStatus("status", "পোস্ট প্রস্তুত হচ্ছে...");

    try {
      let media = null;

      if (file) {
        media = await uploadMedia(file, currentUser.uid);
      }

      if (editingPostId) {
        const existing = postsCache[editingPostId];

        if (!existing || existing.uid !== currentUser.uid) {
          throw new Error("এই পোস্ট সম্পাদনার অনুমতি নেই।");
        }

        await update(
          ref(db, `posts/${editingPostId}`),
          {
            text,
            editedAt: Date.now()
          }
        );

        editingPostId = null;

        showStatus("status", "পোস্ট সম্পাদনা হয়েছে।");

      } else {
        const postReference = push(ref(db, "posts"));

        await set(postReference, {
          uid: currentUser.uid,
          authorName:
            currentProfile.name ||
            currentUser.displayName ||
            "AYNA BOOK User",
          text,
          media,
          createdAt: Date.now(),
          likes: {},
          comments: {}
        });

        showStatus("status", "পোস্ট সফলভাবে প্রকাশ হয়েছে।");
      }

      $("postText").value = "";

      if ($("mediaFile")) {
        $("mediaFile").value = "";
      }

      if ($("fileName")) {
        $("fileName").textContent = "";
      }

      if ($("cancelPostBtn")) {
        $("cancelPostBtn").hidden = true;
      }

      if ($("uploadProgress")) {
        $("uploadProgress").hidden = true;
        $("uploadProgress").value = 0;
      }

      if (publishButton) {
        publishButton.textContent = "✦ PUBLISH POST ✦";
      }

    } catch (error) {
      console.error(error);
      showStatus("status", `পোস্ট করা যায়নি: ${error.message}`);

    } finally {
      if (publishButton) {
        publishButton.disabled = false;
      }

      uploadTask = null;
    }
  });
}

// =====================================
// CANCEL POST / UPLOAD
// =====================================

$("cancelPostBtn")?.addEventListener("click", () => {
  if (uploadTask) {
    uploadTask.cancel();
  }

  editingPostId = null;

  if ($("postText")) $("postText").value = "";
  if ($("mediaFile")) $("mediaFile").value = "";
  if ($("fileName")) $("fileName").textContent = "";

  if ($("publishBtn")) {
    $("publishBtn").textContent = "✦ PUBLISH POST ✦";
  }

  if ($("cancelPostBtn")) {
    $("cancelPostBtn").hidden = true;
  }

  showStatus("status", "কাজ বাতিল করা হয়েছে।");
});

$("mediaFile")?.addEventListener("change", () => {
  const file = $("mediaFile").files?.[0];

  if ($("fileName")) {
    $("fileName").textContent = file?.name || "";
  }

  if ($("cancelPostBtn")) {
    $("cancelPostBtn").hidden = !file;
  }
});

// =====================================
// FEED ACTIONS
// =====================================

$("feed")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button || !currentUser) return;

  const article = button.closest("[data-post]");
  const id = article?.dataset.post;

  if (!id) return;

  const action = button.dataset.action;
  const post = postsCache[id];

  if (!post) return;

  try {
    if (action === "like") {
      const likeReference = ref(
        db,
        `posts/${id}/likes/${currentUser.uid}`
      );

      if (post.likes?.[currentUser.uid]) {
        await remove(likeReference);
      } else {
        await set(likeReference, true);
      }
    }

    if (action === "delete") {
      if (post.uid !== currentUser.uid) {
        throw new Error("শুধু নিজের পোস্ট মুছতে পারবেন।");
      }

      if (!confirm("এই পোস্টটি মুছে ফেলবেন?")) return;

      await remove(ref(db, `posts/${id}`));
    }

    if (action === "edit") {
      if (post.uid !== currentUser.uid) {
        throw new Error("শুধু নিজের পোস্ট সম্পাদনা করতে পারবেন।");
      }

      $("postText").value = post.text || "";
      editingPostId = id;

      if ($("publishBtn")) {
        $("publishBtn").textContent = "পোস্ট আপডেট করুন";
      }

      if ($("cancelPostBtn")) {
        $("cancelPostBtn").hidden = false;
      }

      $("createPost").scrollIntoView({
        behavior: "smooth"
      });
    }

    if (action === "comment") {
      const input = article.querySelector("[data-comment]");
      const commentText = input?.value.trim();

      if (!commentText) return;

      const commentReference = push(
        ref(db, `posts/${id}/comments`)
      );

      await set(commentReference, {
        uid: currentUser.uid,
        name:
          currentProfile.name ||
          currentUser.displayName ||
          "User",
        text: commentText,
        createdAt: Date.now()
      });

      input.value = "";
    }

    if (action === "share") {
      const postUrl =
        `${location.origin}${location.pathname}#post-${encodeURIComponent(id)}`;

      if (navigator.share) {
        await navigator.share({
          title: "AYNA BOOK Post",
          text: post.text || "AYNA BOOK পোস্ট",
          url: postUrl
        });
      } else {
        await navigator.clipboard.writeText(postUrl);
        alert("পোস্ট লিংক কপি হয়েছে।");
      }
    }

  } catch (error) {
    if (error.name !== "AbortError") {
      alert(error.message || "কাজটি সম্পন্ন হয়নি।");
    }
  }
});

// =====================================
// PROFILE PHOTO UPDATE
// =====================================

$("profilePhotoInput")?.addEventListener(
  "change",
  async () => {
    const file = $("profilePhotoInput").files?.[0];

    if (!file || !currentUser) return;

    if (
      !file.type.startsWith("image/") ||
      file.size > 10 * 1024 * 1024
    ) {
      showStatus(
        "profilePhotoStatus",
        "১০ MB-এর মধ্যে একটি ছবি নির্বাচন করুন।"
      );
      return;
    }

    showStatus(
      "profilePhotoStatus",
      "ছবি আপলোড হচ্ছে..."
    );

    try {
      const safeName = file.name.replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
      );

      const fileReference = storageRef(
        storage,
        `profile-photos/${currentUser.uid}/${Date.now()}_${safeName}`
      );

      const snapshot = await uploadBytesResumable(
        fileReference,
        file
      );

      const url = await getDownloadURL(snapshot.ref);

      await update(
        ref(db, `users/${currentUser.uid}`),
        { photoURL: url }
      );

      await updateProfile(currentUser, {
        photoURL: url
      });

      currentProfile.photoURL = url;
      renderUser(currentUser, currentProfile);

      showStatus(
        "profilePhotoStatus",
        "প্রোফাইল ছবি আপডেট হয়েছে।"
      );

    } catch (error) {
      showStatus(
        "profilePhotoStatus",
        `ছবি আপলোড হয়নি: ${error.message}`
      );
    }
  }
);

// =====================================
// SEARCH POSTS
// =====================================

$("searchInput")?.addEventListener("input", () => {
  const searchText =
    $("searchInput").value.toLowerCase().trim();

  document.querySelectorAll(".post").forEach(post => {
    post.hidden =
      !post.textContent.toLowerCase().includes(searchText);
  });
});

// =====================================
// QR / SHARE / COPY
// =====================================

$("copyProfileBtn")?.addEventListener(
  "click",
  async () => {
    try {
      await navigator.clipboard.writeText(
        $("profileShareUrl").textContent
      );

      showStatus("shareStatus", "লিংক কপি হয়েছে।");

    } catch {
      showStatus(
        "shareStatus",
        "এই ব্রাউজারে কপি করা যায়নি।"
      );
    }
  }
);

$("shareProfileBtn")?.addEventListener(
  "click",
  async () => {
    const url = $("profileShareUrl")?.textContent;

    if (!url) return;

    try {
      if (navigator.share) {
        await navigator.share({
          title: "AYNA BOOK Profile",
          text: "আমার AYNA BOOK অ্যাকাউন্ট",
          url
        });
      } else {
        await navigator.clipboard.writeText(url);
        showStatus("shareStatus", "লিংক কপি হয়েছে।");
      }

    } catch (error) {
      if (error.name !== "AbortError") {
        showStatus("shareStatus", "শেয়ার করা যায়নি।");
      }
    }
  }
);

// =====================================
// AI BACKEND
// =====================================

async function callAI(task, textValue, target = "") {
  const response = await fetch("/api/ai-writing", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      task,
      text: textValue,
      targetLanguage: target
    })
  });

  if (!response.ok) {
    throw new Error(
      `AI সার্ভার উত্তর দেয়নি (${response.status})`
    );
  }

  const data = await response.json();

  if (!data.result) {
    throw new Error("AI ফলাফল পাওয়া যায়নি।");
  }

  return data.result;
}

document.querySelectorAll("[data-ai]").forEach(button => {
  button.addEventListener("click", async () => {
    const textValue = $("postText")?.value.trim();

    if (!textValue) {
      showStatus("aiStatus", "আগে কিছু লিখুন।");
      return;
    }

    button.disabled = true;
    showStatus("aiStatus", "AI কাজ করছে...");

    try {
      const result = await callAI(
        button.dataset.ai,
        textValue
      );

      $("postText").value = result;

      showStatus("aiStatus", "সম্পন্ন হয়েছে।");

    } catch (error) {
      showStatus(
        "aiStatus",
        `${error.message}। AI backend এখনো সংযুক্ত নয়।`
      );

    } finally {
      button.disabled = false;
    }
  });
});

// =====================================
// TRANSLATOR
// =====================================

$("translateBtn")?.addEventListener("click", async () => {
  const textValue = $("translateText")?.value.trim();
  const target = $("targetLanguage")?.value.trim();

  if (!textValue || !target) {
    showStatus(
      "translationResult",
      "লেখা এবং ভাষার নাম দিন।"
    );
    return;
  }

  showStatus(
    "translationResult",
    "অনুবাদ হচ্ছে..."
  );

  try {
    const result = await callAI(
      "translate",
      textValue,
      target
    );

    showStatus("translationResult", result);

  } catch (error) {
    showStatus(
      "translationResult",
      `${error.message}। AI backend সংযুক্ত করতে হবে।`
    );
  }
});

// =====================================
// LOGOUT
// =====================================

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    location.href = "./index.html";

  } catch (error) {
    alert(`Logout করা যায়নি: ${error.message}`);
  }
});

// =====================================
// AUTHENTICATION CHECK
// =====================================

onAuthStateChanged(auth, user => {
  if (!user) {
    location.replace("./index.html");
    return;
  }

  currentUser = user;

  renderUser(user);
  loadProfile(user);
  subscribeFeed();

  console.log("AYNA BOOK Dashboard Ready");
});
