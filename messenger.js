// messenger.js — AYNA BOOK Direct Friends, Messaging, Live Translation & WebRTC Calls

import {
  ref as dbRef,
  push,
  set,
  onValue,
  query,
  limitToLast,
  update
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

const DEFAULT_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" }
];

export function buildThreadId(uidA, uidB) {
  return [String(uidA || "guest"), String(uidB || "peer")].sort().join("__");
}

export class AynaMessengerEngine {
  constructor({ db, authManager, onToast, onStateChange } = {}) {
    this.db = db;
    this.authManager = authManager;
    this.onToast = onToast || (() => {});
    this.onStateChange = onStateChange || (() => {});

    this.activePeer = null;
    this.activeThreadId = null;
    this.unsubscribeMessages = null;
    this.unsubscribeFriends = null;
    this.unsubscribeSignaling = null;

    this.localStream = null;
    this.remoteStream = null;
    this.pc = null;
    this.iceServers = [...DEFAULT_ICE_SERVERS];
    this.qualityProfile = "UHD"; // "ECO" | "HD" | "UHD"
    this.pendingCandidates = [];
    this.remoteDescSet = false;
  }

  setIceServers(servers = []) {
    if (Array.isArray(servers) && servers.length > 0) {
      this.iceServers = servers;
    }
  }

  setQualityProfile(profile = "UHD") {
    this.qualityProfile = ["ECO", "HD", "UHD"].includes(profile) ? profile : "UHD";
    this.onStateChange({ qualityProfile: this.qualityProfile });
  }

  _videoConstraints() {
    if (this.qualityProfile === "ECO") {
      return { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 } };
    }
    if (this.qualityProfile === "HD") {
      return { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
    }
    return { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
  }

  _me() {
    const s = this.authManager?.getSessionSnapshot?.() || {};
    return {
      uid: s.uid || "local_guest",
      label: s.email || s.displayName || "AYNA BOOK"
    };
  }

  subscribeFriends(callback) {
    const me = this._me();
    const localKey = `ayna_friends_${me.uid}`;

    const readLocal = () => {
      try { return JSON.parse(localStorage.getItem(localKey) || "[]"); } catch { return []; }
    };
    callback(readLocal());

    if (!this.db || me.uid === "local_guest") return;

    this.unsubscribeFriends?.();
    const ref = dbRef(this.db, `friends/${me.uid}`);
    this.unsubscribeFriends = onValue(ref, (snap) => {
      const val = snap.val() || {};
      const list = Object.entries(val).map(([uid, info]) => ({ uid, ...info }));
      localStorage.setItem(localKey, JSON.stringify(list));
      callback(list);
    });
  }

  async addFriend({ peerUid, peerHandle }) {
    const cleanHandle = String(peerHandle || "").trim().toLowerCase();
    const cleanUid = String(peerUid || cleanHandle).replace(/[^a-zA-Z0-9_-]/g, "_");
    if (!cleanUid) throw new Error("বন্ধুর ID বা ইমেইল দিন।");

    const me = this._me();
    const record = {
      uid: cleanUid,
      handle: cleanHandle || cleanUid,
      addedBy: me.uid,
      addedAt: Date.now()
    };

    const localKey = `ayna_friends_${me.uid}`;
    const existing = (() => {
      try { return JSON.parse(localStorage.getItem(localKey) || "[]"); } catch { return []; }
    })();
    const next = [record, ...existing.filter((x) => x.uid !== cleanUid)];
    localStorage.setItem(localKey, JSON.stringify(next));

    if (this.db && me.uid !== "local_guest") {
      await set(dbRef(this.db, `friends/${me.uid}/${cleanUid}`), record);
    }
    this.onToast("Messenger", `${record.handle} যুক্ত হয়েছে`);
    return next;
  }

  openThread(peer, onMessages) {
    this.activePeer = peer;
    const me = this._me();
    this.activeThreadId = buildThreadId(me.uid, peer.uid);
    const localKey = `ayna_dm_${this.activeThreadId}`;

    this.unsubscribeMessages?.();
    this.unsubscribeSignaling?.();

    const readLocal = () => {
      try { return JSON.parse(localStorage.getItem(localKey) || "[]"); } catch { return []; }
    };
    onMessages(readLocal());

    if (this.db) {
      const q = query(dbRef(this.db, `threads/${this.activeThreadId}/messages`), limitToLast(60));
      this.unsubscribeMessages = onValue(q, (snap) => {
        const val = snap.val() || {};
        const list = Object.entries(val).map(([id, m]) => ({ id, ...m }));
        localStorage.setItem(localKey, JSON.stringify(list));
        onMessages(list);
      });

      this._listenCallSignaling();
    }

    this.onStateChange({ activePeer: peer, threadId: this.activeThreadId });
  }

  async sendMessage({ text = "", mediaUrl = "", mediaType = "", targetLang = "", translateFn = null }) {
    if (!this.activeThreadId) throw new Error("আগে একজন বন্ধু নির্বাচন করুন।");
    const cleanText = String(text || "").trim();
    if (!cleanText && !mediaUrl) return;

    const me = this._me();
    let translatedText = "";
    if (cleanText && targetLang && typeof translateFn === "function") {
      try {
        translatedText = await translateFn(cleanText, targetLang);
      } catch {
        translatedText = "";
      }
    }

    const msg = {
      senderUid: me.uid,
      senderLabel: me.label,
      text: cleanText,
      translatedText,
      targetLang: targetLang || "",
      mediaUrl,
      mediaType,
      createdAt: Date.now()
    };

    const localKey = `ayna_dm_${this.activeThreadId}`;
    const existing = (() => {
      try { return JSON.parse(localStorage.getItem(localKey) || "[]"); } catch { return []; }
    })();
    existing.push({ id: `local_${Date.now()}`, ...msg });
    localStorage.setItem(localKey, JSON.stringify(existing));

    if (this.db) {
      await push(dbRef(this.db, `threads/${this.activeThreadId}/messages`), msg);
    }
  }

  async startCall({ video = true, localVideoEl, remoteVideoEl } = {}) {
    if (!this.activeThreadId) {
      this.onToast("Call", "আগে একজন বন্ধু নির্বাচন করুন।");
      return;
    }

    await this.hangup(false);

    const constraints = {
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: video ? this._videoConstraints() : false
    };

    this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
    if (localVideoEl) localVideoEl.srcObject = this.localStream;

    this.remoteStream = new MediaStream();
    if (remoteVideoEl) remoteVideoEl.srcObject = this.remoteStream;

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pc = pc;
    this.pendingCandidates = [];
    this.remoteDescSet = false;

    this.localStream.getTracks().forEach((track) => pc.addTrack(track, this.localStream));

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((t) => this.remoteStream.addTrack(t));
    };

    const me = this._me();
    const signalRoot = `calls/${this.activeThreadId}`;

    pc.onicecandidate = async (event) => {
      if (event.candidate && this.db) {
        await push(dbRef(this.db, `${signalRoot}/candidates/${me.uid}`), event.candidate.toJSON()).catch(() => {});
      }
    };

    pc.oniceconnectionstatechange = async () => {
      const state = pc.iceConnectionState;
      this.onStateChange({ callState: `ICE: ${state}` });
      if (state === "failed" || state === "disconnected") {
        try {
          if (typeof pc.restartIce === "function") pc.restartIce();
          const offer = await pc.createOffer({ iceRestart: true });
          await pc.setLocalDescription(offer);
          if (this.db) {
            await set(dbRef(this.db, `${signalRoot}/offer`), {
              from: me.uid,
              type: offer.type,
              sdp: offer.sdp,
              ts: Date.now()
            });
          }
        } catch (_) {}
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    if (this.db) {
      await set(dbRef(this.db, `${signalRoot}/offer`), {
        from: me.uid,
        video,
        quality: this.qualityProfile,
        type: offer.type,
        sdp: offer.sdp,
        ts: Date.now()
      });
    }

    this.onStateChange({ callState: `Calling (${this.qualityProfile})...` });
  }

  _listenCallSignaling() {
    if (!this.db || !this.activeThreadId) return;
    const me = this._me();
    const signalRoot = `calls/${this.activeThreadId}`;

    this.unsubscribeSignaling = onValue(dbRef(this.db, signalRoot), async (snap) => {
      const data = snap.val();
      if (!data || !this.pc) return;

      if (data.answer && data.answer.from !== me.uid && !this.pc.currentRemoteDescription) {
        await this.pc.setRemoteDescription(new RTCSessionDescription(data.answer)).catch(() => {});
        this.remoteDescSet = true;
        for (const c of this.pendingCandidates) {
          await this.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
        }
        this.pendingCandidates = [];
      }

      const candGroups = data.candidates || {};
      for (const [senderUid, items] of Object.entries(candGroups)) {
        if (senderUid === me.uid) continue;
        for (const c of Object.values(items || {})) {
          if (this.remoteDescSet) {
            await this.pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          } else {
            this.pendingCandidates.push(c);
          }
        }
      }
    });
  }

  async answerIncomingOffer({ video = true, localVideoEl, remoteVideoEl } = {}) {
    if (!this.db || !this.activeThreadId) return;
    const me = this._me();
    const signalRoot = `calls/${this.activeThreadId}`;

    let offerData = null;
    await new Promise((resolve) => {
      onValue(dbRef(this.db, `${signalRoot}/offer`), (snap) => {
        offerData = snap.val();
        resolve();
      }, { onlyOnce: true });
    });

    if (!offerData || offerData.from === me.uid) {
      return this.onToast("Call", "কোনো ইনকামিং কল অফার নেই।");
    }

    await this.hangup(false);
    this.localStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
      video: video ? this._videoConstraints() : false
    });
    if (localVideoEl) localVideoEl.srcObject = this.localStream;

    this.remoteStream = new MediaStream();
    if (remoteVideoEl) remoteVideoEl.srcObject = this.remoteStream;

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pc = pc;
    this.localStream.getTracks().forEach((t) => pc.addTrack(t, this.localStream));
    pc.ontrack = (ev) => ev.streams[0]?.getTracks().forEach((t) => this.remoteStream.addTrack(t));
    pc.onicecandidate = async (ev) => {
      if (ev.candidate) {
        await push(dbRef(this.db, `${signalRoot}/candidates/${me.uid}`), ev.candidate.toJSON()).catch(() => {});
      }
    };

    await pc.setRemoteDescription(new RTCSessionDescription(offerData));
    this.remoteDescSet = true;
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    await set(dbRef(this.db, `${signalRoot}/answer`), {
      from: me.uid,
      type: answer.type,
      sdp: answer.sdp,
      ts: Date.now()
    });
    this.onStateChange({ callState: "Connected" });
  }

  async hangup(clearRemote = true) {
    this.localStream?.getTracks().forEach((t) => t.stop());
    this.localStream = null;
    this.remoteStream = null;
    this.pc?.close();
    this.pc = null;
    this.pendingCandidates = [];
    this.remoteDescSet = false;

    if (clearRemote && this.db && this.activeThreadId) {
      await update(dbRef(this.db, `calls/${this.activeThreadId}`), { offer: null, answer: null }).catch(() => {});
    }
    this.onStateChange({ callState: "Idle" });
  }

  destroy() {
    this.hangup(false);
    this.unsubscribeMessages?.();
    this.unsubscribeFriends?.();
    this.unsubscribeSignaling?.();
  }
}