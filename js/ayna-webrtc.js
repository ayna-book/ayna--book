
/* =========================================================
   AYNA BOOK — WEBRTC AUDIO / VIDEO CALL
   File: webrtc.js

   Firebase Realtime Database signaling
   WebRTC peer-to-peer media

   Requires:
   - Firebase Authentication
   - Firebase Realtime Database
   - HTTPS website
   - STUN server
   - TURN server recommended for production
========================================================= */

import { getApp } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import { getAuth } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  get,
  set,
  update,
  push,
  remove,
  onValue,
  onChildAdded
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";


/* =========================================================
   1. FIREBASE CONNECTION
========================================================= */

const firebaseApp = getApp();
const auth = getAuth(firebaseApp);
const db = getDatabase(firebaseApp);


/* =========================================================
   2. WEBRTC CONFIGURATION
========================================================= */

const RTC_CONFIG = {
  iceServers: [
    {
      urls: [
        "stun:stun.l.google.com:19302",
        "stun:stun1.l.google.com:19302"
      ]
    }

    /*
      Production TURN server example:

      {
        urls: "turn:YOUR_TURN_SERVER:3478",
        username: "YOUR_TEMPORARY_USERNAME",
        credential: "YOUR_TEMPORARY_PASSWORD"
      }

      Never publish permanent TURN credentials in frontend code.
      Use a secure backend to issue temporary TURN credentials.
    */
  ],

  iceCandidatePoolSize: 10
};


/* =========================================================
   3. CALL STATE
========================================================= */

const CALL = {
  peer: null,
  localStream: null,
  remoteStream: null,
  callId: null,
  peerUid: null,
  role: null,
  videoEnabled: false,
  callListener: null,
  candidateListener: null,
  incomingListener: null,
  remoteDescriptionReady: false,
  pendingCandidates: [],
  ended: false
};


/* =========================================================
   4. ELEMENT HELPERS
========================================================= */

const getElement = (id) => document.getElementById(id);

function callStatus(message) {
  const status =
    getElement("callStatus") ||
    getElement("trafficStatus");

  if (status) status.textContent = message;

  const live = getElement("accessibilityLiveRegion");
  if (live) live.textContent = message;

  console.info("[AYNA CALL]", message);
}

function currentUid() {
  return auth.currentUser?.uid || null;
}

function getCallId() {
  return CALL.callId;
}

function isValidUid(uid) {
  return (
    typeof uid === "string" &&
    uid.trim().length > 0 &&
    uid.trim() !== currentUid()
  );
}


/* =========================================================
   5. MEDIA ELEMENTS
========================================================= */

function attachLocalVideo(stream) {
  const video = getElement("localCallVideo");
  if (!video) return;

  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;

  video.play().catch(() => {
    callStatus("নিজের ক্যামেরার ভিডিও দেখতে প্লে চাপুন।");
  });
}

function attachRemoteVideo(stream) {
  const video = getElement("remoteCallVideo");
  if (!video) return;

  video.srcObject = stream;
  video.playsInline = true;

  video.play().catch(() => {
    callStatus("অন্য পক্ষের ভিডিও চালাতে প্লে চাপুন।");
  });
}


/* =========================================================
   6. GET CAMERA AND MICROPHONE
========================================================= */

async function getMedia(videoEnabled) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      "এই ব্রাউজারে ক্যামেরা ও মাইক্রোফোন সুবিধা নেই। HTTPS ব্যবহার করুন।"
    );
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    },

    video: videoEnabled
      ? {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 30 }
        }
      : false
  });

  CALL.localStream = stream;
  CALL.videoEnabled = videoEnabled;

  attachLocalVideo(stream);

  return stream;
}


/* =========================================================
   7. CREATE PEER CONNECTION
========================================================= */

function createPeerConnection() {
  if (CALL.peer) {
    CALL.peer.close();
  }

  const peer = new RTCPeerConnection(RTC_CONFIG);

  CALL.peer = peer;
  CALL.remoteStream = new MediaStream();
  CALL.remoteDescriptionReady = false;
  CALL.pendingCandidates = [];

  const remoteVideo = getElement("remoteCallVideo");

  if (remoteVideo) {
    remoteVideo.srcObject = CALL.remoteStream;
  }

  peer.ontrack = (event) => {
    const incomingStream = event.streams?.[0];

    if (incomingStream) {
      incomingStream.getTracks().forEach((track) => {
        const exists = CALL.remoteStream
          .getTracks()
          .some((item) => item.id === track.id);

        if (!exists) {
          CALL.remoteStream.addTrack(track);
        }
      });
    } else {
      const trackExists = CALL.remoteStream
        .getTracks()
        .some((track) => track.id === event.track.id);

      if (!trackExists) {
        CALL.remoteStream.addTrack(event.track);
      }
    }

    attachRemoteVideo(CALL.remoteStream);
    callStatus("অন্য পক্ষের মিডিয়া সংযুক্ত হয়েছে।");
  };

  peer.oniceconnectionstatechange = () => {
    const state = peer.iceConnectionState;

    if (state === "connected" || state === "completed") {
      callStatus("কল সংযুক্ত হয়েছে।");
    } else if (state === "checking") {
      callStatus("কল সংযোগ তৈরি হচ্ছে...");
    } else if (state === "disconnected") {
      callStatus("সংযোগ বিচ্ছিন্ন। পুনরায় সংযোগের চেষ্টা হচ্ছে...");
    } else if (state === "failed") {
      callStatus("কল সংযোগ ব্যর্থ। TURN সার্ভার পরীক্ষা করুন।");
    } else if (state === "closed") {
      callStatus("কল বন্ধ হয়েছে।");
    }
  };

  peer.onconnectionstatechange = () => {
    if (peer.connectionState === "failed") {
      callStatus("WebRTC সংযোগ ব্যর্থ হয়েছে।");
    }
  };

  peer.onicecandidate = async (event) => {
    if (!event.candidate || !CALL.callId) return;

    const uid = currentUid();
    if (!uid) return;

    try {
      const candidateRef = push(
        ref(db, `calls/${CALL.callId}/candidates/${uid}`)
      );

      await set(candidateRef, event.candidate.toJSON());
    } catch (error) {
      console.error("ICE candidate write error:", error);
      callStatus("নেটওয়ার্ক প্রার্থীর তথ্য পাঠানো যায়নি।");
    }
  };

  return peer;
}


/* =========================================================
   8. ADD ICE CANDIDATE
========================================================= */

async function addRemoteCandidate(candidateData) {
  if (!candidateData || !CALL.peer) return;

  const candidate = new RTCIceCandidate(candidateData);

  if (!CALL.remoteDescriptionReady) {
    CALL.pendingCandidates.push(candidate);
    return;
  }

  try {
    await CALL.peer.addIceCandidate(candidate);
  } catch (error) {
    console.warn("ICE candidate error:", error);
  }
}

async function flushPendingCandidates() {
  if (!CALL.peer || !CALL.remoteDescriptionReady) return;

  const candidates = [...CALL.pendingCandidates];
  CALL.pendingCandidates = [];

  for (const candidate of candidates) {
    try {
      await CALL.peer.addIceCandidate(candidate);
    } catch (error) {
      console.warn("Pending ICE candidate:", error);
    }
  }
}


/* =========================================================
   9. LISTEN TO OTHER USER'S ICE CANDIDATES
========================================================= */

function listenForRemoteCandidates(callId, otherUid) {
  if (CALL.candidateListener) {
    CALL.candidateListener();
    CALL.candidateListener = null;
  }

  const candidatesRef = ref(
    db,
    `calls/${callId}/candidates/${otherUid}`
  );

  CALL.candidateListener = onChildAdded(
    candidatesRef,
    (snapshot) => {
      const candidate = snapshot.val();

      if (candidate) {
        addRemoteCandidate(candidate);
      }
    },
    (error) => {
      console.error("Candidate listener:", error);
      callStatus("ICE Candidate পড়তে সমস্যা হয়েছে।");
    }
  );
}


/* =========================================================
   10. START AUDIO OR VIDEO CALL
========================================================= */

export async function startCall(otherUid, videoEnabled = true) {
  if (!currentUid()) {
    throw new Error("কল করার আগে লগইন করুন।");
  }

  if (!isValidUid(otherUid)) {
    throw new Error("অন্য ব্যবহারকারীর সঠিক User ID দিন।");
  }

  if (CALL.peer || CALL.callId) {
    throw new Error("আগের কলটি আগে বন্ধ করুন।");
  }

  CALL.ended = false;
  CALL.peerUid = otherUid;
  CALL.role = "caller";

  callStatus("ক্যামেরা ও মাইক্রোফোন চালু হচ্ছে...");

  try {
    const stream = await getMedia(videoEnabled);
    const peer = createPeerConnection();

    stream.getTracks().forEach((track) => {
      peer.addTrack(track, stream);
    });

    const callRef = push(ref(db, "calls"));
    const callId = callRef.key;

    if (!callId) {
      throw new Error("কল ID তৈরি করা যায়নি।");
    }

    CALL.callId = callId;

    const incomingRef = ref(
      db,
      `incomingCalls/${otherUid}/${callId}`
    );

    const offer = await peer.createOffer();

    await peer.setLocalDescription(offer);

    await set(callRef, {
      callId,
      callerUid: currentUid(),
      calleeUid: otherUid,
      offer: {
        type: offer.type,
        sdp: offer.sdp
      },
      status: "ringing",
      videoEnabled,
      createdAt: Date.now()
    });

    await set(incomingRef, {
      callId,
      callerUid: currentUid(),
      createdAt: Date.now()
    });

    listenForRemoteCandidates(callId, otherUid);

    CALL.callListener = onValue(
      ref(db, `calls/${callId}`),
      async (snapshot) => {
        const data = snapshot.val();

        if (!data) {
          callStatus("কল পাওয়া যাচ্ছে না।");
          return;
        }

        if (data.status === "ended" ||
            data.status === "rejected") {
          await cleanupCall(false);
          callStatus("অন্য পক্ষ কল বন্ধ করেছে।");
          return;
        }

        if (
          data.answer &&
          !CALL.remoteDescriptionReady &&
          CALL.peer
        ) {
          try {
            await CALL.peer.setRemoteDescription(
              new RTCSessionDescription(data.answer)
            );

            CALL.remoteDescriptionReady = true;
            await flushPendingCandidates();

            callStatus("অন্য পক্ষ কল গ্রহণ করেছে।");
          } catch (error) {
            console.error("Set answer:", error);
            callStatus("কলের উত্তর গ্রহণ করা যায়নি।");
          }
        }
      }
    );

    callStatus("কল করা হচ্ছে...");

    return callId;

  } catch (error) {
    console.error("Start call error:", error);
    await cleanupCall(true);
    throw error;
  }
}


/* =========================================================
   11. LISTEN FOR INCOMING CALLS
========================================================= */

export function listenIncomingCalls(callback) {
  if (!currentUid()) {
    throw new Error("আগে লগইন করুন।");
  }

  if (CALL.incomingListener) {
    CALL.incomingListener();
    CALL.incomingListener = null;
  }

  const incomingRef = ref(
    db,
    `incomingCalls/${currentUid()}`
  );

  CALL.incomingListener = onChildAdded(
    incomingRef,
    async (snapshot) => {
      const data = snapshot.val();

      if (!data?.callId || !data?.callerUid) return;

      try {
        const callSnapshot = await get(
          ref(db, `calls/${data.callId}`)
        );

        const callData = callSnapshot.val();

        if (!callData || callData.status !== "ringing") return;

        if (typeof callback === "function") {
          callback({
            callId: data.callId,
            callerUid: data.callerUid,
            videoEnabled: callData.videoEnabled === true,
            createdAt: data.createdAt || Date.now()
          });
        }
      } catch (error) {
        console.error("Incoming call read:", error);
      }
    },
    (error) => {
      console.error("Incoming call listener:", error);
      callStatus("ইনকামিং কল পরীক্ষা করা যাচ্ছে না।");
    }
  );

  return () => {
    if (CALL.incomingListener) {
      CALL.incomingListener();
      CALL.incomingListener = null;
    }
  };
}


/* =========================================================
   12. ACCEPT INCOMING CALL
========================================================= */

export async function acceptCall(callId, videoEnabled = true) {
  if (!currentUid()) {
    throw new Error("কল গ্রহণের আগে লগইন করুন।");
  }

  if (CALL.peer || CALL.callId) {
    throw new Error("আগের কলটি আগে বন্ধ করুন।");
  }

  CALL.callId = callId;
  CALL.role = "callee";
  CALL.ended = false;

  callStatus("ইনকামিং কল গ্রহণ করা হচ্ছে...");

  try {
    const callRef = ref(db, `calls/${callId}`);
    const snapshot = await get(callRef);
    const data = snapshot.val();

    if (!data) {
      throw new Error("কলটি আর পাওয়া যাচ্ছে না।");
    }

    if (data.calleeUid !== currentUid()) {
      throw new Error("এই কলটি আপনার জন্য নয়।");
    }

    if (data.status !== "ringing") {
      throw new Error("কলটি আর গ্রহণযোগ্য অবস্থায় নেই।");
    }

    CALL.peerUid = data.callerUid;

    const stream = await getMedia(videoEnabled);
    const peer = createPeerConnection();

    stream.getTracks().forEach((track) => {
      peer.addTrack(track, stream);
    });

    await peer.setRemoteDescription(
      new RTCSessionDescription(data.offer)
    );

    CALL.remoteDescriptionReady = true;
    await flushPendingCandidates();

    listenForRemoteCandidates(callId, data.callerUid);

    const answer = await peer.createAnswer();

    await peer.setLocalDescription(answer);

    await update(callRef, {
      answer: {
        type: answer.type,
        sdp: answer.sdp
      },
      status: "answered",
      answeredAt: Date.now()
    });

    await remove(
      ref(db, `incomingCalls/${currentUid()}/${callId}`)
    );

    callStatus("কল গ্রহণ করা হয়েছে। সংযোগ তৈরি হচ্ছে...");

    return true;

  } catch (error) {
    console.error("Accept call error:", error);
    await cleanupCall(true);
    throw error;
  }
}


/* =========================================================
   13. REJECT INCOMING CALL
========================================================= */

export async function rejectCall(callId) {
  if (!currentUid()) {
    throw new Error("আগে লগইন করুন।");
  }

  const callRef = ref(db, `calls/${callId}`);
  const snapshot = await get(callRef);
  const data = snapshot.val();

  if (!data || data.calleeUid !== currentUid()) {
    throw new Error("কল প্রত্যাখ্যান করার অনুমতি নেই।");
  }

  await update(callRef, {
    status: "rejected",
    endedAt: Date.now()
  });

  await remove(
    ref(db, `incomingCalls/${currentUid()}/${callId}`)
  );

  callStatus("কল প্রত্যাখ্যান করা হয়েছে।");
}


/* =========================================================
   14. END CALL
========================================================= */

export async function endCall() {
  const callId = CALL.callId;
  const uid = currentUid();

  try {
    if (callId && uid) {
      await update(ref(db, `calls/${callId}`), {
        status: "ended",
        endedBy: uid,
        endedAt: Date.now()
      });

      await remove(
        ref(db, `incomingCalls/${uid}/${callId}`)
      );

      if (CALL.peerUid) {
        await remove(
          ref(db, `incomingCalls/${CALL.peerUid}/${callId}`)
        );
      }
    }
  } catch (error) {
    console.error("End call signaling:", error);
  }

  await cleanupCall(false);

  callStatus("কল বন্ধ করা হয়েছে।");
}


/* =========================================================
   15. CLEANUP
========================================================= */

async function cleanupCall(removeSignal = false) {
  if (CALL.callListener) {
    CALL.callListener();
    CALL.callListener = null;
  }

  if (CALL.candidateListener) {
    CALL.candidateListener();
    CALL.candidateListener = null;
  }

  if (CALL.localStream) {
    CALL.localStream.getTracks().forEach((track) => {
      track.stop();
    });

    CALL.localStream = null;
  }

  if (CALL.peer) {
    CALL.peer.ontrack = null;
    CALL.peer.onicecandidate = null;
    CALL.peer.close();
    CALL.peer = null;
  }

  const localVideo = getElement("localCallVideo");
  const remoteVideo = getElement("remoteCallVideo");

  if (localVideo) {
    localVideo.pause();
    localVideo.srcObject = null;
  }

  if (remoteVideo) {
    remoteVideo.pause();
    remoteVideo.srcObject = null;
  }

  CALL.remoteStream = null;
  CALL.pendingCandidates = [];
  CALL.remoteDescriptionReady = false;

  CALL.callId = null;
  CALL.peerUid = null;
  CALL.role = null;
  CALL.videoEnabled = false;
  CALL.ended = true;
}


/* =========================================================
   16. MICROPHONE MUTE / UNMUTE
========================================================= */

export function toggleMicrophone() {
  const stream = CALL.localStream;

  if (!stream) {
    callStatus("কোনো সক্রিয় কল নেই।");
    return false;
  }

  const tracks = stream.getAudioTracks();

  if (!tracks.length) {
    callStatus("মাইক্রোফোন ট্র্যাক পাওয়া যায়নি।");
    return false;
  }

  const currentlyEnabled = tracks.some((track) => track.enabled);

  tracks.forEach((track) => {
    track.enabled = !currentlyEnabled;
  });

  callStatus(
    currentlyEnabled
      ? "মাইক্রোফোন বন্ধ করা হয়েছে।"
      : "মাইক্রোফোন চালু করা হয়েছে।"
  );

  return !currentlyEnabled;
}


/* =========================================================
   17. CAMERA ON / OFF
========================================================= */

export function toggleCamera() {
  const stream = CALL.localStream;

  if (!stream) {
    callStatus("কোনো সক্রিয় কল নেই।");
    return false;
  }

  const tracks = stream.getVideoTracks();

  if (!tracks.length) {
    callStatus("এই কলে ক্যামেরা চালু করা হয়নি।");
    return false;
  }

  const currentlyEnabled = tracks.some((track) => track.enabled);

  tracks.forEach((track) => {
    track.enabled = !currentlyEnabled;
  });

  callStatus(
    currentlyEnabled
      ? "ক্যামেরা বন্ধ করা হয়েছে।"
      : "ক্যামেরা চালু করা হয়েছে।"
  );

  return !currentlyEnabled;
}


/* =========================================================
   18. SWITCH CAMERA
========================================================= */

export async function switchCamera() {
  if (!CALL.localStream || !CALL.peer) {
    callStatus("কোনো সক্রিয় ভিডিও কল নেই।");
    return false;
  }

  const oldTrack = CALL.localStream.getVideoTracks()[0];

  if (!oldTrack) {
    callStatus("ক্যামেরা ট্র্যাক পাওয়া যায়নি।");
    return false;
  }

  const devices = await navigator.mediaDevices.enumerateDevices();
  const cameras = devices.filter(
    (device) => device.kind === "videoinput"
  );

  if (cameras.length < 2) {
    callStatus("অন্য ক্যামেরা পাওয়া যায়নি।");
    return false;
  }

  const currentDeviceId = oldTrack.getSettings().deviceId;
  const nextCamera = cameras.find(
    (camera) => camera.deviceId !== currentDeviceId
  ) || cameras[0];

  const newStream = await navigator.mediaDevices.getUserMedia({
    video: {
      deviceId: { exact: nextCamera.deviceId }
    },
    audio: false
  });

  const newTrack = newStream.getVideoTracks()[0];

  const sender = CALL.peer.getSenders().find(
    (item) => item.track?.kind === "video"
  );

  if (sender) {
    await sender.replaceTrack(newTrack);
  }

  CALL.localStream.removeTrack(oldTrack);
  CALL.localStream.addTrack(newTrack);

  oldTrack.stop();

  attachLocalVideo(CALL.localStream);

  callStatus("ক্যামেরা পরিবর্তন হয়েছে।");
  return true;
}


/* =========================================================
   19. CALL INFORMATION
========================================================= */

export function getCallState() {
  return {
    callId: CALL.callId,
    peerUid: CALL.peerUid,
    role: CALL.role,
    active: Boolean(CALL.peer),
    videoEnabled: CALL.videoEnabled,
    microphoneEnabled:
      CALL.localStream?.getAudioTracks().some((track) => track.enabled) ||
      false,
    cameraEnabled:
      CALL.localStream?.getVideoTracks().some((track) => track.enabled) ||
      false
  };
}


/* =========================================================
   END WEBRTC MODULE
========================================================= */
