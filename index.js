// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getDatabase(app);

// DOM Elements
const menuButton = document.getElementById("menuButton");
const moreButton = document.getElementById("moreButton");
const closeMenu = document.getElementById("closeMenu");
const drawer = document.getElementById("drawer");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const logoutBtn = document.getElementById("logout");
const syncStatus = document.getElementById("syncStatus");
const yearEl = document.getElementById("year");
const toastEl = document.getElementById("toast");

// Set Current Year
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// Toast Notification Helper
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.style.display = "block";
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.style.display = "none";
  }, 3000);
}

// Drawer Menu Controls
function openDrawer(e) {
  if (e) e.preventDefault();
  if (drawer) drawer.classList.add("open");
  if (drawerBackdrop) drawerBackdrop.classList.add("open");
}

function closeDrawer() {
  if (drawer) drawer.classList.remove("open");
  if (drawerBackdrop) drawerBackdrop.classList.remove("open");
}

if (menuButton) menuButton.addEventListener("click", openDrawer);
if (moreButton) moreButton.addEventListener("click", openDrawer);
if (closeMenu) closeMenu.addEventListener("click", closeDrawer);
if (drawerBackdrop) drawerBackdrop.addEventListener("click", closeDrawer);

// Generate QR Code
function generateUserQR(text) {
  const qrContainer = document.getElementById("qrCode");
  if (!qrContainer || typeof QRCode === "undefined") return;
  qrContainer.innerHTML = "";
  new QRCode(qrContainer, {
    text: text,
    width: 145,
    height: 145,
    colorDark: "#061747",
    colorLight: "#ffffff"
  });
}

// Default QR Code on Load
generateUserQR(window.location.href);

// Firebase Auth & Realtime Database Sync
onAuthStateChanged(auth, (user) => {
  const userNameEl = document.getElementById("userName");
  const userEmailEl = document.getElementById("userEmail");
  const profilePhotoEl = document.getElementById("profilePhoto");
  const friendCountEl = document.getElementById("friendCount");

  if (user) {
    if (userNameEl) userNameEl.textContent = user.displayName || "AYNA Member";
    if (userEmailEl) userEmailEl.textContent = user.email || "Verified Member";
    if (user.photoURL && profilePhotoEl) {
      profilePhotoEl.src = user.photoURL;
    }
    generateUserQR(`${window.location.origin}/profile.html?uid=${user.uid}`);
    if (syncStatus) syncStatus.textContent = "🟢 Connected to AYNA BOOK Cloud";

    // Sync extra profile details from Realtime Database if available
    const userRef = ref(db, `users/${user.uid}`);
    onValue(userRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) return;
      if (data.name && userNameEl) userNameEl.textContent = data.name;
      if (data.photo && profilePhotoEl) profilePhotoEl.src = data.photo;
      if (data.friendsCount !== undefined && friendCountEl) {
        friendCountEl.textContent = `FRIENDS: ${data.friendsCount}`;
      }
    });
  } else {
    if (syncStatus) syncStatus.textContent = "AYNA BOOK Dashboard Ready (Guest Mode)";
  }
});

// Logout Action
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      await signOut(auth);
      showToast("Logged out successfully");
      closeDrawer();
      setTimeout(() => {
        window.location.href = "index.html";
      }, 1000);
    } catch (error) {
      showToast("Logout error: " + error.message);
    }
  });
}