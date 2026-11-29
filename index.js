// ব্রাউজার কম্প্যাটিবল Firebase CDN ইমপোর্ট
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

// Firebase ইনিশিয়ালাইজেশন
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getDatabase(app);

// আপনার ডিজাইন অনুযায়ী ১০টি ফিচার (প্রতিটি বক্সে আইকন + ২ লাইনের লেখা)
const FEATURES = [
  { icon: "🌐", line1: "সোশ্যাল ও", line2: "কমিউনিকেশন", url: "social.html", keywords: "social communication friend chat profile" },
  { icon: "🤖", line1: "আর্টিফিশিয়াল", line2: "ইন্টেলিজেন্স", url: "ai.html", keywords: "ai artificial intelligence bot" },
  { icon: "⚛️", line1: "কোয়ান্টাম ও", line2: "প্রযুক্তি", url: "quantum-tech.html", keywords: "quantum technology science" },
  { icon: "🌍", line1: "বিশ্ব সংবাদ ও", line2: "তথ্য", url: "world-news.html", keywords: "world news tv radio info" },
  { icon: "📡", line1: "রাডার, আবহাওয়া", line2: "ও লোকেশন", url: "weather-gps.html", keywords: "radar weather gps location map" },
  { icon: "🎓", line1: "শিক্ষা, বিজ্ঞান", line2: "ও গবেষণা", url: "education.html", keywords: "education science research study" },
  { icon: "📅", line1: "ক্যালেন্ডার, সময়", line2: "ও নামাজ", url: "calendar-prayer.html", keywords: "calendar time prayer namaz" },
  { icon: "🚨", line1: "সতর্কতা ও", line2: "জরুরি সেবা", url: "emergency.html", keywords: "alert emergency sos safety" },
  { icon: "💼", line1: "ব্যবসা ও", line2: "অ্যাকাউন্ট", url: "business.html", keywords: "business account market finance" },
  { icon: "🛡️", line1: "সেটিংস ও", line2: "নিরাপত্তা", url: "account-settings.html", keywords: "settings security privacy" }
];

// DOM এলিমেন্টসমূহ
const loadingEl = document.getElementById("loading");
const appEl = document.getElementById("app");
const featureContainer = document.getElementById("featureContainer");
const searchInput = document.getElementById("search");
const noResultsEl = document.getElementById("noResults");
const qrContainer = document.getElementById("qrCode");

// বছর সেট করা
document.getElementById("year").textContent = new Date().getFullYear();

// ফিচার গ্রিড রেন্ডার ফাংশন
function renderFeatures(filterText = "") {
  const query = filterText.trim().toLowerCase();
  featureContainer.innerHTML = "";
  let visibleCount = 0;

  FEATURES.forEach((item) => {
    const searchable = `${item.line1} ${item.line2} ${item.keywords}`.toLowerCase();
    if (query && !searchable.includes(query)) return;

    visibleCount++;
    const card = document.createElement("a");
    card.className = "feature";
    card.href = item.url;
    card.innerHTML = `
      <span class="emoji">${item.icon}</span>
      <span class="feature-name">${item.line1}<br>${item.line2}</span>
    `;
    featureContainer.appendChild(card);
  });

  noResultsEl.style.display = visibleCount === 0 ? "block" : "none";
}

// QR কোড জেনারেট ফাংশন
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

// অ্যাপ চালু করার ফাংশন
function showApp(userData) {
  document.getElementById("userName").textContent = userData.name || "AYNA BOOK USER";
  document.getElementById("userEmail").textContent = userData.email || "guest@aynabook.com";
  document.getElementById("friendCount").textContent = `Friends: ${userData.friends ?? 0} 👥`;
  if (userData.photoURL) {
    document.getElementById("profilePhoto").src = userData.photoURL;
  }
  generateAccountQR(userData.uid || "AYNA-GUEST-001");
  renderFeatures();

  loadingEl.style.display = "none";
  appEl.style.display = "block";
}

// Firebase Auth স্টেট চেক
onAuthStateChanged(auth, (user) => {
  if (user) {
    // লগইন করা ইউজারের ডাটা Realtime Database থেকে পড়া
    const userRef = ref(db, `users/${user.uid}`);
    onValue(userRef, (snapshot) => {
      const dbData = snapshot.val() || {};
      showApp({
        uid: user.uid,
        name: dbData.name || user.displayName || "AYNA BOOK USER",
        email: user.email || dbData.email || "",
        photoURL: dbData.photoURL || user.photoURL || "",
        friends: dbData.friendsCount || 0
      });
    }, () => {
      // ডাটাবেস পারমিশন না থাকলে Auth ডাটা দিয়েই দেখাবে
      showApp({
        uid: user.uid,
        name: user.displayName || "AYNA BOOK USER",
        email: user.email || "",
        photoURL: user.photoURL || "",
        friends: 0
      });
    });
  } else {
    // ইউজার লগইন না থাকলে ডিফল্ট প্রিভিউ দেখাবে (চাইলে এখানে login.html-এ রিডাইরেক্ট করতে পারেন)
    // window.location.href = "login.html";
    showApp({
      uid: "AYNA-BOOK-DEMO",
      name: "AYNA BOOK USER",
      email: "user@aynabook.com",
      friends: 0
    });
  }
});

// সার্চ ফিল্টার
searchInput.addEventListener("input", (e) => {
  renderFeatures(e.target.value);
});

// সাইড ড্রয়ার মেনু কন্ট্রোল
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

// লগআউট বাটন
document.getElementById("logout").addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (error) {
    alert("লগআউট করতে সমস্যা হয়েছে: " + error.message);
  }
});