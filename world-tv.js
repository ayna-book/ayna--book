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

const tvVideo = document.getElementById("tvVideo");
const tvTitle = document.getElementById("tvTitle");
const tvStatus = document.getElementById("tvStatus");
const customTvUrl = document.getElementById("customTvUrl");
const playCustomTvBtn = document.getElementById("playCustomTvBtn");
const tvBoxes = document.querySelectorAll(".tv-box");

let hls = null;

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
    showToast("Top of AYNA TV");
  });
}

if (closeWinBtn) {
  closeWinBtn.addEventListener("click", () => {
    closeDrawer();
    showToast("AYNA TV Active");
  });
}

function playTvChannel(title, url) {
  if (!url) {
    if (customTvUrl) customTvUrl.focus();
    if (tvTitle) tvTitle.textContent = `📺 ${title}`;
    if (tvStatus) {
      tvStatus.textContent = "এই চ্যানেলের লাইভ স্ট্রিম লিংক (.m3u8) নিচের বক্সে পেস্ট করে প্লে করুন";
    }
    showToast("স্ট্রিম লিংক (.m3u8) দিন বা পেস্ট করুন");
    return;
  }

  if (tvTitle) tvTitle.textContent = `📺 ${title}`;
  if (tvStatus) tvStatus.textContent = "টিভি স্ট্রিম লোড হচ্ছে...";

  if (hls) {
    hls.destroy();
    hls = null;
  }

  if (url.includes(".m3u8") && window.Hls && window.Hls.isSupported()) {
    hls = new window.Hls();
    hls.loadSource(url);
    hls.attachMedia(tvVideo);
    hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      tvVideo.play().catch(() => {});
      if (tvStatus) tvStatus.textContent = "🟢 LIVE TV PLAYING";
    });
    hls.on(window.Hls.Events.ERROR, () => {
      if (tvStatus) {
        tvStatus.textContent = "⚠️ এই লিংকটি এখন ব্রাউজারে চালানো যাচ্ছে না (CORS/Stream অফলাইন থাকতে পারে)";
      }
    });
  } else {
    tvVideo.src = url;
    tvVideo.play().then(() => {
      if (tvStatus) tvStatus.textContent = "🟢 LIVE TV PLAYING";
    }).catch(() => {
      if (tvStatus) tvStatus.textContent = "▶️ প্লে বাটনে চাপ দিন";
    });
  }
}

tvBoxes.forEach((box) => {
  box.addEventListener("click", () => {
    tvBoxes.forEach((b) => b.classList.remove("active"));
    box.classList.add("active");
    const title = box.dataset.title || "Live TV";
    const url = box.dataset.url || "";
    playTvChannel(title, url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

if (playCustomTvBtn) {
  playCustomTvBtn.addEventListener("click", () => {
    const url = customTvUrl ? customTvUrl.value.trim() : "";
    playTvChannel("Custom Satellite TV", url);
  });
}

// Sync custom stream URLs from Firebase Realtime Database (/tv_channels)
onValue(ref(db, "tv_channels"), (snapshot) => {
  const data = snapshot.val();
  if (!data) return;

  tvBoxes.forEach((box) => {
    const serial = box.dataset.serial;
    if (serial && data[serial] && data[serial].url) {
      box.dataset.url = data[serial].url;
      if (data[serial].title) box.dataset.title = data[serial].title;
    }
  });

  if (syncStatus) syncStatus.textContent = "🟢 Live TV Channels Synced";
});

onAuthStateChanged(auth, (user) => {
  if (syncStatus) {
    syncStatus.textContent = user
      ? "🟢 Connected to AYNA BOOK Cloud"
      : "AYNA BOOK TV Ready";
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