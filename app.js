import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getDatabase,
  ref,
  push,
  set,
  update,
  remove,
  onValue
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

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

const STORAGE_KEY = "ayna_book_state_v2";
const defaultState = {
  profile: { name: "Member", bio: "AYNA BOOK Creator" },
  dark: true,
  eye: false,
  fontScale: "1.08",
  blindReader: true,
  posts: []
};

let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || defaultState;
const auditLogs = [];

function logAudit(msg) {
  const line = `[${new Date().toLocaleTimeString("bn-BD")}] ${msg}`;
  auditLogs.unshift(line);
  if (auditLogs.length > 40) auditLogs.pop();
  const box = document.getElementById("officerAuditBox");
  if (box && box.style.display !== "none") box.textContent = auditLogs.join("\n");
}

function saveLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

try {
  if (typeof window !== "undefined" && location.protocol.startsWith("http")) {
    getAnalytics(app);
  }
} catch (_) {
  // WebView বা ব্লকড পরিবেশে Analytics স্কিপ
}

logAudit("AYNA BOOK Firebase connected (asia-southeast1, v13.5.1)");

// Navigation & Swipe
const pagesTrack = document.getElementById("pagesTrack");
const stage = document.getElementById("stage");
const dockButtons = [...document.querySelectorAll("#bottomDock button")];
let currentPage = 0, startX = 0, startY = 0, dragging = false;

function goToPage(index) {
  currentPage = Math.max(0, Math.min(4, index));
  pagesTrack.style.transition = "transform .16s cubic-bezier(.22,.61,.36,1)";
  pagesTrack.style.transform = `translateX(-${currentPage * 20}%)`;
  dockButtons.forEach((btn, i) => btn.classList.toggle("active", i === currentPage));
}

dockButtons.forEach((btn) => btn.addEventListener("click", () => goToPage(Number(btn.dataset.page))));

stage.addEventListener("touchstart", (e) => {
  if (!e.touches.length) return;
  startX = e.touches[0].clientX;
  startY = e.touches[0].clientY;
  dragging = true;
  pagesTrack.style.transition = "none";
}, { passive: true });

stage.addEventListener("touchmove", (e) => {
  if (!dragging || !e.touches.length) return;
  const dx = e.touches[0].clientX - startX;
  const dy = e.touches[0].clientY - startY;
  if (Math.abs(dx) > Math.abs(dy)) {
    pagesTrack.style.transform = `translateX(${-(currentPage * 20) + (dx / stage.clientWidth) * 20}%)`;
  }
}, { passive: true });

stage.addEventListener("touchend", (e) => {
  if (!dragging) return;
  dragging = false;
  const dx = (e.changedTouches[0]?.clientX ?? startX) - startX;
  if (dx < -60) goToPage(currentPage + 1);
  else if (dx > 60) goToPage(currentPage - 1);
  else goToPage(currentPage);
});

// Drawer & Settings
const drawer = document.getElementById("settingsDrawer");
document.getElementById("menuBarBtn")?.addEventListener("click", () => drawer?.classList.add("open"));
document.getElementById("closeDrawerBtn")?.addEventListener("click", () => drawer?.classList.remove("open"));

function applySettingsUI() {
  document.body.classList.toggle("light-theme", !state.dark);
  document.body.classList.toggle("eye-protect", state.eye);
  document.documentElement.style.setProperty("--font-scale", state.fontScale);
  const nameEl = document.getElementById("currentUserName");
  if (nameEl) nameEl.textContent = state.profile.name;
  const nameInput = document.getElementById("drawerProfileName");
  if (nameInput) nameInput.value = state.profile.name;
  const bioInput = document.getElementById("drawerProfileBio");
  if (bioInput) bioInput.value = state.profile.bio;
  const themeBtn = document.getElementById("toggleThemeBtn");
  if (themeBtn) themeBtn.textContent = state.dark ? "ডার্ক মোড: ON" : "ডার্ক মোড: OFF";
  const eyeBtn = document.getElementById("toggleEyeBtn");
  if (eyeBtn) eyeBtn.textContent = state.eye ? "আই প্রটেক্ট: ON" : "আই প্রটেক্ট: OFF";
  const blindBtn = document.getElementById("blindReaderBtn");
  if (blindBtn) blindBtn.textContent = state.blindReader ? "অন্ধ রিডার: ON" : "অন্ধ রিডার: OFF";
  const fontSel = document.getElementById("fontScaleSelect");
  if (fontSel) fontSel.value = state.fontScale;
}

document.getElementById("saveProfileBtn")?.addEventListener("click", () => {
  state.profile.name = document.getElementById("drawerProfileName")?.value.trim() || "Member";
  state.profile.bio = document.getElementById("drawerProfileBio")?.value.trim() || "AYNA BOOK Creator";
  saveLocal();
  applySettingsUI();
  renderFeed();
  logAudit("Profile updated locally");
});

document.getElementById("toggleThemeBtn")?.addEventListener("click", () => { state.dark = !state.dark; saveLocal(); applySettingsUI(); });
document.getElementById("toggleEyeBtn")?.addEventListener("click", () => { state.eye = !state.eye; saveLocal(); applySettingsUI(); });
document.getElementById("blindReaderBtn")?.addEventListener("click", () => { state.blindReader = !state.blindReader; saveLocal(); applySettingsUI(); });
document.getElementById("fontScaleSelect")?.addEventListener("change", (e) => { state.fontScale = e.target.value; saveLocal(); applySettingsUI(); });

document.getElementById("readScreenBtn")?.addEventListener("click", () => {
  const pageText = document.querySelectorAll(".page")[currentPage]?.innerText?.slice(0, 400) || "";
  if ("speechSynthesis" in window && pageText) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(pageText);
    u.lang = "bn-BD";
    speechSynthesis.speak(u);
  }
});

document.getElementById("toggleOfficerDiagBtn")?.addEventListener("click", () => {
  const box = document.getElementById("officerAuditBox");
  if (!box) return;
  const open = box.style.display !== "none";
  box.style.display = open ? "none" : "block";
  box.textContent = auditLogs.join("\n");
});

// Feed + … menu
const feedList = document.getElementById("feedList");
const postStatus = document.getElementById("postStatus");

function renderFeed() {
  if (!feedList) return;
  const visible = state.posts.filter((p) => !p.hidden);
  feedList.innerHTML = visible.map((p) => `
    <article class="card" data-id="${p.id}">
      <div class="post-head">
        <div>
          <strong>${p.author || state.profile.name}</strong>
          <div style="margin-top:6px">${p.text}</div>
        </div>
        <div class="menu-wrap">
          <button class="dot-btn" type="button" aria-label="পোস্ট অপশন">…</button>
          <div class="menu-popover">
            <button class="edit-btn" type="button">সংশোধন</button>
            <button class="hide-btn" type="button">লুকান</button>
            <button class="del-btn" type="button">ডিলিট</button>
          </div>
        </div>
      </div>
    </article>
  `).join("") || `<div class="card muted">কোনো পোস্ট নেই।</div>`;
}

document.getElementById("restoreHiddenBtn")?.addEventListener("click", () => {
  state.posts.forEach((p) => (p.hidden = false));
  saveLocal();
  renderFeed();
});

feedList?.addEventListener("click", async (e) => {
  const card = e.target.closest("article[data-id]");
  if (!card) return;
  const id = card.dataset.id;
  const post = state.posts.find((p) => p.id === id);
  if (!post) return;

  if (e.target.classList.contains("dot-btn")) {
    document.querySelectorAll(".menu-popover.open").forEach((m) => m.classList.remove("open"));
    card.querySelector(".menu-popover")?.classList.toggle("open");
  } else if (e.target.classList.contains("edit-btn")) {
    const next = prompt("পোস্ট সংশোধন করুন:", post.text);
    if (next && next.trim()) {
      post.text = next.trim();
      saveLocal();
      renderFeed();
      if (auth.currentUser) {
        await update(ref(db, `posts/${id}`), { text: post.text }).catch((err) => logAudit(err.message));
      }
    }
  } else if (e.target.classList.contains("hide-btn")) {
    post.hidden = true;
    saveLocal();
    renderFeed();
  } else if (e.target.classList.contains("del-btn")) {
    state.posts = state.posts.filter((p) => p.id !== id);
    saveLocal();
    renderFeed();
    if (auth.currentUser) {
      await remove(ref(db, `posts/${id}`)).catch((err) => logAudit(err.message));
    }
  }
});

document.getElementById("publishPostBtn")?.addEventListener("click", async () => {
  const input = document.getElementById("postInput");
  const text = input?.value.trim();
  if (!text) return;
  const id = "local_" + Date.now();
  const payload = { id, author: state.profile.name, text, hidden: false, createdAt: Date.now() };
  state.posts.unshift(payload);
  saveLocal();
  renderFeed();
  input.value = "";
  if (postStatus) postStatus.textContent = "লোকাল ফিডে সংরক্ষিত";

  if (auth.currentUser) {
    try {
      const node = push(ref(db, "posts"));
      await set(node, { ...payload, id: node.key, uid: auth.currentUser.uid });
      if (postStatus) postStatus.textContent = "Firebase-এ প্রকাশিত";
    } catch (err) {
      if (postStatus) postStatus.textContent = `Firebase ত্রুটি: ${err.code || err.message}`;
      logAudit(`Publish error: ${err.message}`);
    }
  } else if (postStatus) {
    postStatus.textContent = "লোকাল ফিডে সংরক্ষিত (Firebase-এ লিখতে লগইন করুন)";
  }
});

// Firebase Auth & RTDB Listener
const authStatusText = document.getElementById("authStatusText");
document.getElementById("authLoginBtn")?.addEventListener("click", async () => {
  const email = document.getElementById("authEmail")?.value.trim() || "";
  const pass = document.getElementById("authPassword")?.value || "";
  await signInWithEmailAndPassword(auth, email, pass).catch((e) => {
    if (authStatusText) authStatusText.textContent = e.message;
    logAudit(e.message);
  });
});
document.getElementById("authRegisterBtn")?.addEventListener("click", async () => {
  const email = document.getElementById("authEmail")?.value.trim() || "";
  const pass = document.getElementById("authPassword")?.value || "";
  await createUserWithEmailAndPassword(auth, email, pass).catch((e) => {
    if (authStatusText) authStatusText.textContent = e.message;
    logAudit(e.message);
  });
});
document.getElementById("authLogoutBtn")?.addEventListener("click", async () => {
  await signOut(auth).catch((e) => logAudit(e.message));
});

onAuthStateChanged(auth, (user) => {
  if (authStatusText) {
    authStatusText.textContent = user ? `Connected: ${user.email}` : "Signed out (Local fallback active)";
  }
  logAudit(user ? `Auth user: ${user.uid}` : "Auth signed out");
});

onValue(
  ref(db, "posts"),
  (snap) => {
    const val = snap.val();
    if (!val) return;
    const remotePosts = Object.entries(val)
      .map(([id, item]) => ({ id, ...item }))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    state.posts = remotePosts;
    saveLocal();
    renderFeed();
    if (postStatus) postStatus.textContent = "Firebase RTDB synced";
  },
  (err) => {
    if (postStatus) postStatus.textContent = `RTDB পড়া যাচ্ছে না: ${err.message}`;
    logAudit(`RTDB read error: ${err.message}`);
  }
);

// Hourly Talking Clock
let hourlyTimer = null, hourlyEnabled = true;
function speakTime() {
  const txt = "এখন সময় " + new Date().toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" });
  const statusEl = document.getElementById("hourlyStatus");
  if (statusEl) statusEl.textContent = txt;
  if ("speechSynthesis" in window && state.blindReader) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(txt);
    u.lang = "bn-BD";
    speechSynthesis.speak(u);
  }
}
function resetClockTimer() {
  clearInterval(hourlyTimer);
  const hours = Number(document.getElementById("hourlyIntervalSelect")?.value || 1);
  const statusEl = document.getElementById("hourlyStatus");
  if (!hourlyEnabled) {
    if (statusEl) statusEl.textContent = "বন্ধ (OFF)";
    return;
  }
  hourlyTimer = setInterval(speakTime, hours * 60 * 60 * 1000);
  if (statusEl) statusEl.textContent = `চালু: প্রতি ${hours} ঘণ্টা পর পর`;
}
document.getElementById("speakNowBtn")?.addEventListener("click", speakTime);
document.getElementById("hourlyToggleBtn")?.addEventListener("click", (e) => {
  hourlyEnabled = !hourlyEnabled;
  e.currentTarget.textContent = hourlyEnabled ? "চালু (ON)" : "বন্ধ (OFF)";
  resetClockTimer();
});
document.getElementById("hourlyIntervalSelect")?.addEventListener("change", resetClockTimer);

// Stream & Alerts
document.getElementById("playStreamBtn")?.addEventListener("click", () => {
  const url = document.getElementById("streamUrlInput")?.value.trim() || "";
  const audio = document.getElementById("radioAudioPlayer");
  const statusEl = document.getElementById("streamStatus");
  if (!url.startsWith("https://")) {
    if (statusEl) statusEl.textContent = "বৈধ https:// স্ট্রিম দিন";
    return;
  }
  if (audio) {
    audio.src = url;
    audio.play().catch((e) => logAudit(e.message));
  }
  if (statusEl) statusEl.textContent = "প্লে হচ্ছে...";
});

document.getElementById("fetchAlertsBtn")?.addEventListener("click", async () => {
  const out = document.getElementById("alertsOut");
  if (!out) return;
  out.textContent = "যাচাই হচ্ছে...";
  try {
    const res = await fetch("https://api.weather.gov/alerts/active?limit=3");
    const data = await res.json();
    out.textContent = JSON.stringify((data.features || []).map((f) => f.properties?.headline), null, 2) || "কোনো সতর্কতা নেই";
  } catch (e) {
    out.textContent = `Alerts error: ${e.message}`;
  }
});

applySettingsUI();
renderFeed();
resetClockTimer();