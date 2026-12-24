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
  getFirestore, doc, setDoc, getDoc, serverTimestamp as fsTs
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import {
  getStorage, ref as sRef, uploadBytes, getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";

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

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
try { getAnalytics(app); } catch {}
const auth = getAuth(app);
const db = getDatabase(app);
const fs = getFirestore(app);
const storage = getStorage(app);

let currentUser = null;
let pageIndex = 0;
let editingPostId = null;

let liveStream = null;
let liveRecorder = null;
let liveChunks = [];
let recordedLiveDataUrl = "";

let latestComments = {};
let latestReactions = {};
let latestPosts = [];

const $ = (id) => document.getElementById(id);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (m) => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[m]));

/* 500x500 Diamond Logo Asset */
(() => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff3c4"/><stop offset="50%" stop-color="#d4af37"/><stop offset="100%" stop-color="#6e4b04"/></linearGradient></defs>
    <rect width="500" height="500" fill="#060608"/>
    <polygon points="250,36 464,250 250,464 36,250" fill="none" stroke="url(#g)" stroke-width="18"/>
    <polygon points="250,95 405,250 250,405 95,250" fill="rgba(255,255,255,0.08)" stroke="#ffffff" stroke-width="6"/>
  </svg>`;
  $("diamondLogoImg").src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
})();

const cacheSet = (k, v) => { try { localStorage.setItem(`ayna_${k}`, JSON.stringify(v)); } catch {} };
const cacheGet = (k, f = null) => { try { return JSON.parse(localStorage.getItem(`ayna_${k}`)) ?? f; } catch { return f; } };

function speak(text) {
  if (!("speechSynthesis" in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "bn-BD";
  speechSynthesis.speak(u);
}

function toast(msg) {
  const el = $("toastBox");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add("hidden"), 2600);
  if (navigator.vibrate) navigator.vibrate(20);
}

function showCaption(text) {
  const box = $("captionBox");
  box.textContent = text;
  box.classList.remove("hidden");
}

function goPage(i) {
  pageIndex = Math.max(0, Math.min(7, i));
  $("swipeTrack").style.transform = `translateX(-${pageIndex * 12.5}%)`;
  document.querySelectorAll(".b-btn").forEach((b, idx) => b.classList.toggle("active", idx === pageIndex));
}
document.querySelectorAll(".b-btn").forEach((b) => b.addEventListener("click", () => goPage(Number(b.dataset.page))));
$("brandHomeBtn").addEventListener("click", () => goPage(0));

/* 4 Menu Bars */
const MENU_PANELS = {
  account: { title: "Account & Profile", page: 1, info: "Profile edit, Auth state & avatar sync." },
  social: { title: "Social Community", page: 2, info: "Friends, requests & groups." },
  media: { title: "Communication & Media", page: 4, info: "Messenger, Reels, M3U8 & audio." },
  settings: { title: "Settings & Security", page: 7, info: "Theme, accessibility, reports & auth." }
};
function openDrawer(key) {
  const m = MENU_PANELS[key] || MENU_PANELS.account;
  $("drawerTitle").textContent = m.title;
  $("drawerBody").innerHTML = `<p class="muted">${esc(m.info)}</p><button class="gold-btn" type="button" id="drawerGoBtn">Open Module</button>`;
  $("drawer").classList.add("open"); $("backdrop").classList.add("open");
  $("drawerGoBtn").onclick = () => { closeDrawer(); goPage(m.page); };
}
function closeDrawer() { $("drawer").classList.remove("open"); $("backdrop").classList.remove("open"); }
document.querySelectorAll(".hdr-bar-btn").forEach((b) => b.addEventListener("click", () => openDrawer(b.dataset.menu)));
$("closeDrawerBtn").addEventListener("click", closeDrawer);
$("backdrop").addEventListener("click", closeDrawer);

/* Fast Swipe */
let tx = 0, ty = 0;
$("swipeShell").addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
$("swipeShell").addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - tx;
  const dy = e.changedTouches[0].clientY - ty;
  if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) goPage(dx < 0 ? pageIndex + 1 : pageIndex - 1);
}, { passive: true });

function needAuth() {
  if (!currentUser) { toast("Login required"); goPage(7); return false; }
  return true;
}

/* File -> DataURL helper (reliable fallback if Firebase Storage blocks) */
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

async function handleMediaPick(file, folder, targetInputId) {
  if (!file) return;
  $("uploadStatus").textContent = "আপলোড হচ্ছে...";
  try {
    if (currentUser && file.size < 15 * 1024 * 1024) {
      const r = sRef(storage, `${folder}/${currentUser.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(r, file);
      const url = await getDownloadURL(r);
      $(targetInputId).value = url;
      $("uploadStatus").textContent = "Firebase Storage-এ আপলোড সম্পন্ন।";
      return;
    }
  } catch {}
  const dataUrl = await fileToDataUrl(file);
  $(targetInputId).value = dataUrl;
  $("uploadStatus").textContent = "লোকাল মিডিয়া প্রস্তুত (পোস্টে যুক্ত হয়েছে)।";
}

$("pickImageBtn").onclick = () => $("imageFileInput").click();
$("pickAudioBtn").onclick = () => $("audioFileInput").click();
$("pickVideoBtn").onclick = () => $("videoFileInput").click();
$("imageFileInput").onchange = (e) => handleMediaPick(e.target.files[0], "post_images", "postImageUrl");
$("audioFileInput").onchange = (e) => handleMediaPick(e.target.files[0], "post_audio", "postAudioUrl");
$("videoFileInput").onchange = (e) => handleMediaPick(e.target.files[0], "post_video", "postVideoUrl");

/* Live Video + MediaRecorder */
$("startLiveCamBtn").onclick = async () => {
  try {
    liveStream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
    const v = $("livePreviewVideo");
    v.srcObject = liveStream;
    v.classList.remove("hidden");
    liveChunks = [];
    recordedLiveDataUrl = "";
    if (window.MediaRecorder) {
      liveRecorder = new MediaRecorder(liveStream);
      liveRecorder.ondataavailable = (ev) => { if (ev.data.size) liveChunks.push(ev.data); };
      liveRecorder.onstop = async () => {
        const blob = new Blob(liveChunks, { type: "video/webm" });
        recordedLiveDataUrl = await fileToDataUrl(blob);
        $("postVideoUrl").value = recordedLiveDataUrl;
        $("uploadStatus").textContent = "লাইভ ভিডিও রেকর্ড সংরক্ষিত — Publish চাপুন।";
      };
      liveRecorder.start();
    }
    toast("লাইভ ভিডিও চালু");
  } catch (err) { toast(err.message); }
};

$("stopLiveCamBtn").onclick = () => {
  try { if (liveRecorder && liveRecorder.state !== "inactive") liveRecorder.stop(); } catch {}
  liveStream?.getTracks().forEach((t) => t.stop());
  liveStream = null;
  $("livePreviewVideo").classList.add("hidden");
  toast("লাইভ ভিডিও বন্ধ");
};

/* Auth */
$("regForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const name = $("regName").value.trim();
    const email = $("regEmail").value.trim();
    const cred = await createUserWithEmailAndPassword(auth, email, $("regPass").value);
    await updateProfile(cred.user, { displayName: name });
    await setDoc(doc(fs, "users", cred.user.uid), { name, email, updatedAt: fsTs() }, { merge: true });
    toast("Registered"); goPage(0);
  } catch (err) { toast(err.message); }
};
$("loginForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginPass").value);
    toast("Logged in"); goPage(0);
  } catch (err) { toast(err.message); }
};
$("resetPassBtn").onclick = async () => {
  const email = $("loginEmail").value.trim();
  if (!email) return toast("Enter email");
  try { await sendPasswordResetEmail(auth, email); toast("Reset email sent"); } catch (err) { toast(err.message); }
};
$("logoutBtn").onclick = async () => { await signOut(auth); toast("Logged out"); };

/* Profile */
$("saveProfileBtn").onclick = async () => {
  if (!needAuth()) return;
  const payload = {
    name: $("profName").value.trim(), bio: $("profBio").value.trim(),
    photoURL: $("profPhotoUrl").value.trim(), coverURL: $("profCoverUrl").value.trim(),
    updatedAt: serverTimestamp()
  };
  await update(ref(db, `users/${currentUser.uid}`), payload);
  await setDoc(doc(fs, "users", currentUser.uid), payload, { merge: true });
  toast("Profile saved");
};

/* Publish / Edit Post */
function resetComposer() {
  editingPostId = null;
  $("editBadge").textContent = "";
  $("cancelEditBtn").style.display = "none";
  $("postInput").value = "";
  $("postImageUrl").value = "";
  $("postAudioUrl").value = "";
  $("postVideoUrl").value = "";
  $("uploadStatus").textContent = "";
}
$("cancelEditBtn").onclick = resetComposer;

$("publishPostBtn").onclick = async () => {
  if (!needAuth()) return;
  const text = $("postInput").value.trim();
  const imageUrl = $("postImageUrl").value.trim();
  const audioUrl = $("postAudioUrl").value.trim();
  const videoUrl = $("postVideoUrl").value.trim();
  if (!text && !imageUrl && !audioUrl && !videoUrl) return toast("লেখা বা মিডিয়া দিন");

  const payload = {
    uid: currentUser.uid,
    author: currentUser.displayName || currentUser.email,
    text, imageUrl, audioUrl, videoUrl,
    isLive: Boolean(recordedLiveDataUrl || /\.m3u8(\?|$)/i.test(videoUrl)),
    updatedAt: serverTimestamp()
  };

  if (editingPostId) {
    await update(ref(db, `posts/${editingPostId}`), payload);
    toast("পোস্ট সংশোধিত হয়েছে");
  } else {
    await push(ref(db, "posts"), { ...payload, likes: 0, shares: 0, createdAt: serverTimestamp() });
    toast("পোস্ট প্রকাশিত হয়েছে");
  }
  resetComposer();
};

function bindVideoSource(videoEl, url) {
  if (!url) return;
  if (/\.m3u8(\?|$)/i.test(url) && window.Hls && window.Hls.isSupported()) {
    const hls = new window.Hls();
    hls.loadSource(url);
    hls.attachMedia(videoEl);
  } else {
    videoEl.src = url;
  }
}

function renderFeed() {
  const box = $("feedList");
  box.innerHTML = latestPosts.map((p) => {
    const cmts = Object.values(latestComments[p.id] || {});
    const rx = latestReactions[p.id] || {};
    const emojis = ["👍", "❤️", "😂", "😮", "😢", "🔥"];
    return `
      <article class="card" data-post-id="${p.id}">
        <div class="post-head">
          <div>
            <strong>${esc(p.author || "Member")} ${p.isLive ? "• LIVE" : ""}</strong>
            <div class="muted">${p.edited ? "সংশোধিত" : ""}</div>
          </div>
          <div style="position:relative;">
            <button class="dots-btn" type="button" data-dots="${p.id}" aria-label="পোস্ট মেনু">…</button>
            <div class="dots-menu hidden" id="menu_${p.id}">
              <button type="button" data-edit="${p.id}">✏️ লেখা/অডিও/ভিডিও এডিট ও সংশোধন</button>
              <button type="button" data-repost="${p.id}">🔁 আবার পোস্ট (Repost)</button>
              <button type="button" data-speak="${esc(p.text || "")}">🔊 পড়ুন</button>
              ${currentUser?.uid === p.uid ? `<button type="button" data-del="${p.id}">🗑️ মুছুন</button>` : ""}
            </div>
          </div>
        </div>

        ${p.text ? `<p style="margin:8px 0;white-space:pre-wrap;">${esc(p.text)}</p>` : ""}
        ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="" class="media-frame" loading="lazy">` : ""}
        ${p.audioUrl ? `<audio controls src="${esc(p.audioUrl)}" style="width:100%;margin:6px 0;"></audio>` : ""}
        ${p.videoUrl ? `<video controls playsinline class="media-frame" data-hls="${esc(p.videoUrl)}"></video>` : ""}

        <div class="react-row">
          ${emojis.map((em) => `<button class="react-pill" type="button" data-react="${p.id}" data-em="${em}">${em} ${rx[em] || 0}</button>`).join("")}
        </div>

        <div class="action-bar">
          <button class="sec-btn" type="button" data-like="${p.id}" data-c="${p.likes || 0}">Like (${p.likes || 0})</button>
          <button class="sec-btn" type="button" data-focus-cmt="${p.id}">Comment (${cmts.length})</button>
          <button class="sec-btn" type="button" data-share="${p.id}" data-s="${p.shares || 0}">Share (${p.shares || 0})</button>
          <button class="sec-btn" type="button" data-repost="${p.id}">Repost</button>
        </div>

        <div class="comment-box">
          ${cmts.map((c) => `<div class="comment-item"><strong>${esc(c.author)}:</strong> ${esc(c.text)}</div>`).join("")}
          <div style="display:flex;gap:6px;margin-top:6px;">
            <input class="field" data-cinp="${p.id}" style="margin:0;flex:1;" placeholder="কমেন্ট লিখুন...">
            <button class="sec-btn" type="button" data-csend="${p.id}">Send</button>
          </div>
        </div>
      </article>
    `;
  }).join("") || `<div class="card muted">No posts yet.</div>`;

  box.querySelectorAll("video[data-hls]").forEach((v) => bindVideoSource(v, v.dataset.hls));

  box.querySelectorAll("[data-dots]").forEach((b) => {
    b.onclick = (ev) => {
      ev.stopPropagation();
      const menu = $(`menu_${b.dataset.dots}`);
      box.querySelectorAll(".dots-menu").forEach((m) => { if (m !== menu) m.classList.add("hidden"); });
      menu?.classList.toggle("hidden");
    };
  });

  box.querySelectorAll("[data-edit]").forEach((b) => {
    b.onclick = () => {
      const p = latestPosts.find((x) => x.id === b.dataset.edit);
      if (!p) return;
      editingPostId = p.id;
      $("editBadge").textContent = "সংশোধন মোড";
      $("cancelEditBtn").style.display = "inline-block";
      $("postInput").value = p.text || "";
      $("postImageUrl").value = p.imageUrl || "";
      $("postAudioUrl").value = p.audioUrl || "";
      $("postVideoUrl").value = p.videoUrl || "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });

  box.querySelectorAll("[data-repost]").forEach((b) => {
    b.onclick = async () => {
      if (!needAuth()) return;
      const p = latestPosts.find((x) => x.id === b.dataset.repost);
      if (!p) return;
      await push(ref(db, "posts"), {
        uid: currentUser.uid,
        author: currentUser.displayName || currentUser.email,
        text: p.text || "",
        imageUrl: p.imageUrl || "",
        audioUrl: p.audioUrl || "",
        videoUrl: p.videoUrl || "",
        isLive: Boolean(p.isLive),
        likes: 0, shares: 0, createdAt: serverTimestamp()
      });
      toast("আবার পোস্ট করা হয়েছে");
    };
  });

  box.querySelectorAll("[data-like]").forEach((b) => {
    b.onclick = () => update(ref(db, `posts/${b.dataset.like}`), { likes: Number(b.dataset.c) + 1 });
  });
  box.querySelectorAll("[data-focus-cmt]").forEach((b) => {
    b.onclick = () => box.querySelector(`[data-cinp="${b.dataset.focusCmt}"]`)?.focus();
  });
  box.querySelectorAll("[data-share]").forEach((b) => {
    b.onclick = async () => {
      await update(ref(db, `posts/${b.dataset.share}`), { shares: Number(b.dataset.s) + 1 });
      await navigator.clipboard?.writeText(location.href);
      toast("শেয়ার লিংক কপি হয়েছে");
    };
  });
  box.querySelectorAll("[data-react]").forEach((b) => {
    b.onclick = () => {
      if (!needAuth()) return;
      const pid = b.dataset.react, em = b.dataset.em;
      set(ref(db, `reactions/${pid}/${em}`), (latestReactions[pid]?.[em] || 0) + 1);
    };
  });
  box.querySelectorAll("[data-csend]").forEach((b) => {
    b.onclick = async () => {
      if (!needAuth()) return;
      const pid = b.dataset.csend;
      const inp = box.querySelector(`[data-cinp="${pid}"]`);
      const text = inp?.value.trim();
      if (!text) return;
      await push(ref(db, `comments/${pid}`), { author: currentUser.displayName || currentUser.email, text, at: serverTimestamp() });
      inp.value = "";
    };
  });
  box.querySelectorAll("[data-speak]").forEach((b) => { b.onclick = () => speak(b.dataset.speak); });
  box.querySelectorAll("[data-del]").forEach((b) => { b.onclick = () => remove(ref(db, `posts/${b.dataset.del}`)); });
}

document.addEventListener("click", () => {
  document.querySelectorAll(".dots-menu").forEach((m) => m.classList.add("hidden"));
});

onValue(ref(db, "posts"), (snap) => {
  latestPosts = Object.entries(snap.val() || {}).map(([id, v]) => ({ id, ...v })).reverse();
  cacheSet("posts", latestPosts);
  renderFeed();
});
onValue(ref(db, "comments"), (snap) => { latestComments = snap.val() || {}; renderFeed(); });
onValue(ref(db, "reactions"), (snap) => { latestReactions = snap.val() || {}; renderFeed(); });

/* Friends, Groups, Messenger, Media, Reports */
$("friendReqForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, `friendRequests/${currentUser.uid}`), { target: $("friendUidInp").value.trim(), at: serverTimestamp() }); e.target.reset(); toast("Request sent"); };
$("groupForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, "groups"), { name: $("groupNameInp").value.trim(), owner: currentUser.uid }); e.target.reset(); toast("Group created"); };
$("msgForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, "messages"), { uid: currentUser.uid, sender: currentUser.displayName || currentUser.email, text: $("msgTextInp").value.trim(), fileUrl: $("msgFileUrlInp").value.trim(), at: serverTimestamp() }); e.target.reset(); };
$("mediaForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, "media"), { title: $("mediaTitleInp").value.trim(), url: $("mediaUrlInp").value.trim(), uid: currentUser.uid }); e.target.reset(); toast("Media added"); };
$("reportForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, "reports"), { by: currentUser.uid, target: $("reportTargetInp").value.trim(), reason: $("reportReasonInp").value.trim(), at: serverTimestamp() }); e.target.reset(); toast("Report submitted"); };

/* AI & Accessibility */
$("aiEndpointInp").value = cacheGet("ai_endpoint", "");
$("aiDraftBtn").onclick = () => { $("postInput").value = $("postInput").value.trim() || "AYNA BOOK কমিউনিটিতে আজকের আপডেট।"; toast("Draft ready"); };
$("aiRunBtn").onclick = async () => {
  const endpoint = $("aiEndpointInp").value.trim(); cacheSet("ai_endpoint", endpoint);
  const prompt = $("aiPromptInp").value.trim(); if (!prompt) return;
  if (endpoint) {
    try { const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt }) }); const d = await r.json(); $("aiOutput").textContent = d.reply || JSON.stringify(d, null, 2); return; }
    catch (err) { $("aiOutput").textContent = err.message; return; }
  }
  $("aiOutput").textContent = `Summary: ${prompt}`;
};

$("themeToggleBtn").onclick = () => { document.body.dataset.theme = document.body.dataset.theme === "dark" ? "light" : "dark"; };
$("eyeToggleBtn").onclick = () => { document.body.dataset.eye = document.body.dataset.eye === "true" ? "false" : "true"; };
$("ttsBtn").onclick = () => speak(latestPosts[0]?.text || "AYNA BOOK");
$("captionBtn").onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("SpeechRecognition unavailable");
  const rec = new SR(); rec.lang = "bn-BD"; rec.onresult = (ev) => showCaption(ev.results[0][0].transcript); rec.start();
};
$("voicePostBtn").onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("Voice input unavailable");
  const rec = new SR(); rec.lang = "bn-BD"; rec.onresult = (ev) => { $("postInput").value += ($("postInput").value ? " " : "") + ev.results[0][0].transcript; }; rec.start();
};

onAuthStateChanged(auth, async (u) => {
  currentUser = u;
  if (!u) { $("profMeta").textContent = "Not signed in"; return; }
  $("profMeta").textContent = `${u.email} (${u.uid})`;
  const snap = await getDoc(doc(fs, "users", u.uid));
  if (snap.exists()) { const d = snap.data(); $("profName").value = d.name || u.displayName || ""; $("profBio").value = d.bio || ""; $("profPhotoUrl").value = d.photoURL || ""; $("profCoverUrl").value = d.coverURL || ""; }
  onValue(ref(db, `friends/${u.uid}`), (s) => { $("friendsList").innerHTML = Object.values(s.val() || {}).map((f) => `<div>${esc(f.name || f.target || "")}</div>`).join("") || "None"; });
});
onValue(ref(db, "groups"), (s) => { $("groupsList").innerHTML = Object.values(s.val() || {}).map((g) => `<div>${esc(g.name)}</div>`).join("") || "None"; });
onValue(ref(db, "messages"), (s) => { $("messagesList").innerHTML = Object.values(s.val() || {}).slice(-40).map((m) => `<div style="padding:5px 0;border-bottom:1px solid var(--border);"><strong>${esc(m.sender)}:</strong> ${esc(m.text)} ${m.fileUrl ? `<a href="${esc(m.fileUrl)}" target="_blank" rel="noopener">File</a>` : ""}</div>`).join("") || "No messages"; });
onValue(ref(db, "media"), (s) => {
  const list = Object.values(s.val() || {}).reverse();
  $("mediaList").innerHTML = list.map((m) => `<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><span>${esc(m.title)}</span><button class="sec-btn" type="button" data-play="${esc(m.url)}">Play</button></div>`).join("");
  $("mediaList").querySelectorAll("[data-play]").forEach((b) => {
    b.onclick = () => {
      const url = b.dataset.play;
      if (/\.(mp3|m3u|aac|wav)(\?|$)/i.test(url)) { $("mainAudioPlayer").src = url; $("mainAudioPlayer").play().catch(() => {}); }
      else { bindVideoSource($("mainVideoPlayer"), url); $("mainVideoPlayer").play().catch(() => {}); }
    };
  });
});
onValue(ref(db, "notifications"), (s) => { $("notifList").innerHTML = Object.values(s.val() || {}).reverse().map((n) => `<div class="card">${esc(n.text || "")}</div>`).join("") || "No notifications"; });