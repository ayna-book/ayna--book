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
const channelSearch = document.getElementById("channelSearch");
const serialJumpInput = document.getElementById("serialJumpInput");
const asiaTvGrid = document.getElementById("asiaTvGrid");
const globalTvGrid = document.getElementById("globalTvGrid");

let hls = null;

// বাংলাদেশ, ভারত, পাকিস্তান, এশিয়া (১–১৫০) এবং গ্লোবাল স্যাটেলাইট (১৫১–৩০০)
const presetChannels = {
  1: { emoji: "🇧🇩", lineOne: "বিটিভি", lineTwo: "BANGLADESH SAT TV", url: "" },
  2: { emoji: "📡", lineOne: "চ্যানেল আই", lineTwo: "BANGLADESH LIVE", url: "" },
  3: { emoji: "🎬", lineOne: "এনটিভি", lineTwo: "BANGLADESH HD", url: "" },
  4: { emoji: "📰", lineOne: "যমুনা টিভি", lineTwo: "BANGLADESH NEWS", url: "" },
  5: { emoji: "🇮🇳", lineOne: "ডিডি নিউজ", lineTwo: "INDIA SATELLITE", url: "" },
  6: { emoji: "📡", lineOne: "এবিপি আনন্দ", lineTwo: "INDIA BANGLA LIVE", url: "" },
  7: { emoji: "📰", lineOne: "আজ তক", lineTwo: "INDIA NEWS LIVE", url: "" },
  8: { emoji: "🎬", lineOne: "জি নিউজ", lineTwo: "INDIA SAT TV", url: "" },
  9: { emoji: "🇵🇰", lineOne: "পিটিভি নিউজ", lineTwo: "PAKISTAN SATELLITE", url: "" },
  10: { emoji: "📡", lineOne: "জিও নিউজ", lineTwo: "PAKISTAN LIVE", url: "" },
  11: { emoji: "📰", lineOne: "এআরওয়াই নিউজ", lineTwo: "PAKISTAN NEWS", url: "" },
  12: { emoji: "🎬", lineOne: "সামা টিভি", lineTwo: "PAKISTAN SAT TV", url: "" },
  13: { emoji: "🌏", lineOne: "আল জাজিরা", lineTwo: "ASIA SATELLITE HD", url: "https://live-hls-web-aje.getaj.net/AJE/01.m3u8" },
  14: { emoji: "🗾", lineOne: "এনএইচকে এশিয়া", lineTwo: "ASIA WORLD SAT", url: "" },
  151: { emoji: "🛰", lineOne: "ডয়েচে ভেলে", lineTwo: "GLOBAL SATELLITE", url: "https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8" },
  152: { emoji: "🎥", lineOne: "ফ্রান্স ২৪", lineTwo: "GLOBAL SAT LIVE", url: "https://stream.france24.com/en/hls/en_live.m3u8" }
};

function toBnDigits(num) {
  const bnMap = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(num).replace(/\d/g, (d) => bnMap[Number(d)]);
}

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
    showToast("Top of AYNA Satellite TV");
  });
}

if (closeWinBtn) {
  closeWinBtn.addEventListener("click", () => {
    closeDrawer();
    showToast("AYNA Satellite TV Active");
  });
}

function playTvChannel(title, url, serial) {
  const bnSerial = toBnDigits(serial);
  if (!url) {
    if (tvTitle) tvTitle.textContent = `🛰 সিরিয়াল #${bnSerial} — ${title}`;
    if (tvStatus) {
      tvStatus.textContent = `সিরিয়াল #${bnSerial} এর লাইভ স্ট্রিম লিংক (.m3u8) উপরে বক্সে দিয়ে চালু করুন`;
    }
    if (customTvUrl) customTvUrl.focus();
    showToast(`সিরিয়াল #${bnSerial}: স্ট্রিম লিংক দিন`);
    return;
  }

  if (tvTitle) tvTitle.textContent = `🛰 সিরিয়াল #${bnSerial} — ${title}`;
  if (tvStatus) tvStatus.textContent = `সিরিয়াল #${bnSerial} স্যাটেলাইট স্ট্রিম লোড হচ্ছে...`;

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
      if (tvStatus) tvStatus.textContent = `🟢 সিরিয়াল #${bnSerial} LIVE SATELLITE`;
    });
    hls.on(window.Hls.Events.ERROR, () => {
      if (tvStatus) {
        tvStatus.textContent = `⚠️ সিরিয়াল #${bnSerial} এখন ব্রাউজারে চালানো যাচ্ছে না`;
      }
    });
  } else {
    tvVideo.src = url;
    tvVideo.play().then(() => {
      if (tvStatus) tvStatus.textContent = `🟢 সিরিয়াল #${bnSerial} LIVE SATELLITE`;
    }).catch(() => {
      if (tvStatus) tvStatus.textContent = `▶️ সিরিয়াল #${bnSerial} প্লে বাটনে চাপ দিন`;
    });
  }
}

function createChannelBox(serial, isAsia) {
  const bnSerial = toBnDigits(serial);
  const preset = presetChannels[serial];

  const emoji = preset ? preset.emoji : (isAsia ? "🌏" : "🛰");
  const lineOne = preset ? preset.lineOne : `চ্যানেল ${bnSerial}`;
  const lineTwo = preset
    ? preset.lineTwo
    : (isAsia ? `ASIA SAT #${serial}` : `GLOBAL SAT #${serial}`);
  const url = preset ? preset.url : "";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "two-line-box tv-box";
  btn.id = `tv-box-${serial}`;
  btn.dataset.serial = String(serial);
  btn.dataset.title = `${lineOne} (${lineTwo})`;
  btn.dataset.url = url;
  btn.dataset.searchText = `${serial} ${bnSerial} ${lineOne} ${lineTwo}`.toLowerCase();

  btn.innerHTML = `
    <span class="serial-badge">${bnSerial}</span>
    <span class="box-emoji">${emoji}</span>
    <span class="line-one">${lineOne}</span>
    <span class="line-two">${lineTwo}</span>
  `;

  btn.addEventListener("click", () => {
    document.querySelectorAll(".tv-box.active").forEach((el) => el.classList.remove("active"));
    btn.classList.add("active");
    playTvChannel(btn.dataset.title, btn.dataset.url, btn.dataset.serial);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  return btn;
}

function renderAllChannels() {
  if (!asiaTvGrid || !globalTvGrid) return;

  const asiaFrag = document.createDocumentFragment();
  const globalFrag = document.createDocumentFragment();

  for (let i = 1; i <= 150; i++) {
    asiaFrag.appendChild(createChannelBox(i, true));
  }
  for (let i = 151; i <= 300; i++) {
    globalFrag.appendChild(createChannelBox(i, false));
  }

  asiaTvGrid.appendChild(asiaFrag);
  globalTvGrid.appendChild(globalFrag);
}

renderAllChannels();

if (channelSearch) {
  channelSearch.addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll(".tv-box").forEach((box) => {
      const match = !q || (box.dataset.searchText && box.dataset.searchText.includes(q));
      box.style.display = match ? "flex" : "none";
    });
  });
}

if (serialJumpInput) {
  serialJumpInput.addEventListener("change", (e) => {
    const num = parseInt(e.target.value, 10);
    if (!num || num < 1 || num > 300) {
      showToast("১ থেকে ৩০০ এর মধ্যে সিরিয়াল দিন");
      return;
    }
    const targetBox = document.getElementById(`tv-box-${num}`);
    if (targetBox) {
      targetBox.style.display = "flex";
      targetBox.scrollIntoView({ behavior: "smooth", block: "center" });
      document.querySelectorAll(".tv-box.active").forEach((el) => el.classList.remove("active"));
      targetBox.classList.add("active");
      showToast(`সিরিয়াল #${toBnDigits(num)} পাওয়া গেছে`);
    }
  });
}

if (playCustomTvBtn) {
  playCustomTvBtn.addEventListener("click", () => {
    const url = customTvUrl ? customTvUrl.value.trim() : "";
    playTvChannel("কাস্টম স্যাটেলাইট টিভি", url, "SAT");
  });
}

onValue(ref(db, "tv_channels"), (snapshot) => {
  const data = snapshot.val();
  if (!data) return;

  Object.keys(data).forEach((serialKey) => {
    const item = data[serialKey];
    const box = document.getElementById(`tv-box-${serialKey}`);
    if (!box || !item) return;

    if (item.url) {
      box.dataset.url = item.url;
    }
    if (item.lineOne || item.lineTwo || item.title) {
      const l1 = item.lineOne || item.title || box.querySelector(".line-one").textContent;
      const l2 = item.lineTwo || `SATELLITE #${serialKey}`;
      box.dataset.title = `${l1} (${l2})`;
      box.querySelector(".line-one").textContent = l1;
      box.querySelector(".line-two").textContent = l2;
      box.dataset.searchText = `${serialKey} ${toBnDigits(serialKey)} ${l1} ${l2}`.toLowerCase();
    }
  });

  if (syncStatus) syncStatus.textContent = "🟢 1–300 Satellite TV Synced";
});

onAuthStateChanged(auth, (user) => {
  if (syncStatus) {
    syncStatus.textContent = user
      ? "🟢 Connected to AYNA BOOK Cloud"
      : "AYNA BOOK Satellite TV (1–300) Ready";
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