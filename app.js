/* =========================================================
   AYNA BOOK — PRODUCTION FIREBASE APP CORE (NO DEMO DATA)
   File: app.js | Project: ayna-book (asia-southeast1)
   ========================================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAnalytics, isSupported as isAnalyticsSupported } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-analytics.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
  verifyBeforeUpdateEmail,
  deleteUser
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getDatabase,
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import {
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

/* --- User's Official Firebase Project Config --- */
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

/* -------------------- UTILITIES -------------------- */

const $ = id => document.getElementById(id);
const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
const val = id => $(id)?.value?.trim() || "";
const setText = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };

const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

const safeUrl = u => {
  try {
    const p = new URL(String(u || "").trim());
    return (p.protocol === "https:" || p.protocol === "http:") ? p.href : "";
  } catch {
    return "";
  }
};

function toast(msg, ms = 3200) {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("show"), ms);
}

function bnError(err) {
  const code = err?.code || "";
  const map = {
    "auth/email-already-in-use": "এই ইমেইলটি আগে থেকেই নিবন্ধিত।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড ভুল।",
    "auth/wrong-password": "পাসওয়ার্ড ভুল হয়েছে।",
    "auth/weak-password": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    "auth/requires-recent-login": "নিরাপত্তার জন্য আবার লগইন করে চেষ্টা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    "PERMISSION_DENIED": "অনুমতি নেই। Firebase Database Rules পরীক্ষা করুন।",
    "storage/unauthorized": "ফাইল আপলোডের অনুমতি নেই। Storage Rules পরীক্ষা করুন।"
  };
  return map[code] || err?.message || "কার্যক্রমটি সম্পন্ন করা যায়নি।";
}

const formatTime = ts => {
  if (!ts || typeof ts !== "number") return "সময় পাওয়া যায়নি";
  try {
    return new Date(ts).toLocaleString("bn-BD", {
      day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
    });
  } catch {
    return new Date(ts).toISOString();
  }
};

const formatMoney = n => {
  const num = Number(n);
  return Number.isFinite(num) ? `৳${num.toLocaleString("bn-BD", { maximumFractionDigits: 2 })}` : "তথ্য পাওয়া যায়নি";
};

function parseCsv(text) {
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line =>
    line.split(",").map(cell => cell.trim().replace(/^"|"$/g, ""))
  );
}

function downloadFile(name, content, type = "text/plain;charset=utf-8") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* -------------------- STATE -------------------- */

const PAGES = ["home", "discover", "media", "messenger", "marketplace", "smartworld", "knowledge", "profile"];
const state = {
  user: null,
  page: "home",
  posts: [],
  channels: [],
  market: [],
  marketPage: 1,
  coords: null,
  hls: null,
  stops: { conn: null, feed: null, chat: null, channels: null, market: null }
};

function stopListener(k) {
  if (typeof state.stops[k] === "function") {
    state.stops[k]();
    state.stops[k] = null;
  }
}
function stopAllListeners() { Object.keys(state.stops).forEach(stopListener); }

function setOnline(isOn) {
  const dot = $("connDot");
  if (dot) dot.classList.toggle("online", !!isOn);
  setText("connLabel", isOn ? "অনলাইন" : "অফলাইন");
}

/* -------------------- NAVIGATION -------------------- */

function showPage(page) {
  if (!PAGES.includes(page) || !state.user) return;
  state.page = page;

  document.querySelectorAll(".page[data-page]").forEach(el => {
    el.hidden = el.dataset.page !== page;
  });
  document.querySelectorAll("[data-go]").forEach(el => {
    el.classList.toggle("active", el.dataset.go === page);
  });

  if (page === "media") subscribeChannels();
  if (page === "messenger") subscribeChat();
  if (page === "marketplace") subscribeMarket();
  if (page === "profile") loadProfile();

  closeMenu();
}

function openMenu() {
  $("sideMenu")?.classList.add("open");
  if ($("menuScrim")) $("menuScrim").hidden = false;
}
function closeMenu() {
  $("sideMenu")?.classList.remove("open");
  if ($("menuScrim")) $("menuScrim").hidden = true;
}

/* -------------------- AUTHENTICATION -------------------- */

try {
  const savedEmail = localStorage.getItem("aynabook_remember_email");
  if (savedEmail && $("loginEmail")) {
    $("loginEmail").value = savedEmail;
    if ($("rememberEmail")) $("rememberEmail").checked = true;
  }
} catch {}

function switchAuthTab(mode) {
  if ($("loginForm")) $("loginForm").hidden = mode !== "login";
  if ($("registerForm")) $("registerForm").hidden = mode !== "register";
  setText("loginMsg", "");
  setText("regMsg", "");
}

on("tabLoginBtn", "click", () => switchAuthTab("login"));
on("tabRegisterBtn", "click", () => switchAuthTab("register"));

on("loginForm", "submit", async e => {
  e.preventDefault();
  const email = val("loginEmail");
  const pw = $("loginPassword")?.value || "";
  try {
    await signInWithEmailAndPassword(auth, email, pw);
    try {
      if ($("rememberEmail")?.checked) localStorage.setItem("aynabook_remember_email", email);
      else localStorage.removeItem("aynabook_remember_email");
    } catch {}
    toast("লগইন সফল হয়েছে।");
  } catch (err) {
    setText("loginMsg", bnError(err));
  }
});

on("registerForm", "submit", async e => {
  e.preventDefault();
  const name = val("regName");
  const email = val("regEmail");
  const pw = $("regPassword")?.value || "";
  const cf = $("regConfirm")?.value || "";
  if (pw !== cf) return setText("regMsg", "দুটি পাসওয়ার্ড এক নয়।");
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pw);
    await updateProfile(cred.user, { displayName: name });
    await set(ref(database, `users/${cred.user.uid}`), {
      uid: cred.user.uid,
      name,
      email,
      country: "",
      bio: "",
      photoURL: "",
      privacy: "public",
      status: "active",
      createdAt: serverTimestamp()
    });
    toast("অ্যাকাউন্ট তৈরি সফল হয়েছে।");
  } catch (err) {
    setText("regMsg", bnError(err));
  }
});

on("resetPwBtn", "click", async () => {
  const email = val("loginEmail");
  if (!email) return toast("ইমেইল লিখুন।");
  try {
    await sendPasswordResetEmail(auth, email);
    toast("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch (err) {
    toast(bnError(err));
  }
});

async function handleLogout() {
  stopStream();
  stopAllListeners();
  await signOut(auth);
  toast("লগআউট হয়েছে।");
}
on("logoutBtn", "click", handleLogout);
on("sideLogoutBtn", "click", handleLogout);

/* -------------------- HOME FEED & STORAGE -------------------- */

function subscribeFeed() {
  stopListener("feed");
  const q = query(ref(database, "posts"), orderByChild("createdAt"), limitToLast(100));
  state.stops.feed = onValue(q, snap => {
    const list = [];
    snap.forEach(c => list.push({ id: c.key, ...c.val() }));
    list.reverse();
    state.posts = list;
    renderFeed();
  }, err => toast(bnError(err)));
}

function renderFeed() {
  const box = $("postFeed");
  if (!box) return;
  if (!state.posts.length) {
    box.innerHTML = '<div class="card-white muted">এখনো কোনো পোস্ট নেই।</div>';
    return;
  }
  box.innerHTML = state.posts.map(p => {
    const likes = p.likes || {};
    const liked = !!likes[state.user?.uid];
    const likeCount = Object.keys(likes).length;
    const comments = Object.values(p.comments || {});
    const own = p.uid === state.user?.uid;
    const url = safeUrl(p.mediaURL);
    let mediaHtml = "";
    if (url) {
      if (p.mediaType === "image") mediaHtml = `<img src="${safe(url)}" alt="পোস্টের ছবি" loading="lazy">`;
      else if (p.mediaType === "video") mediaHtml = `<video controls playsinline src="${safe(url)}"></video>`;
      else if (p.mediaType === "audio") mediaHtml = `<audio controls src="${safe(url)}"></audio>`;
    }
    return `
      <article class="post-card">
        <div class="post-head">
          <div><strong>${safe(p.author || "ব্যবহারকারী")}</strong> <small class="muted">· ${safe(formatTime(p.createdAt))}</small></div>
          ${own ? `<button class="btn-danger btn-sm" data-del-post="${safe(p.id)}">মুছুন</button>` : ""}
        </div>
        ${p.text ? `<div class="post-text">${safe(p.text)}</div>` : ""}
        ${mediaHtml}
        <div class="row">
          <button class="btn-outline btn-sm" data-like-post="${safe(p.id)}">${liked ? "পছন্দ করা হয়েছে" : "লাইক"} (${likeCount})</button>
          <button class="btn-outline btn-sm" data-comment-post="${safe(p.id)}">মন্তব্য (${comments.length})</button>
        </div>
        ${comments.map(c => `<div class="comment-item"><strong>${safe(c.author || "ব্যবহারকারী")}:</strong> ${safe(c.text || "")}</div>`).join("")}
      </article>
    `;
  }).join("");
}

async function uploadMedia(file) {
  const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "";
  if (!kind) { toast("শুধু ছবি, অডিও বা ভিডিও দিন।"); return null; }
  const prog = $("uploadProgress");
  if (prog) { prog.hidden = false; prog.value = 0; }
  try {
    const clean = file.name.replace(/[^a-z0-9._-]/gi, "_");
    const path = `media/${state.user.uid}/${Date.now()}_${clean}`;
    const task = uploadBytesResumable(storageRef(storage, path), file, { contentType: file.type });
    return await new Promise((resolve, reject) => {
      task.on("state_changed", s => {
        if (prog && s.totalBytes) prog.value = Math.round((100 * s.bytesTransferred) / s.totalBytes);
      }, reject, async () => {
        resolve({ url: await getDownloadURL(task.snapshot.ref), type: kind, path });
      });
    });
  } catch (err) {
    toast(bnError(err));
    if (prog) prog.hidden = true;
    return null;
  }
}

on("pickMediaBtn", "click", () => $("postMediaInput")?.click());
on("postForm", "submit", async e => {
  e.preventDefault();
  const text = val("postText");
  const file = $("postMediaInput")?.files?.[0];
  if (!text && !file) return toast("লেখা বা মিডিয়া দিন।");
  let media = null;
  if (file) {
    media = await uploadMedia(file);
    if (!media) return;
  }
  try {
    await push(ref(database, "posts"), {
      uid: state.user.uid,
      author: state.user.displayName || state.user.email,
      text,
      mediaURL: media?.url || "",
      mediaType: media?.type || "",
      mediaPath: media?.path || "",
      createdAt: serverTimestamp()
    });
    if ($("postText")) $("postText").value = "";
    if ($("postMediaInput")) $("postMediaInput").value = "";
    if ($("uploadProgress")) $("uploadProgress").hidden = true;
    toast("পোস্ট প্রকাশ হয়েছে।");
  } catch (err) {
    toast(bnError(err));
  }
});

/* -------------------- DISCOVER -------------------- */

on("globalSearchBtn", "click", () => {
  const term = val("globalSearchInput").toLowerCase();
  const box = $("discoverResults");
  if (!box || !term) return;
  const matchedPosts = state.posts.filter(p => `${p.author || ""} ${p.text || ""}`.toLowerCase().includes(term));
  const matchedMarket = state.market.filter(m => `${m.name || ""} ${m.sku || ""} ${m.category || ""}`.toLowerCase().includes(term));
  let html = "";
  if (matchedPosts.length) html += `<h2>পোস্ট (${matchedPosts.length})</h2>` + matchedPosts.map(p => `<div class="item-row"><span><strong>${safe(p.author)}:</strong> ${safe(p.text || "")}</span></div>`).join("");
  if (matchedMarket.length) html += `<h2>পণ্য (${matchedMarket.length})</h2>` + matchedMarket.map(m => `<div class="item-row"><span><span class="serial-badge">${safe(m.sku)}</span><strong>${safe(m.name)}</strong> — ${safe(formatMoney(m.retailPrice))}</span></div>`).join("");
  box.innerHTML = html || '<p class="muted">তথ্য পাওয়া যায়নি।</p>';
});

/* -------------------- MEDIA (SERIAL + M3U + HLS) -------------------- */

function stopStream() {
  if (state.hls) { state.hls.destroy(); state.hls = null; }
  ["tvPlayer", "radioPlayer"].forEach(id => {
    const el = $(id);
    if (el) { el.pause(); el.removeAttribute("src"); el.hidden = true; }
  });
  setText("nowPlayingLabel", "একটি চ্যানেল চালু করুন");
  setText("mediaStatus", "স্ট্রিম বন্ধ আছে।");
}
on("stopMediaBtn", "click", stopStream);

function subscribeChannels() {
  stopListener("channels");
  state.stops.channels = onValue(ref(database, "channels"), snap => {
    const list = [];
    snap.forEach(c => list.push({ id: c.key, ...c.val() }));
    list.sort((a, b) => Number(a.serial) - Number(b.serial));
    state.channels = list;
    renderChannels();
  }, err => toast(bnError(err)));
}

function renderChannels() {
  const box = $("channelList");
  if (!box) return;
  box.innerHTML = state.channels.length ? state.channels.map(ch => `
    <div class="item-row">
      <div><span class="serial-badge">CH-${String(ch.serial).padStart(3, "0")}</span><strong>${safe(ch.name)}</strong> <small class="muted">(${ch.type === "tv" ? "টিভি" : "রেডিও"})</small></div>
      <div class="row" style="margin-top:0;">
        <button class="btn btn-sm" data-play-ch="${safe(ch.serial)}">চালান</button>
        ${ch.uid === state.user?.uid ? `<button class="btn-danger btn-sm" data-del-ch="${safe(ch.id)}">মুছুন</button>` : ""}
      </div>
    </div>
  `).join("") : '<p class="muted">কোনো চ্যানেল নেই। আসল স্ট্রিম URL বা M3U ফাইল যোগ করুন।</p>';
}

function playBySerial(serial) {
  const ch = state.channels.find(c => Number(c.serial) === Number(serial));
  if (!ch) return toast(`সিরিয়াল ${serial} পাওয়া যায়নি।`);
  const url = safeUrl(ch.url);
  if (!url) return toast("স্ট্রিম URL সঠিক নয়।");
  stopStream();
  setText("nowPlayingLabel", `CH-${String(ch.serial).padStart(3, "0")} ${ch.name}`);
  if (ch.type === "tv") {
    const v = $("tvPlayer");
    v.hidden = false;
    if (url.includes(".m3u8") && window.Hls && Hls.isSupported()) {
      state.hls = new Hls();
      state.hls.loadSource(url);
      state.hls.attachMedia(v);
      state.hls.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}));
    } else {
      v.src = url;
      v.play().catch(() => {});
    }
  } else {
    const a = $("radioPlayer");
    a.hidden = false;
    a.src = url;
    a.play().catch(() => toast("প্লে বোতামে চাপ দিন।"));
  }
  setText("mediaStatus", `চালু হয়েছে: ${ch.name}`);
}

on("jumpSerialBtn", "click", () => { const s = Number(val("jumpSerialInput")); if (s) playBySerial(s); });
on("channelForm", "submit", async e => {
  e.preventDefault();
  const url = safeUrl(val("chUrl"));
  if (!url) return toast("সঠিক https:// URL দিন।");
  const next = state.channels.length ? Math.max(...state.channels.map(c => Number(c.serial) || 0)) + 1 : 1;
  const serial = Number(val("chSerial")) || next;
  try {
    await push(ref(database, "channels"), {
      uid: state.user.uid, serial, name: val("chName"),
      type: $("chType")?.value === "radio" ? "radio" : "tv",
      url, createdAt: serverTimestamp()
    });
    if ($("chSerial")) $("chSerial").value = "";
    if ($("chName")) $("chName").value = "";
    if ($("chUrl")) $("chUrl").value = "";
    toast(`CH-${String(serial).padStart(3, "0")} সংরক্ষিত হয়েছে।`);
  } catch (err) { toast(bnError(err)); }
});

on("importM3uBtn", "click", () => $("m3uInput")?.click());
on("m3uInput", "change", async e => {
  const f = e.target.files?.[0];
  if (!f) return;
  const lines = (await f.text()).split(/\r?\n/).map(l => l.trim());
  let serial = state.channels.length ? Math.max(...state.channels.map(c => Number(c.serial) || 0)) + 1 : 1;
  let lastName = "", count = 0;
  for (const line of lines) {
    if (line.startsWith("#EXTINF")) lastName = line.split(",").pop().trim();
    else if (safeUrl(line)) {
      const isRadio = /\.(mp3|aac|ogg)(\?|$)/i.test(line);
      await push(ref(database, "channels"), {
        uid: state.user.uid, serial: serial++, name: lastName || `চ্যানেল ${serial}`,
        type: isRadio ? "radio" : "tv", url: line, createdAt: serverTimestamp()
      });
      lastName = ""; count++;
    }
  }
  toast(`${count} টি চ্যানেল Firebase-এ যুক্ত হয়েছে।`);
});

/* -------------------- MESSENGER -------------------- */

function subscribeChat() {
  stopListener("chat");
  const q = query(ref(database, "chats/global/messages"), orderByChild("createdAt"), limitToLast(100));
  state.stops.chat = onValue(q, snap => {
    const box = $("chatMessages");
    if (!box) return;
    const msgs = [];
    snap.forEach(c => msgs.push(c.val() || {}));
    box.innerHTML = msgs.length ? msgs.map(m => `
      <div class="msg${m.uid === state.user?.uid ? " own" : ""}">
        <strong>${safe(m.author || "ব্যবহারকারী")}</strong>
        <div>${safe(m.text || "")}</div>
        <small style="opacity:0.75;">${safe(formatTime(m.createdAt))}</small>
      </div>
    `).join("") : '<p class="muted">কোনো বার্তা নেই।</p>';
    box.scrollTop = box.scrollHeight;
  }, err => toast(bnError(err)));
}

on("chatForm", "submit", async e => {
  e.preventDefault();
  const text = val("chatInput");
  if (!text) return;
  try {
    await push(ref(database, "chats/global/messages"), {
      uid: state.user.uid,
      author: state.user.displayName || state.user.email,
      text,
      createdAt: serverTimestamp()
    });
    if ($("chatInput")) $("chatInput").value = "";
  } catch (err) { toast(bnError(err)); }
});

/* -------------------- MARKETPLACE & VERIFIED PRICES -------------------- */

const MARKET_PAGE_SIZE = 20;
function subscribeMarket() {
  stopListener("market");
  const q = query(ref(database, "marketplace"), orderByChild("updatedAt"), limitToLast(500));
  state.stops.market = onValue(q, snap => {
    const list = [];
    snap.forEach(c => list.push({ id: c.key, ...c.val() }));
    list.reverse();
    state.market = list;
    renderMarket();
  }, err => toast(bnError(err)));
}

function renderMarket() {
  const tbody = $("marketBody");
  if (!tbody) return;
  const term = val("mkSearch").toLowerCase();
  const cat = $("mkFilter")?.value || "all";
  const filtered = state.market.filter(m =>
    (cat === "all" || m.category === cat) &&
    (!term || `${m.sku} ${m.name} ${m.source} ${m.market}`.toLowerCase().includes(term))
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / MARKET_PAGE_SIZE));
  state.marketPage = Math.min(state.marketPage, totalPages);
  const slice = filtered.slice((state.marketPage - 1) * MARKET_PAGE_SIZE, state.marketPage * MARKET_PAGE_SIZE);

  tbody.innerHTML = slice.length ? slice.map(m => `
    <tr>
      <td><span class="serial-badge">${safe(m.sku)}</span></td>
      <td><strong>${safe(m.name)}</strong><div class="muted">${safe(m.category)} · ${safe(m.market || "—")}</div></td>
      <td>খুচরা: <strong>${safe(formatMoney(m.retailPrice))}</strong><br>পাইকারি: ${m.wholesalePrice ? safe(formatMoney(m.wholesalePrice)) : "তথ্য পাওয়া যায়নি"}<div class="muted">${safe(m.unit)}</div></td>
      <td>${safe(m.source || "উৎস নেই")}<div class="muted">${safe(formatTime(m.updatedAt))}</div></td>
      <td>${m.uid === state.user?.uid ? `<button class="btn-danger btn-sm" data-del-mk="${safe(m.id)}">×</button>` : ""}</td>
    </tr>
  `).join("") : '<tr><td colspan="5" class="muted">তথ্য পাওয়া যায়নি।</td></tr>';

  const pager = $("mkPager");
  if (pager) {
    pager.innerHTML = totalPages > 1
      ? `<button class="btn-outline btn-sm" id="mkPrev" ${state.marketPage <= 1 ? "disabled" : ""}>আগের</button> <span class="muted">${state.marketPage} / ${totalPages}</span> <button class="btn-outline btn-sm" id="mkNext" ${state.marketPage >= totalPages ? "disabled" : ""}>পরের</button>`
      : "";
    on("mkPrev", "click", () => { state.marketPage--; renderMarket(); });
    on("mkNext", "click", () => { state.marketPage++; renderMarket(); });
  }
}

on("mkSearch", "input", () => { state.marketPage = 1; renderMarket(); });
on("mkFilter", "change", () => { state.marketPage = 1; renderMarket(); });

on("marketForm", "submit", async e => {
  e.preventDefault();
  const sku = val("mkSku") || `PRD-${String(Date.now()).slice(-6)}`;
  const retailPrice = Number(val("mkRetail"));
  const wholesaleRaw = val("mkWholesale");
  try {
    await push(ref(database, "marketplace"), {
      uid: state.user.uid,
      sku,
      name: val("mkName"),
      category: $("mkCategory")?.value || "অন্যান্য",
      retailPrice: Number.isFinite(retailPrice) ? retailPrice : null,
      wholesalePrice: wholesaleRaw ? Number(wholesaleRaw) : null,
      unit: val("mkUnit") || "প্রতি পিস",
      market: val("mkMarket"),
      source: val("mkSource"),
      status: "pending",
      updatedAt: serverTimestamp()
    });
    if ($("mkSku")) $("mkSku").value = "";
    if ($("mkName")) $("mkName").value = "";
    if ($("mkRetail")) $("mkRetail").value = "";
    if ($("mkWholesale")) $("mkWholesale").value = "";
    toast("পণ্য ও মূল্য সংরক্ষিত হয়েছে।");
  } catch (err) { toast(bnError(err)); }
});

on("importCsvBtn", "click", () => $("csvInput")?.click());
on("csvInput", "change", async e => {
  const f = e.target.files?.[0];
  if (!f) return;
  const rows = parseCsv(await f.text());
  let count = 0;
  for (let i = 0; i < rows.length; i++) {
    const [sku, name, retail, wholesale, unit, category, market, source] = rows[i];
    if (i === 0 && /name|product/i.test(name || sku)) continue;
    if (!name || isNaN(Number(retail))) continue;
    await push(ref(database, "marketplace"), {
      uid: state.user.uid,
      sku: sku || `PRD-${i + 1}`,
      name, retailPrice: Number(retail),
      wholesalePrice: wholesale ? Number(wholesale) : null,
      unit: unit || "পিস", category: category || "অন্যান্য",
      market: market || "", source: source || "CSV Upload",
      updatedAt: serverTimestamp()
    });
    count++;
  }
  toast(`${count} টি পণ্য Firebase-এ আপলোড হয়েছে।`);
});

on("exportCsvBtn", "click", () => {
  const lines = ["sku,name,retailPrice,wholesalePrice,unit,category,market,source",
    ...state.market.map(m => `${m.sku},"${m.name}",${m.retailPrice ?? ""},${m.wholesalePrice ?? ""},"${m.unit}","${m.category}","${m.market || ""}","${m.source || ""}"`)];
  downloadFile("aynabook-marketplace.csv", lines.join("\n"), "text/csv;charset=utf-8");
});

/* -------------------- SMART WORLD: GPS, COMPASS, WEATHER, OPENSKY -------------------- */

async function fetchWeather(lat, lng) {
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`);
    const cur = (await res.json()).current;
    const desc = cur.weather_code === 0 ? "পরিষ্কার" : cur.weather_code <= 3 ? "আংশিক মেঘলা" : cur.weather_code <= 49 ? "কুয়াশা" : "বৃষ্টি/বজ্রবৃষ্টি";
    setText("wTemp", `${Math.round(cur.temperature_2m)}°C`);
    setText("wHum", `${Math.round(cur.relative_humidity_2m)}%`);
    setText("wWind", `${Math.round(cur.wind_speed_10m)} কিমি/ঘ`);
    setText("wDesc", desc);
    setText("homeWeatherSummary", `${Math.round(cur.temperature_2m)}°C · ${desc}`);
  } catch {
    setText("homeWeatherSummary", "আবহাওয়া তথ্য পাওয়া যায়নি");
  }
}

on("refreshWeatherBtn", "click", () => {
  const c = state.coords || { lat: 23.81, lng: 90.41 };
  fetchWeather(c.lat, c.lng);
});

on("getGpsBtn", "click", () => {
  if (!navigator.geolocation) return toast("এই ডিভাইসে GPS সমর্থিত নয়।");
  setText("gpsStatus", "GPS অবস্থান নেওয়া হচ্ছে…");
  navigator.geolocation.getCurrentPosition(pos => {
    const c = pos.coords;
    state.coords = { lat: c.latitude, lng: c.longitude };
    setText("gpsLat", c.latitude.toFixed(5));
    setText("gpsLng", c.longitude.toFixed(5));
    setText("gpsAlt", c.altitude != null ? `${Math.round(c.altitude)} মি.` : "নেই");
    setText("gpsAcc", `±${Math.round(c.accuracy)} মি.`);
    setText("gpsStatus", "বাস্তব GPS অবস্থান পাওয়া গেছে।");
    fetchWeather(c.latitude, c.longitude);
  }, () => setText("gpsStatus", "GPS অনুমতি পাওয়া যায়নি।"), { enableHighAccuracy: true, timeout: 10000 });
});

on("enableCompassBtn", "click", async () => {
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      if (await DeviceOrientationEvent.requestPermission() !== "granted") return toast("কম্পাস অনুমতি মেলেনি।");
    }
    window.addEventListener("deviceorientation", e => {
      const h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.alpha != null ? 360 - e.alpha : null);
      if (h != null) {
        const d = ((Math.round(h) % 360) + 360) % 360;
        if ($("compassNeedle")) $("compassNeedle").style.transform = `rotate(${-d}deg)`;
        setText("headingText", `${d}°`);
      }
    });
    toast("কম্পাস সেন্সর সক্রিয় হয়েছে।");
  } catch { toast("সেন্সর পাওয়া যায়নি।"); }
});

on("fetchFlightsBtn", "click", async () => {
  const c = state.coords || { lat: 23.81, lng: 90.41 };
  setText("flightStatus", "OpenSky থেকে লাইভ তথ্য আনা হচ্ছে…");
  try {
    const res = await fetch(`https://opensky-network.org/api/states/all?lamin=${(c.lat - 2.5).toFixed(2)}&lomin=${(c.lng - 2.5).toFixed(2)}&lamax=${(c.lat + 2.5).toFixed(2)}&lomax=${(c.lng + 2.5).toFixed(2)}`);
    if (!res.ok) throw new Error("limit");
    const states = (await res.json()).states || [];
    setText("flightStatus", `${states.length} টি লাইভ বেসামরিক বিমান পাওয়া গেছে।`);
    const body = $("flightBody");
    if (body) {
      body.innerHTML = states.length ? states.slice(0, 40).map(s => `
        <tr>
          <td><strong>${safe((s[1] || "N/A").trim())}</strong></td>
          <td>${safe(s[2] || "—")}</td>
          <td>${s[7] != null ? Math.round(s[7]) : "—"}</td>
          <td>${s[9] != null ? Math.round(s[9] * 3.6) : "—"}</td>
          <td>${s[6] != null && s[5] != null ? `${s[6].toFixed(2)}, ${s[5].toFixed(2)}` : "—"}</td>
        </tr>
      `).join("") : '<tr><td colspan="5" class="muted">এই মুহূর্তে কোনো বিমান শনাক্ত হয়নি।</td></tr>';
    }
  } catch {
    setText("flightStatus", "তথ্য পাওয়া যায়নি (API লিমিট বা সংযোগ সমস্যা)।");
  }
});

/* -------------------- PROFILE & SECURITY SETTINGS -------------------- */

async function loadProfile() {
  if (!state.user) return;
  try {
    const snap = await get(ref(database, `users/${state.user.uid}`));
    const p = snap.exists() ? snap.val() : {};
    if ($("pfName")) $("pfName").value = p.name || state.user.displayName || "";
    if ($("pfPhotoUrl")) $("pfPhotoUrl").value = p.photoURL || "";
    if ($("pfCountry")) $("pfCountry").value = p.country || "";
    if ($("pfBio")) $("pfBio").value = p.bio || "";
    if ($("pfPrivacy")) $("pfPrivacy").value = p.privacy || "public";
  } catch (err) { toast(bnError(err)); }
}

on("profileForm", "submit", async e => {
  e.preventDefault();
  try {
    const name = val("pfName");
    await update(ref(database, `users/${state.user.uid}`), {
      name, photoURL: safeUrl(val("pfPhotoUrl")), country: val("pfCountry"),
      bio: val("pfBio"), privacy: $("pfPrivacy")?.value || "public",
      updatedAt: serverTimestamp()
    });
    await updateProfile(state.user, { displayName: name });
    setText("topUserName", name);
    toast("প্রোফাইল ও প্রাইভেসি সংরক্ষিত হয়েছে।");
  } catch (err) { toast(bnError(err)); }
});

on("emailChangeForm", "submit", async e => {
  e.preventDefault();
  try {
    const cred = EmailAuthProvider.credential(state.user.email, $("emailConfirmPw").value);
    await reauthenticateWithCredential(state.user, cred);
    await verifyBeforeUpdateEmail(state.user, val("newEmailInput"));
    toast("নতুন ইমেইলে যাচাইকরণ লিংক পাঠানো হয়েছে।");
    e.target.reset();
  } catch (err) { toast(bnError(err)); }
});

on("pwChangeForm", "submit", async e => {
  e.preventDefault();
  try {
    const cred = EmailAuthProvider.credential(state.user.email, $("oldPw").value);
    await reauthenticateWithCredential(state.user, cred);
    await updatePassword(state.user, $("newPw").value);
    toast("পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে।");
    e.target.reset();
  } catch (err) { toast(bnError(err)); }
});

on("downloadMyDataBtn", "click", async () => {
  const snap = await get(ref(database, `users/${state.user.uid}`));
  const data = { profile: snap.val() || {}, posts: state.posts.filter(p => p.uid === state.user.uid) };
  downloadFile("aynabook-my-data.json", JSON.stringify(data, null, 2), "application/json");
});

on("deactivateBtn", "click", async () => {
  if (!confirm("অ্যাকাউন্ট সাময়িকভাবে নিষ্ক্রিয় করবেন?")) return;
  await update(ref(database, `users/${state.user.uid}`), { status: "deactivated", updatedAt: serverTimestamp() });
  await handleLogout();
});

on("deleteAccountBtn", "click", async () => {
  const pw = prompt("স্থায়ীভাবে মুছে ফেলতে আপনার বর্তমান পাসওয়ার্ড লিখুন:");
  if (!pw) return;
  if (!confirm("এটি আর ফিরিয়ে আনা যাবে না। নিশ্চিত?")) return;
  try {
    const cred = EmailAuthProvider.credential(state.user.email, pw);
    await reauthenticateWithCredential(state.user, cred);
    await remove(ref(database, `users/${state.user.uid}`));
    await deleteUser(state.user);
    toast("অ্যাকাউন্ট স্থায়ীভাবে মুছে ফেলা হয়েছে।");
  } catch (err) { toast(bnError(err)); }
});

/* -------------------- GLOBAL CLICK DELEGATION -------------------- */

on("menuToggle", "click", openMenu);
on("closeMenu", "click", closeMenu);
on("menuScrim", "click", closeMenu);

document.addEventListener("click", async e => {
  const go = e.target.closest("[data-go]");
  if (go) { e.preventDefault(); return showPage(go.dataset.go); }

  const pwBtn = e.target.closest("[data-pw-toggle]");
  if (pwBtn) {
    const inp = $(pwBtn.dataset.pwToggle);
    if (inp) { inp.type = inp.type === "password" ? "text" : "password"; pwBtn.textContent = inp.type === "password" ? "দেখুন" : "লুকান"; }
    return;
  }

  const like = e.target.closest("[data-like-post]");
  if (like) {
    const id = like.dataset.likePost;
    const likeRef = ref(database, `posts/${id}/likes/${state.user.uid}`);
    const s = await get(likeRef);
    s.exists() ? await remove(likeRef) : await set(likeRef, true);
    return;
  }

  const com = e.target.closest("[data-comment-post]");
  if (com) {
    const t = prompt("মন্তব্য লিখুন:");
    if (t?.trim()) {
      await push(ref(database, `posts/${com.dataset.commentPost}/comments`), {
        uid: state.user.uid, author: state.user.displayName || state.user.email,
        text: t.trim(), createdAt: serverTimestamp()
      });
    }
    return;
  }

  const delPost = e.target.closest("[data-del-post]");
  if (delPost && confirm("পোস্টটি মুছে ফেলবেন?")) {
    const p = state.posts.find(x => x.id === delPost.dataset.delPost);
    await remove(ref(database, `posts/${delPost.dataset.delPost}`));
    if (p?.mediaPath) deleteObject(storageRef(storage, p.mediaPath)).catch(() => {});
    return;
  }

  const playCh = e.target.closest("[data-play-ch]");
  if (playCh) return playBySerial(playCh.dataset.playCh);

  const delCh = e.target.closest("[data-del-ch]");
  if (delCh && confirm("চ্যানেলটি মুছবেন?")) return remove(ref(database, `channels/${delCh.dataset.delCh}`));

  const delMk = e.target.closest("[data-del-mk]");
  if (delMk && confirm("পণ্যটি মুছবেন?")) return remove(ref(database, `marketplace/${delMk.dataset.delMk}`));
});

/* -------------------- AUTH LIFECYCLE -------------------- */

onAuthStateChanged(auth, async user => {
  state.user = user || null;
  if ($("authArea")) $("authArea").hidden = !!user;
  if ($("appShell")) $("appShell").hidden = !user;
  if ($("bottomNav")) $("bottomNav").hidden = !user;

  if (user) {
    setText("topUserName", user.displayName || user.email);
    stopListener("conn");
    state.stops.conn = onValue(ref(database, ".info/connected"), s => setOnline(s.val() === true));
    subscribeFeed();
    fetchWeather(23.81, 90.41);
    showPage("home");
  } else {
    stopStream();
    stopAllListeners();
    setOnline(false);
  }
});