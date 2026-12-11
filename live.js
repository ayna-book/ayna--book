
import { auth, firestore, authPersistenceReady }
  from "./firebase-init.js";

import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  Room,
  RoomEvent,
  Track
} from "https://cdn.jsdelivr.net/npm/livekit-client@2.15.6/dist/livekit-client.esm.mjs";


// ======================================
// CONFIGURATION
// ======================================

// Server endpoint. File 13 will create this API.
const TOKEN_ENDPOINT = "/api/livekit-token";

const LIVE_COLLECTION = "liveStreams";


// ======================================
// HTML ELEMENTS
// ======================================

const $ = (id) => document.getElementById(id);

const localVideo = $("localVideo");
const remoteVideo = $("remoteVideo");

const liveTitle = $("liveTitle");
const liveDescription = $("liveDescription");

const previewButton = $("previewButton");
const startLiveButton = $("startLiveButton");
const stopLiveButton = $("stopLiveButton");
const switchCameraButton = $("switchCameraButton");
const muteButton = $("muteButton");

const watchLiveButton = $("watchLiveButton");
const leaveLiveButton = $("leaveLiveButton");

const publicLiveList = $("publicLiveList");
const liveStatus = $("liveStatus");
const liveMessage = $("liveMessage");
const liveBadge = $("liveBadge");
const viewerCount = $("viewerCount");

const liveComments = $("liveComments");
const liveCommentForm = $("liveCommentForm");
const liveCommentInput = $("liveCommentInput");


// ======================================
// APPLICATION STATE
// ======================================

let currentUser = null;

let room = null;
let cameraTrack = null;

let selectedLiveId = null;
let selectedRoomName = null;

let currentLiveId = null;
let currentLiveDocRef = null;

let previewStream = null;
let cameraFacing = "user";

let microphoneMuted = false;
let isPublisher = false;

let liveListUnsubscribe = null;
let commentUnsubscribe = null;


// ======================================
// HELPERS
// ======================================

function showStatus(message) {
  if (liveMessage) {
    liveMessage.textContent = message;
  }
}

function setLiveStatus(message) {
  if (liveStatus) {
    liveStatus.textContent = message;
  }
}

function setLiveBadge(active) {
  if (liveBadge) {
    liveBadge.classList.toggle("active", active);
  }
}

function setButtons() {
  const loggedIn = Boolean(currentUser);
  const connected = Boolean(room);
  const publishing = connected && isPublisher;

  if (previewButton) {
    previewButton.disabled = !loggedIn || publishing;
  }

  if (startLiveButton) {
    startLiveButton.disabled = !loggedIn || publishing;
  }

  if (stopLiveButton) {
    stopLiveButton.disabled = !publishing;
  }

  if (switchCameraButton) {
    switchCameraButton.disabled = !publishing;
  }

  if (muteButton) {
    muteButton.disabled = !publishing;
  }

  if (watchLiveButton) {
    watchLiveButton.disabled =
      !loggedIn || !selectedLiveId || connected;
  }

  if (leaveLiveButton) {
    leaveLiveButton.disabled = !connected || isPublisher;
  }
}

function formatDate(timestamp) {
  if (!timestamp) return "";

  const date = timestamp.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  return date.toLocaleString("bn-BD");
}


// ======================================
// FIREBASE AUTHENTICATION
// ======================================

async function getFirebaseIdToken() {
  if (!currentUser) {
    throw new Error("ব্যবহারকারী লগইন করেননি।");
  }

  return await currentUser.getIdToken();
}


// ======================================
// SECURE LIVEKIT TOKEN REQUEST
// ======================================

async function requestLiveToken(roomName, role) {
  const idToken = await getFirebaseIdToken();

  const response = await fetch(TOKEN_ENDPOINT, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${idToken}`
    },

    body: JSON.stringify({
      roomName,
      role
    })
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.error || "Live token তৈরি করা যায়নি।"
    );
  }

  if (!result.token || !result.serverUrl) {
    throw new Error("সার্ভার থেকে সঠিক LiveKit তথ্য পাওয়া যায়নি।");
  }

  return result;
}


// ======================================
// CAMERA PREVIEW
// ======================================

async function startCameraPreview() {
  if (!currentUser) {
    showStatus("প্রথমে লগইন করুন।");
    return;
  }

  try {
    if (previewStream) {
      previewStream.getTracks().forEach(track => track.stop());
    }

    previewStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: cameraFacing
      },
      audio: true
    });

    localVideo.srcObject = previewStream;

    await localVideo.play();

    setLiveStatus("ক্যামেরা প্রস্তুত।");

    showStatus("আপনার ক্যামেরা প্রস্তুত। এখন লাইভ শুরু করতে পারবেন।");

    setButtons();

  } catch (error) {
    console.error("Camera preview error:", error);

    showStatus(
      "ক্যামেরা চালু হয়নি। Browser permission এবং HTTPS পরীক্ষা করুন।"
    );
  }
}


// ======================================
// STOP CAMERA PREVIEW
// ======================================

function stopCameraPreview() {
  if (previewStream) {
    previewStream.getTracks().forEach(track => track.stop());
    previewStream = null;
  }

  if (localVideo) {
    localVideo.srcObject = null;
  }
}


// ======================================
// CAMERA SWITCH
// ======================================

async function switchCamera() {
  if (!room || !isPublisher) return;

  try {
    if (!cameraTrack) {
      throw new Error("ক্যামেরা ট্র্যাক পাওয়া যায়নি।");
    }

    const devices = await navigator.mediaDevices.enumerateDevices();

    const cameras = devices.filter(
      device => device.kind === "videoinput"
    );

    if (cameras.length < 2) {
      showStatus("অন্য ক্যামেরা পাওয়া যায়নি।");
      return;
    }

    cameraFacing =
      cameraFacing === "user" ? "environment" : "user";

    const camera = cameras.find(device => {
      const label = device.label.toLowerCase();

      return cameraFacing === "user"
        ? label.includes("front")
        : label.includes("back");
    });

    const selectedCamera =
      camera || cameras[cameras.length - 1];

    await cameraTrack.switchCamera(selectedCamera.deviceId);

    showStatus("ক্যামেরা পরিবর্তন হয়েছে।");

  } catch (error) {
    console.error("Camera switch error:", error);
    showStatus("ক্যামেরা পরিবর্তন করা যায়নি।");
  }
}


// ======================================
// MICROPHONE MUTE / UNMUTE
// ======================================

async function toggleMicrophone() {
  if (!room || !isPublisher) return;

  try {
    microphoneMuted = !microphoneMuted;

    await room.localParticipant.setMicrophoneEnabled(
      !microphoneMuted
    );

    muteButton.textContent = microphoneMuted
      ? "🔇 Unmute"
      : "🎤 Mute";

    showStatus(
      microphoneMuted
        ? "মাইক্রোফোন বন্ধ।"
        : "মাইক্রোফোন চালু।"
    );

  } catch (error) {
    console.error("Microphone error:", error);
    showStatus("মাইক্রোফোন পরিবর্তন করা যায়নি।");
  }
}


// ======================================
// CREATE LIVE DOCUMENT
// ======================================

async function createLiveDocument() {
  const title = liveTitle.value.trim();
  const description = liveDescription.value.trim();

  if (!title) {
    throw new Error("লাইভের শিরোনাম লিখুন।");
  }

  const liveRef = doc(collection(
    firestore,
    LIVE_COLLECTION
  ));

  const roomName = `ayna_${liveRef.id}`;

  await setDoc(liveRef, {
    hostUid: currentUser.uid,

    hostName:
      currentUser.displayName || "AYNA BOOK User",

    title,
    description,

    roomName,

    visibility: "public",
    status: "live",

    createdAt: serverTimestamp(),
    endedAt: null
  });

  return {
    liveId: liveRef.id,
    liveRef,
    roomName
  };
}


// ======================================
// LIVE ROOM EVENT HANDLERS
// ======================================

function registerRoomEvents(activeRoom) {

  activeRoom.on(
    RoomEvent.TrackSubscribed,
    (track, publication, participant) => {

      if (track.kind === Track.Kind.Video && !isPublisher) {
        track.attach(remoteVideo);
        remoteVideo.play().catch(() => {});
      }

      if (track.kind === Track.Kind.Audio && !isPublisher) {
        track.attach();
      }

      updateViewerCount();
    }
  );

  activeRoom.on(
    RoomEvent.TrackUnsubscribed,
    (track) => {
      track.detach();
      updateViewerCount();
    }
  );

  activeRoom.on(
    RoomEvent.ParticipantConnected,
    updateViewerCount
  );

  activeRoom.on(
    RoomEvent.ParticipantDisconnected,
    updateViewerCount
  );

  activeRoom.on(
    RoomEvent.Disconnected,
    () => {
      updateViewerCount();

      if (remoteVideo) {
        remoteVideo.srcObject = null;
      }

      showStatus("LiveKit সংযোগ বিচ্ছিন্ন হয়েছে।");
    }
  );
}


// ======================================
// VIEWER COUNT
// ======================================

function updateViewerCount() {
  if (!room || !viewerCount) return;

  // Remote participants include the host for viewers.
  const count = room.remoteParticipants.size;

  viewerCount.textContent = String(count);
}


// ======================================
// START PUBLIC LIVE
// ======================================

async function startLive() {
  if (!currentUser) {
    showStatus("প্রথমে লগইন করুন।");
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    showStatus("এই ব্রাউজারে Camera API পাওয়া যাচ্ছে না। HTTPS ব্যবহার করুন।");
    return;
  }

  startLiveButton.disabled = true;

  let createdLive = null;

  try {
    showStatus("লাইভ প্রস্তুত হচ্ছে...");

    stopCameraPreview();

    createdLive = await createLiveDocument();

    currentLiveId = createdLive.liveId;
    currentLiveDocRef = createdLive.liveRef;

    isPublisher = true;

    const tokenData = await requestLiveToken(
      createdLive.roomName,
      "publisher"
    );

    room = new Room({
      adaptiveStream: true,
      dynacast: true
    });

    registerRoomEvents(room);

    await room.connect(
      tokenData.serverUrl,
      tokenData.token
    );

    await room.localParticipant.enableCameraAndMicrophone();

    const publication = room.localParticipant.getTrackPublication(
      Track.Source.Camera
    );

    cameraTrack = publication?.track || null;

    if (cameraTrack) {
      cameraTrack.attach(localVideo);
    }

    microphoneMuted = false;

    muteButton.textContent = "🎤 Mute";

    setLiveBadge(true);

    setLiveStatus("আপনি এখন LIVE!");

    showStatus("আপনার Public Live শুরু হয়েছে!");

    setButtons();

  } catch (error) {
    console.error("Start live error:", error);

    showStatus(
      error.message || "লাইভ শুরু করা যায়নি।"
    );

    if (room) {
      await room.disconnect().catch(() => {});
      room = null;
    }

    if (createdLive?.liveRef) {
      await deleteDoc(createdLive.liveRef).catch(() => {});
    }

    currentLiveId = null;
    currentLiveDocRef = null;
    cameraTrack = null;
    isPublisher = false;

    setLiveBadge(false);
    setButtons();
  }
}


// ======================================
// STOP LIVE
// ======================================

async function stopLive() {
  if (!room || !isPublisher) return;

  stopLiveButton.disabled = true;

  try {
    if (currentLiveDocRef) {
      await updateDoc(currentLiveDocRef, {
        status: "ended",
        endedAt: serverTimestamp()
      });
    }

    await room.disconnect();

    room = null;
    cameraTrack = null;

    stopCameraPreview();

    currentLiveId = null;
    currentLiveDocRef = null;

    isPublisher = false;
    microphoneMuted = false;

    setLiveBadge(false);
    setLiveStatus("লাইভ শেষ হয়েছে।");

    viewerCount.textContent = "0";

    showStatus("আপনার লাইভ সফলভাবে বন্ধ হয়েছে।");

  } catch (error) {
    console.error("Stop live error:", error);
    showStatus("লাইভ বন্ধ করার সময় সমস্যা হয়েছে।");
  } finally {
    setButtons();
  }
}


// ======================================
// PUBLIC LIVE LIST
// ======================================

function loadPublicLives() {
  if (!publicLiveList) return;

  const livesQuery = query(
    collection(firestore, LIVE_COLLECTION),
    where("status", "==", "live"),
    where("visibility", "==", "public")
  );

  liveListUnsubscribe = onSnapshot(
    livesQuery,

    (snapshot) => {
      publicLiveList.replaceChildren();

      if (snapshot.empty) {
        const empty = document.createElement("p");
        empty.textContent = "এই মুহূর্তে কোনো Public Live নেই।";
        publicLiveList.appendChild(empty);
        return;
      }

      const lives = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      lives.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || 0;
        const bTime = b.createdAt?.toMillis?.() || 0;

        return bTime - aTime;
      });

      lives.forEach(live => {
        const card = document.createElement("div");
        card.className = "live-viewer-item";

        const title = document.createElement("h3");
        title.textContent = live.title || "AYNA BOOK LIVE";

        const host = document.createElement("p");
        host.textContent =
          `Host: ${live.hostName || "AYNA BOOK User"}`;

        const description = document.createElement("p");
        description.textContent = live.description || "";

        const button = document.createElement("button");
        button.type = "button";
        button.className = "live-control";
        button.textContent = "▶ এই লাইভ দেখুন";

        button.addEventListener("click", () => {
          selectedLiveId = live.id;
          selectedRoomName = live.roomName;

          setButtons();

          showStatus(
            `${live.title} নির্বাচন করা হয়েছে। এখন LIVE দেখুন চাপুন।`
          );
        });

        card.append(title, host, description, button);

        publicLiveList.appendChild(card);
      });
    },

    error => {
      console.error("Public live list error:", error);
      showStatus("Public Live তালিকা লোড করা যায়নি।");
    }
  );
}


// ======================================
// WATCH PUBLIC LIVE
// ======================================

async function watchLive() {
  if (!currentUser) {
    showStatus("লাইভ দেখতে লগইন করুন।");
    return;
  }

  if (!selectedLiveId || !selectedRoomName) {
    showStatus("প্রথমে একটি Public Live নির্বাচন করুন।");
    return;
  }

  if (room) {
    showStatus("আগের লাইভ থেকে আগে বের হন।");
    return;
  }

  watchLiveButton.disabled = true;

  try {
    const liveRef = doc(
      firestore,
      LIVE_COLLECTION,
      selectedLiveId
    );

    // Recheck that the live is still public and active.
    const liveData = await new Promise((resolve, reject) => {
      const unsubscribe = onSnapshot(
        liveRef,
        snapshot => {
          unsubscribe();
          resolve(snapshot.exists() ? snapshot.data() : null);
        },
        error => {
          unsubscribe();
          reject(error);
        }
      );
    });

    if (
      !liveData ||
      liveData.status !== "live" ||
      liveData.visibility !== "public"
    ) {
      throw new Error("এই লাইভটি আর চালু নেই।");
    }

    isPublisher = false;

    const tokenData = await requestLiveToken(
      selectedRoomName,
      "viewer"
    );

    room = new Room({
      adaptiveStream: true,
      dynacast: true
    });

    registerRoomEvents(room);

    await room.connect(
      tokenData.serverUrl,
      tokenData.token
    );

    setLiveStatus("আপনি লাইভ দেখছেন।");

    showStatus("Public Live-এ সংযুক্ত হয়েছেন।");

    setButtons();
    updateViewerCount();

  } catch (error) {
    console.error("Watch live error:", error);

    if (room) {
      await room.disconnect().catch(() => {});
      room = null;
    }

    isPublisher = false;

    showStatus(error.message || "লাইভ দেখা যাচ্ছে না।");

    setButtons();
  }
}


// ======================================
// LEAVE LIVE
// ======================================

async function leaveLive() {
  if (!room || isPublisher) return;

  try {
    await room.disconnect();
  } catch (error) {
    console.error("Leave live error:", error);
  }

  room = null;

  if (remoteVideo) {
    remoteVideo.srcObject = null;
  }

  setLiveStatus("লাইভ থেকে বের হয়েছেন।");

  showStatus("আপনি লাইভ থেকে বের হয়েছেন।");

  setButtons();
}


// ======================================
// LIVE COMMENTS
// ======================================

function listenToComments(liveId) {
  if (commentUnsubscribe) {
    commentUnsubscribe();
    commentUnsubscribe = null;
  }

  liveComments.replaceChildren();

  const commentsQuery = query(
    collection(
      firestore,
      LIVE_COLLECTION,
      liveId,
      "comments"
    ),
    orderBy("createdAt", "asc")
  );

  commentUnsubscribe = onSnapshot(
    commentsQuery,

    snapshot => {
      liveComments.replaceChildren();

      snapshot.forEach(commentDoc => {
        const data = commentDoc.data();

        const item = document.createElement("div");
        item.className = "live-comment";

        const name = document.createElement("strong");
        name.textContent =
          data.displayName || "AYNA BOOK User";

        const text = document.createElement("p");
        text.textContent = data.text || "";

        item.append(name, text);

        liveComments.appendChild(item);
      });

      liveComments.scrollTop = liveComments.scrollHeight;
    },

    error => {
      console.error("Live comments error:", error);
      showStatus("লাইভ কমেন্ট লোড করা যায়নি।");
    }
  );
}


// ======================================
// SEND LIVE COMMENT
// ======================================

async function sendLiveComment(event) {
  event.preventDefault();

  if (!currentUser) {
    showStatus("কমেন্ট করতে লগইন করুন।");
    return;
  }

  const liveId = currentLiveId || selectedLiveId;

  if (!liveId) {
    showStatus("প্রথমে একটি লাইভ নির্বাচন করুন।");
    return;
  }

  const text = liveCommentInput.value.trim();

  if (!text) return;

  if (text.length > 500) {
    showStatus("কমেন্ট ৫০০ অক্ষরের মধ্যে রাখুন।");
    return;
  }

  const button = liveCommentForm.querySelector(
    'button[type="submit"]'
  );

  button.disabled = true;

  try {
    await addDoc(
      collection(
        firestore,
        LIVE_COLLECTION,
        liveId,
        "comments"
      ),
      {
        userId: currentUser.uid,

        displayName:
          currentUser.displayName || "AYNA BOOK User",

        text,

        createdAt: serverTimestamp()
      }
    );

    liveCommentInput.value = "";

  } catch (error) {
    console.error("Live comment error:", error);
    showStatus("কমেন্ট পাঠানো যায়নি।");
  } finally {
    button.disabled = false;
  }
}


// ======================================
// AUTH STATE
// ======================================

async function initialize() {
  await authPersistenceReady;

  onAuthStateChanged(auth, user => {
    currentUser = user;

    if (!user) {
      showStatus("Live Video ব্যবহার করতে লগইন করুন।");

      if (room) {
        room.disconnect().catch(console.error);
        room = null;
      }

      stopCameraPreview();

      isPublisher = false;
      currentLiveId = null;
      currentLiveDocRef = null;

      setLiveBadge(false);
    } else {
      showStatus("AYNA BOOK Live প্রস্তুত।");
    }

    setButtons();
  });

  loadPublicLives();
}


// ======================================
// BUTTON EVENTS
// ======================================

previewButton?.addEventListener(
  "click",
  startCameraPreview
);

startLiveButton?.addEventListener(
  "click",
  startLive
);

stopLiveButton?.addEventListener(
  "click",
  stopLive
);

switchCameraButton?.addEventListener(
  "click",
  switchCamera
);

muteButton?.addEventListener(
  "click",
  toggleMicrophone
);

watchLiveButton?.addEventListener(
  "click",
  watchLive
);

leaveLiveButton?.addEventListener(
  "click",
  leaveLive
);

liveCommentForm?.addEventListener(
  "submit",
  sendLiveComment
);


// ======================================
// SELECTED LIVE COMMENTS
// ======================================

publicLiveList?.addEventListener("click", event => {
  const button = event.target.closest("button");

  if (!button) return;

  const card = button.closest(".live-viewer-item");

  if (!card) return;

  // The selected live is set by the individual card handler.
  if (selectedLiveId) {
    listenToComments(selectedLiveId);
  }
});


// ======================================
// CLEANUP
// ======================================

window.addEventListener("pagehide", () => {
  stopCameraPreview();

  if (room) {
    room.disconnect().catch(() => {});
  }

  if (liveListUnsubscribe) {
    liveListUnsubscribe();
  }

  if (commentUnsubscribe) {
    commentUnsubscribe();
  }
});


// ======================================
// START APPLICATION
// ======================================

initialize().catch(error => {
  console.error("AYNA BOOK Live initialization error:", error);
  showStatus("Live Video চালু করা যায়নি।");
});

console.log("AYNA BOOK Live Video module loaded.");
