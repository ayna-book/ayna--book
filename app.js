import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  doc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const CFG_KEY = "AYNA_FB_CONFIG_V1";
const UI_KEY = "AYNA_FB_UI_V7";

let auth = null;
let db = null;
let currentUser = null;
let unsubPosts = null;
let unsubMsgs = null;

let mediaRecorder = null;
let audioChunks = [];
let liveStream = null;

const draftMedia = { audioUrl: "", videoUrl: "", isLive: false };

const ui = {
  page: 0,
  theme: "dark",
  eye: false,
  aiApp: true,
  profile: { name: "AYNA সদস্য", avatar: "" },
  posts: [
    {
      id: "p1",
      author: "AYNA AI",
      text: "৫০০px স্কেলের ৩ডি মাউন্টেড AYNA BOOK ব্যাজ ও পূর্ণ মিডিয়া পোস্ট বক্স সক্রিয়।",
      audioUrl: "",
      videoUrl: "",
      isLive: false,
      likes: 5,
      reacts: { "❤️": 2, "🔥": 1 },
      comments: []
    }
  ],
  friends: [{ id: "f1", name: "Mahbub Alam", meta: "1 mutual friend" }],
  notifs: [{ id: "n1", text: "Firebase লাইভ ও লোকাল ফিড প্রস্তুত।" }]
};

const $ = (id) => document.getElementById(id);

function loadUI() {
  try {
    const d = JSON.parse(localStorage.getItem(UI_KEY) || "null");
    if (d) Object.assign(ui, d, { profile: { ...ui.profile, ...(d.profile || {}) } });
  } catch (_) {}
}

function saveUI() {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify(ui));
  } catch (_) {}
}

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2400);
}

function goPage(i) {
  ui.page = (i + 8) % 8;
  $("swipeTrack").style.transform = `translateX(-${ui.page * 12.5}%)`;
  document.querySelectorAll("#drawerNav .drawer-nav-btn").forEach((b, idx) => {
    b.classList.toggle("active", idx === ui.page);
  });
  document.querySelectorAll(".bottom-bar .tab-nav").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.idx) === ui.page);
  });
  saveUI();
}

function setDrawer(open) {
  $("drawer").classList.toggle("open", open);
  $("drawerBackdrop").classList.toggle("open", open);
}

function applyFlags() {
  document.body.dataset.theme = ui.theme;
  document.body.dataset.eyeProtect = String(ui.eye);
}

function renderProfile() {
  const init = (ui.profile.name || "A")[0].toUpperCase();
  const html = ui.profile.avatar ? `<img src="${ui.profile.avatar}" alt="">` : init;
  $("homeAvatar").innerHTML = html;
  $("profileAvatar").innerHTML = html;
  $("composerName").textContent = ui.profile.name;
  $("profileName").textContent = ui.profile.name;
}

function stopLiveCam() {
  if (liveStream) {
    liveStream.getTracks().forEach((tr) => tr.stop());
    liveStream = null;
  }
  draftMedia.isLive = false;
  $("liveCamBtn").classList.remove("live-on");
  $("liveCamBtn").textContent = "📡 লাইভ ভিডিও";
}

function renderComposerPreview() {
  const parts = [];
  if (draftMedia.isLive) {
    parts.push(`<div class="live-badge">🔴 LIVE ক্যামেরা চালু</div><video id="livePreviewVid" autoplay playsinline muted></video>`);
  }
  if (draftMedia.videoUrl) parts.push(`<video src="${draftMedia.videoUrl}" controls playsinline></video>`);
  if (draftMedia.audioUrl) parts.push(`<audio src="${draftMedia.audioUrl}" controls></audio>`);
  $("composerPreview").innerHTML = parts.join("");
  if (draftMedia.isLive && liveStream && $("livePreviewVid")) {
    $("livePreviewVid").srcObject = liveStream;
  }
}

function renderFeed() {
  $("feedList").innerHTML = ui.posts
    .map((p) => {
      const reacts = p.reacts || {};
      const reactChips = Object.entries(reacts)
        .map(([k, v]) => `<span class="react-chip">${k} ${v}</span>`)
        .join("");
      const commentsHtml = (p.comments || [])
        .map((c) => `<div class="status-line" style="margin-top:4px;">• ${c}</div>`)
        .join("");
      return `
        <article class="card" data-post-id="${p.id}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <strong>${p.author}</strong>
              ${p.isLive ? `<span class="live-badge" style="margin-left:6px;">🔴 LIVE</span>` : ""}
            </div>
            <div class="menu-wrap">
              <button class="gold-50-3d" type="button" data-dots="${p.id}">…</button>
              <div class="menu-pop top-pop hidden" id="pop-${p.id}">
                <button type="button" data-edit="${p.id}">✏️ সংশোধ</button>
                <button type="button" data-copy="${p.id}">📋 কপি</button>
                <button type="button" data-del="${p.id}">🗑️ ডিলেট</button>
              </div>
            </div>
          </div>
          ${p.text ? `<p style="margin:10px 0 6px;">${p.text}</p>` : ""}
          ${p.videoUrl ? `<video src="${p.videoUrl}" controls playsinline style="width:100%;border-radius:10px;margin-top:6px;"></video>` : ""}
          ${p.audioUrl ? `<audio src="${p.audioUrl}" controls style="width:100%;margin-top:6px;"></audio>` : ""}
          <div class="react-strip">${reactChips}</div>
          <div class="post-actions-bar">
            <button class="act-btn" type="button" data-like="${p.id}">👍 লাইক (${p.likes || 0})</button>
            <button class="act-btn" type="button" data-cmt-toggle="${p.id}">💬 কমেন্ট</button>
            <button class="act-btn" type="button" data-share="${p.id}">↗️ শেয়ার</button>
            <button class="act-btn" type="button" data-react-toggle="${p.id}">😍 রিয়েক্ট</button>
          </div>
          <div class="react-strip hidden" id="reacts-${p.id}">
            ${["👍", "❤️", "😂", "😮", "😢", "🔥"]
              .map((e) => `<button class="react-chip" type="button" data-react="${p.id}:${e}">${e}</button>`)
              .join("")}
          </div>
          <div class="hidden" id="cmt-box-${p.id}" style="margin-top:8px;">
            <div style="display:flex;gap:6px;">
              <input class="field" style="margin:0;" id="cmt-inp-${p.id}" placeholder="কমেন্ট লিখুন...">
              <button class="sec-btn" type="button" data-cmt-send="${p.id}">পাঠান</button>
            </div>
            ${commentsHtml}
          </div>
        </article>
      `;
    })
    .join("");

  const videos = ui.posts.filter((p) => p.videoUrl || p.isLive);
  $("reelsBox").innerHTML = videos.length
    ? videos
        .map(
          (v) => `<div class="card"><strong>${v.author}</strong><p>${v.text || ""}</p>${
            v.videoUrl
              ? `<video src="${v.videoUrl}" controls playsinline style="width:100%;border-radius:10px;"></video>`
              : `<div class="live-badge">🔴 লাইভ স্ট্রিম পোস্ট</div>`
          }</div>`
        )
        .join("")
    : `<div class="card"><span class="status-line">এখনো কোনো ভিডিও বা লাইভ পোস্ট নেই।</span></div>`;
}

function renderAux() {
  $("friendsBox").innerHTML = ui.friends
    .map((f) => `<div class="card"><strong>${f.name}</strong><div class="status-line">${f.meta}</div></div>`)
    .join("");
  $("notifBox").innerHTML = ui.notifs.map((n) => `<div class="card">${n.text}</div>`).join("");
}

function attachFirestore() {
  if (!db) return;
  unsubPosts?.();
  unsubMsgs?.();

  unsubPosts = onSnapshot(collection(db, "posts"), (snap) => {
    if (snap.empty) return;
    ui.posts = snap.docs
      .map((d) => ({ likes: 0, reacts: {}, comments: [], ...d.data(), id: d.id }))
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    saveUI();
    renderFeed();
  });

  unsubMsgs = onSnapshot(collection(db, "messages"), (snap) => {
    if (snap.empty) return;
    const msgs = snap.docs
      .map((d) => d.data())
      .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
    $("msgBox").innerHTML = msgs.map((m) => `<div><strong>${m.sender}:</strong> ${m.text}</div>`).join("");
  });
}

function initFirebase(cfg, notify = true) {
  if (!cfg?.apiKey || !cfg?.projectId) return;
  try {
    const app = getApps().length
      ? getApps()[0]
      : initializeApp({
          apiKey: cfg.apiKey,
          authDomain: cfg.authDomain || `${cfg.projectId}.firebaseapp.com`,
          projectId: cfg.projectId,
          appId: cfg.appId || ""
        });
    auth = getAuth(app);
    db = getFirestore(app);
    document.body.dataset.fbConnected = "true";
    $("fbStatusTxt").textContent = cfg.projectId;
    onAuthStateChanged(auth, (u) => {
      currentUser = u;
      if (u?.email) ui.profile.name = u.email.split("@")[0];
      renderProfile();
    });
    attachFirestore();
    if (notify) toast("Firebase সংযুক্ত");
  } catch (err) {
    toast(`Firebase ত্রুটি: ${err.message}`);
  }
}

function fileToDataUrl(file, maxBytes, cb) {
  if (!file) return;
  if (file.size > maxBytes) toast("বড় ফাইল; ছোট ফাইল ব্যবহার করলে সিঙ্ক সহজ হয়");
  const r = new FileReader();
  r.onload = () => cb(String(r.result || ""));
  r.readAsDataURL(file);
}

function bindEvents() {
  $("drawerOpenBtn").onclick = () => setDrawer(true);
  $("drawerOpenLogo").onclick = () => setDrawer(true);
  $("drawerCloseBtn").onclick = () => setDrawer(false);
  $("drawerBackdrop").onclick = () => setDrawer(false);

  document.querySelectorAll("[data-idx]").forEach((el) => {
    el.addEventListener("click", () => {
      goPage(Number(el.dataset.idx));
      setDrawer(false);
    });
  });

  $("aiAppBtn").onclick = () => { ui.aiApp = !ui.aiApp; saveUI(); toast(`AI অ্যাপ ${ui.aiApp ? "ON" : "OFF"}`); };
  $("themeBtn").onclick = () => { ui.theme = ui.theme === "dark" ? "light" : "dark"; applyFlags(); saveUI(); };
  $("eyeBtn").onclick = () => { ui.eye = !ui.eye; applyFlags(); saveUI(); };

  $("audioFileInp").onchange = (e) => fileToDataUrl(e.target.files?.[0], 2_000_000, (url) => { draftMedia.audioUrl = url; renderComposerPreview(); toast("অডিও যুক্ত"); });
  $("videoFileInp").onchange = (e) => fileToDataUrl(e.target.files?.[0], 4_000_000, (url) => { draftMedia.videoUrl = url; renderComposerPreview(); toast("ভিডিও যুক্ত"); });

  $("recAudioBtn").onclick = async () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      $("recAudioBtn").textContent = "⏺️ অডিও রেকর্ড";
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (ev) => audioChunks.push(ev.data);
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(audioChunks, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onload = () => { draftMedia.audioUrl = String(reader.result || ""); renderComposerPreview(); toast("অডিও রেকর্ড সংরক্ষিত"); };
        reader.readAsDataURL(blob);
      };
      mediaRecorder.start();
      $("recAudioBtn").textContent = "⏹️ রেকর্ড থামান";
    } catch (err) { toast(`মাইক ত্রুটি: ${err.message}`); }
  };

  $("liveCamBtn").onclick = async () => {
    if (draftMedia.isLive) { stopLiveCam(); renderComposerPreview(); return; }
    try {
      liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      draftMedia.isLive = true;
      $("liveCamBtn").classList.add("live-on");
      $("liveCamBtn").textContent = "⏹️ লাইভ বন্ধ";
      renderComposerPreview();
    } catch (err) { toast(`ক্যামেরা ত্রুটি: ${err.message}`); }
  };

  $("clearMediaBtn").onclick = () => { stopLiveCam(); draftMedia.audioUrl = ""; draftMedia.videoUrl = ""; renderComposerPreview(); };

  const compPop = $("composerDotsPop");
  $("composerDotsBtn").onclick = () => compPop.classList.toggle("hidden");
  $("composerFocusEdit").onclick = () => { $("quickPostInput").focus(); compPop.classList.add("hidden"); };
  $("composerCopyBtn").onclick = async () => { try { await navigator.clipboard.writeText($("quickPostInput").value); toast("কপি হয়েছে"); } catch (_) {} compPop.classList.add("hidden"); };
  $("composerClearBtn").onclick = () => { $("quickPostInput").value = ""; compPop.classList.add("hidden"); };

  $("publishBtn").onclick = async () => {
    const text = $("quickPostInput").value.trim();
    if (!text && !draftMedia.audioUrl && !draftMedia.videoUrl && !draftMedia.isLive) {
      return toast("লেখা, অডিও, ভিডিও বা লাইভ ভিডিও দিন");
    }
    const postObj = {
      id: `local-${Date.now()}`,
      author: ui.profile.name,
      text,
      audioUrl: draftMedia.audioUrl,
      videoUrl: draftMedia.videoUrl,
      isLive: draftMedia.isLive,
      likes: 0,
      reacts: {},
      comments: [],
      createdAtMs: Date.now()
    };
    ui.posts.unshift(postObj);
    saveUI(); renderFeed();
    $("quickPostInput").value = "";
    draftMedia.audioUrl = ""; draftMedia.videoUrl = "";
    stopLiveCam(); renderComposerPreview();
    toast("পোস্ট প্রকাশিত হয়েছে");

    if (db) {
      try {
        const ref = await addDoc(collection(db, "posts"), {
          author: postObj.author,
          text: postObj.text,
          audioUrl: postObj.audioUrl && postObj.audioUrl.length < 700_000 ? postObj.audioUrl : "",
          videoUrl: postObj.videoUrl && postObj.videoUrl.length < 700_000 ? postObj.videoUrl : "",
          isLive: postObj.isLive,
          likes: 0, reacts: {}, comments: [],
          createdAtMs: postObj.createdAtMs, createdAt: serverTimestamp()
        });
        postObj.id = ref.id; saveUI(); renderFeed();
      } catch (err) { $("postStatusTxt").textContent = `লোকাল সংরক্ষিত (${err.message})`; }
    }
  };

  $("feedList").addEventListener("click", async (e) => {
    const t = e.target;
    if (t.dataset.dots) {
      document.querySelectorAll(".menu-pop.top-pop").forEach((m) => { if (m.id !== `pop-${t.dataset.dots}`) m.classList.add("hidden"); });
      $(`pop-${t.dataset.dots}`)?.classList.toggle("hidden");
    } else if (t.dataset.edit) {
      const p = ui.posts.find((x) => String(x.id) === t.dataset.edit);
      const next = p && prompt("সংশোধ করুন:", p.text);
      if (next && next.trim()) {
        p.text = next.trim(); saveUI(); renderFeed();
        if (db && !String(p.id).startsWith("local-")) { try { await updateDoc(doc(db, "posts", p.id), { text: p.text }); } catch (_) {} }
      }
    } else if (t.dataset.copy) {
      const p = ui.posts.find((x) => String(x.id) === t.dataset.copy);
      if (p) { try { await navigator.clipboard.writeText(p.text || ""); toast("কপি হয়েছে"); } catch (_) {} }
    } else if (t.dataset.del) {
      const id = t.dataset.del;
      ui.posts = ui.posts.filter((x) => String(x.id) !== id); saveUI(); renderFeed();
      if (db && !id.startsWith("local-")) { try { await deleteDoc(doc(db, "posts", id)); } catch (_) {} }
    } else if (t.dataset.like) {
      const p = ui.posts.find((x) => String(x.id) === t.dataset.like);
      if (p) { p.likes = (p.likes || 0) + 1; saveUI(); renderFeed(); }
    } else if (t.dataset.cmtToggle) {
      $(`cmt-box-${t.dataset.cmtToggle}`)?.classList.toggle("hidden");
    } else if (t.dataset.cmtSend) {
      const id = t.dataset.cmtSend;
      const inp = $(`cmt-inp-${id}`);
      const p = ui.posts.find((x) => String(x.id) === id);
      if (p && inp?.value.trim()) { p.comments = [...(p.comments || []), inp.value.trim()]; saveUI(); renderFeed(); }
    } else if (t.dataset.share) {
      const p = ui.posts.find((x) => String(x.id) === t.dataset.share);
      if (navigator.share && p) { try { await navigator.share({ text: p.text || "AYNA BOOK" }); } catch (_) {} } else toast("শেয়ার প্রস্তুত");
    } else if (t.dataset.reactToggle) {
      $(`reacts-${t.dataset.reactToggle}`)?.classList.toggle("hidden");
    } else if (t.dataset.react) {
      const [id, emo] = t.dataset.react.split(":");
      const p = ui.posts.find((x) => String(x.id) === id);
      if (p) { p.reacts = p.reacts || {}; p.reacts[emo] = (p.reacts[emo] || 0) + 1; saveUI(); renderFeed(); }
    }
  });

  $("regPhotoFile").onchange = (e) => fileToDataUrl(e.target.files?.[0], 800_000, (url) => { ui.profile.avatar = url; saveUI(); renderProfile(); });
  $("regForm").onsubmit = async (e) => {
    e.preventDefault(); ui.profile.name = $("regName").value.trim(); saveUI(); renderProfile();
    if (!auth) return toast("লোকাল প্রোফাইল সংরক্ষিত");
    try { await createUserWithEmailAndPassword(auth, $("regEmail").value.trim(), $("regPass").value); goPage(2); toast("রেজিস্ট্রেশন সম্পন্ন"); } catch (err) { toast(err.message); }
  };
  $("loginForm").onsubmit = async (e) => {
    e.preventDefault(); if (!auth) return toast("আগে Firebase যুক্ত করুন");
    try { await signInWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginPass").value); goPage(0); toast("লগইন সফল"); } catch (err) { toast(err.message); }
  };
  document.querySelectorAll("[data-reset-src]").forEach((b) => { b.onclick = () => { $("resetSource").textContent = b.dataset.resetSrc === "reg" ? "রেজিস্ট্রেশন" : "লগইন"; $("resetBox").classList.remove("hidden"); }; });
  $("resetCancelBtn").onclick = () => $("resetBox").classList.add("hidden");
  $("resetForm").onsubmit = async (e) => {
    e.preventDefault(); if (!auth) return toast("আগে Firebase যুক্ত করুন");
    try { await sendPasswordResetEmail(auth, $("resetEmail").value.trim()); $("resetBox").classList.add("hidden"); toast("রিসেট ইমেইল পাঠানো হয়েছে"); } catch (err) { toast(err.message); }
  };

  $("fbConnectBtn").onclick = () => {
    const cfg = { apiKey: $("fbApiKey").value.trim(), authDomain: $("fbAuthDomain").value.trim(), projectId: $("fbProjectId").value.trim(), appId: $("fbAppId").value.trim() };
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); initFirebase(cfg, true);
  };

  $("msgForm").onsubmit = async (e) => {
    e.preventDefault(); const inp = $("msgInp"); const text = inp.value.trim(); if (!text) return; inp.value = "";
    $("msgBox").innerHTML += `<div><strong>${ui.profile.name}:</strong> ${text}</div>`;
    if (db) { try { await addDoc(collection(db, "messages"), { sender: ui.profile.name, text, createdAtMs: Date.now(), createdAt: serverTimestamp() }); } catch (_) {} }
  };

  let sx = 0;
  const shell = $("swipeShell");
  shell.addEventListener("touchstart", (e) => { sx = e.changedTouches[0].clientX; }, { passive: true });
  shell.addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 70) goPage(ui.page + (dx < 0 ? 1 : -1)); }, { passive: true });
}

loadUI(); applyFlags(); renderProfile(); renderComposerPreview(); renderFeed(); renderAux(); bindEvents(); goPage(ui.page);

try {
  const cfg = JSON.parse(localStorage.getItem(CFG_KEY) || "null");
  if (cfg?.apiKey && cfg?.projectId) {
    $("fbApiKey").value = cfg.apiKey; $("fbAuthDomain").value = cfg.authDomain || ""; $("fbProjectId").value = cfg.projectId; $("fbAppId").value = cfg.appId || "";
    initFirebase(cfg, false);
  }
} catch (_) {}