import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue, set, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const OFFICIAL_SUPPORT_EMAIL = "aynabookofficial@gmail.com";

export const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getDatabase(app);

const FEATURES = [
  { icon: "👤", line1: "My Profile", line2: "", url: "profile.html" },
  { icon: "👥", line1: "Friends &", line2: "Connections", url: "friends.html" },
  { icon: "⭕", line1: "Stories", line2: "", url: "stories.html" },
  { icon: "🎬", line1: "Reels & Short", line2: "Videos", url: "reels.html" },
  { icon: "🔔", line1: "Notifications", line2: "", url: "notifications.html" },
  { icon: "🖼️", line1: "Memories", line2: "", url: "memories.html" },
  { icon: "🏷️", line1: "Saved Items", line2: "", url: "saved.html" },
  { icon: "❤️", line1: "Following &", line2: "Followers", url: "following.html" }
];

const FEATURE_CARDS_MAP = {
  "My Profile": [
    { icon: "🪪", label: "প্রোফাইল তথ্য", sub: "PROFILE INFO" },
    { icon: "🖼️", label: "ছবি ও ব্যানার", sub: "AVATAR & COVER" },
    { icon: "📱", label: "QR আইডি", sub: "MY QR CODE" },
    { icon: "⚙️", label: "অ্যাকাউন্ট সেটআপ", sub: "SETTINGS" }
  ],
  "Profile": [
    { icon: "🪪", label: "প্রোফাইল তথ্য", sub: "PROFILE INFO" },
    { icon: "🖼️", label: "ছবি ও ব্যানার", sub: "AVATAR & COVER" },
    { icon: "📱", label: "QR আইডি", sub: "MY QR CODE" },
    { icon: "⚙️", label: "অ্যাকাউন্ট সেটআপ", sub: "SETTINGS" }
  ],
  "Friends & Connections": [
    { icon: "👥", label: "সব বন্ধু", sub: "FRIENDS LIST" },
    { icon: "➕", label: "নতুন রিকোয়েস্ট", sub: "REQUESTS" },
    { icon: "🔎", label: "বন্ধু খুঁজুন", sub: "FIND PEOPLE" },
    { icon: "🤝", label: "কানেকশন", sub: "CONNECTIONS" }
  ],
  "Friends": [
    { icon: "👥", label: "সব বন্ধু", sub: "FRIENDS LIST" },
    { icon: "➕", label: "নতুন রিকোয়েস্ট", sub: "REQUESTS" },
    { icon: "🔎", label: "বন্ধু খুঁজুন", sub: "FIND PEOPLE" },
    { icon: "🤝", label: "কানেকশন", sub: "CONNECTIONS" }
  ],
  "Stories": [
    { icon: "⭕", label: "লাইভ স্টোরি", sub: "ACTIVE 24H" },
    { icon: "➕", label: "স্টোরি দিন", sub: "CREATE STORY" },
    { icon: "👁️", label: "ভিউয়ার লিস্ট", sub: "STORY VIEWS" },
    { icon: "🗂️", label: "স্টোরি আর্কাইভ", sub: "ARCHIVE" }
  ],
  "Reels & Short Videos": [
    { icon: "🎬", label: "রিলস ফিড", sub: "SHORT VIDEOS" },
    { icon: "🎥", label: "রিল বানান", sub: "NEW REEL" },
    { icon: "🔥", label: "ট্রেন্ডিং রিল", sub: "POPULAR" },
    { icon: "🔖", label: "সেভ করা রিল", sub: "SAVED REELS" }
  ],
  "Reels": [
    { icon: "🎬", label: "রিলস ফিড", sub: "SHORT VIDEOS" },
    { icon: "🎥", label: "রিল বানান", sub: "NEW REEL" },
    { icon: "🔥", label: "ট্রেন্ডিং রিল", sub: "POPULAR" },
    { icon: "🔖", label: "সেভ করা রিল", sub: "SAVED REELS" }
  ],
  "Notifications": [
    { icon: "🔔", label: "নতুন অ্যালার্ট", sub: "UNREAD ALERTS" },
    { icon: "💬", label: "কমেন্ট ও সাড়া", sub: "INTERACTIONS" },
    { icon: "📢", label: "সিস্টেম বার্তা", sub: "AYNA NOTICE" },
    { icon: "✅", label: "সব পঠিত মার্ক", sub: "MARK ALL READ" }
  ],
  "Alerts": [
    { icon: "🔔", label: "নতুন অ্যালার্ট", sub: "UNREAD ALERTS" },
    { icon: "💬", label: "কমেন্ট ও সাড়া", sub: "INTERACTIONS" },
    { icon: "📢", label: "সিস্টেম বার্তা", sub: "AYNA NOTICE" },
    { icon: "✅", label: "সব পঠিত মার্ক", sub: "MARK ALL READ" }
  ],
  "Memories": [
    { icon: "🖼️", label: "আজকের স্মৃতি", sub: "ON THIS DAY" },
    { icon: "📅", label: "বছরের স্মৃতি", sub: "YEARLY ARCHIVE" },
    { icon: "📤", label: "স্মৃতি শেয়ার", sub: "SHARE MEMORY" },
    { icon: "⭐", label: "প্রিয় মুহূর্ত", sub: "FAVORITES" }
  ],
  "Saved Items": [
    { icon: "🏷️", label: "সেভ করা পোস্ট", sub: "SAVED POSTS" },
    { icon: "🎬", label: "সেভ করা ভিডিও", sub: "SAVED VIDEOS" },
    { icon: "🔗", label: "সেভ করা লিংক", sub: "SAVED LINKS" },
    { icon: "📁", label: "কালেকশন", sub: "COLLECTIONS" }
  ],
  "Following & Followers": [
    { icon: "❤️", label: "ফলোয়িং", sub: "FOLLOWING" },
    { icon: "🌟", label: "ফলোয়ার", sub: "FOLLOWERS" },
    { icon: "✨", label: "সাজেস্টেড পেইজ", sub: "SUGGESTIONS" },
    { icon: "📊", label: "রিচ ও এনগেজমেন্ট", sub: "INSIGHTS" }
  ],
  "Market": [
    { icon: "🛍️", label: "নতুন পণ্য", sub: "AYNA MARKET" },
    { icon: "📦", label: "আমার অর্ডার", sub: "MY ORDERS" },
    { icon: "🏷️", label: "পণ্য বিক্রি", sub: "SELL ITEM" },
    { icon: "💳", label: "পেমেন্ট ও অফার", sub: "OFFERS" }
  ],
  "লেখা পোস্ট": [
    { icon: "✏️", label: "নতুন লেখা", sub: "TEXT POST" },
    { icon: "✨", label: "AI ক্যাপশন", sub: "SMART CAPTION" },
    { icon: "🌐", label: "পাবলিক / বন্ধু", sub: "PRIVACY" },
    { icon: "💾", label: "ড্রাফট সেভ", sub: "DRAFTS" }
  ],
  "লেখা পোস্ট ও AI ক্যাপশন": [
    { icon: "✏️", label: "পোস্ট লিখুন", sub: "WRITE POST" },
    { icon: "🤖", label: "AI ক্যাপশন জেনারেটর", sub: "AI CAPTION" },
    { icon: "#️⃣", label: "হ্যাশট্যাগ টুল", sub: "HASHTAGS" },
    { icon: "📌", label: "পাবলিশ করুন", sub: "PUBLISH" }
  ],
  "অডিও পোস্ট": [
    { icon: "🎙️", label: "ভয়েস রেকর্ড", sub: "RECORD AUDIO" },
    { icon: "🎧", label: "অডিও প্রিভিউ", sub: "LISTEN" },
    { icon: "🎚️", label: "সাউন্ড ফিল্টার", sub: "AUDIO FX" },
    { icon: "📤", label: "অডিও শেয়ার", sub: "POST AUDIO" }
  ],
  "ভিডিও পোস্ট": [
    { icon: "▶", label: "ভিডিও আপলোড", sub: "UPLOAD VIDEO" },
    { icon: "✂️", label: "ট্রিম ও থাম্বনেইল", sub: "THUMBNAIL" },
    { icon: "🎞️", label: "HD কোয়ালিটি", sub: "HD STREAM" },
    { icon: "🚀", label: "ভিডিও প্রকাশ", sub: "PUBLISH VIDEO" }
  ],
  "লাইভ ভিডিও": [
    { icon: "((•))", label: "লাইভ শুরু করুন", sub: "GO LIVE" },
    { icon: "👁️", label: "লাইভ দর্শক", sub: "LIVE VIEWERS" },
    { icon: "💬", label: "লাইভ চ্যাট", sub: "LIVE COMMENTS" },
    { icon: "🛡️", label: "লাইভ সেফটি", sub: "MODERATION" }
  ],
  "LOG OUT সম্পন্ন": [
    { icon: "🔐", label: "সেশন সমাপ্ত", sub: "SIGNED OUT" },
    { icon: "🔑", label: "পুনরায় লগইন", sub: "SIGN IN AGAIN" },
    { icon: "🛡️", label: "অ্যাকাউন্ট সুরক্ষা", sub: "SECURITY" },
    { icon: "📧", label: "সাপোর্ট মেইল", sub: OFFICIAL_SUPPORT_EMAIL }
  ]
};

const loadingEl = document.getElementById("loading");
const appEl = document.getElementById("app");
const featureContainer = document.getElementById("featureContainer");
const qrContainer = document.getElementById("qrCode");
const identityRow = document.getElementById("identityRow");

const modalBackdrop = document.getElementById("featureModalBackdrop");
const modalTitle = document.getElementById("featureModalTitle");
const modalBody = document.getElementById("featureModalBody");
const innerSquareGrid = document.getElementById("innerSquareGrid");
const noteInput = document.getElementById("featureNoteInput");
const syncStatusEl = document.getElementById("syncStatus");

let activeFeatureKey = "";
let currentUser = null;
let unsubscribeFeatureListener = null;
let currentFriendsCount = 0;
let currentUnreadAlerts = 6;

document.getElementById("year").textContent = new Date().getFullYear();

function sanitizePathSegment(text) {
  return encodeURIComponent(text.trim()).replace(/\./g, "%2E");
}

function getFeatureDbPath(featureName) {
  const safeKey = sanitizePathSegment(featureName);
  if (currentUser && currentUser.uid) {
    return `users/${currentUser.uid}/featureNotes/${safeKey}`;
  }
  return `publicFeatures/${safeKey}`;
}

function setSyncStatus(message) {
  if (syncStatusEl) {
    syncStatusEl.textContent = message;
  }
}

function detachFeatureListener() {
  if (typeof unsubscribeFeatureListener === "function") {
    unsubscribeFeatureListener();
    unsubscribeFeatureListener = null;
  }
}

async function syncStatsToFirebase(nextFriends, nextAlerts) {
  const safeFriends = Math.max(0, Number(nextFriends) || 0);
  const safeAlerts = Math.max(0, Number(nextAlerts) || 0);

  currentFriendsCount = safeFriends;
  currentUnreadAlerts = safeAlerts;

  document.getElementById("friendCount").textContent = `${safeFriends} friends`;
  const badge = document.getElementById("alertBadge");
  badge.textContent = safeAlerts;
  badge.style.display = safeAlerts > 0 ? "inline-block" : "none";

  try {
    if (currentUser && currentUser.uid) {
      await update(ref(db, `users/${currentUser.uid}`), {
        friendsCount: safeFriends,
        unreadAlerts: safeAlerts,
        updatedAt: new Date().toISOString()
      });
    } else {
      await update(ref(db, "publicStats/demoAccount"), {
        friendsCount: safeFriends,
        unreadAlerts: safeAlerts,
        updatedAt: new Date().toISOString()
      });
    }
  } catch (error) {
    console.warn("Stats sync warning:", error);
  }
}

function buildInnerSquareCards(featureName) {
  const cards = FEATURE_CARDS_MAP[featureName] || [
    { icon: "⭐", label: featureName, sub: "AYNA BOOK ★" },
    { icon: "⚡", label: "দ্রুত চালু", sub: "READY" },
    { icon: "🛡️", label: "নিরাপদ", sub: "PROTECTED" },
    { icon: "📧", label: "সাপোর্ট", sub: OFFICIAL_SUPPORT_EMAIL }
  ];

  innerSquareGrid.innerHTML = "";
  cards.forEach((c) => {
    const div = document.createElement("div");
    div.className = "inner-square-card";
    div.innerHTML = `
      <span class="in-icon">${c.icon}</span>
      <span class="in-label">${c.label}</span>
      <span class="in-sub">${c.sub}</span>
    `;
    div.addEventListener("click", () => {
      const currentVal = noteInput.value.trim();
      const snippet = `[${featureName} - ${c.label}] `;
      if (!currentVal.includes(snippet)) {
        noteInput.value = currentVal ? `${currentVal}\n${snippet}` : snippet;
        setSyncStatus("অপশন যুক্ত হয়েছে — সংরক্ষণ করুন চাপুন");
      }
    });
    innerSquareGrid.appendChild(div);
  });
}

function subscribeToFeatureData(featureName) {
  detachFeatureListener();
  const localKey = `ayna_note_${featureName}`;
  const localSaved = localStorage.getItem(localKey) || "";
  noteInput.value = localSaved;

  const dbPath = getFeatureDbPath(featureName);
  const featureRef = ref(db, dbPath);
  setSyncStatus("Firebase থেকে ডেটা লোড হচ্ছে...");

  unsubscribeFeatureListener = onValue(
    featureRef,
    (snapshot) => {
      const data = snapshot.val();
      if (data && typeof data.text === "string") {
        noteInput.value = data.text;
        localStorage.setItem(localKey, data.text);
        setSyncStatus("Firebase-এর সাথে সিঙ্ক হয়েছে");
      } else {
        setSyncStatus(currentUser ? "Firebase ইউজার পাথ প্রস্তুত" : "Firebase পাবলিক পাথ প্রস্তুত");
      }
    },
    (error) => {
      setSyncStatus(`স্থানীয় মোড সক্রিয় (${error.code || "Firebase সীমাবদ্ধতা"})`);
    }
  );
}

function openFeaturePanel(featureName, targetUrl) {
  if (targetUrl === "index.html" || featureName === "Home") {
    closeFeaturePanel();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  activeFeatureKey = featureName;
  modalTitle.textContent = `${featureName} ★`;
  buildInnerSquareCards(featureName);
  modalBody.classList.remove("collapsed");
  modalBackdrop.classList.add("open");
  subscribeToFeatureData(featureName);
}

function closeFeaturePanel() {
  detachFeatureListener();
  modalBackdrop.classList.remove("open");
}

document.getElementById("modalMinBtn").addEventListener("click", () => {
  modalBody.classList.toggle("collapsed");
});

document.getElementById("modalCloseBtn").addEventListener("click", closeFeaturePanel);

document.getElementById("saveFeatureNoteBtn").addEventListener("click", async () => {
  if (!activeFeatureKey) return;
  const textToSave = noteInput.value;
  localStorage.setItem(`ayna_note_${activeFeatureKey}`, textToSave);

  const dbPath = getFeatureDbPath(activeFeatureKey);
  setSyncStatus("Firebase-এ সংরক্ষণ হচ্ছে...");

  try {
    await set(ref(db, dbPath), {
      feature: activeFeatureKey,
      text: textToSave,
      updatedAt: new Date().toISOString(),
      uid: currentUser ? currentUser.uid : "guest",
      supportEmail: OFFICIAL_SUPPORT_EMAIL
    });
    setSyncStatus("Firebase-এ সফলভাবে সংরক্ষিত হয়েছে ✓");
    alert(`"${activeFeatureKey}" Firebase-এ সংরক্ষণ করা হয়েছে।`);
  } catch (error) {
    setSyncStatus("ডিভাইসে সেভ হয়েছে; Firebase অনুমতি যাচাই করুন");
    alert(`ডিভাইসে সংরক্ষণ হয়েছে, তবে Firebase-এ সেভ হয়নি: ${error.message}`);
  }
});

document.getElementById("addFriendBtn").addEventListener("click", () => {
  syncStatsToFirebase(currentFriendsCount + 1, currentUnreadAlerts);
});

document.getElementById("subFriendBtn").addEventListener("click", () => {
  syncStatsToFirebase(currentFriendsCount - 1, currentUnreadAlerts);
});

document.getElementById("addAlertBtn").addEventListener("click", () => {
  syncStatsToFirebase(currentFriendsCount, currentUnreadAlerts + 1);
});

document.getElementById("clearAlertBtn").addEventListener("click", () => {
  syncStatsToFirebase(currentFriendsCount, 0);
});

function renderFeatures() {
  featureContainer.innerHTML = "";
  FEATURES.forEach((item) => {
    const card = document.createElement("a");
    card.className = "square-box";
    card.href = item.url;
    const fullName = item.line2 ? `${item.line1} ${item.line2}` : item.line1;
    const labelHtml = item.line2 ? `${item.line1}<br>${item.line2}` : item.line1;
    card.innerHTML = `
      <span class="icon">${item.icon}</span>
      <span class="label">${labelHtml}</span>
    `;
    card.addEventListener("click", (e) => {
      e.preventDefault();
      openFeaturePanel(fullName, item.url);
    });
    featureContainer.appendChild(card);
  });
}

document.querySelectorAll("a[data-feature]").forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    const fname = link.getAttribute("data-feature") || link.textContent.trim();
    const href = link.getAttribute("href") || "";
    closeDrawer();
    openFeaturePanel(fname, href);
  });
});

function generateAccountQR(uid) {
  qrContainer.innerHTML = "";
  if (typeof QRCode !== "undefined") {
    new QRCode(qrContainer, {
      text: `https://ayna-book.firebaseapp.com/profile.html?uid=${uid}`,
      width: 110,
      height: 110,
      colorDark: "#041538",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });
  }
}

function showApp(userData) {
  currentFriendsCount = userData.friends ?? 0;
  currentUnreadAlerts = userData.unreadAlerts ?? 6;

  document.getElementById("userName").textContent = userData.name || "AYNA BOOK USER";
  document.getElementById("userEmail").textContent = userData.email || OFFICIAL_SUPPORT_EMAIL;
  document.getElementById("friendCount").textContent = `${currentFriendsCount} friends`;

  if (userData.photoURL) {
    document.getElementById("profilePhoto").src = userData.photoURL;
  }

  const badge = document.getElementById("alertBadge");
  badge.textContent = currentUnreadAlerts;
  badge.style.display = currentUnreadAlerts > 0 ? "inline-block" : "none";

  generateAccountQR(userData.uid || "AYNA-GUEST-001");
  renderFeatures();

  loadingEl.style.display = "none";
  appEl.style.display = "block";
}

onAuthStateChanged(auth, (user) => {
  currentUser = user || null;

  if (activeFeatureKey && modalBackdrop.classList.contains("open")) {
    subscribeToFeatureData(activeFeatureKey);
  }

  if (user) {
    const userRef = ref(db, `users/${user.uid}`);
    onValue(userRef, (snapshot) => {
      const dbData = snapshot.val() || {};
      showApp({
        uid: user.uid,
        name: dbData.name || user.displayName || "AYNA BOOK USER",
        email: user.email || dbData.email || OFFICIAL_SUPPORT_EMAIL,
        photoURL: dbData.photoURL || user.photoURL || "",
        friends: dbData.friendsCount ?? 0,
        unreadAlerts: dbData.unreadAlerts ?? 6
      });
    }, () => {
      showApp({
        uid: user.uid,
        name: user.displayName || "AYNA BOOK USER",
        email: user.email || OFFICIAL_SUPPORT_EMAIL,
        photoURL: user.photoURL || "",
        friends: 0,
        unreadAlerts: 6
      });
    });
  } else {
    onValue(ref(db, "publicStats/demoAccount"), (snapshot) => {
      const demoStats = snapshot.val() || {};
      showApp({
        uid: "AYNA-BOOK-DEMO",
        name: "AYNA BOOK USER",
        email: OFFICIAL_SUPPORT_EMAIL,
        friends: demoStats.friendsCount ?? 0,
        unreadAlerts: demoStats.unreadAlerts ?? 6
      });
    }, { onlyOnce: true });
  }
});

const drawer = document.getElementById("drawer");
const drawerBackdrop = document.getElementById("drawerBackdrop");

document.getElementById("menuButton").addEventListener("click", () => {
  drawer.classList.add("open");
  drawerBackdrop.classList.add("open");
});

function closeDrawer() {
  drawer.classList.remove("open");
  drawerBackdrop.classList.remove("open");
}

document.getElementById("closeMenu").addEventListener("click", closeDrawer);
document.getElementById("drawerMinBtn").addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", closeDrawer);

document.getElementById("minimizeBarBtn").addEventListener("click", () => {
  if (!identityRow) return;
  identityRow.style.display = identityRow.style.display === "none" ? "grid" : "none";
});

document.getElementById("exitAppBtn").addEventListener("click", () => {
  if (window.history.length > 1) {
    window.history.back();
  } else {
    window.close();
  }
});

document.getElementById("logout").addEventListener("click", async () => {
  try {
    await signOut(auth);
    openFeaturePanel("LOG OUT সম্পন্ন", "login.html");
  } catch (error) {
    alert("লগআউট করতে সমস্যা হয়েছে: " + error.message);
  }
});