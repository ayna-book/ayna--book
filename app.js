import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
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

const SYMBOLS = [
  "👍","🙏","❤️","💔","💋","👌","👋","🇧🇩","➡️","⬆️","↗️","↕️","⤴️","⬇️",
  "🚭","📵","🔞","⛔","🚳","🚫","♿","🚰","🚮","🚺","🚹","🚻","🚼","🛄","🛂"
];

const CHANNEL_SEEDS = [
  { no: 1, region: "BD", name: "71 TV", url: "" },
  { no: 2, region: "BD", name: "Jamuna TV", url: "" },
  { no: 3, region: "BD", name: "Bangladesh Television (BTV)", url: "" },
  { no: 4, region: "IN", name: "India Regional Feed", url: "" },
  { no: 5, region: "PK", name: "Pakistan Regional Feed", url: "" },
  { no: 6, region: "ASIA", name: "Asia Public Stream", url: "" },
  { no: 7, region: "GLOBAL", name: "World Public Stream", url: "" }
];

const STORAGE_KEY = "ayna_book_final_v1";
const defaultState = {
  name: "Member",
  bio: "",
  dark: true,
  eye: false,
  fontScale: "1.08",
  posts: [],
  dm: [],
  channels: CHANNEL_SEEDS
};

let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || structuredClone(defaultState);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

function saveLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function renderSettings() {
  document.body.classList.toggle("light-theme", !state.dark);
  document.body.classList.toggle("eye-protect", state.eye);
  document.documentElement.style.setProperty("--font-scale", state.fontScale);
  document.getElementById("drawerName").textContent = state.name;
  document.getElementById("profileName").value = state.name;
  document.getElementById("profileBio").value = state.bio;
  document.getElementById("darkBtn").textContent = state.dark ? "ডার্ক মোড: ON" : "ডার্ক মোড: OFF";
  document.getElementById("eyeBtn").textContent = state.eye ? "আই প্রটেক্ট: ON" : "আই প্রটেক্ট: OFF";
  document.getElementById("fontScale").value = state.fontScale;
}

function renderFeed() {
  const feed = document.getElementById("feedList");
  const visible = state.posts.filter((p) => !p.hidden);
  feed.innerHTML = visible.map((p) => `
    <article class="card" data-id="${p.id}">
      <div class="post-head">
        <div>
          <strong>${p.author || state.name}</strong>
          <div style="margin-top:6px">${p.text}</div>
        </div>
        <div class="menu-wrap">
          <button class="dot-btn" type="button" aria-label="পোস্ট অপশন">…</button>
          <div class="menu-popover">
            <button class="action edit-btn" type="button">সংশোধন / এডিট</button>
            <button class="action hide-btn" type="button">লুকান</button>
            <button class="action del-btn" type="button">ডিলিট</button>
          </div>
        </div>
      </div>
      <div class="sym-bar">
        ${SYMBOLS.map((s) => {
          const count = (p.marks && p.marks[s]) || 0;
          return `<button class="sym-btn ${count ? "active" : ""}" data-sym="${s}" type="button">${s}${count > 1 ? count : ""}</button>`;
        }).join("")}
      </div>
    </article>
  `).join("") || `<div class="card muted">কোনো পোস্ট নেই।</div>`;
}

function renderDM() {
  const box = document.getElementById("dmList");
  box.innerHTML = state.dm.map((m) => `<div class="card"><strong>${m.from}:</strong> ${m.text}</div>`).join("") || `<div class="muted">কোনো মেসেজ নেই।</div>`;
}

function renderChannels() {
  const box = document.getElementById("channelList");
  box.innerHTML = (state.channels || CHANNEL_SEEDS).map((c) => `
    <div class="channel-item">
      <div>
        <strong>${c.no}. ${c.name}</strong>
        <div class="muted">${c.region} ${c.url ? "• Ready" : "• URL প্রয়োজন"}</div>
      </div>
      <button class="action play-ch-btn" data-url="${encodeURIComponent(c.url || "")}" type="button">Play</button>
    </div>
  `).join("");
}

function renderAll() {
  renderSettings();
  renderFeed();
  renderDM();
  renderChannels();
}

// Feed actions
document.getElementById("publishBtn").addEventListener("click", async () => {
  const inp = document.getElementById("postInput");
  const text = inp.value.trim();
  if (!text) return;
  const item = { id: "p_" + Date.now(), author: state.name, text, hidden: false, marks: {}, createdAt: Date.now() };
  state.posts.unshift(item);
  inp.value = "";
  saveLocal();
  renderFeed();

  if (auth.currentUser) {
    try {
      const node = push(ref(db, "posts"));
      await set(node, { ...item, id: node.key, uid: auth.currentUser.uid });
      document.getElementById("postStatus").textContent = "Firebase-এ প্রকাশিত";
    } catch (e) {
      document.getElementById("postStatus").textContent = `Firebase ত্রুটি: ${e.code || e.message}`;
    }
  } else {
    document.getElementById("postStatus").textContent = "লোকাল ফিডে সংরক্ষিত (Firebase-এ লিখতে লগইন করুন)";
  }
});

document.getElementById("feedList").addEventListener("click", async (e) => {
  const card = e.target.closest("article[data-id]");
  if (!card) return;
  const post = state.posts.find((p) => p.id === card.dataset.id);
  if (!post) return;

  if (e.target.classList.contains("dot-btn")) {
    document.querySelectorAll(".menu-popover.open").forEach((m) => m.classList.remove("open"));
    card.querySelector(".menu-popover").classList.toggle("open");
  } else if (e.target.classList.contains("edit-btn")) {
    const next = prompt("পোস্ট সংশোধন করুন:", post.text);
    if (next && next.trim()) {
      post.text = next.trim();
      saveLocal();
      renderFeed();
      if (auth.currentUser) update(ref(db, `posts/${post.id}`), { text: post.text }).catch(() => {});
    }
  } else if (e.target.classList.contains("hide-btn")) {
    post.hidden = true;
    saveLocal();
    renderFeed();
  } else if (e.target.classList.contains("del-btn")) {
    state.posts = state.posts.filter((p) => p.id !== post.id);
    saveLocal();
    renderFeed();
    if (auth.currentUser) remove(ref(db, `posts/${post.id}`)).catch(() => {});
  } else if (e.target.classList.contains("sym-btn")) {
    const sym = e.target.dataset.sym;
    post.marks = post.marks || {};
    post.marks[sym] = (post.marks[sym] || 0) + 1;
    saveLocal();
    renderFeed();
    if (auth.currentUser) update(ref(db, `posts/${post.id}/marks`), post.marks).catch(() => {});
  }
});

// Auth & RTDB
const authStatus = document.getElementById("authStatus");
document.getElementById("loginBtn").addEventListener("click", async () => {
  const email = document.getElementById("authEmail").value.trim();
  const pass = document.getElementById("authPass").value;
  await signInWithEmailAndPassword(auth, email, pass).catch((e) => { authStatus.textContent = e.message; });
});
document.getElementById("regBtn").addEventListener("click", async () => {
  const email = document.getElementById("authEmail").value.trim();
  const pass = document.getElementById("authPass").value;
  await createUserWithEmailAndPassword(auth, email, pass).catch((e) => { authStatus.textContent = e.message; });
});
document.getElementById("logoutBtn").addEventListener("click", async () => { await signOut(auth).catch(() => {}); });

onAuthStateChanged(auth, (user) => {
  authStatus.textContent = user ? `Connected: ${user.email}` : "Signed out (Local fallback)";
});

onValue(
  ref(db, "posts"),
  (snap) => {
    const val = snap.val();
    if (!val) return;
    state.posts = Object.entries(val).map(([id, v]) => ({ id, ...v })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    saveLocal();
    renderFeed();
    document.getElementById("postStatus").textContent = "Firebase RTDB synced";
  },
  (err) => {
    document.getElementById("postStatus").textContent = `RTDB পড়া যাচ্ছে না: ${err.code || err.message}`;
  }
);

// Drawer & Settings
const drawer = document.getElementById("settingsDrawer");
document.getElementById("menuBarBtn").addEventListener("click", () => drawer.classList.add("open"));
document.getElementById("closeDrawerBtn").addEventListener("click", () => drawer.classList.remove("open"));
document.getElementById("saveProfileBtn").addEventListener("click", () => {
  state.name = document.getElementById("profileName").value.trim() || "Member";
  state.bio = document.getElementById("profileBio").value.trim();
  saveLocal();
  renderAll();
});
document.getElementById("darkBtn").addEventListener("click", () => { state.dark = !state.dark; saveLocal(); renderSettings(); });
document.getElementById("eyeBtn").addEventListener("click", () => { state.eye = !state.eye; saveLocal(); renderSettings(); });
document.getElementById("fontScale").addEventListener("change", (e) => { state.fontScale = e.target.value; saveLocal(); renderSettings(); });
document.getElementById("restoreHiddenBtn").addEventListener("click", () => { state.posts.forEach((p) => (p.hidden = false)); saveLocal(); renderFeed(); });
document.getElementById("clearLocalBtn").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  state = structuredClone(defaultState);
  renderAll();
});

// DM
document.getElementById("dmSendBtn").addEventListener("click", async () => {
  const inp = document.getElementById("dmInput");
  const text = inp.value.trim();
  if (!text) return;
  const room = document.getElementById("dmRoom").value.trim() || "global-room";
  const msg = { from: state.name, text, ts: Date.now() };
  state.dm.push(msg);
  inp.value = "";
  saveLocal();
  renderDM();
  if (auth.currentUser) {
    await push(ref(db, `rooms/${room}`), msg).catch((e) => { document.getElementById("dmStatus").textContent = e.code || e.message; });
  }
});

// Playlist parser (Max 500)
function parseM3U(text) {
  const list = [...CHANNEL_SEEDS];
  let name = "";
  let no = list.length + 1;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("#EXTINF:")) name = line.split(",").slice(1).join(",").trim() || `Stream ${no}`;
    else if (line.startsWith("https://")) {
      list.push({ no: no++, region: "EXT", name, url: line });
      name = "";
    }
    if (list.length >= 500) break;
  }
  return list;
}

document.getElementById("loadPlaylistBtn").addEventListener("click", async () => {
  const file = document.getElementById("playlistFile").files?.[0];
  const url = document.getElementById("playlistUrl").value.trim();
  const status = document.getElementById("streamStatus");
  try {
    let text = "";
    if (file) text = await file.text();
    else if (url.startsWith("https://")) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      text = await r.text();
    } else {
      status.textContent = "M3U ফাইল বা বৈধ https:// URL দিন";
      return;
    }
    state.channels = parseM3U(text);
    saveLocal();
    renderChannels();
    status.textContent = `লোড হয়েছে: ${state.channels.length} এন্ট্রি`;
  } catch (e) {
    status.textContent = `লোড ব্যর্থ: ${e.message}`;
  }
});

document.getElementById("channelList").addEventListener("click", (e) => {
  const btn = e.target.closest(".play-ch-btn");
  if (!btn) return;
  const url = decodeURIComponent(btn.dataset.url || "");
  const player = document.getElementById("streamPlayer");
  const status = document.getElementById("streamStatus");
  if (!url.startsWith("https://")) {
    status.textContent = "এই চ্যানেলে এখনো বৈধ https:// লিংক যুক্ত করা হয়নি";
    return;
  }
  player.src = url;
  player.play().catch((err) => { status.textContent = err.message; });
  status.textContent = `প্লে হচ্ছে: ${url}`;
});

// 150km Alerts
document.getElementById("alertBtn").addEventListener("click", async () => {
  const out = document.getElementById("alertOut");
  out.textContent = "যাচাই হচ্ছে...";
  try {
    const r = await fetch("https://api.weather.gov/alerts/active?limit=3");
    const d = await r.json();
    out.textContent = JSON.stringify((d.features || []).map((f) => f.properties?.headline), null, 2) || "[]";
  } catch (e) {
    out.textContent = e.message;
  }
});

// Swipe & Dock
let page = 0, sx = 0;
const track = document.getElementById("pagesTrack");
const dock = [...document.querySelectorAll("#bottomDock button")];
function go(i) {
  page = Math.max(0, Math.min(2, i));
  track.style.transform = `translateX(-${page * 33.3333}%)`;
  dock.forEach((b, idx) => b.classList.toggle("active", idx === page));
}
dock.forEach((b) => b.addEventListener("click", () => go(Number(b.dataset.page))));
const stage = document.getElementById("stage");
stage.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
stage.addEventListener("touchend", (e) => {
  const dx = (e.changedTouches[0]?.clientX ?? sx) - sx;
  if (dx < -60) go(page + 1);
  else if (dx > 60) go(page - 1);
});

renderAll();