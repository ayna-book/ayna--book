export function buildPairId(uidA, uidB) {
  return [String(uidA), String(uidB)].sort().join("__");
}

export class AynaMessenger {
  constructor({ db, auth, iceServers = [{ urls: "stun:stun.l.google.com:19302" }] }) {
    this.db = db;
    this.auth = auth;
    this.iceServers = iceServers;
    this.pc = null;
    this.localStream = null;
    this.callUnsub = null;
  }

  async sendConnectionRequest(toUid) {
    const fromUid = this.auth?.currentUser?.uid;
    if (!fromUid || !toUid || fromUid === toUid) {
      throw new Error("Valid authenticated user and target UID required.");
    }
    const id = buildPairId(fromUid, toUid);
    await this.db.collection("friendRequests").doc(id).set({
      fromUid,
      toUid,
      status: "pending",
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return id;
  }

  async acceptConnection(fromUid) {
    const toUid = this.auth?.currentUser?.uid;
    if (!fromUid || !toUid) throw new Error("Missing UID.");
    const pairId = buildPairId(fromUid, toUid);
    await this.db.collection("friendRequests").doc(pairId).set({ status: "accepted" }, { merge: true });
    await this.db.collection("connections").doc(pairId).set({
      members: [fromUid, toUid],
      createdAt: new Date().toISOString()
    }, { merge: true });
    return pairId;
  }

  watchThread(peerUid, onMessages) {
    const myUid = this.auth?.currentUser?.uid;
    if (!myUid || !peerUid) return () => {};
    const threadId = buildPairId(myUid, peerUid);
    return this.db
      .collection("threads")
      .doc(threadId)
      .collection("messages")
      .orderBy("createdAt", "asc")
      .limit(100)
      .onSnapshot(snap => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        onMessages(list);
      });
  }

  async sendMessage(peerUid, { originalText, translations = {}, mediaUrl = "" }) {
    const senderId = this.auth?.currentUser?.uid;
    if (!senderId || !peerUid) throw new Error("Sign in and select a peer.");
    const threadId = buildPairId(senderId, peerUid);
    await this.db.collection("threads").doc(threadId).collection("messages").add({
      senderId,
      originalText: String(originalText || "").trim(),
      translations,
      mediaUrl,
      readBy: [senderId],
      createdAt: new Date().toISOString()
    });
  }

  async startCall({ callId, video = true, localVideoEl, remoteVideoEl, onState }) {
    this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    if (localVideoEl) localVideoEl.srcObject = this.localStream;

    this.pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.localStream.getTracks().forEach(track => this.pc.addTrack(track, this.localStream));

    this.pc.ontrack = event => {
      if (remoteVideoEl && event.streams[0]) {
        remoteVideoEl.srcObject = event.streams[0];
      }
    };

    const callRef = this.db.collection("calls").doc(callId);
    const candidatesCol = callRef.collection("candidates");

    this.pc.onicecandidate = async event => {
      if (event.candidate) {
        await candidatesCol.add(event.candidate.toJSON());
      }
    };

    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await callRef.set({ offer: { type: offer.type, sdp: offer.sdp }, status: "ringing" }, { merge: true });

    this.callUnsub = callRef.onSnapshot(async snap => {
      const data = snap.data();
      if (data?.answer && !this.pc.currentRemoteDescription) {
        await this.pc.setRemoteDescription(new RTCSessionDescription(data.answer));
        onState?.("CONNECTED");
      }
    });

    candidatesCol.onSnapshot(snap => {
      snap.docChanges().forEach(async ch => {
        if (ch.type === "added") {
          try { await this.pc.addIceCandidate(new RTCIceCandidate(ch.doc.data())); } catch (_) {}
        }
      });
    });

    onState?.("CALLING");
  }

  async hangUp(callId) {
    if (this.callUnsub) { this.callUnsub(); this.callUnsub = null; }
    if (this.pc) { this.pc.close(); this.pc = null; }
    if (this.localStream) {
      this.localStream.getTracks().forEach(t => t.stop());
      this.localStream = null;
    }
    if (callId) {
      await this.db.collection("calls").doc(callId).set({ status: "ended" }, { merge: true }).catch(() => {});
    }
  }
}