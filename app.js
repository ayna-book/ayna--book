
/* =========================================================
   AYNA BOOK — CORE APPLICATION ENGINE
   Version: 2.0
   Architecture: Modular / AI-ready / Future-ready
   ========================================================= */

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

/* =========================================================
   1. GLOBAL CONFIGURATION
   ========================================================= */

const AYNA = {
  name: "AYNA BOOK",
  version: "2.0.0",
  language: "bn",
  aiEndpoint: "/api/ai/assistant",
  maxPostLength: 10000,
  maxMediaSize: 100 * 1024 * 1024,
  feedLimit: 30
};

const state = {
  user: null,
  currentPage: "home",
  feedUnsubscribe: null,
  selectedFiles: [],
  isPublishing: false,
  aiAvailable: false
};

/* =========================================================
   2. DOM HELPERS
   ========================================================= */

const $ = (id) => document.getElementById(id);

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

function setStatus(id, message) {
  const el = $(id);
  if (el) el.textContent = message;
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function requireLogin() {
  if (!state.user) {
    openAuthModal();
    toast("প্রথমে লগইন করুন।");
    return false;
  }

  return true;
}

/* =========================================================
   3. LOADING
   ========================================================= */

function showLoading(show) {
  const el = $("appLoading");
  if (el) el.hidden = !show;
}

/* =========================================================
   4. NAVIGATION
   ========================================================= */

function openPage(pageName) {
  const page = $(`page-${pageName}`);

  if (!page) {
    toast("এই পেজটি পাওয়া যায়নি।");
    return;
  }

  document.querySelectorAll(".app-page")
    .forEach(item => item.classList.remove("active"));

  page.classList.add("active");
  state.currentPage = pageName;

  document.querySelectorAll("[data-page]")
    .forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.page === pageName
      );
    });

  closeMenu();

  if (pageName === "home") loadFeed();
  if (pageName === "profile") loadProfile();
  if (pageName === "media") loadMediaGallery();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openMenu() {
  const menu = $("sideMenu");
  const toggle = $("menuToggle");

  if (!menu) return;

  menu.classList.add("open");
  menu.setAttribute("aria-hidden", "false");

  if (toggle) toggle.setAttribute("aria-expanded", "true");
}

function closeMenu() {
  const menu = $("sideMenu");
  const toggle = $("menuToggle");

  if (!menu) return;

  menu.classList.remove("open");
  menu.setAttribute("aria-hidden", "true");

  if (toggle) toggle.setAttribute("aria-expanded", "false");
}

$("menuToggle")?.addEventListener("click", openMenu);
$("closeMenu")?.addEventListener("click", closeMenu);

document.querySelectorAll("[data-page]")
  .forEach(button => {
    button.addEventListener("click", () => {
      openPage(button.dataset.page);
    });
  });

/* =========================================================
   5. AUTHENTICATION
   ========================================================= */

function openAuthModal() {
  const modal = $("authModal");
  if (modal) modal.hidden = false;
}

function closeAuthModal() {
  const modal = $("authModal");
  if (modal) modal.hidden = true;
}

$("closeAuthModal")?.addEventListener("click", closeAuthModal);

$("showLogin")?.addEventListener("click", () => {
  $("loginForm").hidden = false;
  $("registerForm").hidden = true;
});

$("showRegister")?.addEventListener("click", () => {
  $("loginForm").hidden = true;
  $("registerForm").hidden = false;
});

$("registerForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;
  const confirm = $("confirmPassword").value;

  if (password !== confirm) {
    setStatus("authStatus", "পাসওয়ার্ড মিলছে না।");
    return;
  }

  if (!$("acceptTerms").checked) {
    setStatus("authStatus", "শর্তাবলি গ্রহণ করুন।");
    return;
  }

  try {
    showLoading(true);

    await authReady;

    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(result.user, {
      displayName: name
    });

    await sendEmailVerification(result.user);

    await set(ref(database, `users/${result.user.uid}`), {
      uid: result.user.uid,
      name,
      email,
      createdAt: Date.now(),
      accountStatus: "active"
    });

    toast("অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাই করুন।");
    closeAuthModal();

  } catch (error) {
    console.error(error);
    setStatus("authStatus", authError(error));

  } finally {
    showLoading(false);
  }
});

$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  try {
    showLoading(true);
    await authReady;

    await signInWithEmailAndPassword(
      auth,
      $("loginEmail").value.trim(),
      $("loginPassword").value
    );

    closeAuthModal();
    toast("লগইন সফল হয়েছে।");

  } catch (error) {
    console.error(error);
    setStatus("authStatus", authError(error));

  } finally {
    showLoading(false);
  }
});

async function logout() {
  try {
    await signOut(auth);
    closeMenu();
    toast("আপনি লগআউট করেছেন।");
  } catch (error) {
    console.error(error);
    toast("লগআউট করা যায়নি।");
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
    toast(authError(error));
  }
});

$("verifyEmailBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  try {
    await sendEmailVerification(state.user);
    toast("যাচাইকরণ ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    toast(authError(error));
  }
});

$("resetPasswordBtn")?.addEventListener("click", async () => {
  const email = state.user?.email;

  if (!email) {
    toast("আপনার ইমেইল পাওয়া যায়নি।");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    toast("রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    toast(authError(error));
  }
});

function authError(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "ইমেইল সঠিক নয়।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };

  return messages[error.code] || "সমস্যা হয়েছে: " + error.message;
}

/* =========================================================
   6. AUTH STATE
   ========================================================= */

onAuthStateChanged(auth, user => {
  state.user = user || null;

  if (user) {
    updateUserInterface(user);
    loadFeed();
    loadProfile();
  } else {
    updateUserInterface(null);
    if (state.feedUnsubscribe) {
      state.feedUnsubscribe();
      state.feedUnsubscribe = null;
    }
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
    $("profileUsername").textContent =
      user ? `@${user.uid.slice(0, 10)}` : "@username";
  }
}

/* =========================================================
   7. POST MEDIA UPLOAD
   ========================================================= */

async function uploadMedia(file) {
  if (!requireLogin()) throw new Error("Login required");

  if (file.size > AYNA.maxMediaSize) {
    throw new Error("ফাইলের আকার ১০০ MB-এর বেশি।");
  }

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "video/mp4",
    "video/webm",
    "audio/mpeg",
    "audio/wav",
    "audio/ogg"
  ];

  if (!allowed.includes(file.type)) {
    throw new Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

  const path =
    `user-media/${state.user.uid}/${Date.now()}-${safeName}`;

  const fileRef = storageRef(storage, path);

  const task = uploadBytesResumable(fileRef, file);

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      snapshot => {
        const progress =
          (snapshot.bytesTransferred / snapshot.totalBytes) * 100;

        setStatus(
          "postStatus",
          `মিডিয়া আপলোড হচ্ছে: ${Math.round(progress)}%`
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

/* =========================================================
   8. PUBLISH POST
   ========================================================= */

$("publishPost")?.addEventListener("click", publishPost);

async function publishPost() {
  if (!requireLogin() || state.isPublishing) return;

  const text = $("postText").value.trim();
  const audience = $("postAudience").value;
  const files = [
    ...($("imageInput")?.files || []),
    ...($("videoInput")?.files || []),
    ...($("audioInput")?.files || [])
  ];

  if (!text && files.length === 0) {
    toast("পোস্ট লিখুন অথবা মিডিয়া নির্বাচন করুন।");
    return;
  }

  if (text.length > AYNA.maxPostLength) {
    toast("পোস্ট অনেক বড় হয়েছে।");
    return;
  }

  state.isPublishing = true;
  const button = $("publishPost");

  if (button) button.disabled = true;

  try {
    showLoading(true);

    const media = [];

    for (const file of files) {
      media.push(await uploadMedia(file));
    }

    const postRef = push(ref(database, "posts"));

    await set(postRef, {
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
    });

    $("postText").value = "";
    $("imageInput").value = "";
    $("videoInput").value = "";
    $("audioInput").value = "";

    setStatus("postStatus", "পোস্ট প্রকাশিত হয়েছে।");
    toast("আপনার পোস্ট প্রকাশিত হয়েছে।");

    loadFeed();

  } catch (error) {
    console.error("Post error:", error);
    setStatus("postStatus", error.message || "পোস্ট প্রকাশ করা যায়নি।");

  } finally {
    state.isPublishing = false;
    if (button) button.disabled = false;
    showLoading(false);
  }
}

/* =========================================================
   9. REALTIME FEED
   ========================================================= */

function loadFeed() {
  const container = $("feedContainer");
  if (!container || !state.user) return;

  if (state.feedUnsubscribe) {
    state.feedUnsubscribe();
  }

  const postsQuery = query(
    ref(database, "posts"),
    orderByChild("createdAt"),
    limitToLast(AYNA.feedLimit)
  );

  state.feedUnsubscribe = onValue(
    postsQuery,
    snapshot => {
      const posts = [];

      snapshot.forEach(child => {
        const post = child.val();

        if (
          post.status === "published" &&
          (
            post.audience === "public" ||
            post.authorUid === state.user.uid
          )
        ) {
          posts.push(post);
        }
      });

      posts.reverse();

      container.innerHTML = posts.length
        ? posts.map(renderPost).join("")
        : "<p>এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি প্রকাশ করুন।</p>";

    },
    error => {
      console.error(error);
      container.textContent = "ফিড লোড করা যায়নি।";
    }
  );
}

function renderPost(post) {
  const mediaHTML = (post.media || []).map(item => {
    if (item.type.startsWith("image/")) {
      return `<img class="post-media" src="${escapeHTML(item.url)}" alt="Post image" loading="lazy">`;
    }

    if (item.type.startsWith("video/")) {
      return `<video class="post-media" src="${escapeHTML(item.url)}" controls playsinline></video>`;
    }

    if (item.type.startsWith("audio/")) {
      return `<audio src="${escapeHTML(item.url)}" controls></audio>`;
    }

    return "";
  }).join("");

  return `
    <article class="post-card" data-post-id="${escapeHTML(post.postId)}">
      <div class="post-header">
        <strong>${escapeHTML(post.authorName || "AYNA User")}</strong>
      </div>

      <div class="post-content">${escapeHTML(post.text || "")}</div>

      ${mediaHTML}

      <div class="post-actions">
        <button class="gold-button" data-like="${escapeHTML(post.postId)}" aria-label="Like">♥</button>
        <button class="gold-button" data-share="${escapeHTML(post.postId)}" aria-label="Share">↗</button>
      </div>
    </article>
  `;
}

$("feedContainer")?.addEventListener("click", async event => {
  const likeButton = event.target.closest("[data-like]");
  const shareButton = event.target.closest("[data-share]");

  if (likeButton) {
    await toggleLike(likeButton.dataset.like);
  }

  if (shareButton) {
    const url = `${location.origin}${location.pathname}#post-${shareButton.dataset.share}`;

    try {
      await navigator.clipboard.writeText(url);
      toast("পোস্টের লিংক কপি হয়েছে।");
    } catch {
      toast("লিংক কপি করা যায়নি।");
    }
  }
});

async function toggleLike(postId) {
  if (!requireLogin()) return;

  const likeRef = ref(
    database,
    `posts/${postId}/likes/${state.user.uid}`
  );

  try {
    const snapshot = await get(likeRef);

    if (snapshot.exists()) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
    }
  } catch (error) {
    console.error(error);
    toast("রিঅ্যাকশন দেওয়া যায়নি।");
  }
}

$("loadMorePosts")?.addEventListener("click", () => {
  toast("আরও পোস্ট লোড করার পেজিনেশন পরবর্তী ধাপে যুক্ত হবে।");
});

/* =========================================================
   10. PROFILE
   ========================================================= */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      ref(database, `users/${state.user.uid}`)
    );

    if (!snapshot.exists()) return;

    const profile = snapshot.val();

    if ($("displayName")) $("displayName").value = profile.name || "";
    if ($("username")) $("username").value = profile.username || "";
    if ($("bio")) $("bio").value = profile.bio || "";
    if ($("location")) $("location").value = profile.location || "";
    if ($("website")) $("website").value = profile.website || "";

  } catch (error) {
    console.error(error);
  }
}

$("profileForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!requireLogin()) return;

  const profile = {
    name: $("displayName").value.trim(),
    username: $("username").value.trim(),
    bio: $("bio").value.trim(),
    location: $("location").value.trim(),
    website: $("website").value.trim(),
    updatedAt: Date.now()
  };

  try {
    await update(
      ref(database, `users/${state.user.uid}`),
      profile
    );

    await updateProfile(state.user, {
      displayName: profile.name
    });

    updateUserInterface(state.user);
    toast("প্রোফাইল আপডেট হয়েছে।");

  } catch (error) {
    console.error(error);
    toast("প্রোফাইল সংরক্ষণ করা যায়নি।");
  }
});

/* =========================================================
   11. MEDIA GALLERY
   ========================================================= */

async function loadMediaGallery() {
  const gallery = $("mediaGallery");
  if (!gallery || !state.user) return;

  gallery.innerHTML = "<p>মিডিয়া লোড হচ্ছে...</p>";

  try {
    const snapshot = await get(
      query(
        ref(database, "media"),
        orderByChild("createdAt"),
        limitToLast(100)
      )
    );

    const items = [];

    snapshot.forEach(child => {
      const item = child.val();

      if (item.ownerUid === state.user.uid) {
        items.push(item);
      }
    });

    gallery.innerHTML = items.reverse().map(item => {
      if (item.type.startsWith("image/")) {
        return `<img class="post-media" src="${escapeHTML(item.url)}" alt="Media">`;
      }

      if (item.type.startsWith("video/")) {
        return `<video class="post-media" src="${escapeHTML(item.url)}" controls></video>`;
      }

      if (item.type.startsWith("audio/")) {
        return `<audio src="${escapeHTML(item.url)}" controls></audio>`;
      }

      return "";
    }).join("") || "<p>কোনো মিডিয়া নেই।</p>";

  } catch (error) {
    console.error(error);
    gallery.textContent = "মিডিয়া লোড করা যায়নি।";
  }
}

$("mediaUploadInput")?.addEventListener("change", async event => {
  if (!requireLogin()) return;

  const files = [...event.target.files];

  for (const file of files) {
    try {
      const uploaded = await uploadMedia(file);

      const mediaRef = push(ref(database, "media"));

      await set(mediaRef, {
        ...uploaded,
        ownerUid: state.user.uid,
        createdAt: Date.now()
      });

    } catch (error) {
      toast(error.message);
    }
  }

  event.target.value = "";
  loadMediaGallery();
});

/* =========================================================
   12. AI SERVICE GATEWAY
   ========================================================= */

async function askAYNAAI(prompt, context = {}) {
  if (!prompt.trim()) {
    throw new Error("প্রশ্ন লিখুন।");
  }

  const token = await state.user?.getIdToken();

  if (!token) {
    throw new Error("AI ব্যবহারের আগে লগইন করুন।");
  }

  const response = await fetch(AYNA.aiEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify({
      prompt,
      context,
      language: AYNA.language,
      platform: AYNA.name
    })
  });

  if (!response.ok) {
    throw new Error(
      `AI সার্ভার সাড়া দেয়নি (${response.status})`
    );
  }

  const data = await response.json();

  if (!data.answer) {
    throw new Error("AI থেকে উত্তর পাওয়া যায়নি।");
  }

  return data.answer;
}

$("aiForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!requireLogin()) return;

  const prompt = $("aiPrompt").value.trim();
  const conversation = $("aiConversation");

  if (!prompt) return;

  conversation.insertAdjacentHTML(
    "beforeend",
    `<p><strong>আপনি:</strong> ${escapeHTML(prompt)}</p>`
  );

  $("aiPrompt").value = "";

  try {
    const answer = await askAYNAAI(prompt);

    conversation.insertAdjacentHTML(
      "beforeend",
      `<p><strong>AYNA AI:</strong> ${escapeHTML(answer)}</p>`
    );

  } catch (error) {
    conversation.insertAdjacentHTML(
      "beforeend",
      `<p role="alert">AI সংযোগ: ${escapeHTML(error.message)}</p>`
    );
  }
});

$("aiPostAssist")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const input = $("postText");
  const original = input.value.trim();

  if (!original) {
    toast("প্রথমে পোস্টের খসড়া লিখুন।");
    return;
  }

  try {
    const answer = await askAYNAAI(
      `এই পোস্টটি সুন্দর, পরিষ্কার ও আকর্ষণীয়ভাবে সম্পাদনা করুন:\n${original}`,
      { task: "post_writing_assistance" }
    );

    input.value = answer;
    toast("AI পোস্ট সম্পাদনা করেছে।");

  } catch (error) {
    toast(`AI সংযোগ প্রয়োজন: ${error.message}`);
  }
});

/* =========================================================
   13. GLOBAL SEARCH
   ========================================================= */

$("globalSearchForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const term = $("globalSearchInput").value.trim();

  if (!term) return;

  toast(`"${term}" অনুসন্ধানের জন্য সার্চ সার্ভিস সংযোগ প্রয়োজন।`);
});

/* =========================================================
   14. PEOPLE SEARCH
   ========================================================= */

$("searchPeopleBtn")?.addEventListener("click", () => {
  if (!requireLogin()) return;

  const term = $("peopleSearch").value.trim();

  if (!term) {
    toast("নাম বা ইউজারনেম লিখুন।");
    return;
  }

  toast("ব্যবহারকারী অনুসন্ধান সার্ভিস পরবর্তী মডিউলে যুক্ত হবে।");
});

/* =========================================================
   15. MARKETPLACE
   ========================================================= */

$("productSearchForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const term = $("productSearchInput").value.trim();

  if (term) {
    toast("মার্কেটপ্লেস সার্চ সার্ভিস সংযোগ প্রয়োজন।");
  }
});

$("addProductBtn")?.addEventListener("click", () => {
  if (!requireLogin()) return;
  toast("পণ্য প্রকাশের ফর্ম পরবর্তী মডিউলে যুক্ত হবে।");
});

/* =========================================================
   16. SMART AGRICULTURE
   ========================================================= */

$("cropSearchBtn")?.addEventListener("click", () => {
  const term = $("cropSearch").value.trim();

  if (term) {
    toast("কৃষি AI API সংযোগ প্রয়োজন।");
  }
});

/* =========================================================
   17. SETTINGS
   ========================================================= */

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
      ref(database, `user_settings/${state.user.uid}`),
      settings
    );

    document.documentElement.dataset.theme = settings.theme;

    toast("সেটিংস সংরক্ষণ হয়েছে।");

  } catch (error) {
    console.error(error);
    toast("সেটিংস সংরক্ষণ করা যায়নি।");
  }
});

/* =========================================================
   18. FUTURE TECHNOLOGY REGISTRY
   ========================================================= */

const futureTechnology = [
  ["Multimodal AI", "বর্তমান প্রযুক্তি", "provider_required"],
  ["Multi-Agent AI", "বর্তমান উন্নয়ন", "backend_required"],
  ["Computer Vision", "বর্তমান প্রযুক্তি", "provider_required"],
  ["Edge AI", "বর্তমান প্রযুক্তি", "device_or_provider_required"],
  ["Vector Search", "বর্তমান প্রযুক্তি", "backend_required"],
  ["WebRTC", "বর্তমান প্রযুক্তি", "signaling_required"],
  ["6G Networks", "ভবিষ্যৎ গবেষণা", "future_roadmap"],
  ["7G Networks", "দীর্ঘমেয়াদি গবেষণা", "future_roadmap"],
  ["Quantum Computing", "গবেষণাধীন", "research_stage"],
  ["Quantum AI", "গবেষণাধীন", "research_stage"],
  ["Quantum Networking", "গবেষণাধীন", "research_stage"],
  ["Neuromorphic Computing", "গবেষণাধীন", "research_stage"],
  ["Photonic Computing", "গবেষণাধীন", "research_stage"],
  ["Brain Computer Interface", "ভবিষ্যৎ গবেষণা", "future_roadmap"],
  ["Spatial Internet", "ভবিষ্যৎ গবেষণা", "future_roadmap"],
  ["Digital Twin", "ভবিষ্যৎ সংযোগ", "future_roadmap"],
  ["Autonomous AI Agents", "উন্নয়ন ও গবেষণা", "provider_required"],
  ["Post Quantum Cryptography", "বাস্তবায়নযোগ্য নিরাপত্তা", "implementation_required"],
  ["Ambient Intelligence", "ভবিষ্যৎ গবেষণা", "future_roadmap"],
  ["Self Healing Systems", "উন্নয়নযোগ্য", "backend_required"]
];

function renderFutureTechnology() {
  const container = $("futureTechnology");
  if (!container) return;

  container.innerHTML = futureTechnology.map(item => `
    <div class="technology-item">
      <strong>${escapeHTML(item[0])}</strong>
      <span>${escapeHTML(item[1])}</span>
      <small>${escapeHTML(item[2])}</small>
    </div>
  `).join("");
}

/* =========================================================
   19. BUTTON SAFETY
   ========================================================= */

document.addEventListener("click", event => {
  const button = event.target.closest("button");

  if (!button) return;

  if (button.disabled) return;

  button.classList.add("pressed");

  setTimeout(() => {
    button.classList.remove("pressed");
  }, 180);
});

/* =========================================================
   20. INITIALIZE APPLICATION
   ========================================================= */

async function initializeAYNA() {
  try {
    showLoading(true);

    await authReady;

    renderFutureTechnology();

    if ("serviceWorker" in navigator) {
      try {
        await navigator.serviceWorker.register("./service-worker.js");
      } catch (error) {
        console.warn("Service worker not installed:", error);
      }
    }

    openPage("home");

    console.info(
      `${AYNA.name} ${AYNA.version} initialized.`
    );

  } catch (error) {
    console.error("AYNA initialization failed:", error);
    toast("অ্যাপ চালু করতে সমস্যা হয়েছে। Firebase সেটিংস পরীক্ষা করুন।");

  } finally {
    showLoading(false);
  }
}

initializeAYNA();
