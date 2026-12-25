
/* =========================================
   AYNA BOOK - FCM CLIENT
   File: fcm.js
========================================= */

import {
  getMessaging,
  getToken,
  onMessage,
  deleteToken
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-messaging.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  remove
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

/*
  IMPORTANT:
  app.js-এ Firebase initializeApp() একবার চালু থাকতে হবে।
*/

import { getApp } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

const app = getApp();
const auth = getAuth(app);
const db = getDatabase(app);
const messaging = getMessaging(app);

/*
  Firebase Console:
  Project settings > Cloud Messaging
  Web Push certificates > Generate key pair

  নিচে পাওয়া Public VAPID Key বসাবেন।
*/

const VAPID_KEY = "YOUR_FIREBASE_WEB_PUSH_VAPID_PUBLIC_KEY";

let serviceWorkerRegistration = null;
let foregroundMessageUnsubscribe = null;
let currentToken = null;

/* =========================================
   HASH TOKEN FOR DATABASE KEY
========================================= */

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

/* =========================================
   SERVICE WORKER REGISTRATION
========================================= */

export async function registerAYNAServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("এই ব্রাউজারে Service Worker নেই");
  }

  if (!window.isSecureContext) {
    throw new Error("HTTPS সংযোগ প্রয়োজন");
  }

  serviceWorkerRegistration =
    await navigator.serviceWorker.register(
      "/firebase-messaging-sw.js",
      {
        scope: "/"
      }
    );

  await navigator.serviceWorker.ready;

  console.log("AYNA BOOK Service Worker registered");

  return serviceWorkerRegistration;
}

/* =========================================
   REQUEST NOTIFICATION PERMISSION
========================================= */

export async function requestAYNANotificationPermission() {
  if (!("Notification" in window)) {
    throw new Error("Notification API সমর্থিত নয়");
  }

  if (Notification.permission === "denied") {
    throw new Error(
      "Browser settings থেকে Notification অনুমতি চালু করুন"
    );
  }

  if (Notification.permission === "granted") {
    return true;
  }

  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    return false;
  }

  return true;
}

/* =========================================
   SAVE TOKEN TO FIREBASE
========================================= */

async function saveTokenToDatabase(uid, token) {
  const tokenHash = await hashToken(token);

  const tokenRef = ref(
    db,
    `fcmTokens/${uid}/${tokenHash}`
  );

  await set(tokenRef, {
    token,
    platform: "web",
    updatedAt: Date.now(),
    userAgent: navigator.userAgent
  });

  return tokenHash;
}

/* =========================================
   INITIALIZE FCM
========================================= */

export async function initializeAYNAFCM() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে লগইন করুন");
  }

  if (
    !VAPID_KEY ||
    VAPID_KEY.includes("YOUR_FIREBASE")
  ) {
    throw new Error("Firebase VAPID Public Key বসানো হয়নি");
  }

  const granted =
    await requestAYNANotificationPermission();

  if (!granted) {
    throw new Error("Notification permission পাওয়া যায়নি");
  }

  const registration =
    await registerAYNAServiceWorker();

  const token = await getToken(messaging, {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registration
  });

  if (!token) {
    throw new Error("FCM token পাওয়া যায়নি");
  }

  await saveTokenToDatabase(user.uid, token);

  currentToken = token;

  if (foregroundMessageUnsubscribe) {
    foregroundMessageUnsubscribe();
  }

  foregroundMessageUnsubscribe = onMessage(
    messaging,
    payload => {
      console.log("AYNA BOOK foreground message:", payload);

      const data = payload.data || {};

      const title =
        payload.notification?.title ||
        "AYNA BOOK Notification";

      const body =
        payload.notification?.body ||
        "আপনার নতুন একটি নোটিফিকেশন এসেছে";

      /*
        অ্যাপ খোলা থাকলে ছোট in-app notification।
        Incoming call-এর মূল dialog incoming-call.js দেখাবে।
      */

      if (data.type === "incoming_call") {
        window.dispatchEvent(
          new CustomEvent("ayna:incoming-push", {
            detail: data
          })
        );

        return;
      }

      showInAppNotification(title, body);
    }
  );

  console.log("AYNA BOOK FCM initialized");

  return token;
}

/* =========================================
   FOREGROUND NOTIFICATION
========================================= */

function showInAppNotification(title, message) {
  const container = document.getElementById(
    "aynaPushNotification"
  );

  if (!container) {
    console.log(title, message);
    return;
  }

  container.textContent = `${title}: ${message}`;
  container.hidden = false;

  setTimeout(() => {
    container.hidden = true;
  }, 6000);
}

/* =========================================
   REMOVE CURRENT DEVICE TOKEN
========================================= */

export async function removeAYNAFCMToken() {
  const user = auth.currentUser;

  if (!user || !currentToken) {
    return false;
  }

  try {
    const tokenHash = await hashToken(currentToken);

    await remove(
      ref(db, `fcmTokens/${user.uid}/${tokenHash}`)
    );

    await deleteToken(messaging);

    currentToken = null;

    if (foregroundMessageUnsubscribe) {
      foregroundMessageUnsubscribe();
      foregroundMessageUnsubscribe = null;
    }

    return true;

  } catch (error) {
    console.error("FCM token removal error:", error);
    throw error;
  }
}

/* =========================================
   CLEANUP FOREGROUND LISTENER
========================================= */

export function stopAYNAFCMListener() {
  if (foregroundMessageUnsubscribe) {
    foregroundMessageUnsubscribe();
    foregroundMessageUnsubscribe = null;
  }
}

/* =========================================
   EXPORT STATUS
========================================= */

export function getAYNAFCMStatus() {
  return {
    initialized: Boolean(currentToken),
    permission:
      "Notification" in window
        ? Notification.permission
        : "unsupported",
    tokenAvailable: Boolean(currentToken)
  };
}
