
/* ==========================================
   AYNA BOOK — MEDIA ENGINE
   Audio Call | Video Call | Photos | 8K Video
   WebRTC + Firebase Signaling
========================================== */

import {
  ref,
  push,
  set,
  onValue,
  remove
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  database,
  auth
} from "./firebase.js";

const AYNA_MEDIA = {
  version: "1.0.0",
  audioCall: true,
  videoCall: true,
  photoSupport: true,
  videoSupport: true,
  maxVideoResolution: "8K",
  engine: "WEBRTC"
};

// Supported video resolutions
const VIDEO_QUALITY = {
  SD: { width: 640, height: 480 },
  HD: { width: 1280, height: 720 },
  FULL_HD: { width: 1920, height: 1080 },
  FOUR_K: { width: 3840, height: 2160 },
  EIGHT_K: { width: 7680, height: 4320 }
};

let localStream = null;
let peerConnection = null;
let activeCallId = null;

const rtcConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

// ১. মাইক্রোফোন ও ক্যামেরা চালু
async function getMedia(audio = true, video = true) {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      audio,
      video: video
        ? {
            width: { ideal: 7680 },
            height: { ideal: 4320 },
            frameRate: { ideal: 30 }
          }
        : false
    });

    return localStream;

  } catch (error) {
    console.error("Camera/Microphone error:", error);
    throw error;
  }
}

// ২. অডিও কল
async function startAudioCall(receiverUID) {
  return startCall(receiverUID, true, false);
}

// ৩. ভিডিও কল
async function startVideoCall(receiverUID) {
  return startCall(receiverUID, true, true);
}

// ৪. কল শুরু ও Firebase signaling
async function startCall(receiverUID, audio, video) {
  if (!auth.currentUser) {
    throw new Error("Please login first.");
  }

  if (!receiverUID || receiverUID === auth.currentUser.uid) {
    throw new Error("Invalid receiver.");
  }

  localStream = await getMedia(audio, video);

  peerConnection = new RTCPeerConnection(rtcConfiguration);

  localStream.getTracks().forEach(track => {
    peerConnection.addTrack(track, localStream);
  });

  const callRef = push(ref(database, "calls"));

  activeCallId = callRef.key;

  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);

  await set(callRef, {
    caller: auth.currentUser.uid,
    receiver: receiverUID,
    offer: {
      type: offer.type,
      sdp: offer.sdp
    },
    status: "calling",
    mediaType: video ? "video" : "audio",
    createdAt: Date.now()
  });

  peerConnection.onicecandidate = async event => {
    if (event.candidate) {
      await push(
        ref(database, `calls/${activeCallId}/callerCandidates`),
        event.candidate.toJSON()
      );
    }
  };

  return {
    callId: activeCallId,
    localStream
  };
}

// ৫. ইনকামিং কল পর্যবেক্ষণ
function listenForIncomingCalls(callback) {
  if (!auth.currentUser) {
    throw new Error("Please login first.");
  }

  const callsRef = ref(database, "calls");

  return onValue(callsRef, snapshot => {
    const calls = snapshot.val() || {};

    Object.entries(calls).forEach(([callId, call]) => {
      if (
        call.receiver === auth.currentUser.uid &&
        call.status === "calling"
      ) {
        callback({ callId, ...call });
      }
    });
  });
}

// ৬. ছবি প্রদর্শন
function displayPhoto(file, imageElement) {
  if (!(file instanceof File) || !file.type.startsWith("image/")) {
    throw new Error("Select a valid image.");
  }

  const imageURL = URL.createObjectURL(file);

  imageElement.src = imageURL;
  imageElement.onload = () => URL.revokeObjectURL(imageURL);
}

// ৭. ভিডিও প্রদর্শন
function displayVideo(file, videoElement) {
  if (!(file instanceof File) || !file.type.startsWith("video/")) {
    throw new Error("Select a valid video.");
  }

  const videoURL = URL.createObjectURL(file);

  videoElement.src = videoURL;
  videoElement.controls = true;
  videoElement.playsInline = true;
}

// ৮. 8K ডিভাইস সাপোর্ট পরীক্ষা
function check8KSupport() {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  const supported =
    typeof MediaRecorder !== "undefined" &&
    typeof RTCPeerConnection !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function";

  return {
    browserMediaSupport: supported,
    displayResolution: {
      width: screen.width,
      height: screen.height
    },
    eightKTarget: VIDEO_QUALITY.EIGHT_K,
    note: "Actual 8K capture and playback depend on camera, device, browser, codec and network."
  };
}

// ৯. কল শেষ
async function endCall() {
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }

  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localStream = null;
  }

  if (activeCallId) {
    await remove(ref(database, `calls/${activeCallId}`));
    activeCallId = null;
  }
}

// ১০. Export
export {
  AYNA_MEDIA,
  VIDEO_QUALITY,
  getMedia,
  startAudioCall,
  startVideoCall,
  listenForIncomingCalls,
  displayPhoto,
  displayVideo,
  check8KSupport,
  endCall
};
