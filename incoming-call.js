
/* =========================================================
   AYNA BOOK - INCOMING CALL MANAGER
   Firebase Realtime Database
   Works with webrtc.js and app.js
========================================================= */

import { getApp } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import { getAuth } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  get,
  onChildAdded,
  onChildRemoved,
  onValue,
  remove
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";


/* =========================================================
   1. FIREBASE
========================================================= */

const app = getApp();
const auth = getAuth(app);
const db = getDatabase(app);


/* =========================================================
   2. STATE
========================================================= */

let incomingListener = null;
let removedListener = null;

let callStatusListener = null;

let activeIncomingCall = null;
let activeStatusCallId = null;

let processingCalls = new Set();
let notificationShown = new Set();

let listenerUid = null;


/* =========================================================
   3. HTML HELPERS
========================================================= */

function $(id) {
  return document.getElementById(id);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}


/* =========================================================
   4. INCOMING CALL STATE
========================================================= */

export function getIncomingCallState() {
  if (!activeIncomingCall) {
    return null;
  }

  return {
    ...activeIncomingCall
  };
}


/* =========================================================
   5. SHOW INCOMING CALL UI
========================================================= */

function showIncomingCall(call) {
  activeIncomingCall = call;

  const box = $("incomingCallBox");
  const name = $("incomingCallerName");
  const info = $("incomingCallInfo");
  const announcement = $("callAnnouncement");

  if (box) {
    box.hidden = false;
    box.classList.remove("hide");
    box.setAttribute("aria-hidden", "false");
  }

  if (name) {
    name.textContent = call.callerName || "AYNA BOOK User";
  }

  if (info) {
    info.textContent = call.videoEnabled
      ? "আপনার কাছে একটি ভিডিও কল এসেছে।"
      : "আপনার কাছে একটি অডিও কল এসেছে।";
  }

  if (announcement) {
    announcement.textContent =
      `${call.callerName || "একজন ব্যবহারকারী"} আপনাকে ${
        call.videoEnabled ? "ভিডিও" : "অডিও"
      } কল করছেন।`;
  }

  showBrowserNotification(call);
}


/* =========================================================
   6. HIDE INCOMING CALL UI
========================================================= */

function hideIncomingCall(callId = null) {
  if (
    callId &&
    activeIncomingCall &&
    activeIncomingCall.callId !== callId
  ) {
    return;
  }

  const box = $("incomingCallBox");

  if (box) {
    box.hidden = true;
    box.classList.add("hide");
    box.setAttribute("aria-hidden", "true");
  }

  const announcement = $("callAnnouncement");

  if (announcement) {
    announcement.textContent = "";
  }

  activeIncomingCall = null;
}


/* =========================================================
   7. BROWSER NOTIFICATION
========================================================= */

function showBrowserNotification(call) {
  if (!("Notification" in window)) return;

  if (Notification.permission !== "granted") return;

  if (notificationShown.has(call.callId)) return;

  notificationShown.add(call.callId);

  try {
    const notification = new Notification(
      "AYNA BOOK - Incoming Call",
      {
        body:
          `${call.callerName || "একজন ব্যবহারকারী"} ${
            call.videoEnabled ? "ভিডিও" : "অডিও"
          } কল করছেন।`,
        tag: `ayna-call-${call.callId}`,
        icon: "/icons/ayna-icon.png",
        badge: "/icons/ayna-badge.png",
        data: {
          callId: call.callId
        }
      }
    );

    notification.onclick = () => {
      window.focus();

      const box = $("incomingCallBox");

      box?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

      notification.close();
    };

  } catch (error) {
    console.warn("Browser notification:", error);
  }
}


/* =========================================================
   8. REQUEST NOTIFICATION PERMISSION
========================================================= */

export async function requestCallNotificationPermission() {
  if (!("Notification" in window)) {
    return {
      granted: false,
      message: "এই ব্রাউজারে Notification সমর্থিত নয়।"
    };
  }

  if (Notification.permission === "granted") {
    return {
      granted: true,
      message: "নোটিফিকেশন আগে থেকেই চালু আছে।"
    };
  }

  if (Notification.permission === "denied") {
    return {
      granted: false,
      message: "ব্রাউজার সেটিংসে নোটিফিকেশন অনুমতি বন্ধ আছে।"
    };
  }

  const permission = await Notification.requestPermission();

  return {
    granted: permission === "granted",
    message: permission === "granted"
      ? "নোটিফিকেশন চালু হয়েছে।"
      : "নোটিফিকেশন অনুমতি পাওয়া যায়নি।"
  };
}


/* =========================================================
   9. CHECK CALL RECORD
========================================================= */

async function processIncomingCall(callId, pointerData) {
  const user = auth.currentUser;

  if (!user || !callId) return;

  if (processingCalls.has(callId)) return;

  processingCalls.add(callId);

  try {
    const callRef = ref(db, `calls/${callId}`);

    const snapshot = await get(callRef);

    if (!snapshot.exists()) return;

    const call = snapshot.val();

    if (call.calleeUid !== user.uid) return;

    if (call.status !== "ringing") return;

    const latestPointer = await get(
      ref(db, `incomingCalls/${user.uid}/${callId}`)
    );

    if (!latestPointer.exists()) return;

    const latestCall = await get(callRef);

    if (!latestCall.exists()) return;

    const current = latestCall.val();

    if (
      current.status !== "ringing" ||
      current.calleeUid !== user.uid
    ) {
      return;
    }

    showIncomingCall({
      callId,
      callerUid: call.callerUid,
      callerName:
        pointerData.callerName ||
        call.callerName ||
        "AYNA BOOK User",
      videoEnabled: !!call.videoEnabled,
      createdAt: call.createdAt || Date.now()
    });

    listenToIncomingCallStatus(callId);

  } catch (error) {
    console.error("Incoming call processing:", error);

  } finally {
    processingCalls.delete(callId);
  }
}


/* =========================================================
   10. WATCH CALL STATUS
========================================================= */

function listenToIncomingCallStatus(callId) {
  if (callStatusListener) {
    callStatusListener();
    callStatusListener = null;
  }

  activeStatusCallId = callId;

  const callRef = ref(db, `calls/${callId}`);

  callStatusListener = onValue(
    callRef,
    snapshot => {
      if (!snapshot.exists()) {
        hideIncomingCall(callId);
        stopCallStatusListener();
        return;
      }

      const call = snapshot.val();

      if (
        call.status === "answered" ||
        call.status === "rejected" ||
        call.status === "ended" ||
        call.status === "cancelled" ||
        call.status === "failed"
      ) {
        hideIncomingCall(callId);
        stopCallStatusListener();
      }
    },
    error => {
      console.error("Incoming call status:", error);
    }
  );
}

function stopCallStatusListener() {
  if (callStatusListener) {
    callStatusListener();
    callStatusListener = null;
  }

  activeStatusCallId = null;
}


/* =========================================================
   11. START INCOMING CALL LISTENER
========================================================= */

export function startIncomingCallNotifications() {
  const user = auth.currentUser;

  if (!user) {
    console.warn("Incoming calls: user not logged in.");
    return false;
  }

  if (listenerUid === user.uid && incomingListener) {
    return true;
  }

  stopIncomingCallNotifications();

  listenerUid = user.uid;

  const incomingRef = ref(
    db,
    `incomingCalls/${user.uid}`
  );

  incomingListener = onChildAdded(
    incomingRef,
    snapshot => {
      const callId = snapshot.key;
      const pointerData = snapshot.val();

      if (!callId || !pointerData) return;

      processIncomingCall(callId, pointerData);
    },
    error => {
      console.error("Incoming listener:", error);
    }
  );

  removedListener = onChildRemoved(
    incomingRef,
    snapshot => {
      const callId = snapshot.key;

      if (!callId) return;

      hideIncomingCall(callId);

      if (activeStatusCallId === callId) {
        stopCallStatusListener();
      }
    },
    error => {
      console.error("Incoming removal listener:", error);
    }
  );

  return true;
}


/* =========================================================
   12. STOP INCOMING CALL LISTENER
========================================================= */

export function stopIncomingCallNotifications() {
  if (incomingListener) {
    incomingListener();
    incomingListener = null;
  }

  if (removedListener) {
    removedListener();
    removedListener = null;
  }

  stopCallStatusListener();

  hideIncomingCall();

  listenerUid = null;

  processingCalls.clear();
  notificationShown.clear();
}


/* =========================================================
   13. MANUAL RINGTONE CONTROL
========================================================= */

let ringtoneContext = null;
let ringtoneOscillator = null;
let ringtoneGain = null;
let ringtoneTimer = null;

export function startIncomingCallRingtone() {
  if (ringtoneContext) return;

  try {
    const AudioContextClass =
      window.AudioContext ||
      window.webkitAudioContext;

    if (!AudioContextClass) return;

    ringtoneContext = new AudioContextClass();

    ringtoneOscillator = ringtoneContext.createOscillator();
    ringtoneGain = ringtoneContext.createGain();

    ringtoneOscillator.type = "sine";
    ringtoneOscillator.frequency.value = 660;

    ringtoneGain.gain.value = 0;

    ringtoneOscillator.connect(ringtoneGain);
    ringtoneGain.connect(ringtoneContext.destination);

    ringtoneOscillator.start();

    let active = false;

    ringtoneTimer = setInterval(() => {
      if (!ringtoneContext || !ringtoneGain) return;

      active = !active;

      ringtoneGain.gain.setTargetAtTime(
        active ? 0.08 : 0,
        ringtoneContext.currentTime,
        0.05
      );
    }, 500);

  } catch (error) {
    console.warn("Ringtone:", error);
  }
}

export function stopIncomingCallRingtone() {
  if (ringtoneTimer) {
    clearInterval(ringtoneTimer);
    ringtoneTimer = null;
  }

  try {
    if (ringtoneOscillator) {
      ringtoneOscillator.stop();
      ringtoneOscillator.disconnect();
    }

    if (ringtoneGain) {
      ringtoneGain.disconnect();
    }

    if (ringtoneContext) {
      ringtoneContext.close();
    }

  } catch (error) {
    console.warn(error);
  }

  ringtoneContext = null;
  ringtoneOscillator = null;
  ringtoneGain = null;
}


/* =========================================================
   14. PAGE CLEANUP
========================================================= */

window.addEventListener("pagehide", () => {
  stopIncomingCallNotifications();
  stopIncomingCallRingtone();
});


/* =========================================================
   15. EXPORT STATUS
========================================================= */

export function getIncomingCallListenerStatus() {
  return {
    active: !!incomingListener,
    userUid: listenerUid,
    call: getIncomingCallState()
  };
}
