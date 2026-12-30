
/* ============================================================
   AYNA BOOK — ADVANCED APPLICATION ENGINE
   File: app.js
   Firebase SDK: 12.6.0

   Modules:
   Authentication, Profile, Feed, Posts, Likes, Media,
   Friends, Friend Requests, Groups, Chat, Search,
   Marketplace, AI Gateway, Settings, Notifications,
   Firebase Connection Monitor, PWA, Error Handling.

   ============================================================ */

import {
  app,
  auth,
  authReady,
  database,
  storage,
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  runTransaction,
  databaseTimestamp,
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
  version: "3.0.0",
  maxPostLength: 10000,
  maxMediaSize: 100 * 1024 * 1024,
  feedLimit: 30,
  searchLimit: 100,
  messageLimit: 100,
  aiEndpoint: "/api/ai/assistant"
});

const state = {
  user: null,
  profile: null,
  page: "home",
  feedUnsubscribe: null,
  chatUnsubscribe: null,
  conversationUnsubscribe: null,
  connectionUnsubscribe: null,
  isPublishing: false,
  selectedConversation: null,
  selectedMediaFilter: "all",
  feedPosts: [],
  currentMessages: [],
  connection: false
};

const $ = id => document.getElementById(id);

const safeText = value => String(value ?? "");

function escapeHTML(value = "") {
  return safeText(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function toast(message) {
  const el = $("appToast");

  if (!el) {
    console.log(message);
    return;
  }

  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.classList.remove("show");
  }, 3500);
}

function status(id, message) {
  if ($(id)) $(id).textContent = message;
}

function loading(show) {
  if ($("appLoading")) {
    $("appLoading").hidden = !show;
  }
}

function requireLogin() {
  if (state.user) return true;

  openAuth();
  toast("প্রথমে লগইন করুন।");
  return false;
}

function firebaseError(error) {
  const messages = {
    "PERMISSION_DENIED": "Firebase Database অনুমতি নেই।",
    "storage/unauthorized": "Firebase Storage অনুমতি নেই।",
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "সঠিক ইমেইল লিখুন।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };

  return messages[error?.code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে।";
}

function safeUnsubscribe(name) {
  if (typeof state[name] === "function") {
    state[name]();
  }

  state[name] = null;
}

function databasePath(path) {
  return ref(database, path);
}

function makeId() {
  return push(ref(database, "_ids")).key;
}

/* ============================================================
   2. FIREBASE CONNECTION LIGHT
   ============================================================ */

function updateConnection(connected) {
  state.connection = connected === true;

  const light = $("onlineIndicator");

  if (!light) return;

  light.classList.toggle("online", state.connection);
  light.classList.toggle("offline", !state.connection);

  light.title = state.connection
    ? "Firebase সংযোগ সক্রিয়"
    : "Firebase সংযোগ বিচ্ছিন্ন";

  light.setAttribute(
    "aria-label",
    state.connection
      ? "Firebase connected"
      : "Firebase disconnected"
  );
}

function initializeConnectionMonitor() {
  safeUnsubscribe("connectionUnsubscribe");

  state.connectionUnsubscribe = onValue(
    databasePath(".info/connected"),
    snapshot => {
      updateConnection(snapshot.val() === true);
    },
    error => {
      console.error("Connection monitor:", error);
      updateConnection(false);
    }
  );
}

/* ============================================================
   3. NAVIGATION
   ============================================================ */

function openPage(pageName) {
  const page = $(`page-${pageName}`);

  if (!page) {
    toast("পেজ পাওয়া যায়নি।");
    return;
  }

  document.querySelectorAll(".app-page").forEach(item => {
    item.classList.remove("active");
  });

  page.classList.add("active");
  state.page = pageName;

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  closeMenu();

  const loaders = {
    home: loadFeed,
    profile: loadProfile,
    friends: loadFriends,
    chat: loadConversations,
    media: loadMediaGallery,
    marketplace: loadMarketplace,
    explore: loadExplore
  };

  if (loaders[pageName]) {
    loaders[pageName]();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openMenu() {
  $("sideMenu")?.classList.add("open");
  $("sideMenu")?.setAttribute("aria-hidden", "false");
  $("menuToggle")?.setAttribute("aria-expanded", "true");
}

function closeMenu() {
  $("sideMenu")?.classList.remove("open");
  $("sideMenu")?.setAttribute("aria-hidden", "true");
  $("menuToggle")?.setAttribute("aria-expanded", "false");
}

$("menuToggle")?.addEventListener("click", openMenu);
$("closeMenu")?.addEventListener("click", closeMenu);

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

/* ============================================================
   4. AUTHENTICATION
   ============================================================ */

function openAuth() {
  if ($("authModal")) $("authModal").hidden = false;
}

function closeAuth() {
  if ($("authModal")) $("authModal").hidden = true;
}

$("closeAuthModal")?.addEventListener("click", closeAuth);

$("showLogin")?.addEventListener("click", () => {
  $("loginForm").hidden = false;
  $("registerForm").hidden = true;
  status("authStatus", "");
});

$("showRegister")?.addEventListener("click", () => {
  $("loginForm").hidden = true;
  $("registerForm").hidden = false;
  status("authStatus", "");
});

$("registerForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;
  const confirm = $("confirmPassword").value;

  if (password !== confirm) {
    status("authStatus", "পাসওয়ার্ড মিলছে না।");
    return;
  }

  if (!$("acceptTerms").checked) {
    status("authStatus", "শর্তাবলি গ্রহণ করুন।");
    return;
  }

  try {
    loading(true);
    await authReady;

    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(result.user, {
      displayName: name
    });

    await set(databasePath(`users/${result.user.uid}`), {
      uid: result.user.uid,
      name,
      email,
      username: "",
      bio: "",
      photoURL: "",
      createdAt: Date.now(),
      accountStatus: "active"
    });

    await sendEmailVerification(result.user);

    closeAuth();
    toast("অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাই করুন।");

  } catch (error) {
    console.error(error);
    status("authStatus", firebaseError(error));
  } finally {
    loading(false);
  }
});

$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  try {
    loading(true);
    await authReady;

    await signInWithEmailAndPassword(
      auth,
      $("loginEmail").value.trim(),
      $("loginPassword").value
    );

    closeAuth();
    toast("লগইন সফল হয়েছে।");

  } catch (error) {
    status("authStatus", firebaseError(error));
  } finally {
    loading(false);
  }
});

async function logout() {
  try {
    await signOut(auth);
    closeMenu();
    toast("লগআউট সফল হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
}

$("menuLogout")?.addEventListener("click", logout);
$("logoutBtn")?.addEventListener("click", logout);

$("forgotPasswordBtn")?.addEventListener("click", async () => {
  const email = $("loginEmail").value.trim();

  if (!email) {
    toast("প্রথমে ইমেইল লিখুন।");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    toast("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
});

$("verifyEmailBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  try {
    await sendEmailVerification(state.user);
    toast("যাচাইকরণ ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
});

$("resetPasswordBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  try {
    await sendPasswordResetEmail(auth, state.user.email);
    toast("রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
});

/* ============================================================
   5. AUTH STATE AND USER PROFILE
   ============================================================ */

onAuthStateChanged(auth, async user => {
  state.user = user || null;

  safeUnsubscribe("feedUnsubscribe");
  safeUnsubscribe("chatUnsubscribe");
  safeUnsubscribe("conversationUnsubscribe");

  if (!user) {
    state.profile = null;
    updateUserInterface(null);
    openAuth();
    return;
  }

  closeAuth();
  updateUserInterface(user);

  try {
    await loadProfile();
    loadFeed();
    loadFriends();
    loadConversations();
    loadSettings();
  } catch (error) {
    console.error("User initialization:", error);
  }
});

function updateUserInterface(user) {
  const name = user?.displayName || "AYNA BOOK User";

  if ($("composerUsername")) {
    $("composerUsername").textContent = name;
  }

  if ($("profileName")) {
    $("profileName").textContent = name;
  }

  if ($("profileUsername")) {
    $("profileUsername").textContent = user
      ? `@${user.uid.slice(0, 10)}`
      : "@username";
  }
}

/* ============================================================
   6. PROFILE MODULE
   ============================================================ */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      databasePath(`users/${state.user.uid}`)
    );

    state.profile = snapshot.val() || {};

    const p = state.profile;

    if ($("displayName")) $("displayName").value = p.name || "";
    if ($("username")) $("username").value = p.username || "";
    if ($("bio")) $("bio").value = p.bio || "";
    if ($("location")) $("location").value = p.location || "";
    if ($("website")) $("website").value = p.website || "";

    if (p.photoURL && $("profileAvatar")) {
      $("profileAvatar").innerHTML =
        `<img class="profile-avatar" src="${escapeHTML(p.photoURL)}" alt="Profile">`;
    }

    if (p.coverURL && $("coverPhoto")) {
      $("coverPhoto").style.backgroundImage =
        `url("${p.coverURL}")`;
      $("coverPhoto").style.backgroundSize = "cover";
    }

  } catch (error) {
    console.error("Profile load:", error);
  }
}

$("profileForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!requireLogin()) return;

  const profile = {
    name: $("displayName").value.trim(),
    username: $("username").value.trim().replace(/^@/, ""),
    bio: $("bio").value.trim(),
    location: $("location").value.trim(),
    website: $("website").value.trim(),
    updatedAt: Date.now()
  };

  try {
    await update(
      databasePath(`users/${state.user.uid}`),
      profile
    );

    await updateProfile(state.user, {
      displayName: profile.name
    });

    state.profile = { ...state.profile, ...profile };
    updateUserInterface(state.user);

    toast("প্রোফাইল আপডেট হয়েছে।");

  } catch (error) {
    toast(firebaseError(error));
  }
});

/* ============================================================
   7. STORAGE UPLOAD ENGINE
   ============================================================ */

async function uploadMedia(file, folder = "media") {
  if (!requireLogin()) {
    throw new Error("Login required");
  }

  if (!(file instanceof File)) {
    throw new Error("সঠিক ফাইল নির্বাচন করুন।");
  }

  if (file.size > AYNA.maxMediaSize) {
    throw new Error("ফাইল ১০০ MB-এর বেশি হতে পারবে না।");
  }

  const allowed = [
    "image/jpeg", "image/png", "image/webp", "image/gif",
    "video/mp4", "video/webm",
    "audio/mpeg", "audio/wav", "audio/ogg", "audio/mp4"
  ];

  if (!allowed.includes(file.type)) {
    throw new Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path =
    `${folder}/${state.user.uid}/${Date.now()}-${safeName}`;

  const fileRef = storageRef(storage, path);
  const task = uploadBytesResumable(fileRef, file);

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      snapshot => {
        const progress = Math.round(
          snapshot.bytesTransferred /
          snapshot.totalBytes * 100
        );

        status(
          "postStatus",
          `আপলোড হচ্ছে ${progress}%`
        );
      },
      reject,
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);

          resolve({
            name: file.name,
            type: file.type,
            size: file.size,
            url,
            storagePath: path
          });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

/* ============================================================
   8. POST CREATION AND MEDIA
   ============================================================ */

const postFileInputs = [
  "imageInput",
  "videoInput",
  "audioInput"
];

function getPostFiles() {
  return postFileInputs.flatMap(id =>
    [...($(id)?.files || [])]
  );
}

$("publishPost")?.addEventListener("click", publishPost);

async function publishPost() {
  if (!requireLogin() || state.isPublishing) return;

  const text = $("postText").value.trim();
  const audience = $("postAudience").value;
  const files = getPostFiles();

  if (!text && !files.length) {
    toast("পোস্ট লিখুন অথবা মিডিয়া নির্বাচন করুন।");
    return;
  }

  if (text.length > AYNA.maxPostLength) {
    toast("পোস্টের দৈর্ঘ্য বেশি হয়েছে।");
    return;
  }

  state.isPublishing = true;
  $("publishPost").disabled = true;

  try {
    loading(true);

    const media = [];

    for (const file of files) {
      media.push(await uploadMedia(file, "user-media"));
    }

    const postRef = push(databasePath("posts"));

    const post = {
      postId: postRef.key,
      authorUid: state.user.uid,
      authorName: state.user.displayName || "AYNA User",
      authorPhoto: state.user.photoURL || "",
      text,
      audience,
      media,
      createdAt: Date.now(),
      serverCreatedAt: databaseTimestamp(),
      likes: {},
      commentsCount: 0,
      status: "published"
    };

    await set(postRef, post);

    $("postText").value = "";
    postFileInputs.forEach(id => {
      if ($(id)) $(id).value = "";
    });

    if ($("selectedMedia")) {
      $("selectedMedia").textContent = "";
    }

    toast("পোস্ট প্রকাশিত হয়েছে।");
    loadFeed();

  } catch (error) {
    console.error("Publish:", error);
    status("postStatus", firebaseError(error));
  } finally {
    state.isPublishing = false;
    $("publishPost").disabled = false;
    loading(false);
  }
}

/* Preview selected files */

postFileInputs.forEach(id => {
  $(id)?.addEventListener("change", () => {
    const target = $("selectedMedia");
    if (!target) return;

    const files = getPostFiles();

    target.textContent = files
      .map(file => `${file.name} (${Math.round(file.size / 1024)} KB)`)
      .join(" • ");
  });
});

/* ============================================================
   9. REALTIME FEED AND PAGINATION
   ============================================================ */

function loadFeed() {
  if (!state.user || !$("feedContainer")) return;

  safeUnsubscribe("feedUnsubscribe");

  const feedQuery = query(
    databasePath("posts"),
    orderByChild("createdAt"),
    limitToLast(AYNA.feedLimit)
  );

  state.feedUnsubscribe = onValue(
    feedQuery,
    snapshot => {
      const posts = [];

      snapshot.forEach(child => {
        const post = child.val();

        if (!post || post.status !== "published") return;

        const own = post.authorUid === state.user.uid;
        const publicPost = post.audience === "public";

        if (own || publicPost) posts.push(post);
      });

      posts.sort((a, b) => b.createdAt - a.createdAt);
      state.feedPosts = posts;

      renderFeed(posts);
    },
    error => {
      console.error("Feed:", error);
      $("feedContainer").textContent = firebaseError(error);
    }
  );
}

function renderFeed(posts) {
  const container = $("feedContainer");
  if (!container) return;

  container.innerHTML = posts.length
    ? posts.map(renderPost).join("")
    : "<p>এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি প্রকাশ করুন।</p>";

  if ($("profilePostCount")) {
    $("profilePostCount").textContent =
      posts.filter(p => p.authorUid === state.user?.uid).length;
  }
}

function renderPost(post) {
  const mediaHTML = (post.media || []).map(item => {
    const url = escapeHTML(item.url || "");

    if (item.type?.startsWith("image/")) {
      return `<img class="post-media" src="${url}" alt="Post image" loading="lazy">`;
    }

    if (item.type?.startsWith("video/")) {
      return `<video class="post-media" src="${url}" controls playsinline></video>`;
    }

    if (item.type?.startsWith("audio/")) {
      return `<audio src="${url}" controls></audio>`;
    }

    return "";
  }).join("");

  const liked = Boolean(post.likes?.[state.user?.uid]);
  const likeCount = Object.keys(post.likes || {}).length;

  return `
    <article class="post-card" data-post-id="${escapeHTML(post.postId)}">
      <div class="post-header">
        <img class="post-avatar"
          src="${escapeHTML(post.authorPhoto || "")}"
          alt=""
          onerror="this.style.display='none'">
        <div>
          <strong class="post-author">${escapeHTML(post.authorName || "AYNA User")}</strong>
          <div class="post-time">${new Date(post.createdAt || Date.now()).toLocaleString()}</div>
        </div>
      </div>

      <div class="post-content">${escapeHTML(post.text || "")}</div>
      ${mediaHTML}

      <div class="post-actions">
        <button class="gold-button" data-like="${escapeHTML(post.postId)}">
          ${liked ? "♥" : "♡"} ${likeCount}
        </button>
        <button class="gold-button" data-share="${escapeHTML(post.postId)}">
          Share ↗
        </button>
        <button class="gold-button" data-comment="${escapeHTML(post.postId)}">
          Comment
        </button>
      </div>
    </article>
  `;
}

$("feedContainer")?.addEventListener("click", async event => {
  const like = event.target.closest("[data-like]");
  const share = event.target.closest("[data-share]");
  const comment = event.target.closest("[data-comment]");

  if (like) await toggleLike(like.dataset.like);

  if (share) {
    const url = `${location.origin}${location.pathname}#post-${share.dataset.share}`;

    try {
      await navigator.clipboard.writeText(url);
      toast("পোস্টের লিংক কপি হয়েছে।");
    } catch {
      toast(url);
    }
  }

  if (comment) {
    openCommentPrompt(comment.dataset.comment);
  }
});

async function toggleLike(postId) {
  if (!requireLogin()) return;

  const likeRef = databasePath(
    `posts/${postId}/likes/${state.user.uid}`
  );

  try {
    await runTransaction(likeRef, current => {
      return current ? null : true;
    });
  } catch (error) {
    toast(firebaseError(error));
  }
}

async function openCommentPrompt(postId) {
  if (!requireLogin()) return;

  const text = prompt("আপনার মন্তব্য লিখুন:");
  if (!text?.trim()) return;

  try {
    const commentRef = push(
      databasePath(`post_comments/${postId}`)
    );

    await set(commentRef, {
      commentId: commentRef.key,
      authorUid: state.user.uid,
      authorName: state.user.displayName || "AYNA User",
      text: text.trim(),
      createdAt: Date.now()
    });

    await update(databasePath(`posts/${postId}`), {
      commentsCount: (state.feedPosts.find(p => p.postId === postId)?.commentsCount || 0) + 1
    });

    toast("মন্তব্য প্রকাশিত হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
}

$("loadMorePosts")?.addEventListener("click", () => {
  toast("বর্তমান ফিডে সর্বশেষ ৩০টি পোস্ট দেখানো হচ্ছে। উন্নত পেজিনেশনের জন্য অতিরিক্ত cursor ব্যবস্থা প্রয়োজন।");
});

/* ============================================================
   10. MEDIA GALLERY
   ============================================================ */

async function loadMediaGallery() {
  if (!state.user || !$("mediaGallery")) return;

  $("mediaGallery").textContent = "মিডিয়া লোড হচ্ছে...";

  try {
    const snapshot = await get(
      query(
        databasePath("media"),
        orderByChild("createdAt"),
        limitToLast(100)
      )
    );

    const items = [];

    snapshot.forEach(child => {
      const item = child.val();

      if (
        item.ownerUid === state.user.uid &&
        (
          state.selectedMediaFilter === "all" ||
          item.type?.startsWith(state.selectedMediaFilter + "/")
        )
      ) {
        items.push(item);
      }
    });

    items.reverse();

    $("mediaGallery").innerHTML = items.map(item => {
      const url = escapeHTML(item.url || "");

      if (item.type?.startsWith("image/")) {
        return `<img src="${url}" alt="Media" loading="lazy">`;
      }

      if (item.type?.startsWith("video/")) {
        return `<video src="${url}" controls playsinline></video>`;
      }

      if (item.type?.startsWith("audio/")) {
        return `<audio src="${url}" controls></audio>`;
      }

      return "";
    }).join("") || "<p>কোনো মিডিয়া নেই।</p>";

  } catch (error) {
    console.error(error);
    $("mediaGallery").textContent = firebaseError(error);
  }
}

$("mediaUploadInput")?.addEventListener("change", async event => {
  if (!requireLogin()) return;

  const files = [...event.target.files];

  try {
    loading(true);

    for (const file of files) {
      const uploaded = await uploadMedia(file, "user-media");
      const mediaRef = push(databasePath("media"));

      await set(mediaRef, {
        ...uploaded,
        ownerUid: state.user.uid,
        createdAt: Date.now()
      });
    }

    status("mediaUploadStatus", "মিডিয়া আপলোড সম্পন্ন হয়েছে।");
    await loadMediaGallery();

  } catch (error) {
    status("mediaUploadStatus", firebaseError(error));
  } finally {
    loading(false);
    event.target.value = "";
  }
});

document.querySelectorAll("[data-media-filter]").forEach(button => {
  button.addEventListener("click", () => {
    state.selectedMediaFilter = button.dataset.mediaFilter;
    loadMediaGallery();
  });
});

/* ============================================================
   11. PROFILE PHOTO AND COVER
   ============================================================ */

async function uploadProfileImage(file, type) {
  if (!requireLogin()) return;

  try {
    loading(true);

    const uploaded = await uploadMedia(file, "profile-media");
    const field = type === "cover" ? "coverURL" : "photoURL";

    await update(
      databasePath(`users/${state.user.uid}`),
      {
        [field]: uploaded.url,
        updatedAt: Date.now()
      }
    );

    if (type === "cover" && $("coverPhoto")) {
      $("coverPhoto").style.backgroundImage =
        `url("${uploaded.url}")`;
      $("coverPhoto").style.backgroundSize = "cover";
    }

    if (type === "avatar" && $("profileAvatar")) {
      $("profileAvatar").innerHTML =
        `<img class="profile-avatar" src="${escapeHTML(uploaded.url)}" alt="Profile">`;
    }

    if (type === "avatar") {
      await updateProfile(state.user, {
        photoURL: uploaded.url
      });
    }

    toast("ছবি আপডেট হয়েছে।");

  } catch (error) {
    toast(firebaseError(error));
  } finally {
    loading(false);
  }
}

$("profilePhotoInput")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (file) uploadProfileImage(file, "avatar");
});

$("coverInput")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (file) uploadProfileImage(file, "cover");
});

/* ============================================================
   12. FRIENDS AND REQUESTS
   ============================================================ */

async function loadFriends() {
  if (!state.user) return;

  try {
    const [requestSnap, friendSnap] = await Promise.all([
      get(databasePath(`friend_requests/${state.user.uid}`)),
      get(databasePath(`friends/${state.user.uid}`))
    ]);

    renderFriendRequests(requestSnap.val() || {});
    renderFriendList(friendSnap.val() || {});

    if ($("followerCount")) {
      $("followerCount").textContent =
        Object.keys(friendSnap.val() || {}).length;
    }

  } catch (error) {
    console.error("Friends:", error);
  }
}

function renderFriendRequests(requests) {
  const box = $("friendRequests");
  if (!box) return;

  const entries = Object.entries(requests);

  box.innerHTML = entries.length
    ? entries.map(([uid, data]) => `
      <div class="friend-item">
        <strong>${escapeHTML(data.name || "AYNA User")}</strong>
        <button class="gold-button" data-accept-friend="${escapeHTML(uid)}">Accept</button>
        <button class="gold-button" data-reject-friend="${escapeHTML(uid)}">Reject</button>
      </div>
    `).join("")
    : "<p>কোনো নতুন অনুরোধ নেই।</p>";
}

function renderFriendList(friends) {
  const box = $("peopleResults");
  if (!box) return;

  const entries = Object.entries(friends);

  if (entries.length) {
    box.innerHTML = entries.map(([uid, data]) => `
      <div class="friend-item">
        <strong>${escapeHTML(data.name || "AYNA User")}</strong>
        <button class="gold-button" data-open-chat="${escapeHTML(uid)}">Message</button>
      </div>
    `).join("");
  }
}

$("peopleResults")?.addEventListener("click", event => {
  const button = event.target.closest("[data-open-chat]");
  if (!button) return;

  openConversation(button.dataset.openChat);
});

$("friendRequests")?.addEventListener("click", async event => {
  const accept = event.target.closest("[data-accept-friend]");
  const reject = event.target.closest("[data-reject-friend]");

  if (accept) await acceptFriend(accept.dataset.acceptFriend);
  if (reject) await rejectFriend(reject.dataset.rejectFriend);
});

async function acceptFriend(uid) {
  if (!requireLogin()) return;

  try {
    const myUid = state.user.uid;

    const requestSnap = await get(
      databasePath(`friend_requests/${myUid}/${uid}`)
    );

    if (!requestSnap.exists()) return;

    const request = requestSnap.val();

    const updates = {};

    updates[`friends/${myUid}/${uid}`] = {
      uid,
      name: request.name || "AYNA User",
      since: Date.now()
    };

    updates[`friends/${uid}/${myUid}`] = {
      uid: myUid,
      name: state.user.displayName || "AYNA User",
      since: Date.now()
    };

    updates[`friend_requests/${myUid}/${uid}`] = null;

    await update(databasePath(""), updates);

    toast("বন্ধুত্ব গ্রহণ করা হয়েছে।");
    loadFriends();

  } catch (error) {
    toast(firebaseError(error));
  }
}

async function rejectFriend(uid) {
  if (!requireLogin()) return;

  try {
    await remove(
      databasePath(`friend_requests/${state.user.uid}/${uid}`)
    );

    loadFriends();
    toast("অনুরোধ প্রত্যাখ্যান করা হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
}

async function searchPeople(term) {
  if (!requireLogin()) return;

  const box = $("peopleResults");
  if (!box) return;

  box.textContent = "অনুসন্ধান চলছে...";

  try {
    const snapshot = await get(
      query(
        databasePath("users"),
        limitToLast(AYNA.searchLimit)
      )
    );

    const results = [];

    snapshot.forEach(child => {
      const person = child.val();

      if (
        person.uid !== state.user.uid &&
        `${person.name || ""} ${person.username || ""}`
          .toLowerCase()
          .includes(term.toLowerCase())
      ) {
        results.push(person);
      }
    });

    box.innerHTML = results.length
      ? results.map(person => `
        <div class="friend-item">
          <strong>${escapeHTML(person.name || "AYNA User")}</strong>
          <p>@${escapeHTML(person.username || "")}</p>
          <button class="gold-button" data-add-friend="${escapeHTML(person.uid)}">Add Friend</button>
        </div>
      `).join("")
      : "<p>কোনো ব্যবহারকারী পাওয়া যায়নি।</p>";

  } catch (error) {
    box.textContent = firebaseError(error);
  }
}

$("searchPeopleBtn")?.addEventListener("click", () => {
  const term = $("peopleSearch").value.trim();

  if (!term) {
    toast("নাম লিখুন।");
    return;
  }

  searchPeople(term);
});

$("peopleResults")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-add-friend]");
  if (!button || !requireLogin()) return;

  const uid = button.dataset.addFriend;

  try {
    await set(
      databasePath(`friend_requests/${uid}/${state.user.uid}`),
      {
        uid: state.user.uid,
        name: state.user.displayName || "AYNA User",
        createdAt: Date.now()
      }
    );

    toast("বন্ধুত্বের অনুরোধ পাঠানো হয়েছে।");
    button.disabled = true;
    button.textContent = "Request Sent";

  } catch (error) {
    toast(firebaseError(error));
  }
});

/* ============================================================
   13. GROUPS
   ============================================================ */

async function loadGroups() {
  if (!state.user || !$("groupsContainer")) return;

  try {
    const snapshot = await get(
      query(databasePath("groups"), limitToLast(50))
    );

    const groups = [];

    snapshot.forEach(child => {
      const group = child.val();
      groups.push(group);
    });

    $("groupsContainer").innerHTML = groups.map(group => `
      <div class="explore-item">
        <strong>${escapeHTML(group.name)}</strong>
        <p>${escapeHTML(group.description || "")}</p>
        <button class="gold-button" data-join-group="${escapeHTML(group.groupId)}">Join</button>
      </div>
    `).join("") || "<p>এখনো কোনো গ্রুপ নেই।</p>";

  } catch (error) {
    console.error(error);
  }
}

$("createGroupBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const name = prompt("গ্রুপের নাম লিখুন:");
  if (!name?.trim()) return;

  const description = prompt("গ্রুপের বিবরণ লিখুন:") || "";

  try {
    const groupRef = push(databasePath("groups"));

    await set(groupRef, {
      groupId: groupRef.key,
      name: name.trim(),
      description: description.trim(),
      ownerUid: state.user.uid,
      members: {
        [state.user.uid]: true
      },
      createdAt: Date.now()
    });

    toast("গ্রুপ তৈরি হয়েছে।");
    loadGroups();

  } catch (error) {
    toast(firebaseError(error));
  }
});

$("groupsContainer")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-join-group]");
  if (!button || !requireLogin()) return;

  try {
    await set(
      databasePath(`groups/${button.dataset.joinGroup}/members/${state.user.uid}`),
      true
    );

    toast("গ্রুপে যোগ দিয়েছেন।");
    button.disabled = true;
    button.textContent = "Joined";

  } catch (error) {
    toast(firebaseError(error));
  }
});

/* ============================================================
   14. CHAT AND MESSAGING
   ============================================================ */

function conversationId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

async function openConversation(otherUid) {
  if (!requireLogin()) return;
  if (otherUid === state.user.uid) return;

  const id = conversationId(state.user.uid, otherUid);

  state.selectedConversation = id;

  openPage("chat");

  if ($("chatHeader")) {
    $("chatHeader").textContent = `Conversation: ${otherUid}`;
  }

  safeUnsubscribe("conversationUnsubscribe");

  const messagesQuery = query(
    databasePath(`messages/${id}`),
    orderByChild("createdAt"),
    limitToLast(AYNA.messageLimit)
  );

  state.conversationUnsubscribe = onValue(
    messagesQuery,
    snapshot => {
      const messages = [];

      snapshot.forEach(child => {
        messages.push(child.val());
      });

      state.currentMessages = messages;
      renderMessages(messages);
    },
    error => {
      console.error("Messages:", error);
      toast(firebaseError(error));
    }
  );
}

function renderMessages(messages) {
  const box = $("messageContainer");
  if (!box) return;

  box.innerHTML = messages.map(message => `
    <div class="chat-message ${message.senderUid === state.user?.uid ? "mine" : ""}">
      <p>${escapeHTML(message.text || "")}</p>
      <small>${new Date(message.createdAt || Date.now()).toLocaleTimeString()}</small>
    </div>
  `).join("");

  box.scrollTop = box.scrollHeight;
}

$("messageForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!requireLogin()) return;

  if (!state.selectedConversation) {
    toast("প্রথমে একটি conversation নির্বাচন করুন।");
    return;
  }

  const text = $("messageInput").value.trim();
  const file = $("chatMediaInput")?.files?.[0];

  if (!text && !file) return;

  try {
    let media = null;

    if (file) {
      media = await uploadMedia(file, "chat-media");
    }

    const messageRef = push(
      databasePath(`messages/${state.selectedConversation}`)
    );

    const message = {
      messageId: messageRef.key,
      senderUid: state.user.uid,
      senderName: state.user.displayName || "AYNA User",
      text,
      media,
      createdAt: Date.now()
    };

    await set(messageRef, message);

    const participants = state.selectedConversation.split("_");

    const summary = {
      lastMessage: text || "Media",
      lastMessageAt: Date.now(),
      participants
    };

    for (const uid of participants) {
      await update(
        databasePath(`conversations/${uid}/${state.selectedConversation}`),
        summary
      );
    }

    $("messageInput").value = "";
    if ($("chatMediaInput")) $("chatMediaInput").value = "";

  } catch (error) {
    toast(firebaseError(error));
  }
});

async function loadConversations() {
  if (!state.user || !$("conversationList")) return;

  safeUnsubscribe("chatUnsubscribe");

  state.chatUnsubscribe = onValue(
    databasePath(`conversations/${state.user.uid}`),
    snapshot => {
      const conversations = [];

      snapshot.forEach(child => {
        conversations.push({
          id: child.key,
          ...child.val()
        });
      });

      conversations.sort((a, b) =>
        (b.lastMessageAt || 0) - (a.lastMessageAt || 0)
      );

      $("conversationList").innerHTML = conversations.map(item => {
        const otherUid = (item.participants || [])
          .find(uid => uid !== state.user.uid) || "";

        return `
          <button class="gold-action"
            data-conversation="${escapeHTML(otherUid)}">
            ${escapeHTML(item.lastMessage || "New conversation")}
          </button>
        `;
      }).join("") || "<p>কোনো conversation নেই।</p>";
    },
    error => {
      console.error(error);
    }
  );
}

$("conversationList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-conversation]");
  if (button) openConversation(button.dataset.conversation);
});

$("peopleResults")?.addEventListener("click", event => {
  const button = event.target.closest("[data-open-chat]");
  if (button) openConversation(button.dataset.openChat);
});

/* ============================================================
   15. GLOBAL SEARCH
   ============================================================ */

async function globalSearch(term) {
  if (!requireLogin()) return;

  const box = $("exploreResults");
  if (!box) return;

  box.textContent = "অনুসন্ধান চলছে...";

  try {
    const [postsSnap, usersSnap] = await Promise.all([
      get(query(databasePath("posts"), limitToLast(100))),
      get(query(databasePath("users"), limitToLast(100)))
    ]);

    const results = [];

    postsSnap.forEach(child => {
      const post = child.val();

      if (
        post.status === "published" &&
        (
          post.audience === "public" ||
          post.authorUid === state.user.uid
        ) &&
        `${post.text || ""} ${post.authorName || ""}`
          .toLowerCase().includes(term.toLowerCase())
      ) {
        results.push({
          type: "post",
          title: post.authorName || "Post",
          text: post.text || ""
        });
      }
    });

    usersSnap.forEach(child => {
      const user = child.val();

      if (
        user.uid !== state.user.uid &&
        `${user.name || ""} ${user.username || ""}`
          .toLowerCase().includes(term.toLowerCase())
      ) {
        results.push({
          type: "user",
          title: user.name || "AYNA User",
          text: `@${user.username || ""}`
        });
      }
    });

    box.innerHTML = results.map(item => `
      <div class="explore-item">
        <strong>${escapeHTML(item.type)}: ${escapeHTML(item.title)}</strong>
        <p>${escapeHTML(item.text)}</p>
      </div>
    `).join("") || "<p>কোনো ফলাফল পাওয়া যায়নি।</p>";

  } catch (error) {
    box.textContent = firebaseError(error);
  }
}

$("globalSearchForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const term = $("globalSearchInput").value.trim();
  if (term) globalSearch(term);
});

/* ============================================================
   16. MARKETPLACE
   ============================================================ */

async function loadMarketplace() {
  if (!$("marketplaceProducts")) return;

  try {
    const snapshot = await get(
      query(databasePath("products"), limitToLast(100))
    );

    const products = [];

    snapshot.forEach(child => {
      const product = child.val();

      if (product.status === "published") {
        products.push(product);
      }
    });

    products.reverse();

    $("marketplaceProducts").innerHTML = products.map(product => `
      <div class="market-item">
        ${product.imageURL
          ? `<img src="${escapeHTML(product.imageURL)}" alt="Product">`
          : ""}
        <h3>${escapeHTML(product.name)}</h3>
        <p>${escapeHTML(product.description || "")}</p>
        <strong>${escapeHTML(product.price || "")}</strong>
        <button class="gold-button"
          data-add-cart="${escapeHTML(product.productId)}">Add to Cart</button>
      </div>
    `).join("") || "<p>কোনো পণ্য প্রকাশিত হয়নি।</p>";

  } catch (error) {
    $("marketplaceProducts").textContent = firebaseError(error);
  }
}

$("addProductBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const name = prompt("পণ্যের নাম:");
  if (!name?.trim()) return;

  const price = prompt("পণ্যের মূল্য:");
  if (!price?.trim()) return;

  const description = prompt("পণ্যের বিবরণ:") || "";

  try {
    const productRef = push(databasePath("products"));

    await set(productRef, {
      productId: productRef.key,
      ownerUid: state.user.uid,
      name: name.trim(),
      price: price.trim(),
      description: description.trim(),
      status: "published",
      createdAt: Date.now()
    });

    toast("পণ্য প্রকাশিত হয়েছে।");
    loadMarketplace();

  } catch (error) {
    toast(firebaseError(error));
  }
});

$("productSearchForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const term = $("productSearchInput").value.trim();
  if (!term) return;

  try {
    const snapshot = await get(
      query(databasePath("products"), limitToLast(100))
    );

    const products = [];

    snapshot.forEach(child => {
      const product = child.val();

      if (
        product.status === "published" &&
        `${product.name || ""} ${product.description || ""}`
          .toLowerCase().includes(term.toLowerCase())
      ) {
        products.push(product);
      }
    });

    $("marketplaceProducts").innerHTML = products.map(product => `
      <div class="market-item">
        <h3>${escapeHTML(product.name)}</h3>
        <p>${escapeHTML(product.description || "")}</p>
        <strong>${escapeHTML(product.price || "")}</strong>
      </div>
    `).join("") || "<p>পণ্য পাওয়া যায়নি।</p>";

  } catch (error) {
    toast(firebaseError(error));
  }
});

$("marketplaceProducts")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-add-cart]");
  if (!button || !requireLogin()) return;

  try {
    await set(
      databasePath(`shopping_carts/${state.user.uid}/${button.dataset.addCart}`),
      {
        productId: button.dataset.addCart,
        addedAt: Date.now(),
        quantity: 1
      }
    );

    toast("কার্টে যোগ হয়েছে।");
    loadCart();

  } catch (error) {
    toast(firebaseError(error));
  }
});

async function loadCart() {
  if (!state.user || !$("shoppingCart")) return;

  try {
    const snapshot = await get(
      databasePath(`shopping_carts/${state.user.uid}`)
    );

    const cart = snapshot.val() || {};

    $("shoppingCart").innerHTML = Object.entries(cart).map(([id, item]) => `
      <div>
        <span>${escapeHTML(id)}</span>
        <button class="gold-button" data-remove-cart="${escapeHTML(id)}">Remove</button>
      </div>
    `).join("") || "<p>কার্ট খালি।</p>";

  } catch (error) {
    console.error(error);
  }
}

$("shoppingCart")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-remove-cart]");
  if (!button || !requireLogin()) return;

  await remove(
    databasePath(`shopping_carts/${state.user.uid}/${button.dataset.removeCart}`)
  );

  loadCart();
});

/* ============================================================
   17. AI SERVICE GATEWAY
   ============================================================ */

async function askAYNAAI(promptText, context = {}) {
  if (!requireLogin()) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  if (!promptText.trim()) {
    throw new Error("প্রশ্ন লিখুন।");
  }

  const token = await state.user.getIdToken();

  const response = await fetch(AYNA.aiEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify({
      prompt: promptText,
      context,
      language: $("languageSelect")?.value || "bn",
      platform: AYNA.name
    })
  });

  if (!response.ok) {
    throw new Error(`AI API Error: ${response.status}`);
  }

  const result = await response.json();

  if (!result.answer) {
    throw new Error("AI উত্তর পাওয়া যায়নি।");
  }

  return result.answer;
}

$("aiForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!requireLogin()) return;

  const promptText = $("aiPrompt").value.trim();
  if (!promptText) return;

  const box = $("aiConversation");

  box.insertAdjacentHTML(
    "beforeend",
    `<p><strong>আপনি:</strong> ${escapeHTML(promptText)}</p>`
  );

  $("aiPrompt").value = "";

  try {
    const answer = await askAYNAAI(promptText);

    box.insertAdjacentHTML(
      "beforeend",
      `<p><strong>AYNA AI:</strong> ${escapeHTML(answer)}</p>`
    );

  } catch (error) {
    box.insertAdjacentHTML(
      "beforeend",
      `<p role="alert">${escapeHTML(firebaseError(error))}</p>`
    );
  }
});

$("aiPostAssist")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const input = $("postText");
  const original = input.value.trim();

  if (!original) {
    toast("প্রথমে পোস্ট লিখুন।");
    return;
  }

  try {
    const answer = await askAYNAAI(
      `এই পোস্টটি সুন্দরভাবে সম্পাদনা করুন:\n${original}`,
      { task: "post_writing_assistance" }
    );

    input.value = answer;
    toast("AI পোস্ট সম্পাদনা করেছে।");

  } catch (error) {
    toast(firebaseError(error));
  }
});

/* ============================================================
   18. SMART AGRICULTURE API
   ============================================================ */

$("cropSearchBtn")?.addEventListener("click", async () => {
  const term = $("cropSearch").value.trim();

  if (!term) {
    toast("ফসলের নাম লিখুন।");
    return;
  }

  try {
    const answer = await askAYNAAI(
      `বাংলাদেশের কৃষি প্রেক্ষাপটে ${term} চাষ, রোগ, সার ও পরিচর্যা সম্পর্কে পরামর্শ দিন।`,
      { task: "agriculture_assistant" }
    );

    $("agricultureResults").textContent = answer;

  } catch (error) {
    $("agricultureResults").textContent =
      "কৃষি AI সেবা: " + firebaseError(error);
  }
});

/* ============================================================
   19. RADIO AND TV
   ============================================================ */

/*
  প্রকৃত Radio/TV URL না থাকলে প্লেয়ার চালু হবে না।
  অনুমোদিত স্ট্রিম URL এখানে যোগ করতে হবে।
*/

const RADIO_STATIONS = [];
const TV_CHANNELS = [];

function renderStations() {
  if ($("radioStations")) {
    $("radioStations").innerHTML = RADIO_STATIONS.length
      ? RADIO_STATIONS.map((station, index) => `
        <button class="gold-button" data-radio="${index}">
          ${escapeHTML(station.name)}
        </button>
      `).join("")
      : "<p>Radio station URL এখনো যোগ করা হয়নি।</p>";
  }

  if ($("tvChannels")) {
    $("tvChannels").innerHTML = TV_CHANNELS.length
      ? TV_CHANNELS.map((channel, index) => `
        <button class="gold-button" data-tv="${index}">
          ${escapeHTML(channel.name)}
        </button>
      `).join("")
      : "<p>TV channel URL এখনো যোগ করা হয়নি।</p>";
  }
}

$("radioStations")?.addEventListener("click", event => {
  const button = event.target.closest("[data-radio]");
  if (!button) return;

  const station = RADIO_STATIONS[Number(button.dataset.radio)];
  if (!station) return;

  $("radioPlayer").src = station.url;
  $("radioPlayer").play().catch(() => {
    toast("Radio চালাতে ব্যবহারকারীর অনুমতি প্রয়োজন।");
  });
});

$("tvChannels")?.addEventListener("click", event => {
  const button = event.target.closest("[data-tv]");
  if (!button) return;

  const channel = TV_CHANNELS[Number(button.dataset.tv)];
  if (!channel) return;

  $("tvPlayer").src = channel.url;
  $("tvPlayer").play().catch(() => {
    toast("TV চালাতে ব্যবহারকারীর অনুমতি প্রয়োজন।");
  });
});

/* ============================================================
   20. SETTINGS
   ============================================================ */

async function loadSettings() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      databasePath(`user_settings/${state.user.uid}`)
    );

    if (!snapshot.exists()) return;

    const settings = snapshot.val();

    if ($("languageSelect")) {
      $("languageSelect").value = settings.language || "bn";
    }

    if ($("themeSelect")) {
      $("themeSelect").value = settings.theme || "dark";
    }

    if ($("autoplaySetting")) {
      $("autoplaySetting").checked = !!settings.autoplay;
    }

    if ($("notificationSetting")) {
      $("notificationSetting").checked = settings.notifications !== false;
    }

    if ($("privacySetting")) {
      $("privacySetting").checked = !!settings.privateProfile;
    }

    applyTheme(settings.theme || "dark");

  } catch (error) {
    console.error("Settings:", error);
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
}

$("saveSettingsBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const settings = {
    language: $("languageSelect").value,
    theme: $("themeSelect").value,
    autoplay: $("autoplaySetting").checked,
    notifications: $("notificationSetting").checked,
    privateProfile: $("privacySetting").checked,
    updatedAt: Date.now()
  };

  try {
    await set(
      databasePath(`user_settings/${state.user.uid}`),
      settings
    );

    applyTheme(settings.theme);
    toast("সেটিংস সংরক্ষণ হয়েছে।");

  } catch (error) {
    toast(firebaseError(error));
  }
});

/* ============================================================
   21. NOTIFICATION SYSTEM
   ============================================================ */

$("notificationSetting")?.addEventListener("change", async event => {
  if (!event.target.checked) return;

  if (!requireLogin()) {
    event.target.checked = false;
    return;
  }

  if (!("Notification" in window)) {
    toast("এই ব্রাউজারে Notification সমর্থিত নয়।");
    event.target.checked = false;
    return;
  }

  try {
    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      event.target.checked = false;
      toast("Notification অনুমতি পাওয়া যায়নি।");
      return;
    }

    toast("Browser notification অনুমতি চালু হয়েছে।");

  } catch (error) {
    event.target.checked = false;
    toast(firebaseError(error));
  }
});

window.addEventListener("ayna:notification", event => {
  const data = event.detail || {};
  toast(data.title || "নতুন নোটিফিকেশন");
});

/* ============================================================
   22. EXPLORE AND RECOMMENDATIONS
   ============================================================ */

async function loadExplore() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      query(databasePath("posts"), limitToLast(30))
    );

    const posts = [];

    snapshot.forEach(child => {
      const post = child.val();

      if (
        post.status === "published" &&
        post.audience === "public"
      ) {
        posts.push(post);
      }
    });

    posts.sort((a, b) => b.createdAt - a.createdAt);

    if ($("exploreResults")) {
      $("exploreResults").innerHTML = posts.map(post => `
        <div class="explore-item">
          <strong>${escapeHTML(post.authorName || "AYNA User")}</strong>
          <p>${escapeHTML(post.text || "")}</p>
        </div>
      `).join("") || "<p>কোনো পাবলিক পোস্ট নেই।</p>";
    }

    if ($("trendingTopics")) {
      $("trendingTopics").textContent =
        "জনপ্রিয় বিষয় জানতে আরও বেশি পোস্টের ডেটা প্রয়োজন।";
    }

    if ($("aiRecommendations")) {
      $("aiRecommendations").textContent =
        "AI Recommendations চালু করতে AI API প্রয়োজন।";
    }

  } catch (error) {
    console.error(error);
  }
}

/* ============================================================
   23. FUTURE TECHNOLOGY REGISTRY
   ============================================================ */

const FUTURE_TECHNOLOGY = [
  ["Multimodal AI", "AI Provider প্রয়োজন"],
  ["Multi-Agent AI", "Backend প্রয়োজন"],
  ["Computer Vision", "AI Provider প্রয়োজন"],
  ["Speech Recognition", "Speech API প্রয়োজন"],
  ["AI Translation", "Translation API প্রয়োজন"],
  ["Recommendation Engine", "Backend প্রয়োজন"],
  ["Vector Search", "Vector Database প্রয়োজন"],
  ["WebRTC", "Signaling Server প্রয়োজন"],
  ["Digital Twin", "উন্নয়ন প্রয়োজন"],
  ["Edge AI", "Device Support প্রয়োজন"],
  ["Post Quantum Cryptography", "Security Migration প্রয়োজন"],
  ["6G Networks", "ভবিষ্যৎ নেটওয়ার্ক গবেষণা"],
  ["7G Networks", "দীর্ঘমেয়াদি গবেষণা"],
  ["Quantum Computing", "গবেষণাধীন"],
  ["Neuromorphic Computing", "গবেষণাধীন"],
  ["Photonic Computing", "গবেষণাধীন"],
  ["Brain Computer Interface", "ভবিষ্যৎ গবেষণা"],
  ["Spatial Computing", "ভবিষ্যৎ সংযোগ"],
  ["Ambient Intelligence", "গবেষণা ও উন্নয়ন"],
  ["Self Healing Systems", "Backend প্রয়োজন"]
];

function renderFutureTechnology() {
  if (!$("futureTechnology")) return;

  $("futureTechnology").innerHTML =
    FUTURE_TECHNOLOGY.map(item => `
      <div class="technology-item">
        <strong>${escapeHTML(item[0])}</strong>
        <small>${escapeHTML(item[1])}</small>
      </div>
    `).join("");
}

/* ============================================================
   24. MEDIA AND CHAT SEARCH
   ============================================================ */

$("chatSearch")?.addEventListener("input", event => {
  const term = event.target.value.toLowerCase();

  document.querySelectorAll("#conversationList button")
    .forEach(button => {
      button.hidden = !button.textContent.toLowerCase().includes(term);
    });
});

/* ============================================================
   25. APPLICATION ERROR HANDLING
   ============================================================ */

window.addEventListener("error", event => {
  console.error("AYNA application error:", event.error || event.message);
});

window.addEventListener("unhandledrejection", event => {
  console.error("AYNA unhandled promise:", event.reason);
});

/* ============================================================
   26. SERVICE WORKER
   ============================================================ */

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  try {
    await navigator.serviceWorker.register("./service-worker.js");
    console.info("AYNA Service Worker registered.");
  } catch (error) {
    console.warn("Service Worker:", error);
  }
}

/* ============================================================
   27. INITIALIZE
   ============================================================ */

async function initializeAYNA() {
  try {
    loading(true);

    await authReady;

    initializeConnectionMonitor();
    renderFutureTechnology();
    renderStations();

    await registerServiceWorker();

    await new Promise(resolve => {
      if (auth.currentUser) return resolve();

      const unsubscribe = onAuthStateChanged(auth, () => {
        unsubscribe();
        resolve();
      });
    });

    if (state.user) {
      openPage("home");
      loadCart();
      loadGroups();
    } else {
      openPage("home");
    }

    console.info(
      `${AYNA.name} v${AYNA.version} initialized.`
    );

  } catch (error) {
    console.error("AYNA initialization failed:", error);
    toast("অ্যাপ চালু করতে সমস্যা হয়েছে। Firebase সেটিংস পরীক্ষা করুন।");
  } finally {
    loading(false);
  }
}

initializeAYNA();

console.info("AYNA BOOK Advanced Application Engine loaded.");
