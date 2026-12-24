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
  getStorage, ref as sRef, uploadBytesResumable, getDownloadURL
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

let latestComments = {};
let latestReactions = {};
let latestPosts = [];
let fontScale = 1;

const $ = (id) => document.getElementById(id);
const esc = (s = "") => String(s).replace(/[&<>"']/g, (m) => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[m]));

function vibrate(pattern = [25]) { if (navigator.vibrate) navigator.vibrate(pattern); }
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
  toast._t = setTimeout(() => el.classList.add("hidden"), 2800);
  vibrate([20]);
  speak(msg);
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

/* 4 White '=' Dash Panels: Profile + Max App Settings */
const PANELS = {
  profile: { title: "প্রোফাইল ও অ্যাকাউন্ট", page: 1, actions: [
    ["প্রোফাইল পাতা", () => goPage(1)],
    ["রেজিস্টার/লগইন", () => goPage(7)],
    ["লগআউট", () => signOut(auth).then(() => toast("লগআউট সম্পন্ন"))]
  ]},
  display: { title: "ডিসপ্লে ও থিম", page: 0, actions: [
    ["ডার্ক/লাইট", () => $("themeToggleBtn").click()],
    ["আই-প্রোটেক্ট", () => $("eyeToggleBtn").click()],
    ["হাই-কন্ট্রাস্ট", () => $("contrastBtn").click()],
    ["ফন্ট বড় (A+)", () => $("fontPlusBtn").click()]
  ]},
  security: { title: "প্রাইভেসি ও সিকিউরিটি", page: 7, actions: [
    ["পাসওয়ার্ড রিসেট", () => $("resetPassBtn").click()],
    ["রিপোর্ট পাতা", () => goPage(7)],
    ["নোটিফিকেশন", () => goPage(6)]
  ]},
  access: { title: "অ্যাপ ও অ্যাক্সেসিবিলিটি", page: 5, actions: [
    ["TTS স্ক্রিন রিডার", () => $("ttsBtn").click()],
    ["লাইভ ক্যাপশন", () => $("captionBtn").click()],
    ["ভয়েস কমান্ড", () => $("voiceNavBtn").click()],
    ["AI অ্যাসিস্ট্যান্ট", () => goPage(5)]
  ]}
};

function openDrawer(key) {
  const p = PANELS[key] || PANELS.profile;
  $("drawerTitle").textContent = p.title;
  $("drawerBody").innerHTML = p.actions.map(([lbl], idx) =>
    `<button class="gold-btn" style="width:100%;margin-bottom:8px;" data-dact="${idx}" type="button">${esc(lbl)}</button>`
  ).join("");
  $("drawerBody").querySelectorAll("[data-dact]").forEach((btn) => {
    btn.onclick = () => { p.actions[Number(btn.dataset.dact)][1](); closeDrawer(); };
  });
  $("drawer").classList.add("open"); $("backdrop").classList.add("open");
}
function closeDrawer() { $("drawer").classList.remove("open"); $("backdrop").classList.remove("open"); }
document.querySelectorAll(".hdr-bar-btn").forEach((b) => b.addEventListener("click", () => openDrawer(b.dataset.panel)));
$("closeDrawerBtn").addEventListener("click", closeDrawer);
$("backdrop").addEventListener("click", closeDrawer);

/* Fast Horizontal Swipe */
let tx = 0, ty = 0;
$("swipeShell").addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
$("swipeShell").addEventListener("touchend", (e) => {
  const dx = e.changedTouches[0].clientX - tx;
  const dy = e.changedTouches[0].clientY - ty;
  if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.4) goPage(dx < 0 ? pageIndex + 1 : pageIndex - 1);
}, { passive: true });

function needAuth() {
  if (!currentUser) { toast("আগে লগইন করুন"); goPage(7); return false; }
  return true;
}

/* Direct Firebase Storage Upload */
function uploadToFirebaseStorage(file, folder, targetInputId) {
  if (!needAuth() || !file) return;
  const path = `${folder}/${currentUser.uid}/${Date.now()}_${file.name}`;
  const task = uploadBytesResumable(sRef(storage, path), file);
  $("uploadStatus").textContent = "Firebase Storage-এ আপলোড হচ্ছে... 0%";

  task.on("state_changed",
    (snap) => {
      const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
      $("uploadStatus").textContent = `Firebase Storage-এ আপলোড হচ্ছে... ${pct}%`;
    },
    (err) => {
      $("uploadStatus").textContent = `আপলোড ব্যর্থ: ${err.message}`;
      toast(`Storage ত্রুটি: ${err.message}`);
    },
    async () => {
      const url = await getDownloadURL(task.snapshot.ref);
      $(targetInputId).value = url;
      $("uploadStatus").textContent = "Firebase Storage URL প্রস্তুত — Publish চাপুন।";
      toast("Firebase-এ আপলোড সম্পন্ন");
    }
  );
}

$("pickImageBtn").onclick = () => $("imageFileInput").click();
$("pickAudioBtn").onclick = () => $("audioFileInput").click();
$("pickVideoBtn").onclick = () => $("videoFileInput").click();
$("imageFileInput").onchange = (e) => uploadToFirebaseStorage(e.target.files[0], "post_images", "postImageUrl");
$("audioFileInput").onchange = (e) => uploadToFirebaseStorage(e.target.files[0], "post_audio", "postAudioUrl");
$("videoFileInput").onchange = (e) => uploadToFirebaseStorage(e.target.files[0], "post_video", "postVideoUrl");

/* Live Video -> Record -> Upload to Firebase Storage */
$("startLiveCamBtn").onclick = async () => {
  if (!needAuth()) return;
  try {
    liveStream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
    const v = $("livePreviewVideo");
    v.srcObject = liveStream; v.classList.remove("hidden");
    liveChunks = [];
    if (window.MediaRecorder) {
      liveRecorder = new MediaRecorder(liveStream);
      liveRecorder.ondataavailable = (ev) => { if (ev.data.size) liveChunks.push(ev.data); };
      liveRecorder.onstop = () => {
        const blob = new Blob(liveChunks, { type: "video/webm" });
        const file = new File([blob], `live_${Date.now()}.webm`, { type: "video/webm" });
        uploadToFirebaseStorage(file, "live_videos", "postVideoUrl");
      };
      liveRecorder.start();
    }
    toast("লাইভ ভিডিও রেকর্ড শুরু");
  } catch (err) { toast(err.message); }
};
$("stopLiveCamBtn").onclick = () => {
  try { if (liveRecorder && liveRecorder.state !== "inactive") liveRecorder.stop(); } catch {}
  liveStream?.getTracks().forEach((t) => t.stop());
  liveStream = null; $("livePreviewVideo").classList.add("hidden");
  toast("লাইভ ভিডিও বন্ধ");
};

/* Auth */
$("regForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const name = $("regName").value.trim(), email = $("regEmail").value.trim();
    const cred = await createUserWithEmailAndPassword(auth, email, $("regPass").value);
    await updateProfile(cred.user, { displayName: name });
    await setDoc(doc(fs, "users", cred.user.uid), { name, email, updatedAt: fsTs() }, { merge: true });
    toast("রেজিস্ট্রেশন সফল"); goPage(0);
  } catch (err) { toast(err.message); }
};
$("loginForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await signInWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginPass").value);
    toast("লগইন সফল"); goPage(0);
  } catch (err) { toast(err.message); }
};
$("resetPassBtn").onclick = async () => {
  const email = $("loginEmail").value.trim();
  if (!email) return toast("ইমেইল দিন");
  try { await sendPasswordResetEmail(auth, email); toast("রিসেট ইমেইল পাঠানো হয়েছে"); } catch (err) { toast(err.message); }
};
$("logoutBtn").onclick = async () => { await signOut(auth); toast("লগআউট সম্পন্ন"); };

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
  toast("প্রোফাইল সংরক্ষিত");
};

/* Publish / Edit Post (Direct Firebase RTDB) */
function resetComposer() {
  editingPostId = null; $("editBadge").textContent = ""; $("cancelEditBtn").style.display = "none";
  $("postInput").value = ""; $("postImageUrl").value = ""; $("postAudioUrl").value = ""; $("postVideoUrl").value = "";
  $("uploadStatus").textContent = "";
}
$("cancelEditBtn").onclick = resetComposer;

$("publishPostBtn").onclick = async () => {
  if (!needAuth()) return;
  const text = $("postInput").value.trim(), imageUrl = $("postImageUrl").value.trim();
  const audioUrl = $("postAudioUrl").value.trim(), videoUrl = $("postVideoUrl").value.trim();
  if (!text && !imageUrl && !audioUrl && !videoUrl) return toast("লেখা বা Firebase মিডিয়া দিন");

  const payload = {
    uid: currentUser.uid, author: currentUser.displayName || currentUser.email,
    text, imageUrl, audioUrl, videoUrl,
    isLive: /live_videos|\.m3u8/i.test(videoUrl),
    edited: Boolean(editingPostId), updatedAt: serverTimestamp()
  };
  if (editingPostId) { await update(ref(db, `posts/${editingPostId}`), payload); toast("পোস্ট সংশোধিত"); }
  else { await push(ref(db, "posts"), { ...payload, likes: 0, shares: 0, createdAt: serverTimestamp() }); toast("Firebase-এ প্রকাশিত"); }
  resetComposer();
};

function bindVideoSource(videoEl, url) {
  if (!url) return;
  if (/\.m3u8(\?|$)/i.test(url) && window.Hls && window.Hls.isSupported()) {
    const hls = new window.Hls(); hls.loadSource(url); hls.attachMedia(videoEl);
  } else { videoEl.src = url; }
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
              <button type="button" data-edit="${p.id}">✏️ এডিট ও সংশোধন</button>
              <button type="button" data-repost="${p.id}">🔁 আবার পোস্ট</button>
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
            <button class="gold-50-3d" type="button" data-csend="${p.id}">Send</button>
          </div>
        </div>
      </article>
    `;
  }).join("") || `<div class="card muted">Firebase-এ কোনো পোস্ট নেই।</div>`;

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
      const p = latestPosts.find((x) => x.id === b.dataset.edit); if (!p) return;
      editingPostId = p.id; $("editBadge").textContent = "সংশোধন মোড"; $("cancelEditBtn").style.display = "inline-block";
      $("postInput").value = p.text || ""; $("postImageUrl").value = p.imageUrl || "";
      $("postAudioUrl").value = p.audioUrl || ""; $("postVideoUrl").value = p.videoUrl || "";
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
  box.querySelectorAll("[data-repost]").forEach((b) => {
    b.onclick = async () => {
      if (!needAuth()) return;
      const p = latestPosts.find((x) => x.id === b.dataset.repost); if (!p) return;
      await push(ref(db, "posts"), {
        uid: currentUser.uid, author: currentUser.displayName || currentUser.email,
        text: p.text || "", imageUrl: p.imageUrl || "", audioUrl: p.audioUrl || "", videoUrl: p.videoUrl || "",
        isLive: Boolean(p.isLive), likes: 0, shares: 0, createdAt: serverTimestamp()
      });
      toast("আবার পোস্ট করা হয়েছে");
    };
  });
  box.querySelectorAll("[data-like]").forEach((b) => { b.onclick = () => update(ref(db, `posts/${b.dataset.like}`), { likes: Number(b.dataset.c) + 1 }); });
  box.querySelectorAll("[data-focus-cmt]").forEach((b) => { b.onclick = () => box.querySelector(`[data-cinp="${b.dataset.focusCmt}"]`)?.focus(); });
  box.querySelectorAll("[data-share]").forEach((b) => {
    b.onclick = async () => {
      await update(ref(db, `posts/${b.dataset.share}`), { shares: Number(b.dataset.s) + 1 });
      await navigator.clipboard?.writeText(location.href);
      toast("লিংক কপি হয়েছে");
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
      const pid = b.dataset.csend, inp = box.querySelector(`[data-cinp="${pid}"]`), text = inp?.value.trim();
      if (!text) return;
      await push(ref(db, `comments/${pid}`), { author: currentUser.displayName || currentUser.email, text, at: serverTimestamp() });
      inp.value = "";
    };
  });
  box.querySelectorAll("[data-speak]").forEach((b) => { b.onclick = () => speak(b.dataset.speak); });
  box.querySelectorAll("[data-del]").forEach((b) => { b.onclick = () => remove(ref(db, `posts/${b.dataset.del}`)); });
}
document.addEventListener("click", () => { document.querySelectorAll(".dots-menu").forEach((m) => m.classList.add("hidden")); });

/* Friends, Groups, Messenger, Media, Reports */
$("friendReqForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, `friendRequests/${currentUser.uid}`), { target: $("friendUidInp").value.trim(), at: serverTimestamp() }); e.target.reset(); toast("Request sent"); };
$("groupForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, "groups"), { name: $("groupNameInp").value.trim(), owner: currentUser.uid }); e.target.reset(); toast("Group created"); };
$("msgForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, "messages"), { uid: currentUser.uid, sender: currentUser.displayName || currentUser.email, text: $("msgTextInp").value.trim(), fileUrl: $("msgFileUrlInp").value.trim(), at: serverTimestamp() }); e.target.reset(); };
$("mediaForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, "media"), { title: $("mediaTitleInp").value.trim(), url: $("mediaUrlInp").value.trim(), uid: currentUser.uid }); e.target.reset(); toast("Media added"); };
$("reportForm").onsubmit = async (e) => { e.preventDefault(); if (!needAuth()) return; await push(ref(db, "reports"), { by: currentUser.uid, target: $("reportTargetInp").value.trim(), reason: $("reportReasonInp").value.trim(), at: serverTimestamp() }); e.target.reset(); toast("Report submitted"); };

/* AI across modules */
async function callAI(prompt, moduleName) {
  const endpoint = $("aiEndpointInp").value.trim() || localStorage.getItem("ayna_ai_ep") || "";
  if (endpoint) {
    localStorage.setItem("ayna_ai_ep", endpoint);
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, module: moduleName }) });
    const d = await r.json();
    return d.reply || JSON.stringify(d, null, 2);
  }
  return `[${moduleName}] ${prompt}`;
}
$("aiEndpointInp").value = localStorage.getItem("ayna_ai_ep") || "";
$("aiDraftBtn").onclick = async () => { $("postInput").value = await callAI($("postInput").value.trim() || "আজকের আপডেট", "Feed AI"); };
$("aiProfileBtn").onclick = async () => { $("profBio").value = await callAI($("profName").value.trim() || "AYNA Member", "Profile AI"); };
$("aiMsgBtn").onclick = async () => { $("msgTextInp").value = await callAI($("msgTextInp").value.trim() || "সালাম", "Chat AI"); };
$("aiRunBtn").onclick = async () => { const p = $("aiPromptInp").value.trim(); if (p) $("aiOutput").textContent = await callAI(p, "Assistant AI"); };

/* Accessibility */
$("themeToggleBtn").onclick = () => { document.body.dataset.theme = document.body.dataset.theme === "dark" ? "light" : "dark"; };
$("eyeToggleBtn").onclick = () => { document.body.dataset.eye = document.body.dataset.eye === "true" ? "false" : "true"; };
$("contrastBtn").onclick = () => { document.body.dataset.highContrast = document.body.dataset.highContrast === "true" ? "false" : "true"; };
$("fontPlusBtn").onclick = () => { fontScale = fontScale >= 1.35 ? 1 : Number((fontScale + 0.1).toFixed(2)); document.documentElement.style.setProperty("--font-scale", String(fontScale)); };
$("hapticBtn").onclick = () => vibrate([80, 40, 120, 40, 80]);
$("ttsBtn").onclick = () => speak(latestPosts[0]?.text || "AYNA BOOK");

function listenSpeech(cb) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast("SpeechRecognition unavailable");
  const rec = new SR(); rec.lang = "bn-BD"; rec.onresult = (ev) => cb(ev.results[0][0].transcript); rec.start();
}
$("captionBtn").onclick = () => listenSpeech((t) => showCaption(`লাইভ ক্যাপশন: ${t}`));
$("voicePostBtn").onclick = () => listenSpeech((t) => { $("postInput").value += ($("postInput").value ? " " : "") + t; });
$("voiceNavBtn").onclick = () => listenSpeech((cmd) => {
  showCaption(`কমান্ড: ${cmd}`);
  if (cmd.includes("হোম")) goPage(0); else if (cmd.includes("প্রোফাইল")) goPage(1);
  else if (cmd.includes("চ্যাট")) goPage(3); else if (cmd.includes("মিডিয়া")) goPage(4);
  else if (cmd.includes("পড়ো")) $("ttsBtn").click();
});

/* Realtime Firebase Listeners */
onAuthStateChanged(auth, async (u) => {
  currentUser = u;
  if (!u) { $("profMeta").textContent = "Not signed in"; return; }
  $("profMeta").textContent = `${u.email} (${u.uid})`;
  const snap = await getDoc(doc(fs, "users", u.uid));
  if (snap.exists()) {
    const d = snap.data();
    $("profName").value = d.name || u.displayName || ""; $("profBio").value = d.bio || "";
    $("profPhotoUrl").value = d.photoURL || ""; $("profCoverUrl").value = d.coverURL || "";
  }
  onValue(ref(db, `friends/${u.uid}`), (s) => { $("friendsList").innerHTML = Object.values(s.val() || {}).map((f) => `<div>${esc(f.name || f.target || "")}</div>`).join("") || "None"; });
});
onValue(ref(db, "posts"), (snap) => { latestPosts = Object.entries(snap.val() || {}).map(([id, v]) => ({ id, ...v })).reverse(); renderFeed(); });
onValue(ref(db, "comments"), (snap) => { latestComments = snap.val() || {}; renderFeed(); });
onValue(ref(db, "reactions"), (snap) => { latestReactions = snap.val() || {}; renderFeed(); });
onValue(ref(db, "groups"), (s) => { $("groupsList").innerHTML = Object.values(s.val() || {}).map((g) => `<div>${esc(g.name)}</div>`).join("") || "None"; });
onValue(ref(db, "messages"), (s) => { $("messagesList").innerHTML = Object.values(s.val() || {}).slice(-40).map((m) => `<div style="padding:5px 0;border-bottom:1px solid var(--border);"><strong>${esc(m.sender)}:</strong> ${esc(m.text)} ${m.fileUrl ? `<a href="${esc(m.fileUrl)}" target="_blank" rel="noopener">File</a>` : ""}</div>`).join("") || "No messages"; });
onValue(ref(db, "media"), (s) => {
  const list = Object.values(s.val() || {}).reverse();
  $("mediaList").innerHTML = list.map((m) => `<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><span>${esc(m.title)}</span><button class="gold-50-3d" type="button" data-play="${esc(m.url)}">Play</button></div>`).join("");
  $("mediaList").querySelectorAll("[data-play]").forEach((b) => {
    b.onclick = () => {
      const url = b.dataset.play;
      if (/\.(mp3|m3u|aac|wav)(\?|$)/i.test(url)) { $("mainAudioPlayer").src = url; $("mainAudioPlayer").play().catch(() => {}); }
      else { bindVideoSource($("mainVideoPlayer"), url); $("mainVideoPlayer").play().catch(() => {}); }
    };
  });
});
onValue(ref(db, "notifications"), (s) => { $("notifList").innerHTML = Object.values(s.val() || {}).reverse().map((n) => `<div class="card">${esc(n.text || "")}</div>`).join("") || "No notifications"; });