
/* =========================================================
   AYNA BOOK - FIREBASE CLOUD MESSAGING
   Foreground Push Notification
========================================================= */

import { getApp } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getMessaging,
  getToken,
  onMessage,
  deleteToken
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-messaging.js";

import { getAuth } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  remove
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";


/* =========================================================
   1. CONFIGURATION
========================================================= */

const app = getApp();
const auth = getAuth(app);
const db = getDatabase(app);

const VAPID_KEY =
  "YOUR_FIREBASE_WEB_PUSH_VAPID_PUBLIC_KEY";

const SW_PATH = "/firebase-messaging-sw.js";
const SW_SCOPE = "/";

let messaging = null;
let currentToken = null;
let currentTokenPath = null;
let unsubscribeMessage = null;


/* =========================================================
   2. TOKEN HASH
========================================================= */

async function hashToken(token) {
  const data = new TextEncoder().encode(token);

  const digest = await crypto.subtle.digest(
    "SHA-256",
    data
  );

  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}


/* =========================================================
   3. SERVICE WORKER REGISTRATION
========================================================= */

async function registerMessagingWorker() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("Service Worker সমর্থিত নয়।");
  }

  return await navigator.serviceWorker.register(
    SW_PATH,
    {
      scope: SW_SCOPE
    }
  );
}


/* =========================================================
   4. SAVE TOKEN
========================================================= */

async function saveToken(token, uid) {
  const tokenHash = await hashToken(token);

  const tokenRef = ref(
    db,
    `fcmTokens/${uid}/${tokenHash}`
  );

  await set(tokenRef, {
    token,
    platform: "web",
    updatedAt: Date.now(),
    userAgent: navigator.userAgent.slice(0, 500)
  });

  currentToken = token;

  currentTokenPath = `fcmTokens/${uid}/${tokenHash}`;

  return tokenHash;
}


/* =========================================================
   5. INITIALIZE FCM
========================================================= */

export async function initializeAYNAFCM() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  if (!("Notification" in window)) {
    throw new Error("এই ব্রাউজারে Notification নেই।");
  }

  if (!("serviceWorker" in navigator)) {
    throw new Error("Service Worker সমর্থিত নয়।");
  }

  if (!VAPID_KEY ||
      VAPID_KEY.includes("YOUR_FIREBASE")) {
    throw new Error("Firebase Web Push VAPID Key বসান।");
  }

  if (!crypto?.subtle) {
    throw new Error("নিরাপদ HTTPS সংযোগ প্রয়োজন।");
  }

  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    throw new Error("Notification অনুমতি দেওয়া হয়নি।");
  }

  const registration = await registerMessagingWorker();

  await navigator.serviceWorker.ready;

  messaging = getMessaging(app);

  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration
  });

  if (!token) {
    throw new Error("FCM Token পাওয়া যায়নি।");
  }

  await saveToken(token, user.uid);

  startForegroundListener();

  return {
    success: true,
    message: "AYNA BOOK নোটিফিকেশন চালু হয়েছে।",
    tokenSaved: true
  };
}


/* =========================================================
   6. FOREGROUND MESSAGE LISTENER
========================================================= */

function startForegroundListener() {
  if (!messaging) return;

  if (unsubscribeMessage) {
    unsubscribeMessage();
    unsubscribeMessage = null;
  }

  unsubscribeMessage = onMessage(
    messaging,
    payload => {
      const data = payload.data || {};

      const notification = payload.notification || {};

      const title =
        notification.title ||
        data.title ||
        "AYNA BOOK";

      const body =
        notification.body ||
        data.body ||
        "আপনার নতুন নোটিফিকেশন এসেছে।";

      if (data.type === "incoming_call") {
        window.dispatchEvent(
          new CustomEvent("ayna:incoming-push", {
            detail: data
          })
        );

        showInAppNotification(
          `${data.callerName || "একজন ব্যবহারকারী"} আপনাকে কল করছেন।`
        );

        return;
      }

      showInAppNotification(`${title}: ${body}`);

      window.dispatchEvent(
        new CustomEvent("ayna:push-message", {
          detail: payload
        })
      );
    }
  );
}


/* =========================================================
   7. IN-APP NOTIFICATION
========================================================= */

function showInAppNotification(message) {
  const box = document.getElementById("aynaPushNotification");

  if (!box) return;

  box.hidden = false;
  box.textContent = message;

  clearTimeout(showInAppNotification.timer);

  showInAppNotification.timer = setTimeout(() => {
    box.hidden = true;
  }, 6000);
}


/* =========================================================
   8. REMOVE FCM TOKEN
========================================================= */

export async function removeAYNAFCMToken() {
  const user = auth.currentUser;

  try {
    if (unsubscribeMessage) {
      unsubscribeMessage();
      unsubscribeMessage = null;
    }

    if (currentTokenPath) {
      await remove(ref(db, currentTokenPath));
    }

    if (messaging && currentToken) {
      await deleteToken(messaging);
    }

    currentToken = null;
    currentTokenPath = null;

    return true;

  } catch (error) {
    console.error("FCM token removal:", error);
    throw error;
  }
}


/* =========================================================
   9. STOP LISTENER
========================================================= */

export function stopAYNAFCMListener() {
  if (unsubscribeMessage) {
    unsubscribeMessage();
    unsubscribeMessage = null;
  }
}


/* =========================================================
   10. GET FCM STATUS
========================================================= */

export function getAYNAFCMStatus() {
  return {
    supported: "Notification" in window &&
      "serviceWorker" in navigator,

    permission: "Notification" in window
      ? Notification.permission
      : "unsupported",

    initialized: !!messaging,

    tokenAvailable: !!currentToken
  };
}
