
/* ============================================================
   AYNA BOOK — SMART SOCIAL PLATFORM
   File: app.js
   Version: 4.2.0
   Firebase SDK: 12.6.0
   ============================================================ */

import {
  auth,
  authReady,
  database,
  storage,
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  runTransaction,
  storageRef,
  uploadBytesResumable,
  getDownloadURL
} from "./firebase-config.js";

import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


/* ============================================================
   1. CONFIGURATION
   ============================================================ */

const AYNA = Object.freeze({
  name: "AYNA BOOK",
  version: "4.2.0",

  feedLimit: 50,
  messageLimit: 100,

  mediaLimit: 100 * 1024 * 1024,
  imageLimit: 10 * 1024 * 1024,

  aiEndpoint: "/api/ai/assistant",

  allowedImages: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif"
  ],

  allowedAudio: [
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/ogg",
    "audio/aac",
    "audio/mp4"
  ],

  allowedVideo: [
    "video/mp4",
    "video/webm",
    "video/ogg"
  ]
});


/* ============================================================
   2. APPLICATION STATE
   ============================================================ */

const state = {
  user: null,
  profile: null,

  currentPage: "login",
  currentConversation: null,

  feed: [],
  friends: [],
  products: [],
  cart: {},
  savedPosts: {},
  media: [],

  listeners: new Map(),
  initialized: false
};


/* ============================================================
   3. DOM HELPERS
   ============================================================ */

const $ = id => document.getElementById(id);

const $$ = selector =>
  Array.from(document.querySelectorAll(selector));

function textValue(id) {
  return $(id)?.value?.trim() || "";
}

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]
  );
}

function db(path) {
  return ref(database, path);
}

function notify(message, type = "info") {
  let box = $("aynaToast");

  if (!box) {
    box = document.createElement("div");
    box.id = "aynaToast";
    document.body.appendChild(box);
  }

  box.textContent = message;
  box.dataset.type = type;
  box.classList.add("show");

  clearTimeout(box._timer);

  box._timer = setTimeout(() => {
    box.classList.remove("show");
  }, 3500);
}

function showLoading(show, message = "লোড হচ্ছে...") {
  const loader = $("aynaLoading");

  if (!loader) return;

  loader.textContent = message;
  loader.hidden = !show;
}

function setStatus(connected) {
  const light = $("connectionLight");

  if (!light) return;

  light.style.background =
    connected ? "#00e676" : "#ffffff";

  light.title =
    connected ? "Firebase Connected" : "Disconnected";

  light.setAttribute(
    "aria-label",
    connected ? "সংযুক্ত" : "সংযোগ বিচ্ছিন্ন"
  );
}

function requireLogin() {
  if (!state.user) {
    notify("প্রথমে লগইন করুন।", "warning");
    openPage("login");
    return false;
  }

  return true;
}

function formatDate(timestamp) {
  if (!timestamp) return "";

  return new Date(timestamp).toLocaleString("bn-BD");
}

function firebaseError(error) {
  const errors = {
    "auth/email-already-in-use":
      "এই ইমেইল আগে থেকেই ব্যবহৃত হচ্ছে।",

    "auth/invalid-email":
      "ইমেইল ঠিকানা সঠিক নয়।",

    "auth/weak-password":
      "পাসওয়ার্ড আরও শক্তিশালী করুন।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "লগইন তথ্য সঠিক নয়।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। পরে চেষ্টা করুন।",

    "PERMISSION_DENIED":
      "Firebase Database Rules অনুমতি দেয়নি।",

    "storage/unauthorized":
      "Firebase Storage Rules অনুমতি দেয়নি।",

    "storage/canceled":
      "আপলোড বাতিল হয়েছে।"
  };

  return errors[error?.code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে।";
}


/* ============================================================
   4. FIREBASE LISTENER MANAGEMENT
   ============================================================ */

function stopListener(key) {
  const unsubscribe = state.listeners.get(key);

  if (unsubscribe) {
    unsubscribe();
    state.listeners.delete(key);
  }
}

function stopAllListeners() {
  for (const unsubscribe of state.listeners.values()) {
    try {
      unsubscribe();
    } catch (error) {
      console.warn(error);
    }
  }

  state.listeners.clear();
}

function listen(key, path, callback, options = {}) {
  stopListener(key);

  const unsubscribe = onValue(
    db(path),

    snapshot => {
      callback(snapshot.val(), snapshot);
    },

    error => {
      console.error("Firebase listener:", error);

      if (!options.silent) {
        notify(firebaseError(error));
      }
    }
  );

  state.listeners.set(key, unsubscribe);

  return unsubscribe;
}


/* ============================================================
   5. AUTHENTICATION
   ============================================================ */

async function registerUser(event) {
  event?.preventDefault();

  const name = textValue("registerName");
  const email = textValue("registerEmail");
  const password = textValue("registerPassword");

  if (!name || !email || !password) {
    return notify("সব তথ্য পূরণ করুন।");
  }

  if (password.length < 8) {
    return notify("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
  }

  if ($("acceptTerms") && !$("acceptTerms").checked) {
    return notify("শর্তাবলিতে সম্মতি দিন।");
  }

  showLoading(true, "অ্যাকাউন্ট তৈরি হচ্ছে...");

  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(result.user, {
      displayName: name
    });

    await set(db(`users/${result.user.uid}`), {
      uid: result.user.uid,
      name,
      email,
      photoURL: "",
      bio: "",
      createdAt: Date.now(),
      status: "active"
    });

    try {
      await sendEmailVerification(result.user);
    } catch (error) {
      console.warn("Verification email:", error);
    }

    notify("রেজিস্ট্রেশন সফল হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}


async function loginUser(event) {
  event?.preventDefault();

  const email = textValue("loginEmail");
  const password = textValue("loginPassword");

  if (!email || !password) {
    return notify("ইমেইল ও পাসওয়ার্ড লিখুন।");
  }

  showLoading(true, "লগইন হচ্ছে...");

  try {
    await signInWithEmailAndPassword(auth, email, password);

    notify("লগইন সফল হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}


async function logoutUser() {
  try {
    stopAllListeners();

    await signOut(auth);

    state.user = null;
    state.profile = null;
    state.feed = [];
    state.friends = [];
    state.cart = {};

    openPage("login");

    notify("লগআউট সম্পন্ন হয়েছে।");

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function resetPassword(event) {
  event?.preventDefault();

  const email =
    textValue("resetEmail") ||
    textValue("loginEmail");

  if (!email) {
    return notify("আপনার ইমেইল লিখুন।");
  }

  try {
    await sendPasswordResetEmail(auth, email);

    notify("পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।");

  } catch (error) {
    notify(firebaseError(error));
  }
}


/* ============================================================
   6. PASSWORD SHOW / HIDE
   ============================================================ */

function setupPasswordToggle() {
  $$('input[type="password"]').forEach(input => {
    if (input.dataset.toggleReady) return;

    input.dataset.toggleReady = "true";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");

    checkbox.type = "checkbox";

    checkbox.addEventListener("change", () => {
      input.type = checkbox.checked ? "text" : "password";
    });

    label.appendChild(checkbox);
    label.append(" পাসওয়ার্ড দেখান");

    input.insertAdjacentElement("afterend", label);
  });
}


/* ============================================================
   7. PROFILE
   ============================================================ */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      db(`users/${state.user.uid}`)
    );

    state.profile = snapshot.val() || {
      uid: state.user.uid,
      name: state.user.displayName || "",
      email: state.user.email || "",
      bio: "",
      photoURL: ""
    };

    renderProfile();

  } catch (error) {
    console.error(error);
    notify(firebaseError(error));
  }
}


function renderProfile() {
  const container = $("profileContent");

  if (!container || !state.profile) return;

  container.innerHTML = `
    <div class="profile-card">

      ${
        state.profile.photoURL
          ? `<img class="profile-avatar"
                  src="${escapeHTML(state.profile.photoURL)}"
                  alt="Profile photo">`
          : ""
      }

      <h2>${escapeHTML(state.profile.name)}</h2>

      <p>${escapeHTML(state.profile.email)}</p>

      <p>${escapeHTML(state.profile.bio || "")}</p>

    </div>
  `;
}


async function editProfile() {
  if (!requireLogin()) return;

  const name = prompt(
    "আপনার নাম:",
    state.profile?.name || ""
  );

  if (name === null) return;

  const bio = prompt(
    "আপনার পরিচিতি:",
    state.profile?.bio || ""
  );

  if (bio === null) return;

  if (!name.trim()) {
    return notify("নাম খালি রাখা যাবে না।");
  }

  try {
    await update(db(`users/${state.user.uid}`), {
      name: name.trim(),
      bio: bio.trim(),
      updatedAt: Date.now()
    });

    await updateProfile(state.user, {
      displayName: name.trim()
    });

    await loadProfile();

    notify("প্রোফাইল আপডেট হয়েছে।", "success");

  } catch (error) {
    notify(firebaseError(error));
  }
}


/* ============================================================
   8. MEDIA UPLOAD
   ============================================================ */

async function uploadFile(file, folder = "media") {
  if (!requireLogin()) return null;

  if (!file) return null;

  if (file.size > AYNA.mediaLimit) {
    notify("ফাইল ১০০ MB-এর বেশি হতে পারবে না।");
    return null;
  }

  const allowed = [
    ...AYNA.allowedImages,
    ...AYNA.allowedAudio,
    ...AYNA.allowedVideo
  ];

  if (!allowed.includes(file.type)) {
    notify("এই ফাইলের ধরন অনুমোদিত নয়।");
    return null;
  }

  const safeName = file.name.replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  );

  const path =
    `${folder}/${state.user.uid}/${Date.now()}_${safeName}`;

  const target = storageRef(storage, path);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(target, file);

    task.on(
      "state_changed",

      snapshot => {
        const progress = $("uploadProgress");

        if (progress) {
          progress.value =
            snapshot.totalBytes
              ? snapshot.bytesTransferred /
                snapshot.totalBytes * 100
              : 0;
        }
      },

      error => {
        console.error(error);
        reject(error);
      },

      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);

          resolve({
            url,
            path,
            name: file.name,
            type: file.type,
            size: file.size
          });

        } catch (error) {
          reject(error);
        }
      }
    );
  });
}


/* ============================================================
   9. CREATE POST
   ============================================================ */

async function createPost(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const content = textValue("postText");

  const file = $("postMedia")?.files?.[0] || null;

  if (!content && !file) {
    return notify("লেখা অথবা মিডিয়া যোগ করুন।");
  }

  showLoading(true, "পোস্ট প্রকাশ হচ্ছে...");

  try {
    let media = null;

    if (file) {
      media = await uploadFile(file, "posts");

      if (!media) {
        throw new Error("Media upload failed");
      }
    }

    const postRef = push(db("posts"));

    const post = {
      id: postRef.key,
      uid: state.user.uid,

      author:
        state.profile?.name ||
        state.user.displayName ||
        "AYNA BOOK User",

      photoURL: state.profile?.photoURL || "",

      text: content,
      media,

      audience:
        $("postAudience")?.value || "public",

      createdAt: Date.now(),
      updatedAt: Date.now(),

      reactions: {},
      commentCount: 0,

      status: "active"
    };

    await set(postRef, post);

    $("postText").value = "";

    if ($("postMedia")) {
      $("postMedia").value = "";
    }

    notify("পোস্ট প্রকাশিত হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}


/* ============================================================
   10. POST FEED
   ============================================================ */

function loadFeed() {
  if (!state.user) return;

  const postsQuery = query(
    db("posts"),
    orderByChild("createdAt"),
    limitToLast(AYNA.feedLimit)
  );

  stopListener("feed");

  const unsubscribe = onValue(
    postsQuery,

    snapshot => {
      const data = snapshot.val() || {};

      state.feed = Object.values(data)
        .filter(post => {
          if (post.status === "deleted") return false;

          return post.audience === "public" ||
            post.uid === state.user.uid;
        })
        .sort((a, b) =>
          (b.createdAt || 0) - (a.createdAt || 0)
        );

      renderFeed();
    },

    error => {
      console.error(error);
      notify(firebaseError(error));
    }
  );

  state.listeners.set("feed", unsubscribe);
}


function renderFeed() {
  const container = $("postsContainer");

  if (!container) return;

  if (!state.feed.length) {
    container.innerHTML = "<p>এখনো কোনো পোস্ট নেই।</p>";
    return;
  }

  container.innerHTML = state.feed
    .map(renderPost)
    .join("");
}


function renderPost(post) {
  const owner = post.uid === state.user?.uid;

  let mediaHTML = "";

  if (post.media?.url) {
    const url = escapeHTML(post.media.url);

    if (post.media.type?.startsWith("image/")) {
      mediaHTML = `
        <img class="post-media"
             src="${url}"
             alt="Post image"
             loading="lazy">
      `;
    }

    if (post.media.type?.startsWith("video/")) {
      mediaHTML = `
        <video class="post-media"
               controls
               preload="metadata">
          <source src="${url}">
        </video>
      `;
    }

    if (post.media.type?.startsWith("audio/")) {
      mediaHTML = `
        <audio controls preload="metadata">
          <source src="${url}">
        </audio>
      `;
    }
  }

  const liked =
    post.reactions?.[state.user?.uid] === "like";

  const saved =
    !!state.savedPosts?.[post.id];

  return `
    <article class="post-card"
             id="post-${escapeHTML(post.id)}">

      <header class="post-header">

        <strong>${escapeHTML(post.author)}</strong>

        <time>${escapeHTML(formatDate(post.createdAt))}</time>

        <button type="button"
                data-post-menu="${escapeHTML(post.id)}">
          ⋮
        </button>

      </header>

      <div class="post-content">
        ${escapeHTML(post.text || "").replace(/\n/g, "<br>")}
      </div>

      ${mediaHTML}

      <div class="post-actions">

        <button data-action="like"
                data-id="${escapeHTML(post.id)}">
          ${liked ? "❤️ Like" : "👍 Like"}
        </button>

        <button data-action="comment"
                data-id="${escapeHTML(post.id)}">
          💬 Comment
        </button>

        <button data-action="share"
                data-id="${escapeHTML(post.id)}">
          ↗ Share
        </button>

        <button data-action="save"
                data-id="${escapeHTML(post.id)}">
          ${saved ? "★ Saved" : "☆ Save"}
        </button>

      </div>

      <div class="post-menu"
           id="post-menu-${escapeHTML(post.id)}"
           hidden>

        ${
          owner
            ? `
              <button data-action="edit"
                      data-id="${escapeHTML(post.id)}">
                Edit
              </button>

              <button data-action="delete"
                      data-id="${escapeHTML(post.id)}">
                Delete
              </button>
            `
            : ""
        }

        <button data-action="copy"
                data-id="${escapeHTML(post.id)}">
          Copy Text
        </button>

      </div>

      <div class="comment-area">

        <input id="comment-${escapeHTML(post.id)}"
               placeholder="মন্তব্য লিখুন...">

        <button data-action="send-comment"
                data-id="${escapeHTML(post.id)}">
          পাঠান
        </button>

      </div>

    </article>
  `;
}


/* ============================================================
   11. POST ACTIONS
   ============================================================ */

async function toggleLike(postId) {
  if (!requireLogin()) return;

  try {
    await runTransaction(
      db(`posts/${postId}/reactions/${state.user.uid}`),

      current => current === "like" ? null : "like"
    );

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function toggleSavePost(postId) {
  if (!requireLogin()) return;

  const target = db(
    `saved_posts/${state.user.uid}/${postId}`
  );

  try {
    const snapshot = await get(target);

    if (snapshot.exists()) {
      await remove(target);
      notify("Saved Post থেকে সরানো হয়েছে।");
    } else {
      await set(target, {
        postId,
        savedAt: Date.now()
      });

      notify("পোস্ট সেভ হয়েছে।", "success");
    }

    await loadSavedPosts();
    renderFeed();

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function loadSavedPosts() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      db(`saved_posts/${state.user.uid}`)
    );

    state.savedPosts = snapshot.val() || {};

  } catch (error) {
    console.error(error);
  }
}


async function copyPost(postId) {
  const post = state.feed.find(
    item => item.id === postId
  );

  if (!post) return;

  const content = post.text || "";

  try {
    await navigator.clipboard.writeText(content);

    notify("শুধু পোস্টের লেখা কপি হয়েছে।", "success");

  } catch {
    const input = document.createElement("textarea");

    input.value = content;

    document.body.appendChild(input);

    input.select();

    document.execCommand("copy");

    input.remove();

    notify("পোস্টের লেখা কপি হয়েছে।");
  }
}


async function editPost(postId) {
  const post = state.feed.find(
    item => item.id === postId
  );

  if (!post || post.uid !== state.user?.uid) {
    return notify("এই পোস্ট সম্পাদনার অনুমতি নেই।");
  }

  const text = prompt(
    "পোস্ট সম্পাদনা করুন:",
    post.text || ""
  );

  if (text === null) return;

  try {
    await update(db(`posts/${postId}`), {
      text: text.trim(),
      updatedAt: Date.now()
    });

    notify("পোস্ট আপডেট হয়েছে।", "success");

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function deletePost(postId) {
  const post = state.feed.find(
    item => item.id === postId
  );

  if (!post || post.uid !== state.user?.uid) {
    return notify("এই পোস্ট মুছতে পারবেন না।");
  }

  if (!confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) {
    return;
  }

  try {
    await update(db(`posts/${postId}`), {
      status: "deleted",
      deletedAt: Date.now()
    });

    notify("পোস্ট মুছে ফেলা হয়েছে।");

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function addComment(postId) {
  if (!requireLogin()) return;

  const input = $(`comment-${postId}`);
  const text = input?.value.trim();

  if (!text) return;

  try {
    const commentRef = push(
      db(`post_comments/${postId}`)
    );

    await set(commentRef, {
      id: commentRef.key,
      uid: state.user.uid,
      author: state.profile?.name || state.user.displayName,
      text,
      createdAt: Date.now()
    });

    input.value = "";

    await runTransaction(
      db(`posts/${postId}/commentCount`),
      count => (count || 0) + 1
    );

    notify("মন্তব্য পাঠানো হয়েছে।");

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function sharePost(postId) {
  const post = state.feed.find(
    item => item.id === postId
  );

  if (!post) return;

  const shareData = {
    title: "AYNA BOOK",
    text: post.text || "AYNA BOOK Post",
    url:
      location.origin +
      location.pathname +
      "#post-" +
      postId
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else {
      await navigator.clipboard.writeText(shareData.url);
      notify("পোস্ট লিংক কপি হয়েছে।");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      notify("শেয়ার করা যায়নি।");
    }
  }
}


/* ============================================================
   12. FRIENDS
   ============================================================ */

async function searchUsers(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const term = (
    textValue("friendSearchInput") ||
    textValue("friendSearch")
  ).toLowerCase();

  if (!term) {
    return notify("নাম অথবা ইমেইল লিখুন।");
  }

  try {
    const snapshot = await get(db("users"));

    const users = Object.values(snapshot.val() || {})
      .filter(user =>
        user.uid !== state.user.uid &&
        (
          user.name?.toLowerCase().includes(term) ||
          user.email?.toLowerCase().includes(term)
        )
      )
      .slice(0, 30);

    const container = $("friendResults");

    if (!container) return;

    container.innerHTML = users.map(user => `
      <div class="friend-card">

        <strong>${escapeHTML(user.name)}</strong>

        <p>${escapeHTML(user.email)}</p>

        <button data-friend-action="request"
                data-uid="${escapeHTML(user.uid)}">
          Add Friend
        </button>

      </div>
    `).join("");

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function sendFriendRequest(uid) {
  if (!requireLogin() || uid === state.user.uid) return;

  try {
    await set(
      db(`friend_requests/${uid}/${state.user.uid}`),
      {
        from: state.user.uid,
        to: uid,
        status: "pending",
        createdAt: Date.now()
      }
    );

    notify("Friend Request পাঠানো হয়েছে।");

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function acceptFriendRequest(uid) {
  if (!requireLogin()) return;

  const updates = {};

  updates[`friends/${state.user.uid}/${uid}`] = true;
  updates[`friends/${uid}/${state.user.uid}`] = true;

  updates[
    `friend_requests/${state.user.uid}/${uid}/status`
  ] = "accepted";

  try {
    await update(db(""), updates);

    notify("Friend Request গ্রহণ করা হয়েছে।");

  } catch (error) {
    notify(firebaseError(error));
  }
}


function loadFriends() {
  if (!state.user) return;

  listen(
    "friends",
    `friends/${state.user.uid}`,

    async data => {
      const ids = Object.keys(data || {});

      if (!ids.length) {
        state.friends = [];
        renderFriends();
        return;
      }

      try {
        const snapshot = await get(db("users"));
        const users = snapshot.val() || {};

        state.friends = ids
          .map(uid => users[uid])
          .filter(Boolean);

        renderFriends();

      } catch (error) {
        console.error(error);
      }
    }
  );
}


function renderFriends() {
  const container = $("friendsList");

  if (!container) return;

  container.innerHTML = state.friends.map(friend => `
    <div class="friend-card">

      <strong>${escapeHTML(friend.name)}</strong>

      <button data-chat-user="${escapeHTML(friend.uid)}">
        Message
      </button>

    </div>
  `).join("");
}


/* ============================================================
   13. MESSENGER
   ============================================================ */

function conversationId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}


function openConversation(uid) {
  if (!requireLogin()) return;

  const id = conversationId(state.user.uid, uid);

  state.currentConversation = {
    id,
    uid
  };

  openPage("chat");

  loadMessages(id);
}


function loadMessages(id) {
  const target = query(
    db(`messages/${id}`),
    orderByChild("createdAt"),
    limitToLast(AYNA.messageLimit)
  );

  stopListener("messages");

  const unsubscribe = onValue(
    target,

    snapshot => {
      const data = snapshot.val() || {};

      const messages = Object.values(data)
        .sort((a, b) => a.createdAt - b.createdAt);

      renderMessages(messages);
    },

    error => {
      notify(firebaseError(error));
    }
  );

  state.listeners.set("messages", unsubscribe);
}


function renderMessages(messages) {
  const container = $("messagesContainer");

  if (!container) return;

  container.innerHTML = messages.map(message => `
    <div class="message ${
      message.uid === state.user?.uid ? "mine" : "theirs"
    }">

      <p>${escapeHTML(message.text || "")}</p>

      <small>${escapeHTML(formatDate(message.createdAt))}</small>

    </div>
  `).join("");

  container.scrollTop = container.scrollHeight;
}


async function sendMessage(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  if (!state.currentConversation) {
    return notify("একটি Conversation নির্বাচন করুন।");
  }

  const input = $("messageInput");
  const text = input?.value.trim();

  if (!text) return;

  const id = state.currentConversation.id;

  const messageRef = push(db(`messages/${id}`));

  try {
    await set(messageRef, {
      id: messageRef.key,
      uid: state.user.uid,
      text,
      createdAt: Date.now()
    });

    input.value = "";

    const otherUid = state.currentConversation.uid;

    const conversation = {
      id,
      lastMessage: text,
      updatedAt: Date.now(),

      participants: {
        [state.user.uid]: true,
        [otherUid]: true
      }
    };

    const updates = {};

    updates[
      `conversations/${state.user.uid}/${id}`
    ] = conversation;

    updates[
      `conversations/${otherUid}/${id}`
    ] = conversation;

    await update(db(""), updates);

  } catch (error) {
    notify(firebaseError(error));
  }
}


/* ============================================================
   14. MEDIA GALLERY
   ============================================================ */

async function uploadMedia(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const input = $("mediaUpload");
  const file = input?.files?.[0];

  if (!file) {
    return notify("মিডিয়া নির্বাচন করুন।");
  }

  showLoading(true, "মিডিয়া আপলোড হচ্ছে...");

  try {
    const uploaded = await uploadFile(file, "media");

    if (!uploaded) return;

    const itemRef = push(db("media"));

    await set(itemRef, {
      id: itemRef.key,
      uid: state.user.uid,
      ...uploaded,
      createdAt: Date.now()
    });

    notify("মিডিয়া আপলোড সম্পন্ন হয়েছে।", "success");

    input.value = "";

  } catch (error) {
    notify(firebaseError(error));
  } finally {
    showLoading(false);
  }
}


function loadMedia() {
  if (!state.user) return;

  listen("media", "media", data => {
    state.media = Object.values(data || {})
      .filter(item => item.uid === state.user.uid)
      .sort((a, b) => b.createdAt - a.createdAt);

    renderMedia();
  });
}


function renderMedia() {
  const container = $("mediaGallery");

  if (!container) return;

  container.innerHTML = state.media.map(item => {
    const url = escapeHTML(item.url);

    if (item.type?.startsWith("image/")) {
      return `
        <img src="${url}"
             alt="${escapeHTML(item.name)}"
             loading="lazy">
      `;
    }

    if (item.type?.startsWith("video/")) {
      return `
        <video controls preload="metadata">
          <source src="${url}">
        </video>
      `;
    }

    if (item.type?.startsWith("audio/")) {
      return `
        <audio controls preload="metadata">
          <source src="${url}">
        </audio>
      `;
    }

    return "";
  }).join("");
}


/* ============================================================
   15. MARKETPLACE
   ============================================================ */

function loadMarketplace() {
  const target = query(
    db("products"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  stopListener("marketplace");

  const unsubscribe = onValue(
    target,

    snapshot => {
      const data = snapshot.val() || {};

      state.products = Object.values(data)
        .filter(product => product.status !== "deleted")
        .sort((a, b) =>
          (b.createdAt || 0) - (a.createdAt || 0)
        );

      renderMarketplace();
      renderCart();
    },

    error => {
      notify(firebaseError(error));
    }
  );

  state.listeners.set("marketplace", unsubscribe);
}


function renderMarketplace() {
  const container = $("marketplaceProducts");

  if (!container) return;

  if (!state.products.length) {
    container.innerHTML = "<p>এখনো কোনো পণ্য প্রকাশিত হয়নি।</p>";
    return;
  }

  container.innerHTML = state.products.map(product => `
    <article class="product-card">

      <h3>${escapeHTML(product.name)}</h3>

      <p>${escapeHTML(product.description || "")}</p>

      <strong>
        ${escapeHTML(product.currency || "BDT")}
        ${escapeHTML(product.price)}
      </strong>

      <button data-cart-add="${escapeHTML(product.id)}">
        Add to Cart
      </button>

    </article>
  `).join("");
}


async function addProduct(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const name = textValue("productName");
  const price = Number(textValue("productPrice"));
  const description = textValue("productDescription");

  if (!name || !Number.isFinite(price) || price < 0) {
    return notify("সঠিক পণ্যের নাম ও দাম দিন।");
  }

  try {
    const productRef = push(db("products"));

    await set(productRef, {
      id: productRef.key,
      ownerUid: state.user.uid,

      name,
      price,
      currency: "BDT",
      description,

      status: "active",
      createdAt: Date.now()
    });

    notify("পণ্য প্রকাশিত হয়েছে।", "success");

    $("productName").value = "";
    $("productPrice").value = "";
    $("productDescription").value = "";

  } catch (error) {
    notify(firebaseError(error));
  }
}


async function addToCart(productId) {
  if (!requireLogin()) return;

  try {
    const target = db(
      `shopping_carts/${state.user.uid}/${productId}`
    );

    await runTransaction(target, current => ({
      quantity: (current?.quantity || 0) + 1,
      updatedAt: Date.now()
    }));

    notify("কার্টে যোগ হয়েছে।");

  } catch (error) {
    notify(firebaseError(error));
  }
}


function loadCart() {
  if (!state.user) return;

  listen(
    "cart",
    `shopping_carts/${state.user.uid}`,

    data => {
      state.cart = data || {};
      renderCart();
    }
  );
}


function renderCart() {
  const container = $("shoppingCart");

  if (!container) return;

  const items = Object.entries(state.cart);

  if (!items.length) {
    container.innerHTML = "<p>আপনার কার্ট খালি।</p>";
    return;
  }

  container.innerHTML = items.map(([id, item]) => {
    const product = state.products.find(p => p.id === id);

    return `
      <div class="cart-item">

        <span>${escapeHTML(product?.name || id)}</span>

        <span>
          Quantity: ${Number(item.quantity || 0)}
        </span>

        <button data-cart-remove="${escapeHTML(id)}">
          Remove
        </button>

      </div>
    `;
  }).join("");
}


async function removeCartItem(productId) {
  if (!requireLogin()) return;

  try {
    await remove(
      db(`shopping_carts/${state.user.uid}/${productId}`)
    );

    notify("কার্ট থেকে সরানো হয়েছে।");

  } catch (error) {
    notify(firebaseError(error));
  }
}


/* ============================================================
   16. MARKETPLACE SEARCH
   ============================================================ */

function initializeMarketplaceSearch() {
  const form = $("productSearchForm");
  const input = $("productSearchInput");

  if (!form || !input) return;

  form.addEventListener("submit", event => {
    event.preventDefault();

    const term = input.value.trim().toLowerCase();

    const filtered = state.products.filter(product =>
      product.name?.toLowerCase().includes(term) ||
      product.description?.toLowerCase().includes(term)
    );

    const container = $("marketplaceProducts");

    if (!container) return;

    container.innerHTML = filtered.map(product => `
      <article class="product-card">

        <h3>${escapeHTML(product.name)}</h3>

        <p>${escapeHTML(product.description || "")}</p>

        <strong>
          ${escapeHTML(product.currency || "BDT")}
          ${escapeHTML(product.price)}
        </strong>

        <button data-cart-add="${escapeHTML(product.id)}">
          Add to Cart
        </button>

      </article>
    `).join("");

    if (!filtered.length) {
      container.innerHTML = "<p>কোনো পণ্য পাওয়া যায়নি।</p>";
    }
  });
}


/* ============================================================
   17. AI ASSISTANT
   ============================================================ */

async function askAI(question) {
  if (!question?.trim()) return null;

  const output = $("aiResponse");

  if (output) {
    output.textContent = "AI উত্তর তৈরি করছে...";
  }

  try {
    const response = await fetch(AYNA.aiEndpoint, {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        message: question,
        language: "bn",
        userId: state.user?.uid || null
      })
    });

    if (!response.ok) {
      throw new Error(
        "AI backend error: " + response.status
      );
    }

    const result = await response.json();

    const answer =
      result.answer ||
      result.response ||
      result.message ||
      "AI উত্তর পাওয়া যায়নি।";

    if (output) {
      output.textContent = answer;
    }

    return answer;

  } catch (error) {
    console.error(error);

    if (output) {
      output.textContent =
        "AI সার্ভার বর্তমানে সংযুক্ত নয়।";
    }

    notify("AI Backend সংযুক্ত নেই।");

    return null;
  }
}


async function submitAI(event) {
  event?.preventDefault();

  const input = $("aiQuestion");

  if (!input) return;

  const question = input.value.trim();

  if (!question) return;

  await askAI(question);

  input.value = "";
}


/* ============================================================
   18. SETTINGS
   ============================================================ */

async function saveSettings(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const theme = $("themeSelect")?.value || "dark";
  const language = $("languageSelect")?.value || "bn";

  try {
    await set(
      db(`user_settings/${state.user.uid}`),
      {
        theme,
        language,
        updatedAt: Date.now()
      }
    );

    document.documentElement.dataset.theme = theme;

    notify("সেটিংস সংরক্ষণ হয়েছে।", "success");

  } catch (error) {
    notify(firebaseError(error));
  }
}


/* ============================================================
   19. RADIO / TV
   ============================================================ */

function initializeBroadcast() {
  if (window.AYNA_BROADCAST?.init) {
    window.AYNA_BROADCAST.init();
    return;
  }

  if (typeof window.AYNA_BROADCAST_INIT === "function") {
    window.AYNA_BROADCAST_INIT();
    return;
  }

  console.warn("broadcast.js সংযুক্ত পাওয়া যায়নি।");
}


/* ============================================================
   20. PAGE NAVIGATION
   ============================================================ */

function openPage(page) {
  const target = $(`page-${page}`);

  if (!target) {
    console.warn("Page not found:", page);
    return;
  }

  state.currentPage = page;

  $$(".app-page").forEach(element => {
    element.hidden = element.id !== `page-${page}`;
  });

  $$(".nav-item").forEach(element => {
    element.classList.toggle(
      "active",
      element.dataset.page === page
    );
  });

  switch (page) {
    case "home":
      loadFeed();
      break;

    case "profile":
      loadProfile();
      break;

    case "friends":
      loadFriends();
      break;

    case "media":
      loadMedia();
      break;

    case "marketplace":
      loadMarketplace();
      break;

    case "settings":
      break;

    case "chat":
      break;

    default:
      break;
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}


/* ============================================================
   21. EVENT DELEGATION
   ============================================================ */

document.addEventListener("click", async event => {
  const pageButton = event.target.closest("[data-page]");

  if (pageButton) {
    openPage(pageButton.dataset.page);
    return;
  }

  const postMenuButton =
    event.target.closest("[data-post-menu]");

  if (postMenuButton) {
    const id = postMenuButton.dataset.postMenu;
    const menu = $(`post-menu-${id}`);

    if (menu) {
      menu.hidden = !menu.hidden;
    }

    return;
  }

  const postAction = event.target.closest("[data-action]");

  if (postAction) {
    const action = postAction.dataset.action;
    const id = postAction.dataset.id;

    switch (action) {
      case "like":
        await toggleLike(id);
        break;

      case "save":
        await toggleSavePost(id);
        break;

      case "copy":
        await copyPost(id);
        break;

      case "edit":
        await editPost(id);
        break;

      case "delete":
        await deletePost(id);
        break;

      case "share":
        await sharePost(id);
        break;

      case "send-comment":
        await addComment(id);
        break;

      case "comment":
        $(`comment-${id}`)?.focus();
        break;
    }

    return;
  }

  const cartAdd = event.target.closest("[data-cart-add]");

  if (cartAdd) {
    await addToCart(cartAdd.dataset.cartAdd);
    return;
  }

  const cartRemove =
    event.target.closest("[data-cart-remove]");

  if (cartRemove) {
    await removeCartItem(cartRemove.dataset.cartRemove);
    return;
  }

  const friendRequest =
    event.target.closest("[data-friend-action='request']");

  if (friendRequest) {
    await sendFriendRequest(friendRequest.dataset.uid);
    return;
  }

  const chatUser = event.target.closest("[data-chat-user]");

  if (chatUser) {
    openConversation(chatUser.dataset.chatUser);
  }

});


/* ============================================================
   22. FORM CONNECTIONS
   ============================================================ */

function bindForm(id, callback) {
  $(id)?.addEventListener("submit", callback);
}

function bindClick(id, callback) {
  $(id)?.addEventListener("click", callback);
}

function initializeForms() {
  bindForm("registerForm", registerUser);
  bindForm("loginForm", loginUser);
  bindForm("resetPasswordForm", resetPassword);

  bindForm("postForm", createPost);
  bindForm("friendSearchForm", searchUsers);
  bindForm("messageForm", sendMessage);

  bindForm("mediaUploadForm", uploadMedia);
  bindForm("productForm", addProduct);
  bindForm("aiForm", submitAI);
  bindForm("settingsForm", saveSettings);

  bindClick("logoutButton", logoutUser);
  bindClick("editProfileButton", editProfile);

  initializeMarketplaceSearch();
  setupPasswordToggle();
}


/* ============================================================
   23. AUTH STATE OBSERVER
   ============================================================ */

function initializeAuth() {
  onAuthStateChanged(auth, async user => {
    stopAllListeners();

    state.user = user;

    if (!user) {
      state.profile = null;
      state.feed = [];
      state.friends = [];
      state.cart = {};

      openPage("login");

      return;
    }

    try {
      await loadProfile();
      await loadSavedPosts();

      openPage("home");

      loadFriends();
      loadCart();

    } catch (error) {
      console.error("Authentication initialization:", error);

      notify("অ্যাকাউন্ট প্রস্তুত করতে সমস্যা হয়েছে।");
    }
  });
}


/* ============================================================
   24. FIREBASE CONNECTION
   ============================================================ */

function initializeConnection() {
  onValue(
    db(".info/connected"),

    snapshot => {
      setStatus(snapshot.val() === true);
    },

    error => {
      console.error(error);
      setStatus(false);
    }
  );
}


/* ============================================================
   25. SWIPE NAVIGATION
   ============================================================ */

function initializeSwipeNavigation() {
  let startX = 0;
  let startY = 0;

  const pages = [
    "home",
    "profile",
    "friends",
    "chat",
    "media",
    "explore",
    "notifications",
    "settings"
  ];

  document.addEventListener("touchstart", event => {
    if (event.target.closest("input,textarea,select,video,audio")) {
      return;
    }

    const touch = event.changedTouches[0];

    startX = touch.clientX;
    startY = touch.clientY;

  }, { passive: true });


  document.addEventListener("touchend", event => {
    const touch = event.changedTouches[0];

    const deltaX = touch.clientX - startX;
    const deltaY = touch.clientY - startY;

    if (
      Math.abs(deltaX) < 100 ||
      Math.abs(deltaX) < Math.abs(deltaY)
    ) {
      return;
    }

    const current = pages.indexOf(state.currentPage);

    if (current < 0) return;

    const next = deltaX < 0
      ? current + 1
      : current - 1;

    if (pages[next]) {
      openPage(pages[next]);
    }

  }, { passive: true });
}


/* ============================================================
   26. SERVICE WORKER
   ============================================================ */

async function initializeServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  try {
    const registration =
      await navigator.serviceWorker.register(
        "/service-worker.js"
      );

    console.info(
      "AYNA BOOK Service Worker registered.",
      registration.scope
    );

    await registration.update();

  } catch (error) {
    console.warn(
      "Service Worker unavailable:",
      error
    );
  }
}


/* ============================================================
   27. INITIALIZATION
   ============================================================ */

async function initializeAYNA() {
  if (state.initialized) return;

  state.initialized = true;

  try {
    showLoading(true, "AYNA BOOK চালু হচ্ছে...");

    await authReady;

    initializeForms();
    initializeConnection();
    initializeSwipeNavigation();

    initializeBroadcast();

    await initializeServiceWorker();

    initializeAuth();

    console.info(
      "AYNA BOOK initialized:",
      AYNA.version
    );

  } catch (error) {
    console.error(
      "AYNA BOOK initialization failed:",
      error
    );

    notify(firebaseError(error));

  } finally {
    showLoading(false);
  }
}


/* ============================================================
   28. GLOBAL APPLICATION API
   ============================================================ */

window.AYNA_BOOK = Object.freeze({
  version: AYNA.version,

  openPage,

  login: loginUser,
  register: registerUser,
  logout: logoutUser,

  createPost,
  editPost,
  deletePost,
  copyPost,
  sharePost,

  toggleLike,
  toggleSavePost,
  addComment,

  searchUsers,
  sendFriendRequest,
  acceptFriendRequest,

  sendMessage,
  uploadMedia,

  addProduct,
  addToCart,
  removeCartItem,

  askAI,
  saveSettings
});


/* ============================================================
   29. START
   ============================================================ */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeAYNA,
    { once: true }
  );
} else {
  initializeAYNA();
}
