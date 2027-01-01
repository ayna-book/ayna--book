```javascript
/* =========================================================
   AYNA BOOK — PRODUCTION FIREBASE + AI CORE
   File: app.js | Project: ayna-book (asia-southeast1)
   Fixes: storage/unknown compressed image fallback in RTDB,
          all 48 blueprint categories directory, AI buttons
   ========================================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAnalytics, isSupported as isAnalyticsSupported } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-analytics.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  onAuthStateChanged, updateProfile, sendPasswordResetEmail,
  reauthenticateWithCredential, EmailAuthProvider, updatePassword,
  verifyBeforeUpdateEmail, deleteUser
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getDatabase, ref, set, get, update, push, remove, onValue,
  query, orderByChild, limitToLast, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  getStorage, ref as storageRef, uploadBytesResumable, getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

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
isAnalyticsSupported().then(ok => { if (ok) getAnalytics(app); }).catch(() => {});
const auth = getAuth(app);
const database = getDatabase(app);
const storage = getStorage(app);

const $ = id => document.getElementById(id);
const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
const val = id => $(id)?.value?.trim() || "";
const setText = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => {
  const s = String(u || "").trim();
  if (s.startsWith("data:image/")) return s;
  try { const p = new URL(s); return (p.protocol === "https:" || p.protocol === "http:") ? p.href : ""; }
  catch { return ""; }
};

function toast(msg, ms = 3200) {
  const el = $("toast"); if (!el) return;
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), ms);
}

function bnError(err) {
  const map = {
    "auth/email-already-in-use": "এই ইমেইলটি আগে থেকেই নিবন্ধিত।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড ভুল।",
    "auth/weak-password": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    "auth/requires-recent-login": "নিরাপত্তার জন্য আবার লগইন করুন।",
    "PERMISSION_DENIED": "অনুমতি নেই। Firebase Database Rules পরীক্ষা করুন।"
  };
  return map[err?.code] || err?.message || "সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

const formatTime = ts => {
  if (!ts || typeof ts !== "number") return "সময় নেই";
  try { return new Date(ts).toLocaleString("bn-BD", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch { return new Date(ts).toISOString(); }
};
const formatMoney = n => Number.isFinite(Number(n)) ? `৳${Number(n).toLocaleString("bn-BD", { maximumFractionDigits: 2 })}` : "তথ্য পাওয়া যায়নি";

/* -------------------- REAL GEMINI AI + SMART LOCAL ASSISTANT -------------------- */

function getSavedAiKey() {
  try { return localStorage.getItem("aynabook_gemini_key") || ""; } catch { return ""; }
}
function getSavedAiModel() {
  try { return localStorage.getItem("aynabook_gemini_model") || "gemini-2.0-flash"; } catch { return "gemini-2.0-flash"; }
}
function updateAiBadge(statusText, cls) {
  const b = $("geminiConnBadge");
  if (!b) return;
  b.textContent = statusText;
  b.className = `status-pill ${cls}`;
}

async function askAI(promptText, targetElId) {
  const out = targetElId ? $(targetElId) : null;
  const apiKey = getSavedAiKey();
  const model = getSavedAiModel();

  if (out) { out.hidden = false; out.textContent = "AI বিশ্লেষণ করছে…"; }
  if (apiKey) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: `বাংলায় সংক্ষিপ্ত ও নির্ভুল উত্তর দাও: ${promptText}` }] }] })
      });
      const json = await res.json();
      if (json?.error?.message) {
        const errMsg = `Gemini API ত্রুটি: ${json.error.message}`;
        updateAiBadge("ত্রুটি", "st-api");
        if (out) out.textContent = errMsg; else toast(errMsg, 4500);
        return errMsg;
      }
      const reply = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (reply) {
        updateAiBadge("লাইভ সংযুক্ত", "st-live");
        if (out) out.textContent = reply;
        else toast(reply.slice(0, 140), 5000);
        return reply;
      }
    } catch {
      const netMsg = "ইন্টারনেট সংযোগ বা API Key যাচাই করুন।";
      if (out) out.textContent = netMsg; else toast(netMsg, 4000);
      return netMsg;
    }
  }
  const msg = "লাইভ AI উত্তরের জন্য Profile → Gemini Live AI থেকে আপনার Google AI Studio API Key সংরক্ষণ করুন।";
  if (out) out.textContent = msg;
  else toast(msg, 4500);
  return msg;
}

on("saveAiKeyBtn", "click", () => {
  const key = val("geminiApiKeyInput");
  const model = $("geminiModelSelect")?.value || "gemini-2.0-flash";
  try {
    localStorage.setItem("aynabook_gemini_model", model);
    if (key) {
      localStorage.setItem("aynabook_gemini_key", key);
      updateAiBadge("কী সংরক্ষিত", "st-future");
      toast("Gemini AI API Key ও মডেল সংরক্ষিত হয়েছে।");
    } else {
      localStorage.removeItem("aynabook_gemini_key");
      updateAiBadge("সংযুক্ত নয়", "st-api");
      toast("API Key মুছে ফেলা হয়েছে।");
    }
  } catch {}
});

on("testAiKeyBtn", "click", () => {
  if (!getSavedAiKey() && val("geminiApiKeyInput")) {
    try { localStorage.setItem("aynabook_gemini_key", val("geminiApiKeyInput")); } catch {}
  }
  askAI("এক বাক্যে বলো: AYNA BOOK Gemini Live AI সংযোগ সফল হয়েছে।", "geminiTestOutput");
});

on("clearAiKeyBtn", "click", () => {
  try { localStorage.removeItem("aynabook_gemini_key"); } catch {}
  if ($("geminiApiKeyInput")) $("geminiApiKeyInput").value = "";
  if ($("geminiTestOutput")) { $("geminiTestOutput").hidden = true; $("geminiTestOutput").textContent = ""; }
  updateAiBadge("সংযুক্ত নয়", "st-api");
  toast("API Key মুছে ফেলা হয়েছে।");
});

try {
  const k = getSavedAiKey();
  const m = getSavedAiModel();
  if ($("geminiModelSelect")) $("geminiModelSelect").value = m;
  if (k && $("geminiApiKeyInput")) {
    $("geminiApiKeyInput").value = k;
    updateAiBadge("কী সংরক্ষিত", "st-future");
  }
} catch {}

on("quickAiBtn", "click", () => { const q = val("quickAiPrompt"); if (q) askAI(q, "quickAiOutput"); });
on("aiImprovePostBtn", "click", async () => {
  const t = val("postText");
  if (!t) return toast("আগে পোস্টের খসড়া লিখুন।");
  const reply = await askAI(`এই পোস্টটি আরও সুন্দর, স্পষ্ট ও সাবলীল বাংলায় লিখে দাও:\n${t}`);
  if (reply && !reply.includes("API Key")) $("postText").value = reply;
});
on("aiChatHelperBtn", "click", async () => {
  const t = val("chatInput") || "একটি ভদ্র বাংলা শুভেচ্ছা বার্তা লেখো";
  const reply = await askAI(t);
  if (reply && !reply.includes("API Key")) $("chatInput").value = reply;
});
on("aiMarketAnalyzeBtn", "click", () => {
  const summary = state.market.slice(0, 15).map(m => `${m.name}: ${m.retailPrice}৳/${m.unit}`).join(", ") || "কোনো পণ্য নেই";
  askAI(`এই বাজার দরের একটি সংক্ষিপ্ত বাংলা বিশ্লেষণ দাও: ${summary}`, "aiMarketOutput");
});
on("aiDiscoverBtn", "click", () => {
  const q = val("globalSearchInput");
  if (q) askAI(`"${q}" সম্পর্কে সংক্ষিপ্ত ও নির্ভরযোগ্য বাংলা তথ্য দাও।`, "quickAiOutput"), showPage("home");
});

/* -------------------- COMPLETE 48-CATEGORY BLUEPRINT DIRECTORY -------------------- */

const BLUEPRINT = [
  [1, "Global Social Network Technology", "live"], [2, "Radio and Audio Technology (Serial + M3U)", "live"],
  [3, "Television and Video Technology (HLS Live)", "live"], [4, "Advanced Messenger & Global Chat", "live"],
  [5, "Artificial Intelligence & Gemini Integration", "live"], [6, "Satellite, Space & Global Connectivity", "api"],
  [7, "Internet & Future Network Technology (5G/6G)", "future"], [8, "Future Computing (Quantum/Photonic)", "future"],
  [9, "Digital Identity & Cyber Security (Firebase Auth)", "live"], [10, "News and Global Information", "api"],
  [11, "Weather, Climate & Open-Meteo Live", "live"], [12, "GPS, Navigation & Digital Compass", "live"],
  [13, "Radar & Scientific Monitoring", "api"], [14, "Education & Knowledge Directory", "live"],
  [15, "Health & Wellness Information", "api"], [16, "Marketplace & Digital Economy (CSV Bulk)", "live"],
  [17, "Robotics, Automation & IoT", "future"], [18, "AR, VR, MR & Spatial Internet", "future"],
  [19, "Agriculture, Food & Water Technology", "api"], [20, "Transport & Mobility", "api"],
  [21, "Science, Biotechnology & Materials", "future"], [22, "Emergency & Humanitarian Technology", "api"],
  [23, "Digital Government & Smart Public Services", "api"], [24, "Future Human-Computer Interaction", "future"],
  [25, "Future Media & Entertainment", "future"], [26, "Future Energy & Smart Infrastructure", "future"],
  [27, "Space, Moon & Planetary Future", "future"], [28, "Advanced Digital World & Future Internet", "future"],
  [29, "Future Technology 2050–2077+", "future"], [30, "Integration & Development Rules", "live"],
  [31, "Global GPS & Satellite Navigation", "live"], [32, "Civilian Weather Radar & Earth Monitoring", "live"],
  [33, "Civilian Aircraft Tracking (OpenSky API)", "live"], [34, "Air Traffic & Flight Journey Visualization", "api"],
  [35, "Military Radar Information (Public/Educational)", "live"], [36, "Road Traffic, Jam & Smart Road Tech", "api"],
  [37, "Radio Frequency, Signal Safety & Anti-Jamming", "live"], [38, "Global Price & Product Database", "live"],
  [39, "Grocery & Daily Essentials Price Database", "live"], [40, "Medicine & Pharmaceutical Price Directory", "api"],
  [41, "Worldwide Products & Price Categories", "live"], [42, "World Market, Commodity & Financial Info", "api"],
  [43, "Price Update & Verification Engine", "live"], [44, "Advanced Smart Dashboard (8-Page)", "live"],
  [45, "Future Technology 2077–2127", "future"], [46, "Eight-Page Master Navigation Design", "live"],
  [47, "Lifetime Data Update Architecture", "live"], [48, "Data Reliability & Safety Rules", "live"]
];

function renderBlueprint() {
  const box = $("blueprintList"); if (!box) return;
  const term = val("bpSearch").toLowerCase();
  const f = $("bpFilter")?.value || "all";
  const rows = BLUEPRINT.filter(([num, title, st]) =>
    (f === "all" || st === f) && (!term || `${num} ${title}`.toLowerCase().includes(term))
  );
  const lbl = { live: ["st-live", "সচল (Live)"], api: ["st-api", "API প্রয়োজন"], future: ["st-future", "ভবিষ্যৎ 2027–2127"] };
  box.innerHTML = rows.map(([num, title, st]) => `
    <div class="item-row">
      <div><span class="serial-badge">#${String(num).padStart(2, "0")}</span><strong>${safe(title)}</strong></div>
      <span class="status-pill ${lbl[st][0]}">${lbl[st][1]}</span>
    </div>
  `).join("") || '<p class="muted">কোনো বিভাগ পাওয়া যায়নি।</p>';
}
on("bpSearch", "input", renderBlueprint);
on("bpFilter", "change", renderBlueprint);

/* -------------------- STATE & NAVIGATION -------------------- */

const PAGES = ["home", "discover", "media", "messenger", "marketplace", "smartworld", "knowledge", "profile"];
const state = { user: null, page: "home", posts: [], channels: [], market: [], marketPage: 1, coords: null, hls: null, stops: {} };
const stopListener = k => { if (typeof state.stops[k] === "function") { state.stops[k](); state.stops[k] = null; } };
const stopAllListeners = () => Object.keys(state.stops).forEach(stopListener);
const setOnline = ok => { $("connDot")?.classList.toggle("online", !!ok); setText("connLabel", ok ? "অনলাইন" : "অফলাইন"); };

function showPage(page) {
  if (!PAGES.includes(page) || !state.user) return;
  state.page = page;
  document.querySelectorAll(".page[data-page]").forEach(el => el.hidden = el.dataset.page !== page);
  document.querySelectorAll("[data-go]").forEach(el => el.classList.toggle("active", el.dataset.go === page));
  if (page === "media") subscribeChannels();
  if (page === "messenger") subscribeChat();
  if (page === "marketplace") subscribeMarket();
  if (page === "knowledge") renderBlueprint();
  if (page === "profile") loadProfile();
  $("sideMenu")?.classList.remove("open");
  if ($("menuScrim")) $("menuScrim").hidden = true;
}

/* -------------------- AUTH -------------------- */

try { const e = localStorage.getItem("aynabook_remember_email"); if (e && $("loginEmail")) { $("loginEmail").value = e; $("rememberEmail").checked = true; } } catch {}
on("tabLoginBtn", "click", () => { $("loginForm").hidden = false; $("registerForm").hidden = true; });
on("tabRegisterBtn", "click", () => { $("loginForm").hidden = true; $("registerForm").hidden = false; });

on("loginForm", "submit", async e => {
  e.preventDefault();
  try {
    const email = val("loginEmail");
    await signInWithEmailAndPassword(auth, email, $("loginPassword").value);
    try { $("rememberEmail")?.checked ? localStorage.setItem("aynabook_remember_email", email) : localStorage.removeItem("aynabook_remember_email"); } catch {}
    toast("লগইন সফল হয়েছে।");
  } catch (err) { setText("loginMsg", bnError(err)); }
});

on("registerForm", "submit", async e => {
  e.preventDefault();
  if ($("regPassword").value !== $("regConfirm").value) return setText("regMsg", "দুটি পাসওয়ার্ড এক নয়।");
  try {
    const cred = await createUserWithEmailAndPassword(auth, val("regEmail"), $("regPassword").value);
    await updateProfile(cred.user, { displayName: val("regName") });
    await set(ref(database, `users/${cred.user.uid}`), { uid: cred.user.uid, name: val("regName"), email: val("regEmail"), privacy: "public", createdAt: serverTimestamp() });
    toast("রেজিস্ট্রেশন সফল হয়েছে।");
  } catch (err) { setText("regMsg", bnError(err)); }
});

on("resetPwBtn", "click", async () => {
  const email = val("loginEmail"); if (!email) return toast("ইমেইল লিখুন।");
  try { await sendPasswordResetEmail(auth, email); toast("রিসেট ইমেইল পাঠানো হয়েছে।"); } catch (err) { toast(bnError(err)); }
});

async function handleLogout() { stopStream(); stopAllListeners(); await signOut(auth); toast("লগআউট হয়েছে।"); }
on("logoutBtn", "click", handleLogout);
on("sideLogoutBtn", "click", handleLogout);

/* -------------------- IMAGE COMPRESSION FALLBACK (FIXES storage/unknown) -------------------- */

function compressImageToDataUrl(file, maxW = 900, quality = 0.68) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function uploadMediaSmart(file) {
  const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "";
  if (!kind) { toast("শুধু ছবি, অডিও বা ভিডিও দিন।"); return null; }

  const prog = $("uploadProgress");
  if (prog) { prog.hidden = false; prog.value = 10; }

  // 1) Try Firebase Storage first
  try {
    const path = `media/${state.user.uid}/${Date.now()}_${file.name.replace(/[^a-z0-9._-]/gi, "_")}`;
    const task = uploadBytesResumable(storageRef(storage, path), file, { contentType: file.type });
    return await new Promise((resolve, reject) => {
      task.on("state_changed", s => { if (prog && s.totalBytes) prog.value = Math.round((100 * s.bytesTransferred) / s.totalBytes); }, reject, async () => {
        resolve({ url: await getDownloadURL(task.snapshot.ref), type: kind, path });
      });
    });
  } catch (err) {
    // 2) Instant fallback for images when Storage isn't enabled (fixes storage/unknown!)
    if (kind === "image") {
      try {
        const dataUrl = await compressImageToDataUrl(file);
        toast("ছবি কম্প্রেস করে সরাসরি Firebase Database-এ আপলোড হচ্ছে…");
        return { url: dataUrl, type: "image", path: "" };
      } catch {}
    }
    toast("Firebase Storage চালু নেই। ছবি ছাড়া অন্য মিডিয়ার জন্য Firebase Console → Storage চালু করুন।");
    if (prog) prog.hidden = true;
    return null;
  }
}

/* -------------------- FEED -------------------- */

function subscribeFeed() {
  stopListener("feed");
  state.stops.feed = onValue(query(ref(database, "posts"), orderByChild("createdAt"), limitToLast(100)), snap => {
    const list = [];
    snap.forEach(c => list.push({ id: c.key, ...c.val() }));
    list.reverse();
    state.posts = list;
    renderFeed();
  }, err => toast(bnError(err)));
}

function renderFeed() {
  const box = $("postFeed"); if (!box) return;
  box.innerHTML = state.posts.length ? state.posts.map(p => {
    const likes = p.likes || {};
    const liked = !!likes[state.user?.uid];
    const comments = Object.values(p.comments || {});
    const url = safeUrl(p.mediaURL);
    const media = url ? (p.mediaType === "image" ? `<img src="${safe(url)}" alt="ছবি" loading="lazy">` : p.mediaType === "video" ? `<video controls playsinline src="${safe(url)}"></video>` : `<audio controls src="${safe(url)}"></audio>`) : "";
    return `
      <article class="post-card">
        <div class="post-head">
          <div><strong>${safe(p.author || "ব্যবহারকারী")}</strong> <small class="muted">· ${safe(formatTime(p.createdAt || p.updatedAt))}</small></div>
          ${p.uid === state.user?.uid ? `<button class="btn-danger btn-sm" data-del-post="${safe(p.id)}">মুছুন</button>` : ""}
        </div>
        ${p.text ? `<div class="post-text">${safe(p.text)}</div>` : ""}
        ${media}
        <div class="row">
          <button class="btn-outline btn-sm" data-like-post="${safe(p.id)}">${liked ? "পছন্দ" : "লাইক"} (${Object.keys(likes).length})</button>
          <button class="btn-outline btn-sm" data-comment-post="${safe(p.id)}">মন্তব্য (${comments.length})</button>
        </div>
        ${comments.map(c => `<div class="comment-item"><strong>${safe(c.author)}:</strong> ${safe(c.text)}</div>`).join("")}
      </article>
    `;
  }).join("") : '<div class="card-white muted">এখনো কোনো পোস্ট নেই।</div>';
}

on("pickMediaBtn", "click", () => $("postMediaInput")?.click());
on("postMediaInput", "change", e => setText("selectedMediaLabel", e.target.files?.[0] ? `নির্বাচিত: ${e.target.files[0].name}` : ""));
on("postForm", "submit", async e => {
  e.preventDefault();
  const text = val("postText"), file = $("postMediaInput")?.files?.[0];
  if (!text && !file) return toast("লেখা বা ছবি দিন।");
  const media = file ? await uploadMediaSmart(file) : null;
  if (file && !media) return;
  try {
    await push(ref(database, "posts"), {
      uid: state.user.uid, author: state.user.displayName || state.user.email, text,
      mediaURL: media?.url || "", mediaType: media?.type || "", mediaPath: media?.path || "",
      createdAt: serverTimestamp()
    });
    $("postText").value = ""; $("postMediaInput").value = ""; setText("selectedMediaLabel", "");
    if ($("uploadProgress")) $("uploadProgress").hidden = true;
    toast("পোস্ট প্রকাশ হয়েছে।");
  } catch (err) { toast(bnError(err)); }
});

/* -------------------- DISCOVER -------------------- */

on("globalSearchBtn", "click", () => {
  const term = val("globalSearchInput").toLowerCase();
  const box = $("discoverResults"); if (!box || !term) return;
  const mp = state.posts.filter(p => `${p.author} ${p.text}`.toLowerCase().includes(term));
  const mm = state.market.filter(m => `${m.sku} ${m.name} ${m.category}`.toLowerCase().includes(term));
  const mb = BLUEPRINT.filter(([, t]) => t.toLowerCase().includes(term));
  box.innerHTML = (mp.map(p => `<div class="item-row"><strong>${safe(p.author)}:</strong> ${safe(p.text || "")}</div>`).join("") +
    mm.map(m => `<div class="item-row"><span class="serial-badge">${safe(m.sku)}</span><strong>${safe(m.name)}</strong> ${safe(formatMoney(m.retailPrice))}</div>`).join("") +
    mb.map(([n, t]) => `<div class="item-row"><span class="serial-badge">#${n}</span>${safe(t)}</div>`).join("")) || '<p class="muted">তথ্য পাওয়া যায়নি।</p>';
});

/* -------------------- MEDIA (HLS + SERIAL + M3U) -------------------- */

function stopStream() {
  if (state.hls) { state.hls.destroy(); state.hls = null; }
  ["tvPlayer", "radioPlayer"].forEach(id => { const el = $(id); if (el) { el.pause(); el.removeAttribute("src"); el.hidden = true; } });
  setText("nowPlayingLabel", "একটি চ্যানেল চালু করুন");
}
on("stopMediaBtn", "click", stopStream);

function subscribeChannels() {
  stopListener("channels");
  state.stops.channels = onValue(ref(database, "channels"), snap => {
    const list = []; snap.forEach(c => list.push({ id: c.key, ...c.val() }));
    list.sort((a, b) => Number(a.serial) - Number(b.serial));
    state.channels = list;
    const box = $("channelList"); if (!box) return;
    box.innerHTML = list.length ? list.map(ch => `
      <div class="item-row">
        <div><span class="serial-badge">CH-${String(ch.serial).padStart(3, "0")}</span><strong>${safe(ch.name)}</strong> <small class="muted">(${ch.type === "tv" ? "টিভি" : "রেডিও"})</small></div>
        <div class="row" style="margin-top:0;"><button class="btn btn-sm" data-play-ch="${safe(ch.serial)}">চালান</button>${ch.uid === state.user?.uid ? `<button class="btn-danger btn-sm" data-del-ch="${safe(ch.id)}">মুছুন</button>` : ""}</div>
      </div>`).join("") : '<p class="muted">কোনো চ্যানেল নেই।</p>';
  });
}

function playBySerial(serial) {
  const ch = state.channels.find(c => Number(c.serial) === Number(serial));
  if (!ch) return toast(`সিরিয়াল ${serial} পাওয়া যায়নি।`);
  const url = safeUrl(ch.url); if (!url) return toast("সঠিক URL নেই।");
  stopStream(); setText("nowPlayingLabel", `CH-${String(ch.serial).padStart(3, "0")} ${ch.name}`);
  if (ch.type === "tv") {
    const v = $("tvPlayer"); v.hidden = false;
    if (url.includes(".m3u8") && window.Hls && Hls.isSupported()) {
      state.hls = new Hls(); state.hls.loadSource(url); state.hls.attachMedia(v);
      state.hls.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}));
    } else { v.src = url; v.play().catch(() => {}); }
  } else { const a = $("radioPlayer"); a.hidden = false; a.src = url; a.play().catch(() => {}); }
}

on("jumpSerialBtn", "click", () => { const s = Number(val("jumpSerialInput")); if (s) playBySerial(s); });
on("channelForm", "submit", async e => {
  e.preventDefault();
  const next = state.channels.length ? Math.max(...state.channels.map(c => Number(c.serial) || 0)) + 1 : 1;
  await push(ref(database, "channels"), { uid: state.user.uid, serial: Number(val("chSerial")) || next, name: val("chName"), type: $("chType").value, url: safeUrl(val("chUrl")), createdAt: serverTimestamp() });
  e.target.reset(); toast("চ্যানেল সংরক্ষিত হয়েছে।");
});
on("importM3uBtn", "click", () => $("m3uInput")?.click());
on("m3uInput", "change", async e => {
  const f = e.target.files?.[0]; if (!f) return;
  let serial = state.channels.length ? Math.max(...state.channels.map(c => Number(c.serial) || 0)) + 1 : 1, name = "", count = 0;
  for (const line of (await f.text()).split(/\r?\n/).map(l => l.trim())) {
    if (line.startsWith("#EXTINF")) name = line.split(",").pop().trim();
    else if (safeUrl(line)) { await push(ref(database, "channels"), { uid: state.user.uid, serial: serial++, name: name || `চ্যানেল ${serial}`, type: /\.(mp3|aac|ogg)(\?|$)/i.test(line) ? "radio" : "tv", url: line, createdAt: serverTimestamp() }); name = ""; count++; }
  }
  toast(`${count} টি চ্যানেল যুক্ত হয়েছে।`);
});

/* -------------------- MESSENGER & MARKETPLACE -------------------- */

function subscribeChat() {
  stopListener("chat");
  state.stops.chat = onValue(query(ref(database, "chats/global/messages"), orderByChild("createdAt"), limitToLast(100)), snap => {
    const box = $("chatMessages"); if (!box) return;
    const msgs = []; snap.forEach(c => msgs.push(c.val() || {}));
    box.innerHTML = msgs.map(m => `<div class="msg${m.uid === state.user?.uid ? " own" : ""}"><strong>${safe(m.author)}</strong><div>${safe(m.text)}</div><small style="opacity:0.7;">${safe(formatTime(m.createdAt))}</small></div>`).join("") || '<p class="muted">কোনো বার্তা নেই।</p>';
    box.scrollTop = box.scrollHeight;
  });
}
on("chatForm", "submit", async e => {
  e.preventDefault(); const t = val("chatInput"); if (!t) return;
  await push(ref(database, "chats/global/messages"), { uid: state.user.uid, author: state.user.displayName || state.user.email, text: t, createdAt: serverTimestamp() });
  $("chatInput").value = "";
});

const MARKET_PER = 20;
function subscribeMarket() {
  stopListener("market");
  state.stops.market = onValue(query(ref(database, "marketplace"), orderByChild("updatedAt"), limitToLast(500)), snap => {
    const list = []; snap.forEach(c => list.push({ id: c.key, ...c.val() }));
    list.reverse(); state.market = list; renderMarket();
  });
}
function renderMarket() {
  const tbody = $("marketBody"); if (!tbody) return;
  const term = val("mkSearch").toLowerCase(), cat = $("mkFilter")?.value || "all";
  const filtered = state.market.filter(m => (cat === "all" || m.category === cat) && (!term || `${m.sku} ${m.name} ${m.source}`.toLowerCase().includes(term)));
  const totalPages = Math.max(1, Math.ceil(filtered.length / MARKET_PER));
  state.marketPage = Math.min(state.marketPage, totalPages);
  const slice = filtered.slice((state.marketPage - 1) * MARKET_PER, state.marketPage * MARKET_PER);
  tbody.innerHTML = slice.length ? slice.map(m => `<tr><td><span class="serial-badge">${safe(m.sku)}</span></td><td><strong>${safe(m.name)}</strong><div class="muted">${safe(m.category)}</div></td><td>${safe(formatMoney(m.retailPrice))}<br><small class="muted">${m.wholesalePrice ? "পাইকারি: " + safe(formatMoney(m.wholesalePrice)) : "—"} · ${safe(m.unit)}</small></td><td>${safe(m.source)}<div class="muted">${safe(formatTime(m.updatedAt))}</div></td><td>${m.uid === state.user?.uid ? `<button class="btn-danger btn-sm" data-del-mk="${safe(m.id)}">×</button>` : ""}</td></tr>`).join("") : '<tr><td colspan="5" class="muted">তথ্য পাওয়া যায়নি।</td></tr>';
  const pager = $("mkPager"); if (pager) {
    pager.innerHTML = totalPages > 1 ? `<button class="btn-outline btn-sm" id="mkPrev">আগের</button><span>${state.marketPage}/${totalPages}</span><button class="btn-outline btn-sm" id="mkNext">পরের</button>` : "";
    on("mkPrev", "click", () => { if (state.marketPage > 1) { state.marketPage--; renderMarket(); } });
    on("mkNext", "click", () => { if (state.marketPage < totalPages) { state.marketPage++; renderMarket(); } });
  }
}
on("mkSearch", "input", () => { state.marketPage = 1; renderMarket(); });
on("mkFilter", "change", () => { state.marketPage = 1; renderMarket(); });
on("marketForm", "submit", async e => {
  e.preventDefault();
  await push(ref(database, "marketplace"), { uid: state.user.uid, sku: val("mkSku") || `PRD-${String(Date.now()).slice(-6)}`, name: val("mkName"), category: $("mkCategory").value, retailPrice: Number(val("mkRetail")), wholesalePrice: val("mkWholesale") ? Number(val("mkWholesale")) : null, unit: val("mkUnit") || "পিস", market: val("mkMarket"), source: val("mkSource"), updatedAt: serverTimestamp() });
  e.target.reset(); toast("পণ্য সংরক্ষিত হয়েছে।");
});
on("importCsvBtn", "click", () => $("csvInput")?.click());
on("csvInput", "change", async e => {
  const f = e.target.files?.[0]; if (!f) return;
  let count = 0;
  for (const line of (await f.text()).split(/\r?\n/).filter(Boolean)) {
    const [sku, name, retail, wholesale, unit, category, market, source] = line.split(",").map(s => s.trim().replace(/^"|"$/g, ""));
    if (!name || isNaN(Number(retail))) continue;
    await push(ref(database, "marketplace"), { uid: state.user.uid, sku: sku || `PRD-${count + 1}`, name, retailPrice: Number(retail), wholesalePrice: wholesale ? Number(wholesale) : null, unit: unit || "পিস", category: category || "অন্যান্য", market: market || "", source: source || "CSV", updatedAt: serverTimestamp() });
    count++;
  }
  toast(`${count} টি পণ্য আপলোড হয়েছে।`);
});
on("exportCsvBtn", "click", () => {
  const csv = ["sku,name,retailPrice,wholesalePrice,unit,category,market,source", ...state.market.map(m => `${m.sku},"${m.name}",${m.retailPrice ?? ""},${m.wholesalePrice ?? ""},"${m.unit}","${m.category}","${m.market || ""}","${m.source || ""}"`)].join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "aynabook-marketplace.csv"; a.click();
});

/* -------------------- SMART WORLD -------------------- */

async function fetchWeather(lat, lng) {
  try {
    const cur = (await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`)).json()).current;
    const desc = cur.weather_code === 0 ? "পরিষ্কার" : cur.weather_code <= 3 ? "আংশিক মেঘলা" : "বৃষ্টি/মেঘলা";
    setText("wTemp", `${Math.round(cur.temperature_2m)}°C`); setText("wHum", `${Math.round(cur.relative_humidity_2m)}%`);
    setText("wWind", `${Math.round(cur.wind_speed_10m)} কিমি/ঘ`); setText("wDesc", desc);
    setText("homeWeatherSummary", `${Math.round(cur.temperature_2m)}°C · ${desc}`);
  } catch { setText("homeWeatherSummary", "আবহাওয়া পাওয়া যায়নি"); }
}
on("refreshWeatherBtn", "click", () => fetchWeather(state.coords?.lat || 23.81, state.coords?.lng || 90.41));
on("getGpsBtn", "click", () => {
  if (!navigator.geolocation) return toast("GPS সমর্থিত নয়।");
  navigator.geolocation.getCurrentPosition(pos => {
    const c = pos.coords; state.coords = { lat: c.latitude, lng: c.longitude };
    setText("gpsLat", c.latitude.toFixed(5)); setText("gpsLng", c.longitude.toFixed(5));
    setText("gpsAlt", c.altitude != null ? `${Math.round(c.altitude)} মি.` : "নেই"); setText("gpsAcc", `±${Math.round(c.accuracy)} মি.`);
    setText("gpsStatus", "বাস্তব GPS পাওয়া গেছে।"); fetchWeather(c.latitude, c.longitude);
  }, () => setText("gpsStatus", "GPS অনুমতি মেলেনি।"), { enableHighAccuracy: true });
});
on("enableCompassBtn", "click", async () => {
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") await DeviceOrientationEvent.requestPermission();
    window.addEventListener("deviceorientation", e => {
      const h = e.webkitCompassHeading ?? (e.alpha != null ? 360 - e.alpha : null);
      if (h != null) { const d = ((Math.round(h) % 360) + 360) % 360; $("compassNeedle").style.transform = `rotate(${-d}deg)`; setText("headingText", `${d}°`); }
    });
    toast("কম্পাস চালু হয়েছে।");
  } catch { toast("সেন্সর পাওয়া যায়নি।"); }
});
on("fetchFlightsBtn", "click", async () => {
  const c = state.coords || { lat: 23.81, lng: 90.41 };
  try {
    const states = (await (await fetch(`https://opensky-network.org/api/states/all?lamin=${(c.lat - 2.5).toFixed(2)}&lomin=${(c.lng - 2.5).toFixed(2)}&lamax=${(c.lat + 2.5).toFixed(2)}&lomax=${(c.lng + 2.5).toFixed(2)}`)).json()).states || [];
    setText("flightStatus", `${states.length} টি লাইভ বিমান পাওয়া গেছে।`);
    $("flightBody").innerHTML = states.slice(0, 40).map(s => `<tr><td>${safe((s[1] || "N/A").trim())}</td><td>${safe(s[2] || "—")}</td><td>${s[7] != null ? Math.round(s[7]) : "—"}</td><td>${s[9] != null ? Math.round(s[9] * 3.6) : "—"}</td><td>${s[6]?.toFixed(2) || "—"}, ${s[5]?.toFixed(2) || "—"}</td></tr>`).join("") || '<tr><td colspan="5" class="muted">কোনো বিমান নেই।</td></tr>';
  } catch { setText("flightStatus", "OpenSky API ব্যস্ত।"); }
});

/* -------------------- PROFILE -------------------- */

async function loadProfile() {
  const snap = await get(ref(database, `users/${state.user.uid}`));
  const p = snap.exists() ? snap.val() : {};
  $("pfName").value = p.name || state.user.displayName || ""; $("pfPhotoUrl").value = p.photoURL || "";
  $("pfCountry").value = p.country || ""; $("pfBio").value = p.bio || ""; $("pfPrivacy").value = p.privacy || "public";
}
on("profileForm", "submit", async e => {
  e.preventDefault();
  await update(ref(database, `users/${state.user.uid}`), { name: val("pfName"), photoURL: safeUrl(val("pfPhotoUrl")), country: val("pfCountry"), bio: val("pfBio"), privacy: $("pfPrivacy").value, updatedAt: serverTimestamp() });
  await updateProfile(state.user, { displayName: val("pfName") }); setText("topUserName", val("pfName")); toast("প্রোফাইল সংরক্ষিত হয়েছে।");
});
on("emailChangeForm", "submit", async e => {
  e.preventDefault();
  try { await reauthenticateWithCredential(state.user, EmailAuthProvider.credential(state.user.email, $("emailConfirmPw").value)); await verifyBeforeUpdateEmail(state.user, val("newEmailInput")); toast("যাচাইকরণ লিংক পাঠানো হয়েছে।"); } catch (err) { toast(bnError(err)); }
});
on("pwChangeForm", "submit", async e => {
  e.preventDefault();
  try { await reauthenticateWithCredential(state.user, EmailAuthProvider.credential(state.user.email, $("oldPw").value)); await updatePassword(state.user, $("newPw").value); toast("পাসওয়ার্ড পরিবর্তিত হয়েছে।"); } catch (err) { toast(bnError(err)); }
});
on("downloadMyDataBtn", "click", async () => {
  const snap = await get(ref(database, `users/${state.user.uid}`));
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ profile: snap.val(), posts: state.posts.filter(p => p.uid === state.user.uid) }, null, 2)], { type: "application/json" })); a.download = "aynabook-data.json"; a.click();
});
on("deactivateBtn", "click", async () => { if (confirm("অ্যাকাউন্ট সাময়িক বন্ধ করবেন?")) { await update(ref(database, `users/${state.user.uid}`), { status: "deactivated" }); handleLogout(); } });
on("deleteAccountBtn", "click", async () => {
  const pw = prompt("পাসওয়ার্ড লিখুন:"); if (!pw || !confirm("স্থায়ীভাবে মুছে ফেলবেন?")) return;
  try { await reauthenticateWithCredential(state.user, EmailAuthProvider.credential(state.user.email, pw)); await remove(ref(database, `users/${state.user.uid}`)); await deleteUser(state.user); toast("অ্যাকাউন্ট মুছে ফেলা হয়েছে।"); } catch (err) { toast(bnError(err)); }
});

/* -------------------- EVENTS & LIFECYCLE -------------------- */

on("menuToggle", "click", () => { $("sideMenu")?.classList.add("open"); $("menuScrim").hidden = false; });
on("closeMenu", "click", () => { $("sideMenu")?.classList.remove("open"); $("menuScrim").hidden = true; });
on("menuScrim", "click", () => { $("sideMenu")?.classList.remove("open"); $("menuScrim").hidden = true; });

document.addEventListener("click", async e => {
  const go = e.target.closest("[data-go]"); if (go) { e.preventDefault(); return showPage(go.dataset.go); }
  const pw = e.target.closest("[data-pw-toggle]"); if (pw) { const inp = $(pw.dataset.pwToggle); inp.type = inp.type === "password" ? "text" : "password"; pw.textContent = inp.type === "password" ? "দেখুন" : "লুকান"; return; }
  const like = e.target.closest("[data-like-post]"); if (like) { const r = ref(database, `posts/${like.dataset.likePost}/likes/${state.user.uid}`); (await get(r)).exists() ? await remove(r) : await set(r, true); return; }
  const com = e.target.closest("[data-comment-post]"); if (com) { const t = prompt("মন্তব্য:"); if (t?.trim()) await push(ref(database, `posts/${com.dataset.commentPost}/comments`), { uid: state.user.uid, author: state.user.displayName || state.user.email, text: t.trim(), createdAt: serverTimestamp() }); return; }
  const delP = e.target.closest("[data-del-post]"); if (delP && confirm("মুছবেন?")) { const p = state.posts.find(x => x.id === delP.dataset.delPost); await remove(ref(database, `posts/${delP.dataset.delPost}`)); if (p?.mediaPath) deleteObject(storageRef(storage, p.mediaPath)).catch(() => {}); return; }
  const playC = e.target.closest("[data-play-ch]"); if (playC) return playBySerial(playC.dataset.playCh);
  const delC = e.target.closest("[data-del-ch]"); if (delC && confirm("মুছবেন?")) return remove(ref(database, `channels/${delC.dataset.delCh}`));
  const delM = e.target.closest("[data-del-mk]"); if (delM && confirm("মুছবেন?")) return remove(ref(database, `marketplace/${delM.dataset.delMk}`));
});

onAuthStateChanged(auth, user => {
  state.user = user || null;
  $("authArea").hidden = !!user; $("appShell").hidden = !user; $("bottomNav").hidden = !user;
  if (user) {
    setText("topUserName", user.displayName || user.email);
    stopListener("conn"); state.stops.conn = onValue(ref(database, ".info/connected"), s => setOnline(s.val() === true));
    subscribeFeed(); fetchWeather(23.81, 90.41); showPage("home");
  } else { stopStream(); stopAllListeners(); setOnline(false); }
});
```