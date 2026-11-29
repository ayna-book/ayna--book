import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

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

const loadingEl = document.getElementById("loading");
const appEl = document.getElementById("app");
const featureContainer = document.getElementById("featureContainer");
const qrContainer = document.getElementById("qrCode");
const identityRow = document.getElementById("identityRow");

document.getElementById("year").textContent = new Date().getFullYear();

function renderFeatures() {
  featureContainer.innerHTML = "";
  FEATURES.forEach((item) => {
    const card = document.createElement("a");
    card.className = "square-box";
    card.href = item.url;
    const labelHtml = item.line2 ? `${item.line1}<br>${item.line2}` : item.line1;
    card.innerHTML = `
      <span class="icon">${item.icon}</span>
      <span class="label">${labelHtml}</span>
    `;
    featureContainer.appendChild(card);
  });
}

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
  document.getElementById("userName").textContent = userData.name || "AYNA BOOK USER";
  document.getElementById("userEmail").textContent = userData.email || OFFICIAL_SUPPORT_EMAIL;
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

onAuthStateChanged(auth, (user) => {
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
    showApp({
      uid: "AYNA-BOOK-DEMO",
      name: "AYNA BOOK USER",
      email: OFFICIAL_SUPPORT_EMAIL,
      friends: 0,
      unreadAlerts: 6
    });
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

// ছোট '_' আইকন: প্রোফাইল ও QR সারি সংকুচিত/প্রসারিত করে
document.getElementById("minimizeBarBtn").addEventListener("click", () => {
  if (!identityRow) return;
  identityRow.style.display = identityRow.style.display === "none" ? "grid" : "none";
});

// ছোট '✕' আইকন: পেইজ থেকে বেরিয়ে আসার চেষ্টা করে (অথবা আগের পেইজে ফিরে যায়)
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
    window.location.href = "login.html";
  } catch (error) {
    alert("লগআউট করতে সমস্যা হয়েছে: " + error.message);
  }
});