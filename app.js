/* ============================================================
   AYNA BOOK — SMART GLOBAL APPLICATION ENGINE
   File: app.js
   Version: 4.0.0
   Firebase SDK: 12.6.0

   Core:
   Authentication | Profile | Social Feed | Friends
   Chat | Media | AI API | Marketplace | Agriculture
   Accessibility | Notifications | Technology Roadmap
   ============================================================ */

import {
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
   01. CONFIGURATION
   ============================================================ */

const AYNA = Object.freeze({
  name: "AYNA BOOK",
  version: "4.0.0",

  maxPostLength: 10000,
  maxMediaSize: 100 * 1024 * 1024,
  maxProfileImageSize: 5 * 1024 * 1024,

  feedLimit: 30,
  messageLimit: 100,
  searchLimit: 100,

  aiEndpoint: "/api/ai/assistant",

  supportedMediaTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
    "audio/mpeg",
    "audio/wav",
    "audio/ogg",
    "audio/mp4"
  ],

  profileImageTypes: [
    "image/jpeg",
    "image/png",
    "image/webp"
  ]
});

const REACTIONS = {
  like: "👍",
  love: "❤️",
  haha: "😂",
  wow: "😮",
  sad: "😢",
  angry: "😡"
};


/* ============================================================
   02. FUTURE TECHNOLOGY ROADMAP
   ============================================================ */

const TECHNOLOGY_ROADMAP = [
  {
    category: "বর্তমান AI প্রযুক্তি",
    phase: "বর্তমান",
    items: [
      "Artificial Intelligence",
      "Machine Learning",
      "Deep Learning",
      "Generative AI",
      "Multimodal AI",
      "Large Language Models",
      "Natural Language Processing",
      "Computer Vision",
      "Speech Recognition",
      "Text to Speech",
      "Speech to Text",
      "AI Translation",
      "AI Content Moderation",
      "AI Recommendations",
      "Multi-Agent AI",
      "AI Personal Assistant",
      "Explainable AI",
      "Federated Learning"
    ]
  },
  {
    category: "সামাজিক যোগাযোগ",
    phase: "বর্তমান",
    items: [
      "Global Social Networking",
      "Realtime Messaging",
      "Voice Communication",
      "Video Communication",
      "Social Feed",
      "Digital Communities",
      "Friend Networks",
      "Creator Economy",
      "Digital Marketplace",
      "Push Notifications",
      "Live Streaming"
    ]
  },
  {
    category: "ক্লাউড ও নিরাপত্তা",
    phase: "বর্তমান",
    items: [
      "Cloud Computing",
      "Edge Computing",
      "Serverless Computing",
      "Firebase Authentication",
      "Realtime Database",
      "Cloud Storage",
      "Cloudflare Workers",
      "WebRTC",
      "STUN and TURN",
      "Progressive Web Apps",
      "Encryption",
      "Cybersecurity",
      "Disaster Recovery"
    ]
  },
  {
    category: "মিডিয়া ও অ্যাক্সেসিবিলিটি",
    phase: "বর্তমান",
    items: [
      "Image Processing",
      "Video Processing",
      "Audio Processing",
      "4K and 8K Media Support",
      "Screen Reader Support",
      "Voice Navigation",
      "Live Captions",
      "Multilingual Interface",
      "Adaptive Interface"
    ]
  },
  {
    category: "উন্নত AI ও AGI গবেষণা",
    phase: "আগামী ৫–১৫ বছর",
    items: [
      "Advanced AI Agents",
      "AGI Research",
      "Causal AI",
      "Self-Adaptive AI",
      "AI Digital Humans",
      "Universal Translation",
      "AI Education",
      "AI Agriculture",
      "AI Business Automation",
      "Human-AI Collaboration"
    ]
  },
  {
    category: "রোবোটিক্স ও ইমার্সিভ প্রযুক্তি",
    phase: "আগামী ৫–১৫ বছর",
    items: [
      "Humanoid Robots",
      "Physical AI",
      "Agricultural Robots",
      "Medical Robots",
      "Autonomous Vehicles",
      "Augmented Reality",
      "Virtual Reality",
      "Mixed Reality",
      "Spatial Computing",
      "Digital Twins",
      "Holographic Communication"
    ]
  },
  {
    category: "ভবিষ্যৎ নেটওয়ার্ক",
    phase: "আগামী ৫–১৫ বছর",
    items: [
      "6G Networks",
      "Satellite Internet",
      "Intelligent Edge AI",
      "Distributed AI",
      "Decentralized Identity",
      "Quantum-Safe Cryptography"
    ]
  },
  {
    category: "কোয়ান্টাম প্রযুক্তি",
    phase: "দীর্ঘমেয়াদি গবেষণা",
    items: [
      "Quantum Computing",
      "Quantum Internet",
      "Quantum Communication",
      "Quantum AI Research",
      "Quantum Sensors",
      "Quantum Machine Learning",
      "Post-Quantum Cryptography"
    ]
  },
  {
    category: "মানব ও নিউরাল প্রযুক্তি",
    phase: "দীর্ঘমেয়াদি গবেষণা",
    items: [
      "Brain Computer Interface",
      "Neural Interface",
      "Human-AI Symbiosis",
      "Advanced Cognitive Computing",
      "Artificial Superintelligence Research"
    ]
  },
  {
    category: "পরিবেশ ও মানবকল্যাণ",
    phase: "দীর্ঘমেয়াদি গবেষণা",
    items: [
      "Climate Prediction AI",
      "Smart Agriculture",
      "Precision Farming",
      "Environmental Digital Twins",
      "Fusion Energy Research",
      "Advanced Solar Technology",
      "Autonomous Environmental Monitoring"
    ]
  }
];


/* ============================================================
   03. APPLICATION STATE
   ============================================================ */

const state = {
  user: null,
  profile: null,

  currentPage: "home",
  selectedConversation: null,
  selectedMediaFilter: "all",

  feedPosts: [],
  publishing: false,

  feedUnsubscribe: null,
  connectionUnsubscribe: null,
  conversationsUnsubscribe: null,
  messagesUnsubscribe: null,

  connection: false,
  aiContext: {}
};


/* ============================================================
   04. HELPERS
   ============================================================ */

const $ = id => document.getElementById(id);

const textValue = value => String(value ?? "");

const escapeHTML = value =>
  textValue(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);

const db = path => ref(database, path);

const setStatus = (id, message) => {
  const element = $(id);
  if (element) element.textContent = message;
};

const showLoading = visible => {
  const element = $("appLoading");
  if (element) element.hidden = !visible;
};

function notify(message, type = "info") {
  const element = $("appToast");

  if (!element) {
    console.log(message);
    return;
  }

  element.textContent = message;
  element.dataset.type = type;
  element.classList.add("show");

  clearTimeout(notify.timer);

  notify.timer = setTimeout(() => {
    element.classList.remove("show");
  }, 3500);
}

function getFirebaseError(error) {
  const messages = {
    "PERMISSION_DENIED": "Firebase Database অনুমতি নেই।",
    "storage/unauthorized": "Firebase Storage অনুমতি নেই।",
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট রয়েছে।",
    "auth/invalid-email": "সঠিক ইমেইল লিখুন।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।"
  };

  return messages[error?.code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে।";
}

function requireLogin() {
  if (state.user) return true;

  if ($("authModal")) $("authModal").hidden = false;

  notify("প্রথমে লগইন করুন।");
  return false;
}

function stopListener(name) {
  const unsubscribe = state[name];

  if (typeof unsubscribe === "function") {
    unsubscribe();
  }

  state[name] = null;
}

function safeImageURL(url) {
  try {
    const parsed = new URL(url);

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }

    return parsed.href;
  } catch {
    return "";
  }
}


/* ============================================================
   05. FIREBASE CONNECTION
   ============================================================ */

function updateConnectionStatus(connected) {
  state.connection = connected === true;

  const indicator = $("onlineIndicator");

  if (indicator) {
    indicator.classList.toggle("online", state.connection);
    indicator.classList.toggle("offline", !state.connection);

    indicator.title = state.connection
      ? "Firebase সংযুক্ত"
      : "Firebase সংযোগ বিচ্ছিন্ন";

    indicator.setAttribute(
      "aria-label",
      state.connection
        ? "Firebase connected"
        : "Firebase disconnected"
    );
  }

  setStatus(
    "connectionStatus",
    state.connection ? "Online" : "Offline"
  );
}

function initializeConnection() {
  stopListener("connectionUnsubscribe");

  state.connectionUnsubscribe = onValue(
    db(".info/connected"),

    snapshot => {
      updateConnectionStatus(snapshot.val() === true);
    },

    () => updateConnectionStatus(false)
  );
}


/* ============================================================
   06. MENU AND PAGE NAVIGATION
   ============================================================ */

function closeMenu() {
  $("sideMenu")?.classList.remove("open", "active");
  $("drawerOverlay")?.classList.remove("open", "active");

  $("menuToggle")?.setAttribute("aria-expanded", "false");
}

function openMenu() {
  $("sideMenu")?.classList.add("open");
  $("drawerOverlay")?.classList.add("open");

  $("menuToggle")?.setAttribute("aria-expanded", "true");
}

function openPage(pageName) {
  const target = $(`page-${pageName}`);

  if (!target) {
    notify("এই পেজ পাওয়া যায়নি।");
    return;
  }

  document.querySelectorAll(".app-page").forEach(page => {
    page.classList.remove("active");
    page.hidden = true;
  });

  target.hidden = false;
  target.classList.add("active");

  state.currentPage = pageName;

  closeMenu();

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  const pageLoaders = {
    home: loadFeed,
    profile: loadProfile,
    friends: loadFriends,
    chat: loadConversations,
    media: loadMediaGallery,
    explore: loadExplore,
    marketplace: loadMarketplace,
    settings: loadSettings,
    groups: loadGroups,
    technology: renderTechnology
  };

  try {
    pageLoaders[pageName]?.();
  } catch (error) {
    console.error("Page loader:", error);
  }

  state.aiContext.activePage = pageName;

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

$("menuToggle")?.addEventListener("click", () => {
  const isOpen = $("sideMenu")?.classList.contains("open");

  if (isOpen) closeMenu();
  else openMenu();
});

$("closeMenu")?.addEventListener("click", closeMenu);

$("drawerOverlay")?.addEventListener("click", closeMenu);

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});


/* ============================================================
   07. PASSWORD SHOW / HIDE
   ============================================================ */

function addPasswordToggle(id) {
  const input = $(id);

  if (!input || input.dataset.toggleReady) return;

  input.dataset.toggleReady = "true";

  const button = document.createElement("button");

  button.type = "button";
  button.className = "gold-button password-visibility";
  button.textContent = "দেখান";

  button.setAttribute("aria-label", "পাসওয়ার্ড দেখান");

  button.addEventListener("click", () => {
    const visible = input.type === "password";

    input.type = visible ? "text" : "password";
    button.textContent = visible ? "লুকান" : "দেখান";

    button.setAttribute(
      "aria-label",
      visible ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"
    );
  });

  input.insertAdjacentElement("afterend", button);
}

[
  "loginPassword",
  "registerPassword",
  "confirmPassword"
].forEach(addPasswordToggle);


/* ============================================================
   08. AUTHENTICATION UI
   ============================================================ */

$("closeAuthModal")?.addEventListener("click", () => {
  if (state.user && $("authModal")) {
    $("authModal").hidden = true;
  }
});

$("showLogin")?.addEventListener("click", () => {
  $("loginForm").hidden = false;
  $("registerForm").hidden = true;
  setStatus("authStatus", "");
});

$("showRegister")?.addEventListener("click", () => {
  $("loginForm").hidden = true;
  $("registerForm").hidden = false;
  setStatus("authStatus", "");
});


/* ============================================================
   09. REGISTRATION
   ============================================================ */

$("registerForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;
  const confirm = $("confirmPassword").value;

  if (!name || !email || !password) {
    return setStatus("authStatus", "সব তথ্য পূরণ করুন।");
  }

  if (password !== confirm) {
    return setStatus("authStatus", "পাসওয়ার্ড মিলছে না।");
  }

  if (!$("acceptTerms").checked) {
    return setStatus("authStatus", "শর্তাবলি গ্রহণ করুন।");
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

    await set(db(`users/${result.user.uid}`), {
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

    $("authModal").hidden = true;

    notify("অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাই করুন।", "success");

  } catch (error) {
    setStatus("authStatus", getFirebaseError(error));
  } finally {
    showLoading(false);
  }
});


/* ============================================================
   10. LOGIN
   ============================================================ */

$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  try {
    showLoading(true);

    await authReady;

    await signInWithEmailAndPassword(auth, email, password);

    $("authModal").hidden = true;

    notify("লগইন সফল হয়েছে।", "success");

  } catch (error) {
    setStatus("authStatus", getFirebaseError(error));
  } finally {
    showLoading(false);
  }
});


/* ============================================================
   11. LOGOUT AND PASSWORD RESET
   ============================================================ */

async function logout() {
  try {
    await signOut(auth);
    closeMenu();

    notify("লগআউট সফল হয়েছে।");
  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}

$("menuLogout")?.addEventListener("click", logout);
$("logoutBtn")?.addEventListener("click", logout);

$("forgotPasswordBtn")?.addEventListener("click", async () => {
  const email = $("loginEmail").value.trim();

  if (!email) {
    return notify("প্রথমে ইমেইল লিখুন।");
  }

  try {
    await sendPasswordResetEmail(auth, email);
    notify("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});

$("verifyEmailBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  try {
    await sendEmailVerification(state.user);
    notify("যাচাইকরণ ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});

$("resetPasswordBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  try {
    await sendPasswordResetEmail(auth, state.user.email);
    notify("রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   12. AUTH STATE
   ============================================================ */

onAuthStateChanged(auth, async user => {
  state.user = user || null;

  stopListener("feedUnsubscribe");
  stopListener("conversationsUnsubscribe");
  stopListener("messagesUnsubscribe");

  if (!user) {
    state.profile = null;

    setStatus("currentUserName", "অতিথি ব্যবহারকারী");

    if ($("authModal")) $("authModal").hidden = false;

    if ($("feedContainer")) {
      $("feedContainer").innerHTML =
        '<div class="content-card">পোস্ট দেখতে লগইন করুন।</div>';
    }

    return;
  }

  if ($("authModal")) $("authModal").hidden = true;

  setStatus(
    "currentUserName",
    user.displayName || "AYNA BOOK User"
  );

  setStatus(
    "composerUsername",
    user.displayName || "AYNA BOOK User"
  );

  try {
    await loadProfile();

    loadFeed();
    loadFriends();
    loadConversations();
    loadSettings();
    loadCart();
    loadGroups();

  } catch (error) {
    console.error("User initialization:", error);
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   13. PROFILE
   ============================================================ */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      db(`users/${state.user.uid}`)
    );

    state.profile = snapshot.val() || {};

    const profile = state.profile;

    if ($("displayName")) {
      $("displayName").value = profile.name || "";
    }

    if ($("username")) {
      $("username").value = profile.username || "";
    }

    if ($("bio")) {
      $("bio").value = profile.bio || "";
    }

    if ($("location")) {
      $("location").value = profile.location || "";
    }

    if ($("website")) {
      $("website").value = profile.website || "";
    }

    setStatus(
      "profileName",
      profile.name || state.user.displayName || "AYNA BOOK User"
    );

    if (profile.photoURL && $("profileAvatar")) {
      const imageURL = safeImageURL(profile.photoURL);

      if (imageURL) {
        $("profileAvatar").innerHTML =
          `<img src="${escapeHTML(imageURL)}" alt="প্রোফাইল ছবি">`;
      }
    }

    if (profile.coverURL && $("coverPhoto")) {
      const coverURL = safeImageURL(profile.coverURL);

      if (coverURL) {
        $("coverPhoto").style.backgroundImage =
          `url("${coverURL}")`;
      }
    }

  } catch (error) {
    console.error("Profile loading:", error);
    notify(getFirebaseError(error), "error");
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

  if (!profile.name) {
    return notify("আপনার নাম লিখুন।");
  }

  try {
    await update(
      db(`users/${state.user.uid}`),
      profile
    );

    await updateProfile(state.user, {
      displayName: profile.name
    });

    state.profile = {
      ...state.profile,
      ...profile
    };

    setStatus("profileName", profile.name);
    setStatus("currentUserName", profile.name);
    setStatus("composerUsername", profile.name);

    notify("প্রোফাইল আপডেট হয়েছে।", "success");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   14. MEDIA UPLOAD ENGINE
   ============================================================ */

const postFileInputIds = [
  "imageInput",
  "videoInput",
  "audioInput"
];

function getSelectedPostFiles() {
  return postFileInputIds.flatMap(id => [
    ...($(id)?.files || [])
  ]);
}

async function uploadFile(file, folder = "user-media") {
  if (!requireLogin()) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  if (!(file instanceof File)) {
    throw new Error("সঠিক ফাইল নির্বাচন করুন।");
  }

  if (file.size > AYNA.maxMediaSize) {
    throw new Error("ফাইল ১০০ MB-এর বেশি হতে পারবে না।");
  }

  if (!AYNA.supportedMediaTypes.includes(file.type)) {
    throw new Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");
  }

  const safeName = file.name.replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  );

  const path =
    `${folder}/${state.user.uid}/${Date.now()}-${safeName}`;

  const task = uploadBytesResumable(
    storageRef(storage, path),
    file
  );

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",

      snapshot => {
        const percentage = Math.round(
          snapshot.bytesTransferred /
          snapshot.totalBytes * 100
        );

        setStatus(
          "postStatus",
          `আপলোড হচ্ছে: ${percentage}%`
        );

        setStatus(
          "mediaUploadStatus",
          `আপলোড হচ্ছে: ${percentage}%`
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
   15. POST FILE SELECTION
   ============================================================ */

postFileInputIds.forEach(id => {
  $(id)?.addEventListener("change", () => {
    const files = getSelectedPostFiles();

    if ($("selectedMedia")) {
      $("selectedMedia").textContent = files
        .map(file =>
          `${file.name} (${Math.ceil(file.size / 1024)} KB)`
        )
        .join(" • ");
    }
  });
});


/* ============================================================
   16. CREATE POST
   ============================================================ */

$("publishPost")?.addEventListener("click", async () => {
  if (!requireLogin() || state.publishing) return;

  const postText = $("postText").value.trim();
  const audience = $("postAudience").value;
  const files = getSelectedPostFiles();

  if (!postText && files.length === 0) {
    return notify("পোস্ট লিখুন অথবা মিডিয়া নির্বাচন করুন।");
  }

  if (postText.length > AYNA.maxPostLength) {
    return notify("পোস্টের দৈর্ঘ্য সীমা অতিক্রম করেছে।");
  }

  state.publishing = true;
  $("publishPost").disabled = true;

  try {
    showLoading(true);

    const media = [];

    for (const file of files) {
      const uploaded = await uploadFile(file, "user-media");
      media.push(uploaded);
    }

    const postRef = push(db("posts"));

    await set(postRef, {
      postId: postRef.key,

      authorUid: state.user.uid,
      authorName: state.user.displayName || "AYNA User",
      authorPhoto: state.user.photoURL || "",

      text: postText,
      audience,
      media,

      createdAt: Date.now(),
      serverCreatedAt: databaseTimestamp(),

      likes: {},
      reactions: {},
      commentsCount: 0,

      status: "published"
    });

    $("postText").value = "";

    postFileInputIds.forEach(id => {
      if ($(id)) $(id).value = "";
    });

    setStatus("selectedMedia", "");
    setStatus("postStatus", "");

    notify("পোস্ট প্রকাশিত হয়েছে।", "success");

  } catch (error) {
    setStatus("postStatus", getFirebaseError(error));
    notify(getFirebaseError(error), "error");
  } finally {
    state.publishing = false;
    $("publishPost").disabled = false;
    showLoading(false);
  }
});


/* ============================================================
   17. LOAD FEED
   ============================================================ */

function loadFeed() {
  if (!$("feedContainer")) return;

  if (!state.user) return;

  stopListener("feedUnsubscribe");

  const feedQuery = query(
    db("posts"),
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

        const isPublic = post.audience === "public";
        const isMine = post.authorUid === state.user.uid;

        if (isPublic || isMine) {
          posts.push(post);
        }
      });

      posts.sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );

      state.feedPosts = posts;

      renderFeed(posts);
    },

    error => {
      $("feedContainer").textContent = getFirebaseError(error);
    }
  );
}


/* ============================================================
   18. POST MEDIA RENDERING
   ============================================================ */

function renderPostMedia(media = []) {
  return media.map(item => {
    const url = safeImageURL(item.url);

    if (!url) return "";

    if (item.type?.startsWith("image/")) {
      return `
        <img
          class="post-media"
          src="${escapeHTML(url)}"
          alt="পোস্টের ছবি"
          loading="lazy"
        >
      `;
    }

    if (item.type?.startsWith("video/")) {
      return `
        <video
          class="post-media"
          src="${escapeHTML(url)}"
          controls
          playsinline
          preload="metadata"
        ></video>
      `;
    }

    if (item.type?.startsWith("audio/")) {
      return `
        <audio
          src="${escapeHTML(url)}"
          controls
          preload="metadata"
        ></audio>
      `;
    }

    return "";
  }).join("");
}


/* ============================================================
   19. POST CARD
   ============================================================ */

function renderPost(post) {
  const id = escapeHTML(post.postId || "");

  const isOwner =
    Boolean(state.user && post.authorUid === state.user.uid);

  const reactions = post.reactions || {};
  const reactionCount = Object.keys(reactions).length;

  const myReaction = reactions[state.user?.uid] || "like";

  const emoji = REACTIONS[myReaction] || "👍";

  const reactionButtons = Object.entries(REACTIONS)
    .map(([key, icon]) => `
      <button
        type="button"
        data-react-pick="${id}"
        data-react-type="${key}"
        aria-label="${key}"
      >${icon}</button>
    `).join("");

  return `
    <article class="post-card" data-post-id="${id}">

      <div class="post-header">

        <div class="post-header-left">
          <strong class="post-author">
            ${escapeHTML(post.authorName || "AYNA User")}
          </strong>

          <small class="post-time">
            ${new Date(post.createdAt || Date.now()).toLocaleString()}
          </small>
        </div>

        <div class="post-menu-wrap">

          <button
            type="button"
            class="post-more-btn"
            data-post-menu-toggle="${id}"
            aria-label="পোস্টের অপশন"
          >⋯</button>

          <div class="post-dropdown" id="postMenu-${id}">

            <button type="button" data-copy-post-text="${id}">
              📋 শুধু পোস্টের লেখা কপি
            </button>

            <button type="button" data-share="${id}">
              ↗ শেয়ার লিংক কপি
            </button>

            ${isOwner ? `
              <button type="button" data-edit-post="${id}">
                ✏️ পোস্ট সংশোধন
              </button>

              <button type="button" data-delete-post="${id}">
                🗑️ পোস্ট মুছুন
              </button>
            ` : ""}

          </div>

        </div>

      </div>

      <div class="post-content">${escapeHTML(post.text || "")}</div>

      ${renderPostMedia(post.media || [])}

      <div class="post-actions">

        <div class="react-wrap">

          <div class="react-picker" id="reactPicker-${id}">
            ${reactionButtons}
          </div>

          <button
            type="button"
            class="gold-button"
            data-react-toggle="${id}"
          >
            ${emoji} ${reactionCount}
          </button>

        </div>

        <button
          type="button"
          class="gold-button"
          data-comment-toggle="${id}"
        >
          💬 ${Number(post.commentsCount || 0)}
        </button>

        <button
          type="button"
          class="gold-button"
          data-share="${id}"
        >
          ↗ শেয়ার
        </button>

      </div>

      <div
        class="post-comments-box"
        id="commentsBox-${id}"
        hidden
      >

        <div
          class="comments-list"
          id="commentsList-${id}"
        ></div>

        <form data-comment-form="${id}" class="comment-form">

          <input
            type="text"
            maxlength="1000"
            placeholder="মন্তব্য লিখুন..."
            required
          >

          <button type="submit" class="gold-button">
            পাঠান
          </button>

        </form>

      </div>

    </article>
  `;
}

function renderFeed(posts) {
  const container = $("feedContainer");

  if (!container) return;

  container.innerHTML = posts.length
    ? posts.map(renderPost).join("")
    : '<div class="content-card">এখনো কোনো পোস্ট নেই।</div>';

  if ($("profilePostCount")) {
    $("profilePostCount").textContent = posts.filter(
      post => post.authorUid === state.user?.uid
    ).length;
  }
}


/* ============================================================
   20. COPY ONLY POST TEXT
   ============================================================ */

async function copyTextOnly(text) {
  if (!text) {
    throw new Error("কপি করার মতো লেখা নেই।");
  }

  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporary = document.createElement("textarea");

  temporary.value = text;
  temporary.setAttribute("readonly", "");

  temporary.style.position = "fixed";
  temporary.style.left = "-9999px";

  document.body.appendChild(temporary);

  temporary.select();
  temporary.setSelectionRange(0, temporary.value.length);

  const successful = document.execCommand("copy");

  temporary.remove();

  if (!successful) {
    throw new Error("কপি করা সম্ভব হয়নি।");
  }
}


/* ============================================================
   21. POST INTERACTIONS
   ============================================================ */

document.addEventListener("click", async event => {

  if (!event.target.closest(".post-menu-wrap")) {
    document.querySelectorAll(".post-dropdown.open")
      .forEach(menu => menu.classList.remove("open"));
  }

  if (!event.target.closest(".react-wrap")) {
    document.querySelectorAll(".react-picker.open")
      .forEach(menu => menu.classList.remove("open"));
  }

  const copyButton = event.target.closest("[data-copy-post-text]");

  if (copyButton) {
    const post = state.feedPosts.find(
      item => item.postId === copyButton.dataset.copyPostText
    );

    try {
      await copyTextOnly(String(post?.text || "").trim());

      notify("শুধু পোস্টের লেখাটি কপি হয়েছে।", "success");
    } catch (error) {
      notify(error.message, "error");
    }

    return;
  }

  const menuButton = event.target.closest("[data-post-menu-toggle]");

  if (menuButton) {
    const menu = $(`postMenu-${menuButton.dataset.postMenuToggle}`);

    menu?.classList.toggle("open");
    return;
  }

  const reactionToggle = event.target.closest("[data-react-toggle]");

  if (reactionToggle) {
    const picker = $(`reactPicker-${reactionToggle.dataset.reactToggle}`);
    picker?.classList.toggle("open");
    return;
  }

  const reactionButton = event.target.closest("[data-react-pick]");

  if (reactionButton) {
    if (!requireLogin()) return;

    try {
      const postId = reactionButton.dataset.reactPick;
      const type = reactionButton.dataset.reactType;

      await runTransaction(
        db(`posts/${postId}/reactions/${state.user.uid}`),

        current => current === type ? null : type
      );

    } catch (error) {
      notify(getFirebaseError(error), "error");
    }

    return;
  }

  const editButton = event.target.closest("[data-edit-post]");

  if (editButton && requireLogin()) {
    const id = editButton.dataset.editPost;

    const post = state.feedPosts.find(item => item.postId === id);

    if (!post || post.authorUid !== state.user.uid) {
      return notify("শুধু নিজের পোস্ট সংশোধন করা যাবে।");
    }

    const nextText = prompt("পোস্ট সংশোধন করুন:", post.text || "");

    if (nextText === null) return;

    try {
      await update(db(`posts/${id}`), {
        text: nextText.trim(),
        editedAt: Date.now()
      });

      notify("পোস্ট সংশোধন হয়েছে।", "success");
    } catch (error) {
      notify(getFirebaseError(error), "error");
    }

    return;
  }

  const deleteButton = event.target.closest("[data-delete-post]");

  if (deleteButton && requireLogin()) {
    const id = deleteButton.dataset.deletePost;

    const post = state.feedPosts.find(item => item.postId === id);

    if (!post || post.authorUid !== state.user.uid) return;

    if (!confirm("আপনি কি পোস্টটি মুছতে চান?")) return;

    try {
      await remove(db(`posts/${id}`));
      notify("পোস্ট মুছে ফেলা হয়েছে।", "success");
    } catch (error) {
      notify(getFirebaseError(error), "error");
    }

    return;
  }

  const shareButton = event.target.closest("[data-share]");

  if (shareButton) {
    const url =
      `${location.origin}${location.pathname}#post-${shareButton.dataset.share}`;

    try {
      await copyTextOnly(url);
      notify("শেয়ার লিংক কপি হয়েছে।", "success");
    } catch {
      notify(url);
    }
  }
});


/* ============================================================
   22. COMMENTS
   ============================================================ */

$("feedContainer")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-comment-toggle]");

  if (!button) return;

  const id = button.dataset.commentToggle;
  const box = $(`commentsBox-${id}`);

  if (!box) return;

  box.hidden = !box.hidden;

  if (box.hidden) return;

  try {
    const snapshot = await get(
      query(
        db(`post_comments/${id}`),
        limitToLast(30)
      )
    );

    const comments = [];

    snapshot.forEach(child => {
      comments.push(child.val());
    });

    const list = $(`commentsList-${id}`);

    if (list) {
      list.innerHTML = comments.length
        ? comments.map(comment => `
            <div class="comment-item">
              <strong>${escapeHTML(comment.authorName)}:</strong>
              ${escapeHTML(comment.text)}
            </div>
          `).join("")
        : "<p>কোনো মন্তব্য নেই।</p>";
    }

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});

$("feedContainer")?.addEventListener("submit", async event => {
  const form = event.target.closest("[data-comment-form]");

  if (!form) return;

  event.preventDefault();

  if (!requireLogin()) return;

  const postId = form.dataset.commentForm;
  const input = form.querySelector("input");
  const commentText = input?.value.trim();

  if (!commentText) return;

  try {
    const commentRef = push(
      db(`post_comments/${postId}`)
    );

    await set(commentRef, {
      commentId: commentRef.key,
      authorUid: state.user.uid,
      authorName: state.user.displayName || "AYNA User",
      text: commentText,
      createdAt: Date.now()
    });

    input.value = "";

    notify("মন্তব্য প্রকাশিত হয়েছে।", "success");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});

$("loadMorePosts")?.addEventListener("click", () => {
  notify("বর্তমানে সর্বশেষ ৩০টি পোস্ট দেখানো হচ্ছে।");
});


/* ============================================================
   23. PROFILE PHOTO AND COVER UPLOAD
   ============================================================ */

async function uploadProfileImage(file, type) {
  if (!requireLogin()) return;

  if (!file || !AYNA.profileImageTypes.includes(file.type)) {
    throw new Error("শুধু JPG, PNG অথবা WebP ছবি গ্রহণযোগ্য।");
  }

  if (file.size > AYNA.maxProfileImageSize) {
    throw new Error("প্রোফাইল ছবি ৫ MB-এর বেশি হতে পারবে না।");
  }

  const uploaded = await uploadFile(file, "profilePhotos");

  const field = type === "cover" ? "coverURL" : "photoURL";

  await update(
    db(`users/${state.user.uid}`),
    {
      [field]: uploaded.url,
      updatedAt: Date.now()
    }
  );

  if (type === "cover" && $("coverPhoto")) {
    $("coverPhoto").style.backgroundImage =
      `url("${uploaded.url}")`;
  }

  if (type === "avatar") {
    if ($("profileAvatar")) {
      $("profileAvatar").innerHTML =
        `<img src="${escapeHTML(uploaded.url)}" alt="প্রোফাইল ছবি">`;
    }

    await updateProfile(state.user, {
      photoURL: uploaded.url
    });
  }

  notify("ছবি আপডেট হয়েছে।", "success");
}

$("profilePhotoInput")?.addEventListener("change", async event => {
  try {
    const file = event.target.files?.[0];
    if (file) await uploadProfileImage(file, "avatar");
  } catch (error) {
    notify(getFirebaseError(error), "error");
  } finally {
    event.target.value = "";
  }
});

$("coverInput")?.addEventListener("change", async event => {
  try {
    const file = event.target.files?.[0];
    if (file) await uploadProfileImage(file, "cover");
  } catch (error) {
    notify(getFirebaseError(error), "error");
  } finally {
    event.target.value = "";
  }
});


/* ============================================================
   24. FRIENDS
   ============================================================ */

async function loadFriends() {
  if (!state.user) return;

  try {
    const [requestSnapshot, friendSnapshot] = await Promise.all([
      get(db(`friend_requests/${state.user.uid}`)),
      get(db(`friends/${state.user.uid}`))
    ]);

    const requests = Object.entries(requestSnapshot.val() || {});
    const friends = Object.entries(friendSnapshot.val() || {});

    if ($("friendRequests")) {
      $("friendRequests").innerHTML = requests.length
        ? requests.map(([uid, person]) => `
            <div class="friend-card">
              <strong>${escapeHTML(person.name)}</strong>

              <button
                type="button"
                class="gold-button"
                data-accept-friend="${escapeHTML(uid)}"
              >গ্রহণ</button>

              <button
                type="button"
                class="gold-button"
                data-reject-friend="${escapeHTML(uid)}"
              >বাতিল</button>
            </div>
          `).join("")
        : "<p>কোনো অনুরোধ নেই।</p>";
    }

    if ($("peopleResults")) {
      $("peopleResults").innerHTML = friends.length
        ? friends.map(([uid, person]) => `
            <div class="person-card">
              <strong>${escapeHTML(person.name || uid)}</strong>

              <button
                type="button"
                class="gold-button"
                data-open-chat="${escapeHTML(uid)}"
              >মেসেজ</button>
            </div>
          `).join("")
        : "<p>বন্ধু তালিকা খালি।</p>";
    }

    setStatus("followerCount", friends.length);

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}


/* ============================================================
   25. PEOPLE SEARCH
   ============================================================ */

$("searchPeopleBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const term = $("peopleSearch").value.trim().toLowerCase();

  if (!term) return notify("নাম লিখুন।");

  try {
    const snapshot = await get(
      query(
        db("users"),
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
          .includes(term)
      ) {
        results.push(person);
      }
    });

    $("peopleResults").innerHTML = results.length
      ? results.map(person => `
          <div class="person-card">
            <strong>${escapeHTML(person.name || "AYNA User")}</strong>

            <button
              type="button"
              class="gold-button"
              data-add-friend="${escapeHTML(person.uid)}"
            >বন্ধু অনুরোধ</button>
          </div>
        `).join("")
      : "<p>কাউকে পাওয়া যায়নি।</p>";

  } catch (error) {
    notify(
      "ব্যবহারকারী অনুসন্ধানের অনুমতি নেই অথবা Firebase Rules পরিবর্তন প্রয়োজন।",
      "error"
    );

    console.error(error);
  }
});

$("peopleResults")?.addEventListener("click", async event => {
  const chatButton = event.target.closest("[data-open-chat]");

  if (chatButton) {
    openConversation(chatButton.dataset.openChat);
    return;
  }

  const addButton = event.target.closest("[data-add-friend]");

  if (!addButton || !requireLogin()) return;

  try {
    const targetUid = addButton.dataset.addFriend;

    await set(
      db(`friend_requests/${targetUid}/${state.user.uid}`),
      {
        uid: state.user.uid,
        name: state.user.displayName || "AYNA User",
        createdAt: Date.now()
      }
    );

    notify("বন্ধুত্বের অনুরোধ পাঠানো হয়েছে।", "success");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   26. ACCEPT / REJECT FRIEND REQUEST
   ============================================================ */

$("friendRequests")?.addEventListener("click", async event => {
  const accept = event.target.closest("[data-accept-friend]");
  const reject = event.target.closest("[data-reject-friend]");

  if (!requireLogin()) return;

  try {
    if (reject) {
      await remove(
        db(`friend_requests/${state.user.uid}/${reject.dataset.rejectFriend}`)
      );

      await loadFriends();
      notify("অনুরোধ বাতিল হয়েছে।");
      return;
    }

    if (accept) {
      const otherUid = accept.dataset.acceptFriend;

      const snapshot = await get(
        db(`friend_requests/${state.user.uid}/${otherUid}`)
      );

      if (!snapshot.exists()) return;

      const request = snapshot.val();

      await update(db(""), {
        [`friends/${state.user.uid}/${otherUid}`]: {
          uid: otherUid,
          name: request.name || "AYNA User",
          since: Date.now()
        },

        [`friends/${otherUid}/${state.user.uid}`]: {
          uid: state.user.uid,
          name: state.user.displayName || "AYNA User",
          since: Date.now()
        },

        [`friend_requests/${state.user.uid}/${otherUid}`]: null
      });

      await loadFriends();

      notify("বন্ধুত্বের অনুরোধ গ্রহণ করা হয়েছে।", "success");
    }

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   27. GROUPS
   ============================================================ */

async function loadGroups() {
  if (!state.user || !$("groupsContainer")) return;

  try {
    const snapshot = await get(
      query(db("groups"), limitToLast(50))
    );

    const groups = [];

    snapshot.forEach(child => {
      groups.push(child.val());
    });

    $("groupsContainer").innerHTML = groups.length
      ? groups.map(group => `
          <div class="group-card">
            <strong>${escapeHTML(group.name)}</strong>
            <p>${escapeHTML(group.description || "")}</p>

            <button
              type="button"
              class="gold-button"
              data-join-group="${escapeHTML(group.groupId)}"
            >যোগ দিন</button>
          </div>
        `).join("")
      : "<p>এখনো কোনো গ্রুপ নেই।</p>";

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}

async function createGroup() {
  if (!requireLogin()) return;

  const name = prompt("গ্রুপের নাম লিখুন:");

  if (!name?.trim()) return;

  const description = prompt("গ্রুপের বিবরণ লিখুন:") || "";

  try {
    const groupRef = push(db("groups"));

    await set(groupRef, {
      groupId: groupRef.key,
      name: name.trim(),
      description,
      ownerUid: state.user.uid,
      members: {
        [state.user.uid]: true
      },
      createdAt: Date.now()
    });

    await loadGroups();

    notify("গ্রুপ তৈরি হয়েছে।", "success");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}

$("createGroupBtn")?.addEventListener("click", createGroup);
$("createGroupBtnFull")?.addEventListener("click", createGroup);

$("groupsContainer")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-join-group]");

  if (!button || !requireLogin()) return;

  try {
    await set(
      db(`groups/${button.dataset.joinGroup}/members/${state.user.uid}`),
      true
    );

    notify("গ্রুপে যোগ দেওয়া হয়েছে।", "success");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   28. CHAT — CONVERSATION
   ============================================================ */

function conversationId(uidA, uidB) {
  return [uidA, uidB].sort().join("_");
}

async function openConversation(otherUid) {
  if (!requireLogin()) return;

  if (!otherUid || otherUid === state.user.uid) return;

  const id = conversationId(state.user.uid, otherUid);

  state.selectedConversation = id;

  openPage("chat");

  setStatus("chatHeader", `কথোপকথন: ${otherUid}`);

  stopListener("messagesUnsubscribe");

  state.messagesUnsubscribe = onValue(
    query(
      db(`messages/${id}`),
      orderByChild("createdAt"),
      limitToLast(AYNA.messageLimit)
    ),

    snapshot => {
      const messages = [];

      snapshot.forEach(child => {
        messages.push(child.val());
      });

      const box = $("messageContainer");

      if (!box) return;

      box.innerHTML = messages.map(message => {
        const media = message.media || {};

        let mediaHTML = "";

        if (media.type?.startsWith("image/")) {
          mediaHTML = `
            <img
              class="chat-media"
              src="${escapeHTML(safeImageURL(media.url))}"
              alt="সংযুক্ত ছবি"
            >
          `;
        } else if (media.type?.startsWith("video/")) {
          mediaHTML = `
            <video
              class="chat-media"
              src="${escapeHTML(safeImageURL(media.url))}"
              controls
              playsinline
            ></video>
          `;
        } else if (media.type?.startsWith("audio/")) {
          mediaHTML = `
            <audio
              src="${escapeHTML(safeImageURL(media.url))}"
              controls
            ></audio>
          `;
        }

        const mine = message.senderUid === state.user.uid;

        return `
          <div class="message-bubble ${mine ? "own" : ""}">
            <p>${escapeHTML(message.text || "")}</p>
            ${mediaHTML}
          </div>
        `;
      }).join("");

      box.scrollTop = box.scrollHeight;
    },

    error => notify(getFirebaseError(error), "error")
  );
}


/* ============================================================
   29. SEND CHAT MESSAGE
   ============================================================ */

$("messageForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!requireLogin()) return;

  if (!state.selectedConversation) {
    return notify("প্রথমে একটি কথোপকথন নির্বাচন করুন।");
  }

  const messageText = $("messageInput").value.trim();
  const file = $("chatMediaInput")?.files?.[0];

  if (!messageText && !file) return;

  try {
    let media = null;

    if (file) {
      media = await uploadFile(file, "user-media");
    }

    const messageRef = push(
      db(`messages/${state.selectedConversation}`)
    );

    await set(messageRef, {
      messageId: messageRef.key,
      senderUid: state.user.uid,
      senderName: state.user.displayName || "AYNA User",
      text: messageText,
      media,
      createdAt: Date.now()
    });

    const participants = state.selectedConversation.split("_");

    for (const uid of participants) {
      await update(
        db(`conversations/${uid}/${state.selectedConversation}`),
        {
          lastMessage: messageText || "Media",
          lastMessageAt: Date.now(),
          participants
        }
      );
    }

    $("messageInput").value = "";

    if ($("chatMediaInput")) {
      $("chatMediaInput").value = "";
    }

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   30. CONVERSATION LIST
   ============================================================ */

async function loadConversations() {
  if (!state.user || !$("conversationList")) return;

  stopListener("conversationsUnsubscribe");

  state.conversationsUnsubscribe = onValue(
    db(`conversations/${state.user.uid}`),

    snapshot => {
      const conversations = [];

      snapshot.forEach(child => {
        conversations.push({
          id: child.key,
          ...child.val()
        });
      });

      conversations.sort(
        (a, b) =>
          (b.lastMessageAt || 0) - (a.lastMessageAt || 0)
      );

      $("conversationList").innerHTML = conversations.length
        ? conversations.map(item => {
            const otherUid = (item.participants || [])
              .find(uid => uid !== state.user.uid);

            return `
              <button
                type="button"
                class="conversation-item"
                data-conversation="${escapeHTML(otherUid || "")}"
              >
                ${escapeHTML(item.lastMessage || "নতুন কথোপকথন")}
              </button>
            `;
          }).join("")
        : "<p>এখনো কোনো কথোপকথন নেই।</p>";
    },

    error => notify(getFirebaseError(error), "error")
  );
}

$("conversationList")?.addEventListener("click", event => {
  const button = event.target.closest("[data-conversation]");

  if (button) {
    openConversation(button.dataset.conversation);
  }
});

$("chatSearch")?.addEventListener("input", event => {
  const term = event.target.value.toLowerCase();

  document.querySelectorAll("#conversationList button").forEach(button => {
    button.hidden = !button.textContent.toLowerCase().includes(term);
  });
});


/* ============================================================
   31. MEDIA GALLERY
   ============================================================ */

async function loadMediaGallery() {
  if (!state.user || !$("mediaGallery")) return;

  try {
    const snapshot = await get(
      query(
        db("media"),
        orderByChild("createdAt"),
        limitToLast(100)
      )
    );

    const mediaItems = [];

    snapshot.forEach(child => {
      const item = child.val();

      if (
        item.ownerUid === state.user.uid &&
        (
          state.selectedMediaFilter === "all" ||
          item.type?.startsWith(state.selectedMediaFilter + "/")
        )
      ) {
        mediaItems.push(item);
      }
    });

    mediaItems.reverse();

    $("mediaGallery").innerHTML = mediaItems.map(item => {
      const url = safeImageURL(item.url);

      if (!url) return "";

      if (item.type?.startsWith("image/")) {
        return `
          <img src="${escapeHTML(url)}" alt="মিডিয়া" loading="lazy">
        `;
      }

      if (item.type?.startsWith("video/")) {
        return `
          <video src="${escapeHTML(url)}" controls playsinline></video>
        `;
      }

      return `
        <audio src="${escapeHTML(url)}" controls></audio>
      `;
    }).join("") || "<p>কোনো মিডিয়া নেই।</p>";

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}

$("mediaUploadInput")?.addEventListener("change", async event => {
  if (!requireLogin()) return;

  const files = [...event.target.files];

  if (!files.length) return;

  try {
    showLoading(true);

    for (const file of files) {
      const uploaded = await uploadFile(file, "user-media");

      const mediaRef = push(db("media"));

      await set(mediaRef, {
        ...uploaded,
        ownerUid: state.user.uid,
        createdAt: Date.now()
      });
    }

    setStatus("mediaUploadStatus", "মিডিয়া আপলোড সম্পন্ন হয়েছে।");

    await loadMediaGallery();

    notify("মিডিয়া আপলোড হয়েছে।", "success");

  } catch (error) {
    setStatus("mediaUploadStatus", getFirebaseError(error));
  } finally {
    showLoading(false);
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
   32. MARKETPLACE
   ============================================================ */

async function loadMarketplace() {
  if (!$("marketplaceProducts")) return;

  try {
    const snapshot = await get(
      query(db("products"), limitToLast(100))
    );

    const products = [];

    snapshot.forEach(child => {
      const product = child.val();

      if (product.status === "published") {
        products.push(product);
      }
    });

    products.reverse();

    $("marketplaceProducts").innerHTML = products.length
      ? products.map(product => `
          <div class="marketplace-product">

            <div>
              <h3>${escapeHTML(product.name)}</h3>

              <p>${escapeHTML(product.description || "")}</p>

              <strong>${escapeHTML(product.price || "")}</strong>

              <button
                type="button"
                class="gold-button"
                data-add-cart="${escapeHTML(product.productId)}"
              >কার্টে যোগ করুন</button>
            </div>

          </div>
        `).join("")
      : "<p>এখনো কোনো পণ্য নেই।</p>";

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}

$("productSearchForm")?.addEventListener("submit", event => {
  event.preventDefault();

  const term = $("productSearchInput").value.trim().toLowerCase();

  document.querySelectorAll("#marketplaceProducts > *").forEach(item => {
    item.hidden = !item.textContent.toLowerCase().includes(term);
  });
});

$("addProductBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  const name = prompt("পণ্যের নাম লিখুন:");

  if (!name?.trim()) return;

  const price = prompt("পণ্যের মূল্য লিখুন:") || "";
  const description = prompt("পণ্যের বিবরণ লিখুন:") || "";

  try {
    const productRef = push(db("products"));

    await set(productRef, {
      productId: productRef.key,
      ownerUid: state.user.uid,
      name: name.trim(),
      price,
      description,
      status: "published",
      createdAt: Date.now()
    });

    await loadMarketplace();

    notify("পণ্য যোগ হয়েছে।", "success");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});

$("marketplaceProducts")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-add-cart]");

  if (!button || !requireLogin()) return;

  try {
    await set(
      db(`shopping_carts/${state.user.uid}/${button.dataset.addCart}`),
      {
        productId: button.dataset.addCart,
        quantity: 1,
        addedAt: Date.now()
      }
    );

    await loadCart();

    notify("কার্টে যোগ হয়েছে।", "success");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});

async function loadCart() {
  if (!state.user || !$("shoppingCart")) return;

  try {
    const snapshot = await get(
      db(`shopping_carts/${state.user.uid}`)
    );

    const cart = snapshot.val() || {};

    $("shoppingCart").innerHTML = Object.keys(cart).length
      ? Object.keys(cart).map(id => `
          <div class="cart-item">
            <span>${escapeHTML(id)}</span>

            <button
              type="button"
              class="gold-button"
              data-remove-cart="${escapeHTML(id)}"
            >মুছুন</button>
          </div>
        `).join("")
      : "<p>আপনার কার্ট খালি।</p>";

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}

$("shoppingCart")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-remove-cart]");

  if (!button || !requireLogin()) return;

  try {
    await remove(
      db(`shopping_carts/${state.user.uid}/${button.dataset.removeCart}`)
    );

    await loadCart();

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   33. REAL AI BACKEND
   ============================================================ */

async function askAYNAAI(promptText, context = {}) {
  if (!promptText?.trim()) {
    throw new Error("প্রশ্ন লিখুন।");
  }

  const headers = {
    "Content-Type": "application/json"
  };

  if (state.user) {
    headers.Authorization =
      `Bearer ${await state.user.getIdToken()}`;
  }

  let response;

  try {
    response = await fetch(AYNA.aiEndpoint, {
      method: "POST",
      headers,

      body: JSON.stringify({
        prompt: promptText,
        context: {
          ...state.aiContext,
          ...context
        }
      })
    });

  } catch (error) {
    console.error("AYNA AI network:", error);

    throw new Error(
      "AI সার্ভারে সংযোগ করা যাচ্ছে না। AI backend চালু করুন।"
    );
  }

  if (!response.ok) {
    throw new Error(
      `AI সার্ভার ত্রুটি: HTTP ${response.status}`
    );
  }

  const data = await response.json();

  if (
    typeof data.answer !== "string" ||
    !data.answer.trim()
  ) {
    throw new Error("AI সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।");
  }

  return data.answer;
}

window.AYNA_AI = {
  setContext(context) {
    state.aiContext = {
      ...state.aiContext,
      ...context
    };
  },

  ask(prompt, context = {}) {
    return askAYNAAI(prompt, context);
  }
};


/* ============================================================
   34. AI CHAT
   ============================================================ */

async function submitAIQuestion(inputId, outputId) {
  const input = $(inputId);
  const output = $(outputId);

  if (!input || !output) return;

  const question = input.value.trim();

  if (!question) return;

  const userMessage = document.createElement("div");

  userMessage.className = "ai-message user";
  userMessage.textContent = `আপনি: ${question}`;

  output.appendChild(userMessage);

  input.value = "";

  try {
    const answer = await askAYNAAI(question);

    const answerElement = document.createElement("div");

    answerElement.className = "ai-message assistant";
    answerElement.textContent = `AYNA AI: ${answer}`;

    output.appendChild(answerElement);

    output.scrollTop = output.scrollHeight;

  } catch (error) {
    notify(error.message, "error");
  }
}

$("aiForm")?.addEventListener("submit", event => {
  event.preventDefault();
  submitAIQuestion("aiPrompt", "aiConversation");
});

$("aiFormFull")?.addEventListener("submit", event => {
  event.preventDefault();
  submitAIQuestion("aiPromptFull", "aiConversationFull");
});


/* ============================================================
   35. AI POST ASSISTANT
   ============================================================ */

$("aiPostAssist")?.addEventListener("click", async () => {
  if (!requireLogin()) return;

  try {
    const currentText = $("postText").value.trim();

    const answer = await askAYNAAI(
      currentText || "AYNA BOOK-এর জন্য একটি মানবিক পোস্ট লিখুন।",
      {
        task: "post_writing_assistance"
      }
    );

    $("postText").value = answer;

    notify("AI পোস্টের খসড়া তৈরি করেছে।", "success");

  } catch (error) {
    notify(error.message, "error");
  }
});


/* ============================================================
   36. AI AGRICULTURE ASSISTANT
   ============================================================ */

async function requestAgricultureAdvice(inputId, outputId) {
  const input = $(inputId);
  const output = $(outputId);

  if (!input || !output) return;

  const question = input.value.trim();

  if (!question) {
    return notify("ফসল বা কৃষি সমস্যার নাম লিখুন।");
  }

  try {
    output.textContent = "কৃষি পরামর্শ তৈরি হচ্ছে...";

    const answer = await askAYNAAI(
      question,
      {
        task: "agriculture_assistant"
      }
    );

    output.textContent = answer;

  } catch (error) {
    output.textContent = error.message;
  }
}

$("cropSearchBtn")?.addEventListener("click", () => {
  requestAgricultureAdvice(
    "cropSearch",
    "agricultureResults"
  );
});

$("cropSearchFullBtn")?.addEventListener("click", () => {
  requestAgricultureAdvice(
    "cropSearchFull",
    "agricultureResultsFull"
  );
});


/* ============================================================
   37. EXPLORE
   ============================================================ */

async function loadExplore() {
  if (!$("exploreResults")) return;

  try {
    const snapshot = await get(
      query(db("posts"), limitToLast(30))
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

    posts.reverse();

    $("exploreResults").innerHTML = posts.length
      ? posts.map(post => `
          <div class="content-card">
            <strong>${escapeHTML(post.authorName || "AYNA User")}</strong>
            <p>${escapeHTML(post.text || "")}</p>
          </div>
        `).join("")
      : "<p>এখনো কোনো পাবলিক পোস্ট নেই।</p>";

    setStatus(
      "trendingTopics",
      "জনপ্রিয় বিষয় জানতে আরও পাবলিক পোস্ট প্রয়োজন।"
    );

    setStatus(
      "aiRecommendations",
      "ব্যক্তিগত AI সুপারিশের জন্য AI backend প্রয়োজন।"
    );

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}

$("globalSearchForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const term = $("globalSearchInput").value.trim().toLowerCase();

  if (!term) return;

  try {
    const snapshot = await get(
      query(db("posts"), limitToLast(100))
    );

    const matches = [];

    snapshot.forEach(child => {
      const post = child.val();

      if (
        post.audience === "public" &&
        post.status === "published" &&
        `${post.text || ""} ${post.authorName || ""}`
          .toLowerCase()
          .includes(term)
      ) {
        matches.push(post);
      }
    });

    $("exploreResults").innerHTML = matches.length
      ? matches.map(post => `
          <div class="content-card">
            <strong>${escapeHTML(post.authorName)}</strong>
            <p>${escapeHTML(post.text || "")}</p>
          </div>
        `).join("")
      : "<p>কোনো ফলাফল পাওয়া যায়নি।</p>";

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   38. SETTINGS
   ============================================================ */

async function loadSettings() {
  if (!state.user) return;

  try {
    const snapshot = await get(
      db(`user_settings/${state.user.uid}`)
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
      $("notificationSetting").checked =
        settings.notifications !== false;
    }

    if ($("privacySetting")) {
      $("privacySetting").checked = !!settings.privateProfile;
    }

    applyTheme(settings.theme || "dark");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
}

function applyTheme(theme) {
  document.body.dataset.theme =
    theme === "light" ? "light" : "dark";
}

$("themeSelect")?.addEventListener("change", event => {
  applyTheme(event.target.value);
});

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
      db(`user_settings/${state.user.uid}`),
      settings
    );

    applyTheme(settings.theme);

    notify("সেটিংস সংরক্ষণ হয়েছে।", "success");

  } catch (error) {
    notify(getFirebaseError(error), "error");
  }
});


/* ============================================================
   39. TECHNOLOGY ROADMAP DISPLAY
   ============================================================ */

function renderTechnology() {
  const targets = [
    $("futureTechnology"),
    $("futureTechnologyFull")
  ].filter(Boolean);

  if (!targets.length) return;

  const phaseDescriptions = {
    "বর্তমান": "বর্তমান প্রযুক্তি; নির্দিষ্ট ফিচার চালু করতে বাস্তব সংযোগ প্রয়োজন।",

    "আগামী ৫–১৫ বছর": "সম্ভাব্য উন্নয়ন পর্যায়; ভবিষ্যৎ প্রযুক্তির পরিকল্পনা।",

    "দীর্ঘমেয়াদি গবেষণা": "গবেষণাধীন বা ভবিষ্যৎ সম্ভাবনা; বর্তমানে চালু ফিচার নয়।"
  };

  const html = TECHNOLOGY_ROADMAP.map(group => `
    <section class="technology-card">

      <h3>${escapeHTML(group.category)}</h3>

      <p class="muted">
        ${escapeHTML(phaseDescriptions[group.phase])}
      </p>

      <ul>
        ${group.items.map(item => `
          <li>${escapeHTML(item)}</li>
        `).join("")}
      </ul>

    </section>
  `).join("");

  targets.forEach(target => {
    target.innerHTML = html;
  });

  window.AYNA_TECHNOLOGY_ROADMAP = TECHNOLOGY_ROADMAP;
}


/* ============================================================
   40. SERVICE WORKER
   ============================================================ */

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.register(
      "/service-worker.js"
    );

    await registration.update();

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        registration.update().catch(error => {
          console.warn("Service worker update:", error);
        });
      }
    });

    console.info("AYNA BOOK service worker registered.");

  } catch (error) {
    console.warn("Service worker registration failed:", error);
  }
}


/* ============================================================
   41. BUTTON INTERACTION
   ============================================================ */

function initializeButtonEffects() {
  document.querySelectorAll(
    "button, .gold-button, .primary-button"
  ).forEach(button => {
    if (
      button.closest(".bottom-navigation") ||
      button.classList.contains("square-btn")
    ) {
      button.classList.add("ayna-btn-60");
    }
  });
}


/* ============================================================
   42. INITIALIZATION
   ============================================================ */

async function initializeAYNA() {
  try {
    showLoading(true);

    await authReady;

    initializeConnection();

    initializeButtonEffects();

    renderTechnology();

    await registerServiceWorker();

    document.querySelectorAll(".app-page").forEach(page => {
      page.hidden = !page.classList.contains("active");
    });

    openPage("home");

    console.info(
      `${AYNA.name} ${AYNA.version} initialized.`
    );

  } catch (error) {
    console.error("AYNA BOOK initialization:", error);

    notify(getFirebaseError(error), "error");

  } finally {
    showLoading(false);
  }
}

initializeAYNA();


/* ============================================================
   END OF AYNA BOOK APPLICATION ENGINE
   ============================================================ */