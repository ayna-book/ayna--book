
import {
  getApp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  get,
  set,
  update,
  push,
  onValue,
  onChildAdded,
  remove,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

import {
  getTurnIceServers
} from "./turn-config.js";

/* =========================================
   AYNA BOOK WEBRTC CONFIGURATION
========================================= */

const app = getApp();
const auth = getAuth(app);
const db = getDatabase(app);

const PATHS = {
  calls: "calls",
  incoming: "incomingCalls",
  candidates: "callCandidates"
};

const MEDIA_CONSTRAINTS = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  },

  video: {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30, max: 30 },
    facingMode: "user"
  }
};

const CONNECTION_TIMEOUT = 45000;

/* =========================================
   INTERNAL STATE
========================================= */

let peerConnection = null;
let localStream = null;
let remoteStream = null;

let activeCallId = null;
let activeCallData = null;

let callRole = null;
let callStatus = "idle";

let callListeners = [];
let candidateListeners = [];

let remoteDescriptionReady = false;
let pendingCandidates = [];

let microphoneEnabled = true;
let cameraEnabled = true;

let connectionTimer = null;

let localVideoElement = null;
let remoteVideoElement = null;

/* =========================================
   UTILITY FUNCTIONS
========================================= */

function currentUser() {
  if (!auth.currentUser) {
    throw new Error("Please login to AYNA BOOK first.");
  }

  return auth.currentUser;
}

function safeText(value, maxLength = 100) {
  return String(value || "").slice(0, maxLength);
}

function notifyStatus(message) {
  window.dispatchEvent(
    new CustomEvent("ayna:call-status", {
      detail: {
        callId: activeCallId,
        status: callStatus,
        message
      }
    })
  );
}

function updateCallState(status, message = "") {
  callStatus = status;
  notifyStatus(message);
}

function setVideoElements(localId = "localVideo", remoteId = "remoteVideo") {
  localVideoElement = document.getElementById(localId);
  remoteVideoElement = document.getElementById(remoteId);

  if (localVideoElement) {
    localVideoElement.autoplay = true;
    localVideoElement.muted = true;
    localVideoElement.playsInline = true;
  }

  if (remoteVideoElement) {
    remoteVideoElement.autoplay = true;
    remoteVideoElement.playsInline = true;
  }
}

function attachLocalVideo() {
  if (localVideoElement && localStream) {
    localVideoElement.srcObject = localStream;
    localVideoElement.play().catch(() => {});
  }
}

function attachRemoteVideo() {
  if (remoteVideoElement && remoteStream) {
    remoteVideoElement.srcObject = remoteStream;
    remoteVideoElement.play().catch(() => {});
  }
}

function clearConnectionTimer() {
  if (connectionTimer) {
    clearTimeout(connectionTimer);
    connectionTimer = null;
  }
}

function startConnectionTimer() {
  clearConnectionTimer();

  connectionTimer = setTimeout(async () => {
    if (
      peerConnection &&
      peerConnection.connectionState !== "connected"
    ) {
      updateCallState(
        "failed",
        "Call connection timed out."
      );

      await endCall("failed");
    }
  }, CONNECTION_TIMEOUT);
}

/* =========================================
   ICE CONFIGURATION
========================================= */

export async function getIceConfiguration() {
  let iceServers = [];

  try {
    iceServers = await getTurnIceServers();
  } catch (error) {
    console.warn("TURN configuration unavailable:", error);
  }

  if (!Array.isArray(iceServers)) {
    iceServers = [];
  }

  const hasStun = iceServers.some(server => {
    const urls = Array.isArray(server.urls)
      ? server.urls
      : [server.urls];

    return urls.some(url => String(url).startsWith("stun:"));
  });

  if (!hasStun) {
    iceServers.push({
      urls: "stun:stun.l.google.com:19302"
    });
  }

  return {
    iceServers,
    iceCandidatePoolSize: 10,
    bundlePolicy: "max-bundle",
    rtcpMuxPolicy: "require"
  };
}

/* =========================================
   MEDIA ACCESS
========================================= */

export async function getLocalMedia(videoEnabled = false) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      "Camera and microphone require HTTPS and browser support."
    );
  }

  if (localStream) {
    return localStream;
  }

  try {
    const constraints = {
      audio: MEDIA_CONSTRAINTS.audio,
      video: videoEnabled
        ? MEDIA_CONSTRAINTS.video
        : false
    };

    localStream = await navigator.mediaDevices.getUserMedia(
      constraints
    );

    microphoneEnabled = true;
    cameraEnabled = videoEnabled;

    attachLocalVideo();

    return localStream;

  } catch (error) {
    console.error("Media access error:", error);

    throw new Error(
      error.name === "NotAllowedError"
        ? "Camera or microphone permission was denied."
        : "Unable to access camera or microphone."
    );
  }
}

/* =========================================
   PEER CONNECTION
========================================= */

async function createPeerConnection() {
  const configuration = await getIceConfiguration();

  peerConnection = new RTCPeerConnection(configuration);

  remoteStream = new MediaStream();

  peerConnection.ontrack = event => {
    if (event.streams && event.streams[0]) {
      event.streams[0].getTracks().forEach(track => {
        if (!remoteStream.getTracks().some(t => t.id === track.id)) {
          remoteStream.addTrack(track);
        }
      });
    } else {
      if (!remoteStream.getTracks().some(t => t.id === event.track.id)) {
        remoteStream.addTrack(event.track);
      }
    }

    attachRemoteVideo();

    window.dispatchEvent(
      new CustomEvent("ayna:remote-stream", {
        detail: { stream: remoteStream }
      })
    );
  };

  peerConnection.onicecandidate = async event => {
    if (!event.candidate || !activeCallId || !callRole) {
      return;
    }

    try {
      const candidateRef = push(
        ref(
          db,
          `${PATHS.candidates}/${activeCallId}/${callRole}`
        )
      );

      await set(candidateRef, {
        candidate: JSON.stringify(
          event.candidate.toJSON()
        ),
        createdAt: serverTimestamp()
      });

    } catch (error) {
      console.error("ICE candidate write error:", error);
    }
  };

  peerConnection.onconnectionstatechange = () => {
    if (!peerConnection) return;

    const state = peerConnection.connectionState;

    if (state === "connected") {
      clearConnectionTimer();
      updateCallState("connected", "Call connected.");
    }

    if (state === "connecting") {
      updateCallState("connecting", "Connecting call...");
    }

    if (state === "disconnected") {
      updateCallState("disconnected", "Connection interrupted.");
    }

    if (state === "failed") {
      updateCallState("failed", "Connection failed.");
    }

    if (state === "closed") {
      updateCallState("ended", "Call connection closed.");
    }
  };

  peerConnection.oniceconnectionstatechange = () => {
    if (!peerConnection) return;

    const state = peerConnection.iceConnectionState;

    if (state === "failed") {
      updateCallState(
        "failed",
        "ICE connection failed. Check TURN configuration."
      );
    }
  };

  if (localStream) {
    localStream.getTracks().forEach(track => {
      peerConnection.addTrack(track, localStream);
    });
  }

  startConnectionTimer();

  return peerConnection;
}

/* =========================================
   REMOTE ICE CANDIDATES
========================================= */

async function addRemoteCandidate(data) {
  if (!data?.candidate) return;

  try {
    const candidateData = JSON.parse(data.candidate);

    const candidate = new RTCIceCandidate(candidateData);

    if (!peerConnection || !remoteDescriptionReady) {
      pendingCandidates.push(candidate);
      return;
    }

    await peerConnection.addIceCandidate(candidate);

  } catch (error) {
    console.error("Remote ICE candidate error:", error);
  }
}

async function flushPendingCandidates() {
  if (!peerConnection || !remoteDescriptionReady) {
    return;
  }

  const candidates = [...pendingCandidates];

  pendingCandidates = [];

  for (const candidate of candidates) {
    try {
      await peerConnection.addIceCandidate(candidate);
    } catch (error) {
      console.warn("Queued ICE candidate error:", error);
    }
  }
}

function listenToRemoteCandidates(role) {
  if (!activeCallId) return;

  const candidateRef = ref(
    db,
    `${PATHS.candidates}/${activeCallId}/${role}`
  );

  const unsubscribe = onChildAdded(
    candidateRef,
    snapshot => {
      addRemoteCandidate(snapshot.val());
    }
  );

  candidateListeners.push(unsubscribe);
}

/* =========================================
   CALL STATUS LISTENER
========================================= */

function listenToCallStatus() {
  if (!activeCallId) return;

  const callRef = ref(
    db,
    `${PATHS.calls}/${activeCallId}`
  );

  const unsubscribe = onValue(
    callRef,
    async snapshot => {
      if (!snapshot.exists()) {
        updateCallState("ended", "Call no longer exists.");
        resetCallState();
        return;
      }

      const call = snapshot.val();

      if (
        call.status === "ended" ||
        call.status === "rejected" ||
        call.status === "failed" ||
        call.status === "cancelled"
      ) {
        updateCallState(
          call.status,
          "The other user ended the call."
        );

        resetCallState();
        return;
      }

      if (
        callRole === "caller" &&
        call.status === "answered" &&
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

          updateCallState(
            "connecting",
            "Answer received. Connecting..."
          );

        } catch (error) {
          console.error("Remote answer error:", error);
        }
      }
    }
  );

  callListeners.push(unsubscribe);
}

/* =========================================
   START AUDIO / VIDEO CALL
========================================= */

export async function startCall(
  otherUid,
  videoEnabled = false,
  callerName = ""
) {
  if (!otherUid || typeof otherUid !== "string") {
    throw new Error("Recipient user ID is required.");
  }

  const user = currentUser();

  if (otherUid === user.uid) {
    throw new Error("You cannot call yourself.");
  }

  if (activeCallId) {
    throw new Error("Another call is already active.");
  }

  updateCallState("preparing", "Preparing your call...");

  try {
    await getLocalMedia(videoEnabled);

    setVideoElements();

    callRole = "caller";

    const callRef = push(ref(db, PATHS.calls));

    activeCallId = callRef.key;

    const name = safeText(
      callerName || user.displayName || "AYNA BOOK User"
    );

    const offerConnection = await createPeerConnection();

    const offer = await offerConnection.createOffer();

    await offerConnection.setLocalDescription(offer);

    const callData = {
      callerUid: user.uid,
      calleeUid: otherUid,
      callerName: name,
      offer: {
        type: offer.type,
        sdp: offer.sdp
      },
      status: "ringing",
      videoEnabled: Boolean(videoEnabled),
      createdAt: serverTimestamp()
    };

    activeCallData = callData;

    await set(callRef, callData);

    await set(
      ref(db, `${PATHS.incoming}/${otherUid}/${activeCallId}`),
      {
        callerUid: user.uid,
        callerName: name,
        videoEnabled: Boolean(videoEnabled),
        createdAt: serverTimestamp()
      }
    );

    listenToRemoteCandidates("callee");

    listenToCallStatus();

    updateCallState(
      "ringing",
      "Calling " + name
    );

    return {
      callId: activeCallId,
      status: callStatus
    };

  } catch (error) {
    console.error("Start call error:", error);

    await resetCallState();

    throw error;
  }
}

/* =========================================
   ACCEPT INCOMING CALL
========================================= */

export async function acceptCall(
  callId,
  videoEnabled = false
) {
  const user = currentUser();

  if (!callId) {
    throw new Error("Call ID is required.");
  }

  if (activeCallId) {
    throw new Error("Another call is already active.");
  }

  const callRef = ref(
    db,
    `${PATHS.calls}/${callId}`
  );

  const snapshot = await get(callRef);

  if (!snapshot.exists()) {
    throw new Error("Incoming call does not exist.");
  }

  const call = snapshot.val();

  if (call.calleeUid !== user.uid) {
    throw new Error("You are not the recipient of this call.");
  }

  if (call.status !== "ringing") {
    throw new Error("This call is no longer available.");
  }

  activeCallId = callId;
  activeCallData = call;
  callRole = "callee";

  updateCallState("preparing", "Accepting call...");

  try {
    const wantsVideo = Boolean(
      videoEnabled && call.videoEnabled
    );

    await getLocalMedia(wantsVideo);

    setVideoElements();

    const connection = await createPeerConnection();

    await connection.setRemoteDescription(
      new RTCSessionDescription(call.offer)
    );

    remoteDescriptionReady = true;

    await flushPendingCandidates();

    listenToRemoteCandidates("caller");

    const answer = await connection.createAnswer();

    await connection.setLocalDescription(answer);

    await update(callRef, {
      answer: {
        type: answer.type,
        sdp: answer.sdp
      },
      status: "answered",
      answeredAt: serverTimestamp()
    });

    await remove(
      ref(db, `${PATHS.incoming}/${user.uid}/${callId}`)
    );

    listenToCallStatus();

    updateCallState(
      "connecting",
      "Call accepted. Connecting..."
    );

    return {
      callId,
      status: callStatus
    };

  } catch (error) {
    console.error("Accept call error:", error);

    await endCall("failed");

    throw error;
  }
}

/* =========================================
   REJECT INCOMING CALL
========================================= */

export async function rejectCall(callId) {
  const user = currentUser();

  if (!callId) {
    throw new Error("Call ID is required.");
  }

  const callRef = ref(
    db,
    `${PATHS.calls}/${callId}`
  );

  const snapshot = await get(callRef);

  if (!snapshot.exists()) {
    await remove(
      ref(db, `${PATHS.incoming}/${user.uid}/${callId}`)
    );

    return false;
  }

  const call = snapshot.val();

  if (call.calleeUid !== user.uid) {
    throw new Error("You cannot reject this call.");
  }

  if (call.status === "ringing") {
    await update(callRef, {
      status: "rejected",
      endedAt: serverTimestamp()
    });
  }

  await remove(
    ref(db, `${PATHS.incoming}/${user.uid}/${callId}`)
  );

  if (activeCallId === callId) {
    await resetCallState();
  }

  updateCallState("rejected", "Call rejected.");

  return true;
}

/* =========================================
   END ACTIVE CALL
========================================= */

export async function endCall(finalStatus = "ended") {
  const user = auth.currentUser;
  const callId = activeCallId;

  if (!callId) {
    await resetCallState();
    return false;
  }

  try {
    const callRef = ref(
      db,
      `${PATHS.calls}/${callId}`
    );

    const snapshot = await get(callRef);

    if (snapshot.exists()) {
      const call = snapshot.val();

      if (
        user &&
        (call.callerUid === user.uid ||
          call.calleeUid === user.uid)
      ) {
        await update(callRef, {
          status: finalStatus,
          endedAt: serverTimestamp()
        });
      }

      if (user && call.calleeUid === user.uid) {
        await remove(
          ref(db, `${PATHS.incoming}/${user.uid}/${callId}`)
        );
      }
    }

  } catch (error) {
    console.error("End call database error:", error);
  }

  await resetCallState();

  updateCallState(finalStatus, "Call ended.");

  return true;
}

/* =========================================
   MICROPHONE CONTROL
========================================= */

export function toggleMicrophone(forceValue) {
  if (!localStream) return false;

  const tracks = localStream.getAudioTracks();

  if (!tracks.length) return false;

  microphoneEnabled =
    typeof forceValue === "boolean"
      ? forceValue
      : !microphoneEnabled;

  tracks.forEach(track => {
    track.enabled = microphoneEnabled;
  });

  window.dispatchEvent(
    new CustomEvent("ayna:microphone", {
      detail: { enabled: microphoneEnabled }
    })
  );

  return microphoneEnabled;
}

/* =========================================
   CAMERA CONTROL
========================================= */

export function toggleCamera(forceValue) {
  if (!localStream) return false;

  const tracks = localStream.getVideoTracks();

  if (!tracks.length) return false;

  cameraEnabled =
    typeof forceValue === "boolean"
      ? forceValue
      : !cameraEnabled;

  tracks.forEach(track => {
    track.enabled = cameraEnabled;
  });

  window.dispatchEvent(
    new CustomEvent("ayna:camera", {
      detail: { enabled: cameraEnabled }
    })
  );

  return cameraEnabled;
}

/* =========================================
   SWITCH FRONT / BACK CAMERA
========================================= */

export async function switchCamera() {
  if (!localStream) {
    throw new Error("No active video stream.");
  }

  const currentTrack = localStream.getVideoTracks()[0];

  if (!currentTrack) {
    throw new Error("Camera is not available.");
  }

  const settings = currentTrack.getSettings();

  const nextFacingMode =
    settings.facingMode === "environment"
      ? "user"
      : "environment";

  const newStream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      ...MEDIA_CONSTRAINTS.video,
      facingMode: { ideal: nextFacingMode }
    }
  });

  const newTrack = newStream.getVideoTracks()[0];

  const sender = peerConnection
    ?.getSenders()
    .find(item => item.track?.kind === "video");

  if (sender) {
    await sender.replaceTrack(newTrack);
  }

  const oldTrack = localStream.getVideoTracks()[0];

  if (oldTrack) {
    localStream.removeTrack(oldTrack);
    oldTrack.stop();
  }

  localStream.addTrack(newTrack);

  newTrack.enabled = cameraEnabled;

  newStream.getTracks().forEach(track => {
    if (track !== newTrack) track.stop();
  });

  attachLocalVideo();

  return nextFacingMode;
}

/* =========================================
   CALL STATE
========================================= */

export function getCallState() {
  return {
    callId: activeCallId,
    status: callStatus,
    role: callRole,
    localStream,
    remoteStream,
    microphoneEnabled,
    cameraEnabled,
    connectionState:
      peerConnection?.connectionState || "closed"
  };
}

/* =========================================
   RESET CALL
========================================= */

export async function resetCallState() {
  clearConnectionTimer();

  callListeners.forEach(unsubscribe => {
    try {
      unsubscribe();
    } catch {}
  });

  candidateListeners.forEach(unsubscribe => {
    try {
      unsubscribe();
    } catch {}
  });

  callListeners = [];
  candidateListeners = [];

  if (peerConnection) {
    try {
      peerConnection.ontrack = null;
      peerConnection.onicecandidate = null;
      peerConnection.onconnectionstatechange = null;
      peerConnection.oniceconnectionstatechange = null;

      peerConnection.close();
    } catch {}

    peerConnection = null;
  }

  if (localStream) {
    localStream.getTracks().forEach(track => {
      try {
        track.stop();
      } catch {}
    });

    localStream = null;
  }

  if (remoteStream) {
    remoteStream.getTracks().forEach(track => {
      try {
        track.stop();
      } catch {}
    });

    remoteStream = null;
  }

  if (localVideoElement) {
    localVideoElement.srcObject = null;
  }

  if (remoteVideoElement) {
    remoteVideoElement.srcObject = null;
  }

  activeCallId = null;
  activeCallData = null;
  callRole = null;

  remoteDescriptionReady = false;
  pendingCandidates = [];

  microphoneEnabled = true;
  cameraEnabled = true;
}

/* =========================================
   BROWSER PAGE CLEANUP
========================================= */

window.addEventListener("pagehide", () => {
  clearConnectionTimer();

  if (peerConnection) {
    try {
      peerConnection.close();
    } catch {}
  }

  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
  }
});

/* =========================================
   EXPORT DEFAULT API
========================================= */

export default {
  startCall,
  acceptCall,
  rejectCall,
  endCall,
  toggleMicrophone,
  toggleCamera,
  switchCamera,
  getCallState,
  getLocalMedia,
  getIceConfiguration,
  resetCallState
};
