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

// DOM Elements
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
const radioSearch = document.getElementById("radioSearch");
const radioJumpInput = document.getElementById("radioJumpInput");
const asiaRadioGrid = document.getElementById("asiaRadioGrid");
const globalRadioGrid = document.getElementById("globalRadioGrid");

let hls = null;

// বাংলাদেশ, ভারত, পাকিস্তান সবার ওপরে ও এশিয়া সবার আগে (১–৩০০), নিচে গ্লোবাল AM/FM (৩০১–৫০০)
const presetStations = {
  1: { emoji: "🇧🇩", lineOne: "বাংলাদেশ বেতার AM", lineTwo: "BD AM 693 LIVE", url: "" },
  2: { emoji: "📻", lineOne: "রেডিও টুডে FM", lineTwo: "BD FM 89.6 LIVE", url: "" },
  3: { emoji: "🎙", lineOne: "রেডিও ফুর্তি FM", lineTwo: "BD FM 88.0 LIVE", url: "" },
  4: { emoji: "📡", lineOne: "ঢাকা FM 90.4", lineTwo: "BD FM SAT LIVE", url: "" },
  5: { emoji: "🇮🇳", lineOne: "অল ইন্ডিয়া রেডিও AM", lineTwo: "INDIA AM 1071 LIVE", url: "" },
  6: { emoji: "📻", lineOne: "রেডিও মির্চি FM", lineTwo: "INDIA FM 98.3 LIVE", url: "" },
  7: { emoji: "🎙", lineOne: "বিগ এফএম FM", lineTwo: "INDIA FM 92.7 LIVE", url: "" },
  8: { emoji: "📡", lineOne: "কলকাতা AM 1008", lineTwo: "INDIA AM / FM LIVE", url: "" },
  9: { emoji: "🇵🇰", lineOne: "রেডিও পাকিস্তান AM", lineTwo: "PAKISTAN AM 630 LIVE", url: "" },
  10: { emoji: "📻", lineOne: "এফএম ১০১ পাকিস্তান", lineTwo: "PAKISTAN FM 101 LIVE", url: "" },
  11: { emoji: "🎙", lineOne: "মাস্ত এফএম ১০৩", lineTwo: "PAKISTAN FM 103 LIVE", url: "" },
  12: { emoji: "📡", lineOne: "করাচি AM 828", lineTwo: "PAKISTAN AM / FM LIVE", url: "" },
  13: { emoji: "🌏", lineOne: "এশিয়া ওয়ার্ল্ড FM", lineTwo: "ASIA FM / SAT LIVE", url: "" },
  14: { emoji: "🗾", lineOne: "এনএইচকে এশিয়া AM", lineTwo: "ASIA AM / SHORTWAVE", url: "" },
  301: { emoji: "🛰", lineOne: "বিবিসি ওয়ার্ল্ড AM", lineTwo: "GLOBAL SAT AM LIVE", url: "" },
  302: { emoji: "📻", lineOne: "গ্লোবাল মিউজিক FM", lineTwo: "GLOBAL SAT FM LIVE", url: "" }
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
  }, 2400);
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

// এক টাচে সরাসরি প্লে করার ফাংশন
function oneTouchPlay(title, url, serial) {
  const bnSerial = toBnDigits(serial);
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (!url) {
    if (radioTitle) radioTitle.textContent = `⚡ সিরিয়াল #${bnSerial} — ${title}`;
    if (radioStatus) {
      radioStatus.textContent = `সিরিয়াল #${bnSerial} এর AM/FM স্ট্রিম লিংক দিলে এক টাচেই চালু হবে`;
    }
    if (customRadioUrl) customRadioUrl.focus();
    showToast(`#${bnSerial}: স্ট্রিম লিংক দিন`);
    return;
  }

  if (radioTitle) radioTitle.textContent = `⚡ সিরিয়াল #${bnSerial} — ${title}`;
  if (radioStatus) radioStatus.textContent = `⚡ এক টাচে সংযোগ হচ্ছে (#${bnSerial})...`;

  if (hls) {
    hls.destroy();
    hls = null;
  }

  if (url.includes(".m3u8") && window.Hls && window.Hls.isSupported()) {
    hls = new window.Hls();
    hls.loadSource(url);
    hls.attachMedia(radioAudio);
    hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      radioAudio.play().then(() => {
        if (radioStatus) radioStatus.textContent = `🟢 #${bnSerial} LIVE ON AIR (ONE-TOUCH)`;
      }).catch(() => {
        if (radioStatus) radioStatus.textContent = `▶️ #${bnSerial} প্রস্তুত — প্লে চাপুন`;
      });
    });
    hls.on(window.Hls.Events.ERROR, () => {
      if (radioStatus) {
        radioStatus.textContent = `⚠️ #${bnSerial} স্ট্রিম এখন অনুপলব্ধ`;
      }
    });
  } else {
    radioAudio.src = url;
    radioAudio.load();
    radioAudio.play().then(() => {
      if (radioStatus) radioStatus.textContent = `🟢 #${bnSerial} LIVE ON AIR (ONE-TOUCH)`;
      showToast(`▶️ ${title} চালু হয়েছে`);
    }).catch(() => {
      if (radioStatus) radioStatus.textContent = `▶️ #${bnSerial} প্লে বাটনে চাপ দিন`;
    });
  }
}

// ১ থেকে ৫০০ সিরিয়াল বক্স তৈরি
function createRadioBox(serial, isAsia) {
  const bnSerial = toBnDigits(serial);
  const preset = presetStations[serial];
  const band = serial % 2 === 1 ? "AM" : "FM";

  const emoji = preset ? preset.emoji : (isAsia ? "🌏" : "🛰");
  const lineOne = preset ? preset.lineOne : `রেডিও ${bnSerial}`;
  const lineTwo = preset
    ? preset.lineTwo
    : (isAsia ? `ASIA ${band} #${serial}` : `GLOBAL ${band} #${serial}`);
  const url = preset ? preset.url : "";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "two-line-box radio-box";
  btn.id = `radio-box-${serial}`;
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
    document.querySelectorAll(".radio-box.active").forEach((el) => el.classList.remove("active"));
    btn.classList.add("active");
    oneTouchPlay(btn.dataset.title, btn.dataset.url, btn.dataset.serial);
  });

  return btn;
}

function renderAllRadios() {
  if (!asiaRadioGrid || !globalRadioGrid) return;

  const asiaFrag = document.createDocumentFragment();
  const globalFrag = document.createDocumentFragment();

  for (let i = 1; i <= 300; i++) {
    asiaFrag.appendChild(createRadioBox(i, true));
  }
  for (let i = 301; i <= 500; i++) {
    globalFrag.appendChild(createRadioBox(i, false));
  }

  asiaRadioGrid.appendChild(asiaFrag);
  globalRadioGrid.appendChild(globalFrag);
}

renderAllRadios();

if (radioSearch) {
  radioSearch.addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll(".radio-box").forEach((box) => {
      const match = !q || (box.dataset.searchText && box.dataset.searchText.includes(q));
      box.style.display = match ? "flex" : "none";
    });
  });
}

if (radioJumpInput) {
  radioJumpInput.addEventListener("change", (e) => {
    const num = parseInt(e.target.value, 10);
    if (!num || num < 1 || num > 500) {
      showToast("১ থেকে ৫০০ এর মধ্যে সিরিয়াল দিন");
      return;
    }
    const targetBox = document.getElementById(`radio-box-${num}`);
    if (targetBox) {
      targetBox.style.display = "flex";
      targetBox.scrollIntoView({ behavior: "smooth", block: "center" });
      document.querySelectorAll(".radio-box.active").forEach((el) => el.classList.remove("active"));
      targetBox.classList.add("active");
      showToast(`রেডিও #${toBnDigits(num)} পাওয়া গেছে`);
    }
  });
}

if (playCustomRadioBtn) {
  playCustomRadioBtn.addEventListener("click", () => {
    const url = customRadioUrl ? customRadioUrl.value.trim() : "";
    oneTouchPlay("কাস্টম AM/FM রেডিও", url, "1-TOUCH");
  });
}

onValue(ref(db, "radio_channels"), (snapshot) => {
  const data = snapshot.val();
  if (!data) return;

  Object.keys(data).forEach((serialKey) => {
    const item = data[serialKey];
    const box = document.getElementById(`radio-box-${serialKey}`);
    if (!box || !item) return;

    if (item.url) {
      box.dataset.url = item.url;
    }
    if (item.lineOne || item.lineTwo || item.title) {
      const l1 = item.lineOne || item.title || box.querySelector(".line-one").textContent;
      const l2 = item.lineTwo || `AM/FM #${serialKey}`;
      box.dataset.title = `${l1} (${l2})`;
      box.querySelector(".line-one").textContent = l1;
      box.querySelector(".line-two").textContent = l2;
      box.dataset.searchText = `${serialKey} ${toBnDigits(serialKey)} ${l1} ${l2}`.toLowerCase();
    }
  });

  if (syncStatus) syncStatus.textContent = "🟢 1–500 One-Touch AM/FM Radio Synced";
});

onAuthStateChanged(auth, (user) => {
  if (syncStatus) {
    syncStatus.textContent = user
      ? "🟢 Connected to AYNA BOOK Cloud"
      : "AYNA BOOK One-Touch AM/FM Radio (1–500) Ready";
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