
import {
  getAuth
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  onChildAdded,
  onValue,
  get,
  remove
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

import {
  acceptCall,
  rejectCall
} from "./webrtc.js";

/* =====================================
   AYNA BOOK INCOMING CALL SYSTEM
===================================== */

const auth = getAuth();
const db = getDatabase();

const ELEMENTS = {
  box: document.getElementById("incomingCallBox"),
  caller: document.getElementById("incomingCallerName"),
  info: document.getElementById("incomingCallInfo"),
  accept: document.getElementById("acceptIncomingCall"),
  reject: document.getElementById("rejectIncomingCall"),
  announcement: document.getElementById("callAnnouncement")
};

let incomingListener = null;
let activeStatusListener = null;
let currentCall = null;
let isProcessing = false;
let notificationAudio = null;

/* =====================================
   ANNOUNCEMENT FOR ACCESSIBILITY
===================================== */

function announce(message) {
  if (!ELEMENTS.announcement) return;

  ELEMENTS.announcement.textContent = "";

  setTimeout(() => {
    ELEMENTS.announcement.textContent = message;
  }, 60);
}

/* =====================================
   NOTIFICATION PERMISSION
===================================== */

export async function requestCallNotificationPermission() {
  if (!("Notification" in window)) {
    return false;
  }

  if (Notification.permission === "granted") {
    return true;
  }

  if (Notification.permission === "denied") {
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    return permission === "granted";
  } catch (error) {
    console.error("Notification permission:", error);
    return false;
  }
}

/* =====================================
   OPTIONAL RINGTONE
===================================== */

export function setIncomingCallRingtone(audioElement) {
  notificationAudio = audioElement || null;
}

function playRingtone() {
  if (!notificationAudio) return;

  notificationAudio.loop = true;

  notificationAudio.play().catch(error => {
    console.warn("Ringtone autoplay blocked:", error);
  });
}

function stopRingtone() {
  if (!notificationAudio) return;

  notificationAudio.pause();

  try {
    notificationAudio.currentTime = 0;
  } catch (_) {}
}

/* =====================================
   SHOW INCOMING CALL
===================================== */

function showIncomingCall(call) {
  if (!ELEMENTS.box || !call?.callId) return;

  currentCall = call;

  if (ELEMENTS.caller) {
    ELEMENTS.caller.textContent =
      call.callerName || "AYNA BOOK ব্যবহারকারী";
  }

  if (ELEMENTS.info) {
    ELEMENTS.info.textContent = call.videoEnabled
      ? "আপনাকে ভিডিও কল করা হচ্ছে"
      : "আপনাকে অডিও কল করা হচ্ছে";
  }

  ELEMENTS.box.hidden = false;

  announce(
    `${call.callerName || "একজন ব্যবহারকারী"} আপনাকে ${
      call.videoEnabled ? "ভিডিও" : "অডিও"
    } কল করছেন`
  );

  playRingtone();

  showBrowserNotification(call);
}

/* =====================================
   BROWSER NOTIFICATION
===================================== */

function showBrowserNotification(call) {
  if (
    !document.hidden ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  try {
    const notification = new Notification(
      "AYNA BOOK - Incoming Call",
      {
        body: `${call.callerName || "একজন ব্যবহারকারী"} আপনাকে ${
          call.videoEnabled ? "ভিডিও" : "অডিও"
        } কল করছেন`,
        tag: `ayna-call-${call.callId}`,
        renotify: false
      }
    );

    notification.onclick = () => {
      window.focus();
      notification.close();
    };

    if (currentCall?.callId === call.callId) {
      currentCall.browserNotification = notification;
    }
  } catch (error) {
    console.error("Browser notification error:", error);
  }
}

/* =====================================
   HIDE NOTIFICATION
===================================== */

function hideIncomingCall() {
  stopRingtone();

  if (currentCall?.browserNotification) {
    currentCall.browserNotification.close();
  }

  if (ELEMENTS.box) {
    ELEMENTS.box.hidden = true;
  }

  if (activeStatusListener) {
    activeStatusListener();
    activeStatusListener = null;
  }

  currentCall = null;
  isProcessing = false;

  if (ELEMENTS.accept) {
    ELEMENTS.accept.disabled = false;
  }

  if (ELEMENTS.reject) {
    ELEMENTS.reject.disabled = false;
  }
}

/* =====================================
   CHECK CALL STATUS
===================================== */

function watchCallStatus(callId) {
  if (activeStatusListener) {
    activeStatusListener();
    activeStatusListener = null;
  }

  const callRef = ref(db, `calls/${callId}`);

  activeStatusListener = onValue(callRef, snapshot => {
    if (!snapshot.exists()) {
      hideIncomingCall();
      return;
    }

    const call = snapshot.val();

    if (
      call.status === "ended" ||
      call.status === "rejected" ||
      call.status === "cancelled" ||
      call.status === "failed"
    ) {
      announce("কলটি শেষ হয়েছে");
      hideIncomingCall();
    }
  });
}

/* =====================================
   LOAD AND VALIDATE CALL
===================================== */

async function processIncomingCall(snapshot, uid) {
  const callId = snapshot.key;

  if (!callId || currentCall?.callId === callId) {
    return;
  }

  try {
    const pointer = snapshot.val() || {};

    const callSnapshot = await get(
      ref(db, `calls/${callId}`)
    );

    if (!callSnapshot.exists()) {
      await remove(
        ref(db, `incomingCalls/${uid}/${callId}`)
      );
      return;
    }

    const call = callSnapshot.val();

    if (
      call.calleeUid !== uid ||
      call.status !== "ringing"
    ) {
      return;
    }

    // অন্য কল চলমান থাকলে নতুন কলের notification দেখাবে না
    if (currentCall && currentCall.callId !== callId) {
      return;
    }

    const incoming = {
      callId,
      callerUid: call.callerUid,
      callerName:
        pointer.callerName ||
        call.callerName ||
        "AYNA BOOK ব্যবহারকারী",
      videoEnabled: Boolean(call.videoEnabled)
    };

    showIncomingCall(incoming);
    watchCallStatus(callId);

  } catch (error) {
    console.error("Incoming call processing:", error);
  }
}

/* =====================================
   START LISTENER
===================================== */

export function startIncomingCallNotifications() {
  const user = auth.currentUser;

  if (!user) {
    console.warn("Incoming calls: user not logged in");
    return;
  }

  stopIncomingCallNotifications();

  const incomingRef = ref(
    db,
    `incomingCalls/${user.uid}`
  );

  incomingListener = onChildAdded(
    incomingRef,
    snapshot => {
      processIncomingCall(snapshot, user.uid);
    }
  );

  console.log("AYNA BOOK incoming call listener started");
}

/* =====================================
   STOP LISTENER
===================================== */

export function stopIncomingCallNotifications() {
  if (incomingListener) {
    incomingListener();
    incomingListener = null;
  }

  hideIncomingCall();

  console.log("AYNA BOOK incoming call listener stopped");
}

/* =====================================
   ACCEPT CALL
===================================== */

async function handleAcceptCall() {
  if (!currentCall || isProcessing) return;

  const call = currentCall;
  isProcessing = true;

  ELEMENTS.accept.disabled = true;
  ELEMENTS.reject.disabled = true;

  stopRingtone();

  if (ELEMENTS.info) {
    ELEMENTS.info.textContent = "কল সংযোগ করা হচ্ছে...";
  }

  announce("কল গ্রহণ করা হচ্ছে");

  try {
    await acceptCall(
      call.callId,
      call.videoEnabled
    );

    hideIncomingCall();

    announce("কল সংযুক্ত হয়েছে");

  } catch (error) {
    console.error("Accept call error:", error);

    isProcessing = false;

    ELEMENTS.accept.disabled = false;
    ELEMENTS.reject.disabled = false;

    if (ELEMENTS.info) {
      ELEMENTS.info.textContent =
        "কল সংযোগ করা যায়নি। মাইক্রোফোন, ক্যামেরা ও ইন্টারনেট পরীক্ষা করুন।";
    }

    announce("কল সংযোগ করা যায়নি");
  }
}

/* =====================================
   REJECT CALL
===================================== */

async function handleRejectCall() {
  if (!currentCall || isProcessing) return;

  const call = currentCall;
  isProcessing = true;

  ELEMENTS.accept.disabled = true;
  ELEMENTS.reject.disabled = true;

  stopRingtone();

  try {
    await rejectCall(call.callId);

    hideIncomingCall();

    announce("কল প্রত্যাখ্যান করা হয়েছে");

  } catch (error) {
    console.error("Reject call error:", error);

    isProcessing = false;

    ELEMENTS.accept.disabled = false;
    ELEMENTS.reject.disabled = false;

    if (ELEMENTS.info) {
      ELEMENTS.info.textContent =
        "কল প্রত্যাখ্যান করা যায়নি। আবার চেষ্টা করুন।";
    }
  }
}

/* =====================================
   BUTTON EVENTS
===================================== */

ELEMENTS.accept?.addEventListener(
  "click",
  handleAcceptCall
);

ELEMENTS.reject?.addEventListener(
  "click",
  handleRejectCall
);

/* =====================================
   EXPORT STATUS
===================================== */

export function getIncomingCallState() {
  return {
    active: Boolean(currentCall),
    callId: currentCall?.callId || null,
    callerUid: currentCall?.callerUid || null,
    callerName: currentCall?.callerName || null,
    videoEnabled: currentCall?.videoEnabled || false,
    processing: isProcessing
  };
}

/* =====================================
   PAGE VISIBILITY
===================================== */

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && currentCall) {
    announce("আপনার একটি ইনকামিং কল রয়েছে");
  }
});
