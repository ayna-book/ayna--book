/* ============================================================
   AYNA BOOK — ADVANCED APPLICATION ENGINE (AI-ENHANCED)
   File: app.js
   Firebase SDK: 12.6.0

   Modules:
   Authentication, Profile, Feed, Posts, Likes, Media,
   Friends, Friend Requests, Groups, Chat, Search,
   Marketplace, AI Gateway + Smart Fallback, Settings,
   Notifications, Firebase Connection Monitor, PWA,
   60x60 Gold 3D Button AI Hooks, Error Handling.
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
  version: "3.1.0-AI",
  maxPostLength: 10000,
  maxMediaSize: 100 * 1024 * 1024,
  feedLimit: 30,
  searchLimit: 100,
  messageLimit: 100,
  aiEndpoint: "/api/ai/assistant",
  buttonSize: 60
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
  }[char]));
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
  return messages[error?.code] || error?.message || "একটি সমস্যা হয়েছে।";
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

/* ============================================================
   2. FIREBASE CONNECTION LIGHT
   ============================================================ */

function updateConnection(connected) {
  state.connection = connected === true;
  const light = $("onlineIndicator");
  if (!light) return;

  light.classList.toggle("online", state.connection);
  light.classList.toggle("offline", !state.connection);
  light.title = state.connection ? "Firebase সংযোগ সক্রিয়" : "Firebase সংযোগ বিচ্ছিন্ন";
  light.setAttribute("aria-label", state.connection ? "Firebase connected" : "Firebase disconnected");
}

function initializeConnectionMonitor() {
  safeUnsubscribe("connectionUnsubscribe");
  state.connectionUnsubscribe = onValue(
    databasePath(".info/connected"),
    snapshot => updateConnection(snapshot.val() === true),
    error => {
      console.error("Connection monitor:", error);
      updateConnection(false);
    }
  );
}

/* ============================================================
   3. 60x60 GOLD 3D BUTTON SYSTEM & AI BADGES
   ============================================================ */

function enhanceButtonsWithAIAnd3D() {
  const buttons = document.querySelectorAll("button, .gold-action, .gold-button, .primary-button");

  buttons.forEach(btn => {
    btn.classList.add("ayna-3d-btn");

    // নেভিগেশন ও টুল বাটনগুলো ৬০x৬০ এক সাইজে রাখতে
    if (
      btn.closest(".bottom-navigation") ||
      btn.closest(".main-navigation") ||
      btn.closest(".media-tabs") ||
      btn.classList.contains("icon-button") ||
      btn.classList.contains("square-btn")
    ) {
      btn.classList.add("ayna-btn-60");
    }

    // চাপ দিলে আরাম ও ফাঁকা হওয়ার (3D press & gap) অনুভূতি
    btn.addEventListener("pointerdown", () => {
      btn.classList.add("is-pressed");
      const group = btn.parentElement;
      if (group) group.classList.add("is-relaxing");
    }, { passive: true });

    const release = () => {
      btn.classList.remove("is-pressed");
      const group = btn.parentElement;
      if (group) group.classList.remove("is-relaxing");
    };

    btn.addEventListener("pointerup", release, { passive: true });
    btn.addEventListener("pointercancel", release, { passive: true });
    btn.addEventListener("pointerleave", release, { passive: true });
  });
}

/* ============================================================
   4. NAVIGATION + AI CONTEXT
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
    button.classList.toggle("active", button.dataset.page === pageName);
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

  if (loaders[pageName]) loaders[pageName]();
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
    const targetPage = button.dataset.page;
    openPage(targetPage);

    // প্রতিটি নেভিগেশন বাটনে হালকা AI কনটেক্সট সিঙ্ক
    if (window.AYNA_AI && typeof window.AYNA_AI.setContext === "function") {
      window.AYNA_AI.setContext({ activePage: targetPage, user: state.user?.uid || "guest" });
    }
  });
});

/* ============================================================
   5. AUTHENTICATION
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

    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });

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
    await signInWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginPassword").value);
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
   6. AUTH STATE AND USER PROFILE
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
  if ($("composerUsername")) $("composerUsername").textContent = name;
  if ($("profileName")) $("profileName").textContent = name;
  if ($("profileUsername")) {
    $("profileUsername").textContent = user ? `@${user.uid.slice(0, 10)}` : "@username";
  }
}

/* ============================================================
   7. PROFILE MODULE
   ============================================================ */

async function loadProfile() {
  if (!state.user) return;
  try {
    const snapshot = await get(databasePath(`users/${state.user.uid}`));
    state.profile = snapshot.val() || {};
    const p = state.profile;

    if ($("displayName")) $("displayName").value = p.name || "";
    if ($("username")) $("username").value = p.username || "";
    if ($("bio")) $("bio").value = p.bio || "";
    if ($("location")) $("location").value = p.location || "";
    if ($("website")) $("website").value = p.website || "";

    if (p.photoURL && $("profileAvatar")) {
      $("profileAvatar").innerHTML = `<img class="profile-avatar" src="${escapeHTML(p.photoURL)}" alt="Profile">`;
    }
    if (p.coverURL && $("coverPhoto")) {
      $("coverPhoto").style.backgroundImage = `url("${p.coverURL}")`;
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
    await update(databasePath(`users/${state.user.uid}`), profile);
    await updateProfile(state.user, { displayName: profile.name });
    state.profile = { ...state.profile, ...profile };
    updateUserInterface(state.user);
    toast("প্রোফাইল আপডেট হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
});

/* ============================================================
   8. STORAGE UPLOAD ENGINE
   ============================================================ */

async function uploadMedia(file, folder = "media") {
  if (!requireLogin()) throw new Error("Login required");
  if (!(file instanceof File)) throw new Error("সঠিক ফাইল নির্বাচন করুন।");
  if (file.size > AYNA.maxMediaSize) throw new Error("ফাইল ১০০ MB-এর বেশি হতে পারবে না।");

  const allowed = [
    "image/jpeg", "image/png", "image/webp", "image/gif",
    "video/mp4", "video/webm",
    "audio/mpeg", "audio/wav", "audio/ogg", "audio/mp4"
  ];
  if (!allowed.includes(file.type)) throw new Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${folder}/${state.user.uid}/${Date.now()}-${safeName}`;
  const fileRef = storageRef(storage, path);
  const task = uploadBytesResumable(fileRef, file);

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      snapshot => {
        const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        status("postStatus", `আপলোড হচ্ছে ${progress}%`);
      },
      reject,
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ name: file.name, type: file.type, size: file.size, url, storagePath: path });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

/* ============================================================
   9. POST CREATION AND MEDIA
   ============================================================ */

const postFileInputs = ["imageInput", "videoInput", "audioInput"];
const getPostFiles = () => postFileInputs.flatMap(id => [...($(id)?.files || [])]);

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
    postFileInputs.forEach(id => { if ($(id)) $(id).value = ""; });
    if ($("selectedMedia")) $("selectedMedia").textContent = "";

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

postFileInputs.forEach(id => {
  $(id)?.addEventListener("change", () => {
    const target = $("selectedMedia");
    if (!target) return;
    target.textContent = getPostFiles()
      .map(file => `${file.name} (${Math.round(file.size / 1024)} KB)`)
      .join(" • ");
  });
});

/* ============================================================
   10. REALTIME FEED AND LIKES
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
        if (post.authorUid === state.user.uid || post.audience === "public") posts.push(post);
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
    $("profilePostCount").textContent = posts.filter(p => p.authorUid === state.user?.uid).length;
  }
}

function renderPost(post) {
  const mediaHTML = (post.media || []).map(item => {
    const url = escapeHTML(item.url || "");
    if (item.type?.startsWith("image/")) return `<img class="post-media" src="${url}" alt="Post image" loading="lazy">`;
    if (item.type?.startsWith("video/")) return `<video class="post-media" src="${url}" controls playsinline></video>`;
    if (item.type?.startsWith("audio/")) return `<audio src="${url}" controls></audio>`;
    return "";
  }).join("");

  const liked = Boolean(post.likes?.[state.user?.uid]);
  const likeCount = Object.keys(post.likes || {}).length;

  return `
    <article class="post-card" data-post-id="${escapeHTML(post.postId)}">
      <div class="post-header">
        <img class="post-avatar" src="${escapeHTML(post.authorPhoto || "")}" alt="" onerror="this.style.display='none'">
        <div>
          <strong class="post-author">${escapeHTML(post.authorName || "AYNA User")}</strong>
          <div class="post-time">${new Date(post.createdAt || Date.now()).toLocaleString()}</div>
        </div>
      </div>
      <div class="post-content">${escapeHTML(post.text || "")}</div>
      ${mediaHTML}
      <div class="post-actions">
        <button class="gold-button ayna-btn-60" data-like="${escapeHTML(post.postId)}">${liked ? "♥" : "♡"} ${likeCount}</button>
        <button class="gold-button ayna-btn-60" data-share="${escapeHTML(post.postId)}">↗</button>
        <button class="gold-button ayna-btn-60" data-comment="${escapeHTML(post.postId)}">💬</button>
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
  if (comment) openCommentPrompt(comment.dataset.comment);
});

async function toggleLike(postId) {
  if (!requireLogin()) return;
  const likeRef = databasePath(`posts/${postId}/likes/${state.user.uid}`);
  try {
    await runTransaction(likeRef, current => (current ? null : true));
  } catch (error) {
    toast(firebaseError(error));
  }
}

async function openCommentPrompt(postId) {
  if (!requireLogin()) return;
  const text = prompt("আপনার মন্তব্য লিখুন:");
  if (!text?.trim()) return;

  try {
    const commentRef = push(databasePath(`post_comments/${postId}`));
    await set(commentRef, {
      commentId: commentRef.key,
      authorUid: state.user.uid,
      authorName: state.user.displayName || "AYNA User",
      text: text.trim(),
      createdAt: Date.now()
    });

    const currentPost = state.feedPosts.find(p => p.postId === postId);
    await update(databasePath(`posts/${postId}`), {
      commentsCount: (currentPost?.commentsCount || 0) + 1
    });
    toast("মন্তব্য প্রকাশিত হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
}

$("loadMorePosts")?.addEventListener("click", () => {
  toast("বর্তমান ফিডে সর্বশেষ ৩০টি পোস্ট দেখানো হচ্ছে।");
});

/* ============================================================
   11. MEDIA GALLERY & PROFILE IMAGES
   ============================================================ */

async function loadMediaGallery() {
  if (!state.user || !$("mediaGallery")) return;
  $("mediaGallery").textContent = "মিডিয়া লোড হচ্ছে...";

  try {
    const snapshot = await get(query(databasePath("media"), orderByChild("createdAt"), limitToLast(100)));
    const items = [];
    snapshot.forEach(child => {
      const item = child.val();
      if (
        item.ownerUid === state.user.uid &&
        (state.selectedMediaFilter === "all" || item.type?.startsWith(state.selectedMediaFilter + "/"))
      ) {
        items.push(item);
      }
    });
    items.reverse();

    $("mediaGallery").innerHTML = items.map(item => {
      const url = escapeHTML(item.url || "");
      if (item.type?.startsWith("image/")) return `<img src="${url}" alt="Media" loading="lazy">`;
      if (item.type?.startsWith("video/")) return `<video src="${url}" controls playsinline></video>`;
      if (item.type?.startsWith("audio/")) return `<audio src="${url}" controls></audio>`;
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
      await set(mediaRef, { ...uploaded, ownerUid: state.user.uid, createdAt: Date.now() });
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

async function uploadProfileImage(file, type) {
  if (!requireLogin()) return;
  try {
    loading(true);
    const uploaded = await uploadMedia(file, "profile-media");
    const field = type === "cover" ? "coverURL" : "photoURL";
    await update(databasePath(`users/${state.user.uid}`), { [field]: uploaded.url, updatedAt: Date.now() });

    if (type === "cover" && $("coverPhoto")) {
      $("coverPhoto").style.backgroundImage = `url("${uploaded.url}")`;
      $("coverPhoto").style.backgroundSize = "cover";
    }
    if (type === "avatar") {
      if ($("profileAvatar")) {
        $("profileAvatar").innerHTML = `<img class="profile-avatar" src="${escapeHTML(uploaded.url)}" alt="Profile">`;
      }
      await updateProfile(state.user, { photoURL: uploaded.url });
    }
    toast("ছবি আপডেট হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  } finally {
    loading(false);
  }
}

$("profilePhotoInput")?.addEventListener("change", e => e.target.files?.[0] && uploadProfileImage(e.target.files[0], "avatar"));
$("coverInput")?.addEventListener("change", e => e.target.files?.[0] && uploadProfileImage(e.target.files[0], "cover"));

/* ============================================================
   12. FRIENDS, GROUPS, CHAT, SEARCH, MARKETPLACE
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
    if ($("followerCount")) $("followerCount").textContent = Object.keys(friendSnap.val() || {}).length;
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
    const requestSnap = await get(databasePath(`friend_requests/${myUid}/${uid}`));
    if (!requestSnap.exists()) return;
    const request = requestSnap.val();
    const updates = {
      [`friends/${myUid}/${uid}`]: { uid, name: request.name || "AYNA User", since: Date.now() },
      [`friends/${uid}/${myUid}`]: { uid: myUid, name: state.user.displayName || "AYNA User", since: Date.now() },
      [`friend_requests/${myUid}/${uid}`]: null
    };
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
    await remove(databasePath(`friend_requests/${state.user.uid}/${uid}`));
    loadFriends();
    toast("অনুরোধ প্রত্যাখ্যান করা হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
}

$("searchPeopleBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;
  const term = $("peopleSearch").value.trim();
  if (!term) return toast("নাম লিখুন।");

  const box = $("peopleResults");
  box.textContent = "অনুসন্ধান চলছে...";
  try {
    const snapshot = await get(query(databasePath("users"), limitToLast(AYNA.searchLimit)));
    const results = [];
    snapshot.forEach(child => {
      const person = child.val();
      if (person.uid !== state.user.uid && `${person.name || ""} ${person.username || ""}`.toLowerCase().includes(term.toLowerCase())) {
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
});

$("peopleResults")?.addEventListener("click", async event => {
  const openChat = event.target.closest("[data-open-chat]");
  if (openChat) return openConversation(openChat.dataset.openChat);

  const addBtn = event.target.closest("[data-add-friend]");
  if (!addBtn || !requireLogin()) return;
  try {
    await set(databasePath(`friend_requests/${addBtn.dataset.addFriend}/${state.user.uid}`), {
      uid: state.user.uid,
      name: state.user.displayName || "AYNA User",
      createdAt: Date.now()
    });
    toast("বন্ধুত্বের অনুরোধ পাঠানো হয়েছে।");
    addBtn.disabled = true;
    addBtn.textContent = "Sent";
  } catch (error) {
    toast(firebaseError(error));
  }
});

async function loadGroups() {
  if (!state.user || !$("groupsContainer")) return;
  try {
    const snapshot = await get(query(databasePath("groups"), limitToLast(50)));
    const groups = [];
    snapshot.forEach(child => groups.push(child.val()));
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
      members: { [state.user.uid]: true },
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
    await set(databasePath(`groups/${button.dataset.joinGroup}/members/${state.user.uid}`), true);
    toast("গ্রুপে যোগ দিয়েছেন।");
    button.disabled = true;
    button.textContent = "Joined";
  } catch (error) {
    toast(firebaseError(error));
  }
});

function conversationId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

async function openConversation(otherUid) {
  if (!requireLogin() || otherUid === state.user.uid) return;
  const id = conversationId(state.user.uid, otherUid);
  state.selectedConversation = id;
  openPage("chat");
  if ($("chatHeader")) $("chatHeader").textContent = `Conversation: ${otherUid}`;

  safeUnsubscribe("conversationUnsubscribe");
  const messagesQuery = query(databasePath(`messages/${id}`), orderByChild("createdAt"), limitToLast(AYNA.messageLimit));

  state.conversationUnsubscribe = onValue(messagesQuery, snapshot => {
    const messages = [];
    snapshot.forEach(child => messages.push(child.val()));
    state.currentMessages = messages;
    renderMessages(messages);
  });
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
  if (!state.selectedConversation) return toast("প্রথমে একটি conversation নির্বাচন করুন।");

  const text = $("messageInput").value.trim();
  const file = $("chatMediaInput")?.files?.[0];
  if (!text && !file) return;

  try {
    const media = file ? await uploadMedia(file, "chat-media") : null;
    const messageRef = push(databasePath(`messages/${state.selectedConversation}`));
    await set(messageRef, {
      messageId: messageRef.key,
      senderUid: state.user.uid,
      senderName: state.user.displayName || "AYNA User",
      text,
      media,
      createdAt: Date.now()
    });

    const participants = state.selectedConversation.split("_");
    const summary = { lastMessage: text || "Media", lastMessageAt: Date.now(), participants };
    for (const uid of participants) {
      await update(databasePath(`conversations/${uid}/${state.selectedConversation}`), summary);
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

  state.chatUnsubscribe = onValue(databasePath(`conversations/${state.user.uid}`), snapshot => {
    const conversations = [];
    snapshot.forEach(child => conversations.push({ id: child.key, ...child.val() }));
    conversations.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));

    $("conversationList").innerHTML = conversations.map(item => {
      const otherUid = (item.participants || []).find(uid => uid !== state.user.uid) || "";
      return `<button class="gold-action" data-conversation="${escapeHTML(otherUid)}">${escapeHTML(item.lastMessage || "New conversation")}</button>`;
    }).join("") || "<p>কোনো conversation নেই।</p>";
  });
}

$("conversationList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-conversation]");
  if (button) openConversation(button.dataset.conversation);
});

$("chatSearch")?.addEventListener("input", event => {
  const term = event.target.value.toLowerCase();
  document.querySelectorAll("#conversationList button").forEach(button => {
    button.hidden = !button.textContent.toLowerCase().includes(term);
  });
});

$("globalSearchForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (!requireLogin()) return;
  const term = $("globalSearchInput").value.trim();
  if (!term) return;

  const box = $("exploreResults");
  box.textContent = "অনুসন্ধান চলছে...";
  try {
    const [postsSnap, usersSnap] = await Promise.all([
      get(query(databasePath("posts"), limitToLast(100))),
      get(query(databasePath("users"), limitToLast(100)))
    ]);
    const results = [];
    postsSnap.forEach(child => {
      const post = child.val();
      if (post.status === "published" && (post.audience === "public" || post.authorUid === state.user.uid) &&
          `${post.text || ""} ${post.authorName || ""}`.toLowerCase().includes(term.toLowerCase())) {
        results.push({ type: "post", title: post.authorName || "Post", text: post.text || "" });
      }
    });
    usersSnap.forEach(child => {
      const user = child.val();
      if (user.uid !== state.user.uid && `${user.name || ""} ${user.username || ""}`.toLowerCase().includes(term.toLowerCase())) {
        results.push({ type: "user", title: user.name || "AYNA User", text: `@${user.username || ""}` });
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
});

async function loadMarketplace() {
  if (!$("marketplaceProducts")) return;
  try {
    const snapshot = await get(query(databasePath("products"), limitToLast(100)));
    const products = [];
    snapshot.forEach(child => {
      const p = child.val();
      if (p.status === "published") products.push(p);
    });
    products.reverse();

    $("marketplaceProducts").innerHTML = products.map(product => `
      <div class="market-item">
        ${product.imageURL ? `<img src="${escapeHTML(product.imageURL)}" alt="Product">` : ""}
        <h3>${escapeHTML(product.name)}</h3>
        <p>${escapeHTML(product.description || "")}</p>
        <strong>${escapeHTML(product.price || "")}</strong>
        <button class="gold-button" data-add-cart="${escapeHTML(product.productId)}">Cart</button>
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
  const price = prompt("পণ্যের মূল্য:") || "";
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
    const snapshot = await get(query(databasePath("products"), limitToLast(100)));
    const products = [];
    snapshot.forEach(child => {
      const p = child.val();
      if (p.status === "published" && `${p.name || ""} ${p.description || ""}`.toLowerCase().includes(term.toLowerCase())) {
        products.push(p);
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
  await set(databasePath(`shopping_carts/${state.user.uid}/${button.dataset.addCart}`), {
    productId: button.dataset.addCart,
    addedAt: Date.now(),
    quantity: 1
  });
  toast("কার্টে যোগ হয়েছে।");
  loadCart();
});

async function loadCart() {
  if (!state.user || !$("shoppingCart")) return;
  try {
    const snapshot = await get(databasePath(`shopping_carts/${state.user.uid}`));
    const cart = snapshot.val() || {};
    $("shoppingCart").innerHTML = Object.entries(cart).map(([id]) => `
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
  await remove(databasePath(`shopping_carts/${state.user.uid}/${button.dataset.removeCart}`));
  loadCart();
});

/* ============================================================
   13. AI SERVICE GATEWAY + SMART LOCAL FALLBACK
   ============================================================ */

function localAIFallback(promptText, context = {}) {
  const lower = String(promptText || "").toLowerCase();
  if (context.task === "post_writing_assistance" || lower.includes("পোস্ট")) {
    return `✨ ${promptText.replace(/^এই পোস্টটি সুন্দরভাবে সম্পাদনা করুন:\s*/i, "")}\n\nমানবতা ও জ্ঞানের আলো ছড়িয়ে যাক আয়না বুকে। 🌟 #AynaBook`;
  }
  if (context.task === "agriculture_assistant" || lower.includes("কৃষি") || lower.includes("চাষ")) {
    return "🌱 কৃষি পরামর্শ: সঠিক সময়ে সেচ, জৈব সার ব্যবহার এবং নিয়মিত পাতা পর্যবেক্ষণ করুন।";
  }
  return `🤖 AYNA AI: "${promptText}" — লাইভ সার্ভার সংযুক্ত থাকলে পূর্ণ AI উত্তর পাবেন; বর্তমানে স্মার্ট মোড সক্রিয়।`;
}

async function askAYNAAI(promptText, context = {}) {
  if (!promptText.trim()) throw new Error("প্রশ্ন লিখুন।");

  try {
    const headers = { "Content-Type": "application/json" };
    if (state.user) {
      const token = await state.user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(AYNA.aiEndpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        prompt: promptText,
        context,
        language: $("languageSelect")?.value || "bn",
        platform: AYNA.name
      })
    });

    if (response.ok) {
      const result = await response.json();
      if (result.answer) return result.answer;
    }
  } catch (err) {
    console.warn("AI endpoint fallback:", err);
  }

  return localAIFallback(promptText, context);
}

window.AYNA_AI = {
  context: {},
  setContext(ctx) {
    this.context = { ...this.context, ...ctx };
  },
  ask: (prompt, ctx = {}) => askAYNAAI(prompt, { ...window.AYNA_AI.context, ...ctx })
};

$("aiForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const promptText = $("aiPrompt").value.trim();
  if (!promptText) return;

  const box = $("aiConversation");
  box.insertAdjacentHTML("beforeend", `<div class="chat-message mine"><strong>আপনি:</strong> ${escapeHTML(promptText)}</div>`);
  $("aiPrompt").value = "";

  const answer = await askAYNAAI(promptText);
  box.insertAdjacentHTML("beforeend", `<div class="chat-message"><strong>AYNA AI:</strong> ${escapeHTML(answer)}</div>`);
  box.scrollTop = box.scrollHeight;
});

$("aiPostAssist")?.addEventListener("click", async () => {
  const input = $("postText");
  const original = input.value.trim() || "আয়না বুকের জন্য একটি মানবিক পোস্ট";
  const answer = await askAYNAAI(`এই পোস্টটি সুন্দরভাবে সম্পাদনা করুন:\n${original}`, { task: "post_writing_assistance" });
  input.value = answer;
  toast("AI পোস্ট তৈরি/সম্পাদনা করেছে।");
});

$("cropSearchBtn")?.addEventListener("click", async () => {
  const term = $("cropSearch").value.trim();
  if (!term) return toast("ফসলের নাম লিখুন।");
  const answer = await askAYNAAI(`বাংলাদেশের কৃষি প্রেক্ষাপটে ${term} চাষ, রোগ, সার ও পরিচর্যা সম্পর্কে পরামর্শ দিন।`, { task: "agriculture_assistant" });
  $("agricultureResults").textContent = answer;
});

/* ============================================================
   14. RADIO, TV, SETTINGS, NOTIFICATIONS, EXPLORE, TECH
   ============================================================ */

const RADIO_STATIONS = [];
const TV_CHANNELS = [];

function renderStations() {
  if ($("radioStations")) {
    $("radioStations").innerHTML = RADIO_STATIONS.length
      ? RADIO_STATIONS.map((s, i) => `<button class="gold-button" data-radio="${i}">${escapeHTML(s.name)}</button>`).join("")
      : "<p>Radio station URL এখনো যোগ করা হয়নি।</p>";
  }
  if ($("tvChannels")) {
    $("tvChannels").innerHTML = TV_CHANNELS.length
      ? TV_CHANNELS.map((c, i) => `<button class="gold-button" data-tv="${i}">${escapeHTML(c.name)}</button>`).join("")
      : "<p>TV channel URL এখনো যোগ করা হয়নি।</p>";
  }
}

$("radioStations")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-radio]");
  const station = btn && RADIO_STATIONS[Number(btn.dataset.radio)];
  if (!station) return;
  $("radioPlayer").src = station.url;
  $("radioPlayer").play().catch(() => toast("Radio চালাতে অনুমতি প্রয়োজন।"));
});

$("tvChannels")?.addEventListener("click", e => {
  const btn = e.target.closest("[data-tv]");
  const channel = btn && TV_CHANNELS[Number(btn.dataset.tv)];
  if (!channel) return;
  $("tvPlayer").src = channel.url;
  $("tvPlayer").play().catch(() => toast("TV চালাতে অনুমতি প্রয়োজন।"));
});

async function loadSettings() {
  if (!state.user) return;
  try {
    const snapshot = await get(databasePath(`user_settings/${state.user.uid}`));
    if (!snapshot.exists()) return;
    const settings = snapshot.val();
    if ($("languageSelect")) $("languageSelect").value = settings.language || "bn";
    if ($("themeSelect")) $("themeSelect").value = settings.theme || "dark";
    if ($("autoplaySetting")) $("autoplaySetting").checked = !!settings.autoplay;
    if ($("notificationSetting")) $("notificationSetting").checked = settings.notifications !== false;
    if ($("privacySetting")) $("privacySetting").checked = !!settings.privateProfile;
    document.documentElement.dataset.theme = settings.theme || "dark";
  } catch (error) {
    console.error("Settings:", error);
  }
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
    await set(databasePath(`user_settings/${state.user.uid}`), settings);
    document.documentElement.dataset.theme = settings.theme;
    toast("সেটিংস সংরক্ষণ হয়েছে।");
  } catch (error) {
    toast(firebaseError(error));
  }
});

$("notificationSetting")?.addEventListener("change", async event => {
  if (!event.target.checked) return;
  if (!requireLogin()) { event.target.checked = false; return; }
  if (!("Notification" in window)) { toast("Notification সমর্থিত নয়।"); event.target.checked = false; return; }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") { event.target.checked = false; return toast("Notification অনুমতি পাওয়া যায়নি।"); }
  toast("Browser notification চালু হয়েছে।");
});

window.addEventListener("ayna:notification", e => toast(e.detail?.title || "নতুন নোটিফিকেশন"));

async function loadExplore() {
  if (!state.user) return;
  try {
    const snapshot = await get(query(databasePath("posts"), limitToLast(30)));
    const posts = [];
    snapshot.forEach(child => {
      const post = child.val();
      if (post.status === "published" && post.audience === "public") posts.push(post);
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
    if ($("trendingTopics")) $("trendingTopics").textContent = "জনপ্রিয় বিষয় জানতে আরও বেশি পোস্টের ডেটা প্রয়োজন।";
    if ($("aiRecommendations")) $("aiRecommendations").textContent = "AI Recommendations সক্রিয়।";
  } catch (error) {
    console.error(error);
  }
}

const FUTURE_TECHNOLOGY = [
  ["Multimodal AI", "AI Provider প্রয়োজন"],
  ["Multi-Agent AI", "Backend প্রয়োজন"],
  ["Computer Vision", "AI Provider প্রয়োজন"],
  ["Speech Recognition", "Speech API প্রয়োজন"],
  ["AI Translation", "Translation API প্রয়োজন"],
  ["Recommendation Engine", "Backend প্রয়োজন"],
  ["Vector Search", "Vector Database প্রয়োজন"],
  ["WebRTC", "Signaling Server প্রয়োজন"],
  ["Edge AI", "Device Support প্রয়োজন"],
  ["Post Quantum Cryptography", "Security Migration প্রয়োজন"]
];

function renderFutureTechnology() {
  if (!$("futureTechnology")) return;
  $("futureTechnology").innerHTML = FUTURE_TECHNOLOGY.map(item => `
    <div class="technology-item">
      <strong>${escapeHTML(item[0])}</strong>
      <small>${escapeHTML(item[1])}</small>
    </div>
  `).join("");
}

window.addEventListener("error", event => console.error("AYNA application error:", event.error || event.message));
window.addEventListener("unhandledrejection", event => console.error("AYNA unhandled promise:", event.reason));

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("./service-worker.js");
  } catch (error) {
    console.warn("Service Worker:", error);
  }
}

async function initializeAYNA() {
  try {
    loading(true);
    enhanceButtonsWithAIAnd3D();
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

    openPage("home");
    if (state.user) {
      loadCart();
      loadGroups();
    }
  } catch (error) {
    console.error("AYNA initialization failed:", error);
    toast("অ্যাপ চালু করতে সমস্যা হয়েছে। Firebase সেটিংস পরীক্ষা করুন।");
  } finally {
    loading(false);
  }
}

initializeAYNA();