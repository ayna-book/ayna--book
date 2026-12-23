import { getDatabase, ref as dbRef, push, set, update, remove, onValue } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

const STORAGE_KEY = "ayna_messenger_pro_v1";
const DB_NAME = "ayna_messenger_media_v1";
const STORE_NAME = "blobs";

const LANG_MAP = {
  "en-US": { translate: "en", label: "English" },
  "ar-SA": { translate: "ar", label: "العربية" },
  "hi-IN": { translate: "hi", label: "हिन्दी" },
  "es-ES": { translate: "es", label: "Español" },
  "ur-PK": { translate: "ur", label: "اردو" },
  "bn-BD": { translate: "bn", label: "বাংলা" }
};

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function speakText(text, lang = "en-US") {
  if (!("speechSynthesis" in window) || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text).slice(0, 600));
    u.lang = lang;
    speechSynthesis.speak(u);
  } catch (_) {}
}

// IndexedDB দিয়ে অডিও/ভিডিও ব্লব সংরক্ষণ (রিফ্রেশে হারাবে না)
const BlobStore = {
  open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },
  async put(key, blob) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(blob, key);
      tx.oncomplete = () => resolve(key);
      tx.onerror = () => reject(tx.error);
    });
  },
  async get(key) {
    const db = await this.open();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }
};

// অটো অনুবাদক (MyMemory -> LibreTranslate ফলব্যাক)
async function translateAuto(text, sourceLang = "bn", targetLang = "en") {
  const clean = String(text || "").trim();
  if (!clean || sourceLang === targetLang) return clean;

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(`${sourceLang}|${targetLang}`)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      const out = data?.responseData?.translatedText;
      if (out && !/MYMEMORY WARNING/i.test(out)) return out;
    }
  } catch (_) {}

  try {
    const res = await fetch("https://libretranslate.de/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: clean, source: sourceLang, target: targetLang, format: "text" })
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.translatedText) return data.translatedText;
    }
  } catch (_) {}

  return clean;
}

class MessengerPro {
  constructor() {
    this.state = { room: "global-room", messages: [] };
    this.pendingMedia = null; // { blobKey, mime, name, url }
    this.recorder = null;
    this.recChunks = [];
    this.localStream = null;
    this.peer = null;
    this.recognition = null;
    this.db = null;
  }

  getDb() {
    if (this.db) return this.db;
    const app = window.AynaBook?.app;
    if (!app) return null;
    this.db = getDatabase(app);
    return this.db;
  }

  saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (_) {}
  }

  loadLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (raw && Array.isArray(raw.messages)) this.state = raw;
    } catch (_) {}
  }

  mountUI() {
    const dmPage = document.querySelector('#pagesTrack > .page[data-title="DM"]');
    const card = dmPage?.querySelector(".card");
    const listEl = document.getElementById("dmMessages");
    const inputEl = document.getElementById("dmInput");
    const sendBtn = document.getElementById("dmSendBtn");
    if (!card || !listEl || !inputEl || !sendBtn) return;

    card.querySelectorAll(".mpro-panel, .mpro-callbox").forEach((n) => n.remove());

    const panel = document.createElement("div");
    panel.className = "mpro-panel";
    panel.style.cssText = "display:flex;flex-direction:column;gap:8px;margin-bottom:10px;";
    panel.innerHTML = `
      <div class="row" style="gap:6px;flex-wrap:wrap;">
        <input id="mproRoomInput" value="${esc(this.state.room)}" placeholder="রুম/গ্রাহক ID" style="max-width:150px;padding:7px 9px" />
        <select id="mproTargetLang" style="padding:7px 9px;background:#000;color:#fff;border:1px solid #f5c400;border-radius:10px">
          <option value="en-US">অনুবাদ: English</option>
          <option value="ar-SA">অনুবাদ: العربية</option>
          <option value="hi-IN">অনুবাদ: हिन्दी</option>
          <option value="es-ES">অনুবাদ: Español</option>
          <option value="ur-PK">অনুবাদ: اردو</option>
          <option value="bn-BD">অনুবাদ: বাংলা</option>
        </select>
        <button id="mproVoiceSpeakBtn" class="gold" type="button" style="padding:7px 10px">🗣️ বাংলা বলুন → অনুবাদ</button>
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap;">
        <input id="mproFileInput" type="file" accept="image/*,audio/*,video/*" style="max-width:210px;padding:6px" />
        <button id="mproRecAudioBtn" type="button" style="padding:7px 10px">🎙️ অডিও</button>
        <button id="mproRecVideoBtn" type="button" style="padding:7px 10px">🎥 ভিডিও</button>
        <button id="mproAudioCallBtn" type="button" style="padding:7px 10px">📞 অডিও কল</button>
        <button id="mproVideoCallBtn" class="gold" type="button" style="padding:7px 10px">📹 ভিডিও কল</button>
        <button id="mproHangupBtn" type="button" style="padding:7px 10px">📴 কল শেষ</button>
      </div>
      <div id="mproStatus" class="muted">প্রস্তুত: লেখা, অডিও, ভিডিও, কল, লাইক/রিয়্যাক্ট/শেয়ার ও অটো অনুবাদ</div>
    `;

    const callBox = document.createElement("div");
    callBox.className = "mpro-callbox grid-2";
    callBox.style.cssText = "display:none;margin-bottom:10px;gap:8px;";
    callBox.innerHTML = `
      <video id="mproLocalVideo" autoplay muted playsinline style="width:100%;border-radius:12px;background:#000;max-height:180px"></video>
      <video id="mproRemoteVideo" autoplay playsinline style="width:100%;border-radius:12px;background:#000;max-height:180px"></video>
    `;

    card.insertBefore(panel, listEl);
    card.insertBefore(callBox, listEl);

    const freshSend = sendBtn.cloneNode(true);
    sendBtn.replaceWith(freshSend);

    freshSend.addEventListener("click", () => this.sendMessage(inputEl));
    document.getElementById("mproRoomInput")?.addEventListener("change", (e) => {
      this.state.room = (e.target.value || "global-room").trim();
      this.saveLocal();
      this.subscribeRoom();
      this.render();
    });
    document.getElementById("mproFileInput")?.addEventListener("change", (e) => this.attachFile(e.target.files?.[0]));
    document.getElementById("mproRecAudioBtn")?.addEventListener("click", (e) => this.toggleRecord("audio", e.currentTarget));
    document.getElementById("mproRecVideoBtn")?.addEventListener("click", (e) => this.toggleRecord("video", e.currentTarget));
    document.getElementById("mproAudioCallBtn")?.addEventListener("click", () => this.startCall(false));
    document.getElementById("mproVideoCallBtn")?.addEventListener("click", () => this.startCall(true));
    document.getElementById("mproHangupBtn")?.addEventListener("click", () => this.hangupCall());
    document.getElementById("mproVoiceSpeakBtn")?.addEventListener("click", () => this.voiceTranslateAndSend(inputEl));

    listEl.addEventListener("click", (e) => this.handleMessageAction(e));
  }

  setStatus(msg) {
    const el = document.getElementById("mproStatus");
    if (el) el.textContent = msg;
  }

  async attachFile(file) {
    if (!file) return;
    const key = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await BlobStore.put(key, file);
    this.pendingMedia = { blobKey: key, mime: file.type, name: file.name, url: URL.createObjectURL(file) };
    this.setStatus(`সংযুক্ত: ${file.name}`);
  }

  async toggleRecord(mode, btn) {
    if (!this.recorder || this.recorder.state === "inactive") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(
          mode === "video" ? { video: true, audio: true } : { audio: true }
        );
        this.recChunks = [];
        this.recorder = new MediaRecorder(stream);
        this.recorder.ondataavailable = (ev) => { if (ev.data.size) this.recChunks.push(ev.data); };
        this.recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const mime = mode === "video" ? "video/webm" : "audio/webm";
          const blob = new Blob(this.recChunks, { type: mime });
          const key = `m_${Date.now()}`;
          await BlobStore.put(key, blob);
          this.pendingMedia = { blobKey: key, mime, name: `${mode}_${Date.now()}.webm`, url: URL.createObjectURL(blob) };
          this.setStatus(`${mode === "video" ? "ভিডিও" : "অডিও"} রেকর্ড সংরক্ষিত — পাঠান চাপুন।`);
        };
        this.recorder.start();
        btn.textContent = "⏹️ থামুন";
      } catch (err) {
        this.setStatus(`রেকর্ডিং ত্রুটি: ${err.message}`);
      }
    } else {
      this.recorder.stop();
      btn.textContent = mode === "video" ? "🎥 ভিডিও" : "🎙️ অডিও";
    }
  }

  async voiceTranslateAndSend(inputEl) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      this.setStatus("এই ব্রাউজারে SpeechRecognition নেই; টেক্সট লিখে পাঠান।");
      return;
    }
    const rec = new SR();
    rec.lang = "bn-BD";
    rec.interimResults = false;
    this.setStatus("বাংলায় কথা বলুন...");
    rec.onresult = async (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || "";
      if (!spoken) return;
      inputEl.value = spoken;
      await this.sendMessage(inputEl, true);
    };
    rec.onerror = (ev) => this.setStatus(`ভয়েস ত্রুটি: ${ev.error}`);
    rec.start();
  }

  async sendMessage(inputEl, speakTranslated = false) {
    const text = (inputEl.value || "").trim();
    if (!text && !this.pendingMedia) {
      this.setStatus("মেসেজ বা অডিও/ভিডিও দিন।");
      return;
    }

    const targetLangKey = document.getElementById("mproTargetLang")?.value || "en-US";
    const targetCode = LANG_MAP[targetLangKey]?.translate || "en";
    const translatedText = text ? await translateAuto(text, "bn", targetCode) : "";

    const author = window.AynaBook?.authCtl?.readProfile?.()?.name || "Member";
    const msg = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      room: this.state.room,
      by: author,
      text,
      translatedText,
      targetLang: targetLangKey,
      mediaKey: this.pendingMedia?.blobKey || "",
      mediaMime: this.pendingMedia?.mime || "",
      mediaUrl: this.pendingMedia?.url || "",
      likes: 0,
      reactions: { "👍": 0, "❤️": 0, "😂": 0 },
      shares: 0,
      comments: [],
      createdAt: Date.now()
    };

    this.state.messages.push(msg);
    this.saveLocal();
    await this.render();

    const db = this.getDb();
    if (db) {
      try {
        const nodeRef = push(dbRef(db, `messenger/${this.state.room}`));
        await set(nodeRef, {
          ...msg,
          id: nodeRef.key,
          mediaUrl: "" // blob URL অন্য ডিভাইসে কাজ করে না
        });
        this.setStatus("পাঠানো ও সংরক্ষিত হয়েছে।");
      } catch (err) {
        this.setStatus(`RTDB ব্লক (${err.code || err.message}) — লোকাল/IndexedDB-তে সংরক্ষিত।`);
      }
    }

    if (speakTranslated && translatedText) {
      speakText(translatedText, targetLangKey);
    }

    inputEl.value = "";
    this.pendingMedia = null;
    const fileInput = document.getElementById("mproFileInput");
    if (fileInput) fileInput.value = "";
  }

  async startCall(withVideo) {
    try {
      const box = document.querySelector(".mpro-callbox");
      if (box) box.style.display = "grid";
      this.localStream = await navigator.mediaDevices.getUserMedia({ video: withVideo, audio: true });
      const localVid = document.getElementById("mproLocalVideo");
      if (localVid) localVid.srcObject = this.localStream;

      this.peer = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
      });
      this.localStream.getTracks().forEach((t) => this.peer.addTrack(t, this.localStream));
      this.peer.ontrack = (ev) => {
        const remoteVid = document.getElementById("mproRemoteVideo");
        if (remoteVid && ev.streams[0]) remoteVid.srcObject = ev.streams[0];
      };

      const offer = await this.peer.createOffer();
      await this.peer.setLocalDescription(offer);

      const db = this.getDb();
      if (db) {
        await set(dbRef(db, `calls/${this.state.room}/offer`), {
          type: offer.type,
          sdp: offer.sdp,
          at: Date.now()
        });
      }
      this.setStatus(withVideo ? "ভিডিও কল সিগন্যাল পাঠানো হয়েছে..." : "অডিও কল সিগন্যাল পাঠানো হয়েছে...");
    } catch (err) {
      this.setStatus(`কল শুরু করা যায়নি: ${err.message}`);
    }
  }

  hangupCall() {
    this.localStream?.getTracks()?.forEach((t) => t.stop());
    this.localStream = null;
    this.peer?.close();
    this.peer = null;
    const box = document.querySelector(".mpro-callbox");
    if (box) box.style.display = "none";
    this.setStatus("কল শেষ হয়েছে।");
  }

  subscribeRoom() {
    const db = this.getDb();
    if (!db) return;
    onValue(dbRef(db, `messenger/${this.state.room}`), async (snap) => {
      const val = snap.val() || {};
      const remoteList = Object.entries(val).map(([k, v]) => ({ ...v, id: v?.id || k }));
      if (!remoteList.length) return;
      const localByKey = new Map(this.state.messages.filter((m) => m.mediaKey).map((m) => [m.mediaKey, m]));
      for (const item of remoteList) {
        if (item.mediaKey && localByKey.has(item.mediaKey)) {
          item.mediaUrl = localByKey.get(item.mediaKey).mediaUrl;
        }
      }
      this.state.messages = remoteList;
      this.saveLocal();
      await this.render();
    }, () => {});
  }

  async handleMessageAction(e) {
    const card = e.target.closest("[data-msg-id]");
    if (!card) return;
    const id = card.dataset.msgId;
    const msg = this.state.messages.find((m) => m.id === id);
    if (!msg) return;

    const act = e.target.dataset.mact;
    if (!act) return;

    if (act === "like") {
      msg.likes = (msg.likes || 0) + 1;
    } else if (act === "react") {
      const em = e.target.dataset.em || "👍";
      msg.reactions = { ...(msg.reactions || {}), [em]: ((msg.reactions || {})[em] || 0) + 1 };
    } else if (act === "share") {
      msg.shares = (msg.shares || 0) + 1;
      const payload = `${msg.by}: ${msg.text || ""} ${msg.translatedText ? `(${msg.translatedText})` : ""}`.trim();
      if (navigator.share) {
        await navigator.share({ title: "AYNA BOOK Messenger", text: payload, url: location.href }).catch(() => {});
      } else {
        await navigator.clipboard?.writeText(payload).catch(() => {});
        this.setStatus("মেসেজ শেয়ারের জন্য কপি হয়েছে।");
      }
    } else if (act === "speak") {
      speakText(msg.translatedText || msg.text, msg.targetLang || "bn-BD");
      return;
    } else if (act === "edit") {
      const next = prompt("মেসেজ সংশোধন করুন:", msg.text || "");
      if (next === null) return;
      msg.text = next;
      const targetCode = LANG_MAP[msg.targetLang || "en-US"]?.translate || "en";
      msg.translatedText = next ? await translateAuto(next, "bn", targetCode) : "";
    } else if (act === "delete") {
      this.state.messages = this.state.messages.filter((m) => m.id !== id);
      this.saveLocal();
      const db = this.getDb();
      if (db) remove(dbRef(db, `messenger/${this.state.room}/${id}`)).catch(() => {});
      await this.render();
      return;
    }

    this.saveLocal();
    const db = this.getDb();
    if (db) {
      update(dbRef(db, `messenger/${this.state.room}/${id}`), {
        text: msg.text,
        translatedText: msg.translatedText,
        likes: msg.likes,
        reactions: msg.reactions,
        shares: msg.shares
      }).catch(() => {});
    }
    await this.render();
  }

  async render() {
    const listEl = document.getElementById("dmMessages");
    if (!listEl) return;
    const items = this.state.messages.filter((m) => (m.room || "global-room") === this.state.room);
    if (!items.length) {
      listEl.innerHTML = `<div class="muted">এই রুমে কোনো মেসেজ নেই।</div>`;
      return;
    }

    const htmlParts = [];
    for (const m of items) {
      let url = m.mediaUrl || "";
      if (!url && m.mediaKey) {
        const blob = await BlobStore.get(m.mediaKey);
        if (blob) url = URL.createObjectURL(blob);
      }
      const mediaHtml = url
        ? (m.mediaMime?.startsWith("video/")
            ? `<video controls preload="metadata" src="${esc(url)}" style="width:100%;border-radius:10px;margin-top:6px;max-height:260px"></video>`
            : m.mediaMime?.startsWith("audio/")
              ? `<audio controls preload="metadata" src="${esc(url)}" style="width:100%;margin-top:6px"></audio>`
              : `<img src="${esc(url)}" alt="" style="max-width:100%;border-radius:10px;margin-top:6px" />`)
        : "";

      const r = m.reactions || {};
      htmlParts.push(`
        <article class="card" data-msg-id="${esc(m.id)}" style="padding:10px;margin-bottom:8px;background:#050505">
          <div style="display:flex;justify-content:space-between;gap:8px">
            <strong>${esc(m.by || "Member")}</strong>
            <div class="row" style="gap:4px">
              <button type="button" data-mact="speak" style="padding:4px 8px;font-size:12px">🔊</button>
              <button type="button" data-mact="edit" style="padding:4px 8px;font-size:12px">✏️</button>
              <button type="button" data-mact="delete" style="padding:4px 8px;font-size:12px">🗑️</button>
            </div>
          </div>
          ${m.text ? `<div style="margin-top:6px;white-space:pre-line">${esc(m.text)}</div>` : ""}
          ${m.translatedText ? `<div class="muted" style="margin-top:4px;color:#ffe066">🌐 ${esc(m.translatedText)}</div>` : ""}
          ${mediaHtml}
          <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">
            <button type="button" data-mact="like" style="padding:5px 8px;font-size:12px">Like (${m.likes || 0})</button>
            <button type="button" data-mact="react" data-em="👍" style="padding:5px 8px;font-size:12px">👍 ${r["👍"] || 0}</button>
            <button type="button" data-mact="react" data-em="❤️" style="padding:5px 8px;font-size:12px">❤️ ${r["❤️"] || 0}</button>
            <button type="button" data-mact="react" data-em="😂" style="padding:5px 8px;font-size:12px">😂 ${r["😂"] || 0}</button>
            <button type="button" data-mact="share" style="padding:5px 8px;font-size:12px">Share (${m.shares || 0})</button>
          </div>
        </article>
      `);
    }
    listEl.innerHTML = htmlParts.join("");
  }

  async init() {
    this.loadLocal();
    this.mountUI();
    this.subscribeRoom();
    await this.render();
  }
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    const mp = new MessengerPro();
    window.AynaMessengerPro = mp;
    mp.init();
  }, 350);
});