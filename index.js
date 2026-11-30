import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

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

const menuButton = document.getElementById("menuButton");
const closeMenu = document.getElementById("closeMenu");
const drawer = document.getElementById("drawer");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const logoutBtn = document.getElementById("logout");
const syncStatus = document.getElementById("syncStatus");
const yearEl = document.getElementById("year");
const toastEl = document.getElementById("toast");
const minBtn = document.getElementById("minBtn");
const closeWinBtn = document.getElementById("closeWinBtn");

if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.style.display = "block";
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.style.display = "none";
  }, 2800);
}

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
if (closeMenu) closeMenu.addEventListener("click", closeDrawer);
if (drawerBackdrop) drawerBackdrop.addEventListener("click", closeDrawer);

if (minBtn) {
  minBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast("Top of AYNA BOOK");
  });
}

if (closeWinBtn) {
  closeWinBtn.addEventListener("click", () => {
    closeDrawer();
    showToast("AYNA BOOK Active");
  });
}

function generateUserQR(text) {
  const qrContainer = document.getElementById("qrCode");
  if (!qrContainer || typeof QRCode === "undefined") return;
  qrContainer.innerHTML = "";
  new QRCode(qrContainer, {
    text: text,
    width: 68,
    height: 68,
    colorDark: "#061747",
    colorLight: "#ffffff"
  });
}

generateUserQR(window.location.href);

onAuthStateChanged(auth, (user) => {
  const userNameEl = document.getElementById("userName");
  const userEmailEl = document.getElementById("userEmail");
  const profilePhotoEl = document.getElementById("profilePhoto");
  const friendCountEl = document.getElementById("friendCount");

  if (user) {
    if (userNameEl) userNameEl.textContent = (user.displayName || "AYNA BOOK USER").toUpperCase();
    if (userEmailEl) userEmailEl.textContent = user.email || "";
    if (user.photoURL && profilePhotoEl) {
      profilePhotoEl.src = user.photoURL;
    }
    generateUserQR(`${window.location.origin}/profile.html?uid=${user.uid}`);
    if (syncStatus) syncStatus.textContent = "🟢 Connected to AYNA BOOK Cloud";

    const userRef = ref(db, `users/${user.uid}`);
    onValue(userRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) return;
      if (data.name && userNameEl) userNameEl.textContent = data.name.toUpperCase();
      if (data.photo && profilePhotoEl) profilePhotoEl.src = data.photo;
      if (data.friendsCount !== undefined && friendCountEl) {
        friendCountEl.textContent = `${data.friendsCount} friends`;
      }
    });
  } else {
    if (syncStatus) syncStatus.textContent = "AYNA BOOK Dashboard Ready";
  }
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      await signOut(auth);
      showToast("Logged out successfully");
      closeDrawer();
      setTimeout(() => {
        window.location.href = "index.html";
      }, 900);
    } catch (error) {
      showToast("Logout error: " + error.message);
    }
  });
}