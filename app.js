import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-analytics.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail, updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getDatabase, ref, push, set, update, remove, onValue, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";
import {
  getStorage, ref as sRef, uploadBytes, getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";

const DEFAULT_CONFIG = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

const STORAGE_KEY_CFG = "ayna_fb_cfg_v1";
const STORAGE_KEY_AI = "ayna_ai_endpoint_v1";

function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_CFG) || "null");
    return { ...DEFAULT_CONFIG, ...(saved || {}) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

let cfg = loadConfig();
let app = getApps().length ? getApps()[0] : initializeApp(cfg);
try { getAnalytics(app); } catch {}
let auth = getAuth(app);
let db = getDatabase(app);
let storage = getStorage(app);
let currentUser = null;
let currentPage = 0;
let latestPosts = [];

const $ = (id) => document.getElementById(id);

function vibrate(pattern = [25]) {
  if (navigator.vibrate) navigator.vibrate(pattern);
}

function speak(text) {
  if (!("speechSynthesis" in window) || !text) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "bn-BD";
  window.speechSynthesis.speak(u);
}

function showCaption(text) {
  const bar = $("liveCaptionBar");
  bar.textContent = text;
  bar.classList.remove("hidden");
}

function toast(msg, readAloud = true) {
  const el = $("toastBox");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add("hidden"), 2800);
  vibrate([18]);
  if (readAloud) speak(msg);
}

function escapeHtml(s = "") {
  return String(s).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

/* 8-Page Swipe & Drawer */
function goPage(idx) {
  currentPage = Math.max(0, Math.min(7, idx));
  $("swipeTrack").style.transform = `translateX(-${currentPage * 12.5}%)`;
  document.querySelectorAll(".drawer-nav-btn, .tab-nav").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.idx) === currentPage);
  });
  const title = document.querySelectorAll(".page-slide")[currentPage]?.dataset.title || "AYNA BOOK";
  speak(`${title} পাতা`);
  closeDrawer();
}

function openDrawer() {
  $("drawer").classList.add("open");
  $("drawerBackdrop").classList.add("open");
}
function closeDrawer() {
  $("drawer").classList.remove("open");
  $("drawerBackdrop").classList.remove("open");
}

/* Horizontal + Vertical Swipe */
let sx = 0, sy = 0;
$("swipeShell").addEventListener("touchstart", (e) => {
  sx = e.touches[0].clientX;
  sy = e.touches[0].clientY;
}, { passive: true });

$("swipeShell").addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - sx;
  const dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.35) {
    goPage(dx < 0 ? currentPage + 1 : currentPage - 1);
  } else if (dy < -140 && window.scrollY < 40) {
    $("ptrBar").classList.add("active");
    setTimeout(() => $("ptrBar").classList.remove("active"), 700);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}, { passive: true });

/* Header 4 Setting Bars */
$("drawerOpenBtn").onclick = openDrawer;
$("drawerOpenLogo").onclick = openDrawer;
$("drawerCloseBtn").onclick = closeDrawer;
$("drawerBackdrop").onclick = closeDrawer;

$("themeBtn").onclick = () => {
  const next = document.body.dataset.theme === "dark" ? "light" : "dark";
  document.body.dataset.theme = next;
  toast(next === "light" ? "লাইট থিম চালু" : "ডার্ক থিম চালু");
};

$("eyeBtn").onclick = () => {
  const next = document.body.dataset.eyeProtect === "true" ? "false" : "true";
  document.body.dataset.eyeProtect = next;
  toast(next === "true" ? "আই-প্রোটেক্ট চালু" : "আই-প্রোটেক্ট বন্ধ");
};

$("aiAppBtn").onclick = () => goPage(7);

document.querySelectorAll("[data-idx]").forEach((btn) => {
  btn.addEventListener("click", () => goPage(Number(btn.dataset.idx)));
});

/* Composer 3-dot Menu */
$("composerDotsBtn").onclick = () => $("composerDotsPop").classList.toggle("hidden");
$("composerFocusEdit").onclick = () => { $("quickPostInput").focus(); $("composerDotsPop").classList.add("hidden"); };
$("composerCopyBtn").onclick = async () => {
  await navigator.clipboard?.writeText($("quickPostInput").value || "");
  toast("কপি হয়েছে");
  $("composerDotsPop").classList.add("hidden");
};
$("composerClearBtn").onclick = () => { $("quickPostInput").value = ""; toast("মুছে ফেলা হয়েছে"); $("composerDotsPop").classList.add("hidden"); };

/* AI Helper (calls configured endpoint if provided, otherwise structured local AI assist) */
async function askAI(prompt, moduleName = "AYNA AI") {
  const endpoint = localStorage.getItem(STORAGE_KEY_AI);
  if (endpoint) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, module: moduleName })
      });
      const data = await res.json();
      if (data?.reply) return data.reply;
    } catch {}
  }
  return `[${moduleName}] "${prompt}" — বিষয়ের উপর সংক্ষিপ্ত পরামর্শ: স্পষ্ট তথ্য দিন, নিরাপদ লিংক রাখুন এবং অ্যাক্সেসিবিলিটি ক্যাপশন যুক্ত করুন।`;
}

$("aiDraftPostBtn").onclick = async () => {
  const seed = $("quickPostInput").value.trim() || "আজকের অনুভূতি ও আপডেট";
  const reply = await askAI(seed, "পোস্ট AI");
  $("quickPostInput").value = reply;
  toast("AI ড্রাফট তৈরি হয়েছে");
};

$("aiProfileBtn").onclick = async () => {
  const out = await askAI(`${$("profileName").textContent} (${$("profileEmail").textContent})`, "প্রোফাইল AI");
  $("aiProfileOut").textContent = out;
  speak(out);
};

$("aiMsgReplyBtn").onclick = async () => {
  const txt = $("msgInp").value.trim() || "সালাম, কেমন আছেন?";
  $("msgInp").value = await askAI(txt, "মেসেঞ্জার AI");
};

$("aiAskBtn").onclick = async () => {
  const q = $("aiPromptInp").value.trim();
  if (!q) return;
  const ans = await askAI(q, "গ্লোবাল AI");
  $("aiReplyBox").textContent = ans;
  speak(ans);
};

/* Firebase Auth */
function requireAuth() {
  if (!currentUser) {
    toast("আগে লগইন বা রেজিস্ট্রেশন করুন");
    goPage(1);
    return false;
  }
  return true;
}

$("regForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const name = $("regName").value.trim();
    const email = $("regEmail").value.trim();
    const pass = $("regPass").value;
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    let photoURL = "";
    const file = $("regPhotoFile").files[0];
    if (file) {
      const r = sRef(storage, `avatars/${cred.user.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(r, file);
      photoURL = await getDownloadURL(r);
    }
    await updateProfile(cred.user, { displayName: name, photoURL });
    await set(ref(db, `users/${cred.user.uid}`), { name, email, photoURL, updatedAt: serverTimestamp() });
    toast("রেজিস্ট্রেশন সফল হয়েছে");
    goPage(0);
  } catch (err) {
    toast(`ত্রুটি: ${err.message}`);
  }
};

$("loginForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginPass").value);
    toast("লগইন সফল হয়েছে");
    goPage(0);
  } catch (err) {
    toast(`লগইন ব্যর্থ: ${err.message}`);
  }
};

$("logoutBtn").onclick = async () => {
  await signOut(auth);
  toast("লগআউট সম্পন্ন");
};

document.querySelectorAll("[data-reset-src]").forEach((btn) => {
  btn.onclick = () => {
    $("resetSource").textContent = btn.dataset.resetSrc === "reg" ? "রেজিস্ট্রেশন" : "লগইন";
    $("resetBox").classList.remove("hidden");
  };
});
$("resetCancelBtn").onclick = () => $("resetBox").classList.add("hidden");
$("resetForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await sendPasswordResetEmail(auth, $("resetEmail").value.trim());
    toast("রিসেট ইমেইল পাঠানো হয়েছে");
    $("resetBox").classList.add("hidden");
  } catch (err) {
    toast(`ত্রুটি: ${err.message}`);
  }
};

/* Posts (Real Firebase RTDB) */
$("publishBtn").onclick = async () => {
  if (!requireAuth()) return;
  const text = $("quickPostInput").value.trim();
  if (!text) return toast("পোস্টের লেখা লিখুন");
  await push(ref(db, "posts"), {
    uid: currentUser.uid,
    author: currentUser.displayName || currentUser.email,
    text,
    likes: 0,
    createdAt: serverTimestamp()
  });
  $("quickPostInput").value = "";
  toast("পোস্ট প্রকাশিত হয়েছে");
};

function renderPosts(items) {
  latestPosts = items;
  const box = $("feedList");
  if (!items.length) {
    box.innerHTML = `<div class="card status-line">এখনও কোনো লাইভ পোস্ট নেই।</div>`;
    return;
  }
  box.innerHTML = items.map((p) => `
    <article class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong>${escapeHtml(p.author || "সদস্য")}</strong>
        <button class="sec-btn" type="button" data-read-post="${escapeHtml(p.text)}">🔊 পড়ুন</button>
      </div>
      <p style="margin:8px 0;white-space:pre-wrap;">${escapeHtml(p.text)}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="sec-btn" type="button" data-like="${p.id}">👍 ${p.likes || 0}</button>
        ${currentUser?.uid === p.uid ? `<button class="sec-btn" type="button" data-del-post="${p.id}">🗑️ মুছুন</button>` : ""}
      </div>
    </article>
  `).join("");

  box.querySelectorAll("[data-read-post]").forEach((b) => { b.onclick = () => speak(b.dataset.readPost); });
  box.querySelectorAll("[data-like]").forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.like;
      const cur = Number(b.textContent.replace(/\D+/g, "")) || 0;
      update(ref(db, `posts/${id}`), { likes: cur + 1 });
    };
  });
  box.querySelectorAll("[data-del-post]").forEach((b) => {
    b.onclick = () => remove(ref(db, `posts/${b.dataset.delPost}`));
  });
}

/* Friends, Messages, Reels, Market, Notifications */
$("friendForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!requireAuth()) return;
  const name = $("friendInp").value.trim();
  await push(ref(db, `friends/${currentUser.uid}`), { name, addedAt: serverTimestamp() });
  $("friendInp").value = "";
  toast("বন্ধু যুক্ত হয়েছে");
};

$("msgForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!requireAuth()) return;
  const text = $("msgInp").value.trim();
  await push(ref(db, "messages"), {
    uid: currentUser.uid,
    sender: currentUser.displayName || currentUser.email,
    text,
    createdAt: serverTimestamp()
  });
  $("msgInp").value = "";
};

$("reelForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!requireAuth()) return;
  await push(ref(db, "reels"), {
    title: $("reelTitle").value.trim(),
    url: $("reelUrl").value.trim(),
    uid: currentUser.uid
  });
  e.target.reset();
  toast("Reels যুক্ত হয়েছে");
};

$("marketForm").onsubmit = async (e) => {
  e.preventDefault();
  if (!requireAuth()) return;
  await push(ref(db, "market"), {
    name: $("itemName").value.trim(),
    price: Number($("itemPrice").value),
    note: $("itemNote").value.trim(),
    uid: currentUser.uid
  });
  e.target.reset();
  toast("হাটবাজারে পণ্য যুক্ত হয়েছে");
};

/* Radio & TV */
$("radioPlayBtn").onclick = () => {
  const url = $("radioUrl").value.trim();
  if (!url) return toast("রেডিও স্ট্রিম URL দিন");
  $("radioPlayer").src = url;
  $("radioPlayer").play().catch(() => toast("স্ট্রিম চালু করা যায়নি"));
};
$("radioStopBtn").onclick = () => { $("radioPlayer").pause(); $("radioPlayer").src = ""; };
$("tvPlayBtn").onclick = () => {
  const url = $("tvUrl").value.trim();
  if (!url) return toast("টিভি স্ট্রিম URL দিন");
  $("tvPlayer").src = url;
  $("tvPlayer").play().catch(() => toast("টিভি স্ট্রিম চালু করা যায়নি"));
};

/* Blind & Deaf Accessibility */
$("blindReadBtn").onclick = () => {
  const topPost = latestPosts[0]?.text || document.querySelectorAll(".page-slide")[currentPage]?.innerText || "";
  speak(topPost.slice(0, 400));
};

function startSpeechRecognition(onText) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("এই ব্রাউজারে Speech Recognition নেই");
  const rec = new SR();
  rec.lang = "bn-BD";
  rec.onresult = (ev) => onText(ev.results[0][0].transcript);
  rec.start();
}

$("voiceDictateBtn").onclick = () => startSpeechRecognition((t) => {
  $("quickPostInput").value += ( $("quickPostInput").value ? " " : "" ) + t;
  toast("ভয়েস থেকে লেখা যুক্ত হয়েছে");
});

$("blindCmdBtn").onclick = () => startSpeechRecognition((cmd) => {
  showCaption(`কমান্ড: ${cmd}`);
  if (cmd.includes("হোম")) goPage(0);
  else if (cmd.includes("মেসেজ")) goPage(4);
  else if (cmd.includes("হাটবাজার")) goPage(6);
  else if (cmd.includes("রেডিও")) goPage(5);
  else if (cmd.includes("পড়ো")) $("blindReadBtn").click();
  else toast(`কমান্ড পাওয়া গেছে: ${cmd}`);
});

$("deafCaptionBtn").onclick = () => startSpeechRecognition((txt) => showCaption(`লাইভ ক্যাপশন: ${txt}`));
$("hapticTestBtn").onclick = () => { vibrate([60, 40, 120]); toast("হ্যাপটিক ভাইব্রেশন সক্রিয়", false); };

/* Firebase Config Reconnect */
["fbApiKey", "fbAuthDomain", "fbDatabaseURL", "fbProjectId", "fbStorageBucket", "fbAppId"].forEach((id) => {
  const key = id.replace("fb", "").replace(/^./, (c) => c.toLowerCase());
  if ($(id)) $(id).value = cfg[key] || "";
});

$("fbConnectBtn").onclick = () => {
  const next = {
    ...cfg,
    apiKey: $("fbApiKey").value.trim() || cfg.apiKey,
    authDomain: $("fbAuthDomain").value.trim() || cfg.authDomain,
    databaseURL: $("fbDatabaseURL").value.trim() || cfg.databaseURL,
    projectId: $("fbProjectId").value.trim() || cfg.projectId,
    storageBucket: $("fbStorageBucket").value.trim() || cfg.storageBucket,
    appId: $("fbAppId").value.trim() || cfg.appId
  };
  localStorage.setItem(STORAGE_KEY_CFG, JSON.stringify(next));
  toast("Firebase কনফিগ সংরক্ষিত হয়েছে; রিলোড হচ্ছে");
  setTimeout(() => location.reload(), 600);
};

/* Realtime Listeners */
onAuthStateChanged(auth, (user) => {
  currentUser = user;
  document.body.dataset.fbConnected = "true";
  $("fbStatusTxt").textContent = user ? "অনলাইন" : "Firebase যুক্ত";
  $("authStateTxt").textContent = user ? `লগইন: ${user.email}` : "লগইন করা হয়নি";
  const label = (user?.displayName || user?.email || "A").slice(0, 1).toUpperCase();
  $("homeAvatar").textContent = label;
  $("profileAvatar").textContent = label;
  $("composerName").textContent = user?.displayName || "AYNA সদস্য";
  $("profileName").textContent = user?.displayName || "AYNA সদস্য";
  $("profileEmail").textContent = user?.email || "লগইন করা হয়নি";

  if (user) {
    onValue(ref(db, `friends/${user.uid}`), (snap) => {
      const val = snap.val() || {};
      $("friendsBox").innerHTML = Object.values(val).map((f) => `<div class="card">👤 ${escapeHtml(f.name)}</div>`).join("") || `<div class="card status-line">কোনো বন্ধু নেই</div>`;
    });
  }
});

onValue(ref(db, "posts"), (snap) => {
  const val = snap.val() || {};
  const list = Object.entries(val).map(([id, v]) => ({ id, ...v })).reverse();
  renderPosts(list);
});

onValue(ref(db, "messages"), (snap) => {
  const val = snap.val() || {};
  $("msgBox").innerHTML = Object.values(val).slice(-30).map((m) =>
    `<div style="padding:6px 0;border-bottom:1px solid var(--border);"><strong>${escapeHtml(m.sender)}:</strong> ${escapeHtml(m.text)}</div>`
  ).join("") || "কোনো বার্তা নেই।";
});

onValue(ref(db, "reels"), (snap) => {
  const val = snap.val() || {};
  $("reelsList").innerHTML = Object.values(val).reverse().map((r) =>
    `<div class="card"><strong>${escapeHtml(r.title)}</strong><video src="${escapeHtml(r.url)}" controls playsinline style="width:100%;margin-top:6px;border-radius:10px;"></video></div>`
  ).join("");
});

onValue(ref(db, "market"), (snap) => {
  const val = snap.val() || {};
  $("marketList").innerHTML = Object.values(val).reverse().map((it) =>
    `<div class="card"><strong>${escapeHtml(it.name)}</strong> — ৳${Number(it.price || 0)}<div class="status-line">${escapeHtml(it.note || "")}</div></div>`
  ).join("");
});

onValue(ref(db, "notifications"), (snap) => {
  const val = snap.val() || {};
  $("notifBox").innerHTML = Object.values(val).reverse().map((n) =>
    `<div class="card">🔔 ${escapeHtml(n.text || "")}</div>`
  ).join("") || `<div class="card status-line">নতুন নোটিস নেই</div>`;
});