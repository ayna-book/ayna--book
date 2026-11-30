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

const radioAudio = document.getElementById("radioAudio");
const radioTitle = document.getElementById("radioTitle");
const radioStatus = document.getElementById("radioStatus");
const customRadioUrl = document.getElementById("customRadioUrl");
const playCustomRadioBtn = document.getElementById("playCustomRadioBtn");
const radioBoxes = document.querySelectorAll(".radio-box");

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
    showToast("Top of AYNA Radio");
  });
}

if (closeWinBtn) {
  closeWinBtn.addEventListener("click", () => {
    closeDrawer();
    showToast("AYNA Radio Active");
  });
}

function playRadioStation(title, url) {
  if (!url) {
    if (customRadioUrl) customRadioUrl.focus();
    showToast("একটি রেডিও অডিও লিংক লিখুন");
    return;
  }

  if (radioTitle) radioTitle.textContent = `📻 ${title}`;
  if (radioStatus) radioStatus.textContent = "রেডিও স্ট্রিম লোড হচ্ছে...";

  radioAudio.src = url;
  radioAudio.play().then(() => {
    if (radioStatus) radioStatus.textContent = "🟢 LIVE RADIO PLAYING";
  }).catch(() => {
    if (radioStatus) radioStatus.textContent = "⚠️ এই স্ট্রিমটি এখন চালানো যাচ্ছে না বা প্লে চাপুন";
  });
}

radioBoxes.forEach((box) => {
  box.addEventListener("click", () => {
    radioBoxes.forEach((b) => b.classList.remove("active"));
    box.classList.add("active");
    playRadioStation(box.dataset.title || "Live Radio", box.dataset.url || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

if (playCustomRadioBtn) {
  playCustomRadioBtn.addEventListener("click", () => {
    const url = customRadioUrl ? customRadioUrl.value.trim() : "";
    playRadioStation("Custom Radio Station", url);
  });
}

onValue(ref(db, "radio_stations"), (snapshot) => {
  const data = snapshot.val();
  if (!data) return;
  if (syncStatus) syncStatus.textContent = "🟢 Live Radio Stations Synced";
});

onAuthStateChanged(auth, (user) => {
  if (syncStatus) {
    syncStatus.textContent = user
      ? "🟢 Connected to AYNA BOOK Cloud"
      : "AYNA BOOK Radio Ready";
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