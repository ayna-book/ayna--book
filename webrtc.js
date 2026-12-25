
/* =========================================================
   AYNA BOOK - WEBRTC AUDIO / VIDEO CALL
   Firebase Realtime Database Signaling
   STUN + TURN Configuration Support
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
  remove,
  push,
  onValue,
  onChildAdded
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";


/* =========================================================
   1. FIREBASE
========================================================= */

const app = getApp();
const auth = getAuth(app);
const db = getDatabase(app);


/* =========================================================
   2. CONFIGURATION
========================================================= */

const CONFIG = {
  CALLS_PATH: "calls",
  INCOMING_PATH: "incomingCalls",
  CANDIDATES_PATH: "callCandidates",

  TURN_CONFIG_URL:
    "https://YOUR-AYNA-BOOK-BACKEND/api/turn-credentials",

  DEFAULT_ICE_SERVERS: [
    {
      urls: "stun:stun.l.google.com:19302"
    },
    {
      urls: "stun:stun1.l.google.com:19302"
    }
  ],

  MEDIA_CONSTRAINTS: {
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    },

    video: {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, max: 30 }
    }
  }
};


/* =========================================================
   3. CALL STATE
========================================================= */

let peerConnection = null;

let localStream = null;
let remoteStream = null;

let activeCallId = null;
let activePeerUid = null;
let activeRole = null;
let activeVideo = false;

let callListener = null;
let candidateListener = null;

let pendingCandidates = [];

let remoteDescriptionReady = false;
let endingCall = false;

let callGeneration = 0;

const processedCandidates = new Set();


/* =========================================================
   4. HELPERS
========================================================= */

function currentUser() {
  if (!auth.currentUser) {
    throw new Error("লগইন করা নেই।");
  }

  return auth.currentUser;
}

function callStatus(message) {
  const element = document.getElementById("callStatus");

  if (element) {
    element.textContent = message;
  }
}

function attachVideoElements() {
  const localVideo = document.getElementById("localVideo");
  const remoteVideo = document.getElementById("remoteVideo");

  if (localVideo) {
    localVideo.srcObject = localStream;
    localVideo.muted = true;
    localVideo.autoplay = true;
    localVideo.playsInline = true;

    localVideo.play().catch(() => {});
  }

  if (remoteVideo) {
    remoteVideo.srcObject = remoteStream;
    remoteVideo.autoplay = true;
    remoteVideo.playsInline = true;

    remoteVideo.play().catch(() => {});
  }
}

function detachVideoElements() {
  const localVideo = document.getElementById("localVideo");
  const remoteVideo = document.getElementById("remoteVideo");

  if (localVideo) {
    localVideo.pause();
    localVideo.srcObject = null;
  }

  if (remoteVideo) {
    remoteVideo.pause();
    remoteVideo.srcObject = null;
  }
}

function closeListeners() {
  if (callListener) {
    callListener();
    callListener = null;
  }

  if (candidateListener) {
    candidateListener();
    candidateListener = null;
  }
}


/* =========================================================
   5. ICE SERVER CONFIGURATION
========================================================= */

async function getIceConfiguration() {
  let iceServers = [...CONFIG.DEFAULT_ICE_SERVERS];

  try {
    if (
      CONFIG.TURN_CONFIG_URL &&
      !CONFIG.TURN_CONFIG_URL.includes("YOUR-AYNA-BOOK")
    ) {
      const response = await fetch(CONFIG.TURN_CONFIG_URL, {
        method: "GET",
        headers: {
          Accept: "application/json"
        },
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error("TURN credentials unavailable");
      }

      const data = await response.json();

      if (Array.isArray(data.iceServers) && data.iceServers.length) {
        iceServers = [
          ...iceServers,
          ...data.iceServers
        ];
      }
    }
  } catch (error) {
    console.warn("TURN configuration unavailable:", error);
  }

  return {
    iceServers,
    iceCandidatePoolSize: 10,
    bundlePolicy: "max-bundle",
    rtcpMuxPolicy: "require"
  };
}


/* =========================================================
   6. GET MEDIA
========================================================= */

async function getLocalMedia(videoEnabled) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      "এই ব্রাউজারে অডিও/ভিডিও সুবিধা পাওয়া যাচ্ছে না। HTTPS ব্যবহার করুন।"
    );
  }

  const constraints = {
    audio: CONFIG.MEDIA_CONSTRAINTS.audio,
    video: videoEnabled
      ? CONFIG.MEDIA_CONSTRAINTS.video
      : false
  };

  const stream = await navigator.mediaDevices.getUserMedia(
    constraints
  );

  localStream = stream;

  remoteStream = new MediaStream();

  attachVideoElements();

  return stream;
}


/* =========================================================
   7. CREATE PEER CONNECTION
========================================================= */

async function createPeerConnection(callId, role) {
  const configuration = await getIceConfiguration();

  const pc = new RTCPeerConnection(configuration);

  peerConnection = pc;

  remoteStream = new MediaStream();

  pc.ontrack = event => {
    const incomingStream = event.streams?.[0];

    if (incomingStream) {
      incomingStream.getTracks().forEach(track => {
        if (
          !remoteStream.getTracks().some(
            existing => existing.id === track.id
          )
        ) {
          remoteStream.addTrack(track);
        }
      });
    } else {
      remoteStream.addTrack(event.track);
    }

    attachVideoElements();
  };

  pc.onconnectionstatechange = () => {
    const state = pc.connectionState;

    if (state === "connected") {
      callStatus("কল সংযুক্ত হয়েছে।");
    }

    if (state === "connecting") {
      callStatus("কল সংযোগ তৈরি হচ্ছে...");
    }

    if (state === "disconnected") {
      callStatus("সংযোগ বিচ্ছিন্ন হয়েছে। পুনরায় সংযোগের চেষ্টা চলছে...");
    }

    if (state === "failed") {
      callStatus("কল সংযোগ ব্যর্থ হয়েছে। TURN সার্ভার পরীক্ষা করুন।");
    }

    if (state === "closed") {
      callStatus("কল বন্ধ হয়েছে।");
    }
  };

  pc.oniceconnectionstatechange = () => {
    if (pc.iceConnectionState === "failed") {
      pc.restartIce();
    }
  };

  pc.onicecandidate = async event => {
    if (!event.candidate) return;

    try {
      const candidateRole = role;

      const candidateRef = push(
        ref(
          db,
          `${CONFIG.CANDIDATES_PATH}/${callId}/${candidateRole}`
        )
      );

      await set(candidateRef, {
        candidate: JSON.stringify(
          event.candidate.toJSON()
        )
      });

    } catch (error) {
      console.error("ICE candidate write:", error);
    }
  };

  return pc;
}


/* =========================================================
   8. ADD LOCAL TRACKS
========================================================= */

function addLocalTracks(pc) {
  if (!localStream) {
    throw new Error("Local media পাওয়া যায়নি।");
  }

  localStream.getTracks().forEach(track => {
    pc.addTrack(track, localStream);
  });
}


/* =========================================================
   9. CANDIDATE LISTENER
========================================================= */

function listenCandidates(callId, remoteRole) {
  const candidatesRef = ref(
    db,
    `${CONFIG.CANDIDATES_PATH}/${callId}/${remoteRole}`
  );

  candidateListener = onChildAdded(
    candidatesRef,
    async snapshot => {
      const candidateId = snapshot.key;

      if (processedCandidates.has(candidateId)) return;

      processedCandidates.add(candidateId);

      const data = snapshot.val();

      if (!data?.candidate) return;

      try {
        const candidate = new RTCIceCandidate(
          JSON.parse(data.candidate)
        );

        if (remoteDescriptionReady && peerConnection) {
          await peerConnection.addIceCandidate(candidate);
        } else {
          pendingCandidates.push(candidate);
        }

      } catch (error) {
        console.error("ICE candidate error:", error);
      }
    },
    error => {
      console.error("Candidate listener:", error);
    }
  );
}

async function flushPendingCandidates() {
  if (!peerConnection) return;

  const candidates = [...pendingCandidates];

  pendingCandidates = [];

  for (const candidate of candidates) {
    try {
      await peerConnection.addIceCandidate(candidate);
    } catch (error) {
      console.warn("Pending ICE candidate:", error);
    }
  }
}


/* =========================================================
   10. RESET CALL STATE
========================================================= */

function resetCallState() {
  closeListeners();

  if (peerConnection) {
    peerConnection.ontrack = null;
    peerConnection.onicecandidate = null;
    peerConnection.onconnectionstatechange = null;
    peerConnection.close();
    peerConnection = null;
  }

  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localStream = null;
  }

  if (remoteStream) {
    remoteStream.getTracks().forEach(track => track.stop());
    remoteStream = null;
  }

  detachVideoElements();

  activeCallId = null;
  activePeerUid = null;
  activeRole = null;
  activeVideo = false;

  pendingCandidates = [];
  processedCandidates.clear();

  remoteDescriptionReady = false;
  endingCall = false;
}


/* =========================================================
   11. START OUTGOING CALL
========================================================= */

export async function startCall(otherUid, videoEnabled = false) {
  const user = currentUser();

  if (!otherUid || otherUid === user.uid) {
    throw new Error("সঠিক প্রাপক UID প্রয়োজন।");
  }

  if (activeCallId) {
    throw new Error("আগের কলটি শেষ করুন।");
  }

  const generation = ++callGeneration;

  endingCall = false;

  try {
    callStatus("মাইক্রোফোন ও ক্যামেরা প্রস্তুত হচ্ছে...");

    await getLocalMedia(videoEnabled);

    if (generation !== callGeneration) {
      resetCallState();
      return;
    }

    const callRef = push(ref(db, CONFIG.CALLS_PATH));

    activeCallId = callRef.key;
    activePeerUid = otherUid;
    activeRole = "caller";
    activeVideo = videoEnabled;

    const pc = await createPeerConnection(
      activeCallId,
      "caller"
    );

    addLocalTracks(pc);

    listenCandidates(activeCallId, "callee");

    const offer = await pc.createOffer();

    await pc.setLocalDescription(offer);

    const callData = {
      callerUid: user.uid,
      calleeUid: otherUid,
      callerName: user.displayName || user.email || "AYNA BOOK User",
      offer: {
        type: pc.localDescription.type,
        sdp: pc.localDescription.sdp
      },
      status: "ringing",
      videoEnabled: !!videoEnabled,
      createdAt: Date.now()
    };

    await set(callRef, callData);

    await set(
      ref(
        db,
        `${CONFIG.INCOMING_PATH}/${otherUid}/${activeCallId}`
      ),
      {
        callerUid: user.uid,
        callerName: callData.callerName,
        videoEnabled: !!videoEnabled,
        createdAt: Date.now()
      }
    );

    listenToCallStatus(activeCallId, "caller");

    callStatus("অন্য ব্যবহারকারীর উত্তর অপেক্ষা করছেন...");

    return activeCallId;

  } catch (error) {
    console.error("Start call:", error);

    await resetActiveCallRecord();

    resetCallState();

    callStatus(error.message || "কল শুরু করা যায়নি।");

    throw error;
  }
}


/* =========================================================
   12. LISTEN TO CALL STATUS
========================================================= */

function listenToCallStatus(callId, role) {
  const callRef = ref(db, `${CONFIG.CALLS_PATH}/${callId}`);

  callListener = onValue(callRef, async snapshot => {
    if (!snapshot.exists()) {
      return;
    }

    const call = snapshot.val();

    if (
      call.status === "rejected" ||
      call.status === "ended" ||
      call.status === "cancelled" ||
      call.status === "failed"
    ) {
      callStatus(
        call.status === "rejected"
          ? "কল প্রত্যাখ্যান করা হয়েছে।"
          : "কল শেষ হয়েছে।"
      );

      resetCallState();
      return;
    }

    if (
      role === "caller" &&
      call.answer &&
      peerConnection &&
      !remoteDescriptionReady
    ) {
      try {
        await peerConnection.setRemoteDescription(
          new RTCSessionDescription(call.answer)
        );

        remoteDescriptionReady = true;

        await flushPendingCandidates();

        callStatus("কল সংযুক্ত হচ্ছে...");

      } catch (error) {
        console.error("Set answer:", error);
        callStatus("কলের উত্তর গ্রহণ করা যায়নি।");
      }
    }

    if (call.status === "answered") {
      callStatus("কল গ্রহণ করা হয়েছে। সংযোগ হচ্ছে...");
    }
  });
}


/* =========================================================
   13. ACCEPT INCOMING CALL
========================================================= */

export async function acceptCall(callId, videoEnabled) {
  const user = currentUser();

  if (!callId) {
    throw new Error("Call ID পাওয়া যায়নি।");
  }

  if (activeCallId) {
    throw new Error("অন্য একটি কল চালু রয়েছে।");
  }

  const generation = ++callGeneration;

  try {
    callStatus("ইনকামিং কল গ্রহণ করা হচ্ছে...");

    const callRef = ref(db, `${CONFIG.CALLS_PATH}/${callId}`);

    const snapshot = await get(callRef);

    if (!snapshot.exists()) {
      throw new Error("কলটি আর চালু নেই।");
    }

    const call = snapshot.val();

    if (call.calleeUid !== user.uid) {
      throw new Error("এই কল গ্রহণ করার অনুমতি নেই।");
    }

    if (call.status !== "ringing") {
      throw new Error("কলটি আর গ্রহণযোগ্য অবস্থায় নেই।");
    }

    activeCallId = callId;
    activePeerUid = call.callerUid;
    activeRole = "callee";
    activeVideo = !!videoEnabled;

    await getLocalMedia(activeVideo);

    if (generation !== callGeneration) {
      resetCallState();
      return;
    }

    const pc = await createPeerConnection(
      callId,
      "callee"
    );

    addLocalTracks(pc);

    listenCandidates(callId, "caller");

    await pc.setRemoteDescription(
      new RTCSessionDescription(call.offer)
    );

    remoteDescriptionReady = true;

    await flushPendingCandidates();

    const answer = await pc.createAnswer();

    await pc.setLocalDescription(answer);

    await update(callRef, {
      answer: {
        type: pc.localDescription.type,
        sdp: pc.localDescription.sdp
      },
      status: "answered"
    });

    await remove(
      ref(db, `${CONFIG.INCOMING_PATH}/${user.uid}/${callId}`)
    );

    listenToCallStatus(callId, "callee");

    callStatus("কল সংযোগ তৈরি হচ্ছে...");

    return true;

  } catch (error) {
    console.error("Accept call:", error);

    await resetActiveCallRecord();

    resetCallState();

    callStatus(error.message || "কল গ্রহণ করা যায়নি।");

    throw error;
  }
}


/* =========================================================
   14. REJECT INCOMING CALL
========================================================= */

export async function rejectCall(callId) {
  const user = currentUser();

  if (!callId) return;

  try {
    const callRef = ref(db, `${CONFIG.CALLS_PATH}/${callId}`);

    const snapshot = await get(callRef);

    if (snapshot.exists()) {
      const call = snapshot.val();

      if (call.calleeUid !== user.uid) {
        throw new Error("এই কল প্রত্যাখ্যানের অনুমতি নেই।");
      }

      if (call.status === "ringing") {
        await update(callRef, {
          status: "rejected"
        });
      }
    }

    await remove(
      ref(db, `${CONFIG.INCOMING_PATH}/${user.uid}/${callId}`)
    );

    callStatus("কল প্রত্যাখ্যান করা হয়েছে।");

  } catch (error) {
    console.error("Reject call:", error);
    throw error;
  }
}


/* =========================================================
   15. END ACTIVE CALL
========================================================= */

export async function endCall() {
  if (endingCall) return;

  endingCall = true;

  const user = auth.currentUser;
  const callId = activeCallId;

  try {
    if (callId && user) {
      const callRef = ref(db, `${CONFIG.CALLS_PATH}/${callId}`);

      const snapshot = await get(callRef);

      if (snapshot.exists()) {
        const call = snapshot.val();

        if (
          call.callerUid === user.uid ||
          call.calleeUid === user.uid
        ) {
          await update(callRef, {
            status: "ended"
          });
        }

        await remove(
          ref(db, `${CONFIG.INCOMING_PATH}/${user.uid}/${callId}`)
        );
      }
    }

  } catch (error) {
    console.error("End call:", error);

  } finally {
    resetCallState();
    callStatus("কল শেষ হয়েছে।");
  }
}


/* =========================================================
   16. RESET FAILED CALL RECORD
========================================================= */

async function resetActiveCallRecord() {
  const user = auth.currentUser;
  const callId = activeCallId;

  if (!user || !callId) return;

  try {
    const callRef = ref(db, `${CONFIG.CALLS_PATH}/${callId}`);

    const snapshot = await get(callRef);

    if (snapshot.exists()) {
      const call = snapshot.val();

      if (
        call.callerUid === user.uid ||
        call.calleeUid === user.uid
      ) {
        await update(callRef, {
          status: "failed"
        });
      }
    }

    await remove(
      ref(db, `${CONFIG.INCOMING_PATH}/${user.uid}/${callId}`)
    );

  } catch (error) {
    console.warn("Call cleanup:", error);
  }
}


/* =========================================================
   17. MICROPHONE CONTROL
========================================================= */

export function toggleMicrophone() {
  if (!localStream) {
    throw new Error("মাইক্রোফোন চালু নেই।");
  }

  const tracks = localStream.getAudioTracks();

  if (!tracks.length) {
    throw new Error("অডিও ট্র্যাক পাওয়া যায়নি।");
  }

  const nextState = !tracks[0].enabled;

  tracks.forEach(track => {
    track.enabled = nextState;
  });

  callStatus(
    nextState
      ? "মাইক্রোফোন চালু।"
      : "মাইক্রোফোন বন্ধ।"
  );

  return nextState;
}


/* =========================================================
   18. CAMERA CONTROL
========================================================= */

export function toggleCamera() {
  if (!localStream) {
    throw new Error("ক্যামেরা চালু নেই।");
  }

  const tracks = localStream.getVideoTracks();

  if (!tracks.length) {
    throw new Error("এই কলে ভিডিও ট্র্যাক নেই।");
  }

  const nextState = !tracks[0].enabled;

  tracks.forEach(track => {
    track.enabled = nextState;
  });

  callStatus(
    nextState
      ? "ক্যামেরা চালু।"
      : "ক্যামেরা বন্ধ।"
  );

  return nextState;
}


/* =========================================================
   19. CAMERA SWITCH
========================================================= */

export async function switchCamera() {
  if (!localStream) {
    throw new Error("ভিডিও কল চালু নেই।");
  }

  const oldTrack = localStream.getVideoTracks()[0];

  if (!oldTrack) {
    throw new Error("ভিডিও ট্র্যাক পাওয়া যায়নি।");
  }

  const currentFacing =
    oldTrack.getSettings().facingMode || "user";

  const nextFacing =
    currentFacing === "user" ? "environment" : "user";

  const newStream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: {
        ideal: nextFacing
      }
    },
    audio: false
  });

  const newTrack = newStream.getVideoTracks()[0];

  const sender = peerConnection
    ?.getSenders()
    .find(item => item.track?.kind === "video");

  if (sender) {
    await sender.replaceTrack(newTrack);
  }

  localStream.removeTrack(oldTrack);
  oldTrack.stop();

  localStream.addTrack(newTrack);

  attachVideoElements();

  return true;
}


/* =========================================================
   20. GET CALL STATE
========================================================= */

export function getCallState() {
  return {
    callId: activeCallId,
    peerUid: activePeerUid,
    role: activeRole,
    videoEnabled: activeVideo,
    connected: peerConnection?.connectionState === "connected",
    connectionState: peerConnection?.connectionState || "closed",
    microphoneEnabled: localStream
      ? localStream.getAudioTracks().some(track => track.enabled)
      : false,
    cameraEnabled: localStream
      ? localStream.getVideoTracks().some(track => track.enabled)
      : false
  };
}


/* =========================================================
   21. PAGE UNLOAD CLEANUP
========================================================= */

window.addEventListener("pagehide", () => {
  try {
    closeListeners();

    if (peerConnection) {
      peerConnection.close();
      peerConnection = null;
    }

    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      localStream = null;
    }

    if (remoteStream) {
      remoteStream.getTracks().forEach(track => track.stop());
      remoteStream = null;
    }

  } catch (error) {
    console.warn(error);
  }
});


/* =========================================================
   22. EXPORTS
========================================================= */

export {
  getLocalMedia,
  getIceConfiguration
};
