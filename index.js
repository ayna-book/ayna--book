import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// আপনার Firebase কনফিগারেশন
const firebaseConfig = {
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

// ১:১ স্কয়ার ফিচার বক্স ও আলাদা পাতার লিংকসমূহ
const FEATURES = [
  { icon: "👤", line1: "My Profile", line2: "& Account", url: "profile.html", keywords: "profile account user" },
  { icon: "👥", line1: "Friends &", line2: "Connections", url: "friends.html", keywords: "friends connections network" },
  { icon: "⭕", line1: "Stories &", line2: "Updates", url: "stories.html", keywords: "stories updates status" },
  { icon: "🎬", line1: "Reels & Short", line2: "Videos", url: "reels.html", keywords: "reels short videos" },
  { icon: "🔔", line1: "Notifications", line2: "& Alerts", url: "notifications.html", keywords: "notifications alerts bell" },
  { icon: "🖼️", line1: "Memories &", line2: "Timeline", url: "memories.html", keywords: "memories timeline history" }
];

const loadingEl = document.getElementById("loading");
const appEl = document.getElementById("app");
const featureContainer = document.getElementById("featureContainer");
const searchInput = document.getElementById("search");
const noResultsEl = document.getElementById("noResults");
const qrContainer = document.getElementById("qrCode");

// ফুটারে বর্তমান সাল সেট করা
document.getElementById("year").textContent = new Date().getFullYear();

// স্কয়ার বক্স রেন্ডার ফাংশন (নতুন index.html-এর .square-box ক্লাস অনুযায়ী)
function renderFeatures(filterText = "") {
  const query = filterText.trim().toLowerCase();
  featureContainer.innerHTML = "";
  let visibleCount = 0;

  FEATURES.forEach((item) => {
    const searchable = `${item.line1} ${item.line2} ${item.keywords}`.toLowerCase();
    if (query && !searchable.includes(query)) return;

    visibleCount++;
    const card = document.createElement("a");
    card.className = "square-box";
    card.href = item.url;
    card.innerHTML = `
      <span class="icon">${item.icon}</span>
      <span class="label">${item.line1}<br>${item.line2}</span>
    `;
    featureContainer.appendChild(card);
  });

  noResultsEl.style.display = visibleCount === 0 ? "block" : "none";
}

// প্রোফাইল QR কোড জেনারেট
function generateAccountQR(uid) {
  qrContainer.innerHTML = "";
  if (typeof QRCode !== "undefined") {
    new QRCode(qrContainer, {
      text: `https://ayna-book.firebaseapp.com/profile.html?uid=${uid}`,
      width: 110,
      height: 110,
      colorDark: "#071b49",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });
  }
}

// অ্যাপের মূল ইন্টারফেস চালু করা
function showApp(userData) {
  document.getElementById("userName").textContent = userData.name || "AYNA BOOK USER";
  document.getElementById("userEmail").textContent = userData.email || "";
  document.getElementById("friendCount").textContent = `${userData.friends ?? 0} friends`;

  if (userData.photoURL) {
    document.getElementById("profilePhoto").src = userData.photoURL;
  }

  if (typeof userData.unreadAlerts === "number") {
    const badge = document.getElementById("alertBadge");
    badge.textContent = userData.unreadAlerts;
    badge.style.display = userData.unreadAlerts > 0 ? "inline-block" : "none";
  }

  generateAccountQR(userData.uid || "AYNA-GUEST-001");
  renderFeatures();

  loadingEl.style.display = "none";
  appEl.style.display = "block";
}

// Firebase Auth চেক ও ডাটাবেস থেকে তথ্য লোড
onAuthStateChanged(auth, (user) => {
  if (user) {
    const userRef = ref(db, `users/${user.uid}`);
    onValue(userRef, (snapshot) => {
      const dbData = snapshot.val() || {};
      showApp({
        uid: user.uid,
        name: dbData.name || user.displayName || "AYNA BOOK USER",
        email: user.email || dbData.email || "",
        photoURL: dbData.photoURL || user.photoURL || "",
        friends: dbData.friendsCount ?? 0,
        unreadAlerts: dbData.unreadAlerts ?? 6
      });
    }, () => {
      showApp({
        uid: user.uid,
        name: user.displayName || "AYNA BOOK USER",
        email: user.email || "",
        photoURL: user.photoURL || "",
        friends: 0,
        unreadAlerts: 6
      });
    });
  } else {
    showApp({
      uid: "AYNA-BOOK-DEMO",
      name: "AYNA BOOK USER",
      email: "",
      friends: 0,
      unreadAlerts: 6
    });
  }
});

// সার্চ বার ফিল্টারিং
searchInput.addEventListener("input", (e) => {
  renderFeatures(e.target.value);
});

// সাইড ড্রয়ার মেনু ওপেন ও ক্লোজ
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
drawerBackdrop.addEventListener("click", closeDrawer);

// লগআউট ফাংশন
document.getElementById("logout").addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (error) {
    alert("লগআউট করতে সমস্যা হয়েছে: " + error.message);
  }
});