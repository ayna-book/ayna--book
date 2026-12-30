
/* =========================================================
   AYNA BOOK
   SMART NOTIFICATION MANAGER
   File: notifications.js
   Firebase SDK: 12.6.0

   FEATURES:
   1. Firebase Cloud Messaging
   2. Browser Notification Permission
   3. FCM Device Token Registration
   4. Realtime Database Token Storage
   5. Foreground Notifications
   6. Background Notification Support
   7. Notification Event Dispatch
   8. Device Token Removal
   9. Notification Permission Status
   10. Authentication Integration
   ========================================================= */

"use strict";

/* =========================================================
   1. FIREBASE IMPORTS
   ========================================================= */

import {
  auth,
  database,
  messaging,
  messagingReady,
  ref,
  set,
  remove,
  databaseTimestamp,
  getToken,
  onMessage
} from "./firebase-config.js";

/* =========================================================
   2. CONFIGURATION
   ========================================================= */

const NOTIFICATION_CONFIG = Object.freeze({

  appName: "AYNA BOOK",

  vapidKey: "YOUR_FIREBASE_VAPID_PUBLIC_KEY",

  workerFile: "./firebase-messaging-sw.js",

  workerScope: "./firebase-messaging/",

  tokenPath: "user_notification_tokens",

  icon: "./icons/icon-192.png",

  badge: "./icons/badge-72.png"

});

/* =========================================================
   3. INTERNAL STATE
   ========================================================= */

let activeToken = null;

let activeTokenUserId = null;

let foregroundListener = null;

let initializationPromise = null;

/* =========================================================
   4. BROWSER SUPPORT CHECK
   ========================================================= */

export function isNotificationSupported() {

  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "crypto" in window &&
    Boolean(window.crypto.subtle)
  );

}

/* =========================================================
   5. NOTIFICATION PERMISSION STATUS
   ========================================================= */

export function getNotificationStatus() {

  if (!isNotificationSupported()) {
    return "unsupported";
  }

  return Notification.permission;

}

/* =========================================================
   6. TOKEN HASH GENERATOR
   ========================================================= */

async function createTokenId(token) {

  if (!token) {
    throw new Error("FCM token পাওয়া যায়নি।");
  }

  const data = new TextEncoder().encode(token);

  const hash = await crypto.subtle.digest(
    "SHA-256",
    data
  );

  return Array.from(new Uint8Array(hash))
    .map(byte =>
      byte.toString(16).padStart(2, "0")
    )
    .join("");

}

/* =========================================================
   7. REQUEST NOTIFICATION PERMISSION
   ========================================================= */

export async function requestNotificationPermission() {

  if (!isNotificationSupported()) {

    throw new Error(
      "আপনার ব্রাউজারে Notification অথবা Service Worker সমর্থিত নয়।"
    );

  }

  if (Notification.permission === "granted") {
    return true;
  }

  if (Notification.permission === "denied") {

    throw new Error(
      "ব্রাউজার সেটিংস থেকে AYNA BOOK-এর Notification অনুমতি চালু করুন।"
    );

  }

  const permission =
    await Notification.requestPermission();

  if (permission !== "granted") {

    throw new Error(
      "নোটিফিকেশন অনুমতি পাওয়া যায়নি।"
    );

  }

  return true;

}

/* =========================================================
   8. REGISTER FIREBASE MESSAGING SERVICE WORKER
   ========================================================= */

export async function registerMessagingWorker() {

  if (!("serviceWorker" in navigator)) {

    throw new Error(
      "Service Worker সমর্থিত নয়।"
    );

  }

  const registration =
    await navigator.serviceWorker.register(
      NOTIFICATION_CONFIG.workerFile,
      {
        scope: NOTIFICATION_CONFIG.workerScope
      }
    );

  await navigator.serviceWorker.ready;

  return registration;

}

/* =========================================================
   9. SAVE DEVICE TOKEN TO REALTIME DATABASE
   ========================================================= */

async function saveDeviceToken(user, token) {

  if (!user?.uid) {

    throw new Error(
      "ব্যবহারকারীর UID পাওয়া যায়নি।"
    );

  }

  if (!token) {

    throw new Error(
      "FCM device token পাওয়া যায়নি।"
    );

  }

  const tokenId = await createTokenId(token);

  const tokenRef = ref(
    database,
    `${NOTIFICATION_CONFIG.tokenPath}/${user.uid}/${tokenId}`
  );

  await set(tokenRef, {

    token: token,

    platform: "web",

    app: NOTIFICATION_CONFIG.appName,

    createdAt: databaseTimestamp(),

    updatedAt: databaseTimestamp(),

    enabled: true

  });

  activeToken = token;

  activeTokenUserId = user.uid;

  return tokenId;

}

/* =========================================================
   10. FOREGROUND MESSAGE HANDLER
   ========================================================= */

export function listenForegroundMessages() {

  if (!messaging) {

    throw new Error(
      "Firebase Messaging চালু নেই।"
    );

  }

  if (foregroundListener) {

    foregroundListener();

    foregroundListener = null;

  }

  foregroundListener = onMessage(
    messaging,
    async payload => {

      try {

        console.log(
          "AYNA BOOK foreground message:",
          payload
        );

        const notification =
          payload.notification || {};

        const data =
          payload.data || {};

        const title =
          notification.title ||
          data.title ||
          "AYNA BOOK";

        const body =
          notification.body ||
          data.body ||
          "আপনার জন্য নতুন আপডেট এসেছে।";

        const notificationDetail = {

          title,

          body,

          data,

          receivedAt: Date.now()

        };

        /*
         * App hidden:
         * Show browser notification if permission exists.
         */

        if (
          Notification.permission === "granted" &&
          document.visibilityState === "hidden"
        ) {

          const registration =
            await navigator.serviceWorker.getRegistration(
              NOTIFICATION_CONFIG.workerScope
            );

          if (registration) {

            await registration.showNotification(
              title,
              {

                body,

                icon: NOTIFICATION_CONFIG.icon,

                badge: NOTIFICATION_CONFIG.badge,

                tag:
                  data.tag ||
                  "ayna-book-notification",

                data: {

                  url: data.url || "./"

                }

              }
            );

            return;

          }

        }

        /*
         * App visible:
         * Dispatch notification event.
         */

        window.dispatchEvent(
          new CustomEvent(
            "ayna:notification",
            {
              detail: notificationDetail
            }
          )
        );

      } catch (error) {

        console.error(
          "AYNA BOOK foreground notification error:",
          error
        );

      }

    }
  );

  return foregroundListener;

}

/* =========================================================
   11. ENABLE NOTIFICATIONS
   ========================================================= */

export async function enableNotifications(
  user = auth.currentUser
) {

  try {

    if (!user) {

      throw new Error(
        "প্রথমে AYNA BOOK-এ লগইন করুন।"
      );

    }

    if (!isNotificationSupported()) {

      throw new Error(
        "এই ডিভাইস বা ব্রাউজারে Notification সমর্থিত নয়।"
      );

    }

    if (
      NOTIFICATION_CONFIG.vapidKey ===
      "YOUR_FIREBASE_VAPID_PUBLIC_KEY"
    ) {

      throw new Error(
        "Firebase Console থেকে VAPID Public Key যুক্ত করুন।"
      );

    }

    if (
      !messagingReady ||
      typeof messagingReady.then !== "function"
    ) {

      throw new Error(
        "Firebase Messaging initialization পাওয়া যায়নি।"
      );

    }

    await messagingReady;

    if (!messaging) {

      throw new Error(
        "Firebase Messaging চালু করা যায়নি।"
      );

    }

    await requestNotificationPermission();

    const registration =
      await registerMessagingWorker();

    const token = await getToken(
      messaging,
      {

        vapidKey:
          NOTIFICATION_CONFIG.vapidKey,

        serviceWorkerRegistration:
          registration

      }
    );

    if (!token) {

      throw new Error(
        "FCM Token তৈরি হয়নি।"
      );

    }

    await saveDeviceToken(
      user,
      token
    );

    listenForegroundMessages();

    console.info(
      "AYNA BOOK notifications enabled."
    );

    return {

      success: true,

      message:
        "AYNA BOOK নোটিফিকেশন সফলভাবে সক্রিয় হয়েছে।",

      status: getNotificationStatus()

    };

  } catch (error) {

    console.error(
      "AYNA BOOK notification error:",
      error
    );

    return {

      success: false,

      message:
        error?.message ||
        "নোটিফিকেশন চালু করা যায়নি।"

    };

  }

}

/* =========================================================
   12. REMOVE CURRENT DEVICE TOKEN
   ========================================================= */

export async function removeCurrentDeviceToken(
  user = auth.currentUser
) {

  try {

    if (!user?.uid) {
      return false;
    }

    if (!activeToken) {
      return false;
    }

    if (activeTokenUserId !== user.uid) {

      throw new Error(
        "বর্তমান ব্যবহারকারীর টোকেনের সঙ্গে মিল নেই।"
      );

    }

    const tokenId =
      await createTokenId(activeToken);

    const tokenRef = ref(
      database,
      `${NOTIFICATION_CONFIG.tokenPath}/${user.uid}/${tokenId}`
    );

    await remove(tokenRef);

    activeToken = null;

    activeTokenUserId = null;

    if (foregroundListener) {

      foregroundListener();

      foregroundListener = null;

    }

    console.info(
      "AYNA BOOK device token removed."
    );

    return true;

  } catch (error) {

    console.error(
      "AYNA BOOK token removal error:",
      error
    );

    return false;

  }

}

/* =========================================================
   13. STOP FOREGROUND LISTENER
   ========================================================= */

export function stopForegroundNotifications() {

  if (foregroundListener) {

    foregroundListener();

    foregroundListener = null;

    return true;

  }

  return false;

}

/* =========================================================
   14. INITIALIZE NOTIFICATIONS AFTER LOGIN
   ========================================================= */

export async function initializeNotifications(user) {

  try {

    if (!user) {

      return {

        success: false,

        message:
          "ব্যবহারকারী লগইন করেননি।"

      };

    }

    if (!isNotificationSupported()) {

      return {

        success: false,

        message:
          "এই ব্রাউজারে নোটিফিকেশন সমর্থিত নয়।"

      };

    }

    /*
     * Do not unexpectedly request permission
     * during automatic login initialization.
     */

    if (Notification.permission !== "granted") {

      return {

        success: false,

        message:
          "নোটিফিকেশন চালু করতে ব্যবহারকারীর অনুমতি প্রয়োজন।"

      };

    }

    return await enableNotifications(user);

  } catch (error) {

    console.error(
      "AYNA BOOK notification initialization error:",
      error
    );

    return {

      success: false,

      message:
        error?.message ||
        "নোটিফিকেশন initialization ব্যর্থ হয়েছে।"

    };

  }

}

/* =========================================================
   15. AUTHENTICATION INITIALIZATION
   ========================================================= */

export function initializeNotificationSystem() {

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = import(
    "./firebase-config.js"
  ).then(({ onAuthStateChanged }) => {

    if (typeof onAuthStateChanged !== "function") {
      return null;
    }

    return onAuthStateChanged(
      auth,
      user => {

        if (!user) {

          stopForegroundNotifications();

          activeToken = null;

          activeTokenUserId = null;

          return;

        }

        /*
         * Automatically initialize only when
         * permission has already been granted.
         */

        if (
          isNotificationSupported() &&
          Notification.permission === "granted"
        ) {

          initializeNotifications(user);

        }

      }
    );

  }).catch(error => {

    initializationPromise = null;

    console.error(
      "AYNA BOOK auth notification setup error:",
      error
    );

    return null;

  });

  return initializationPromise;

}

/* =========================================================
   16. NOTIFICATION EVENT LISTENER EXAMPLE
   ========================================================= */

export function onAynaNotification(callback) {

  if (typeof callback !== "function") {

    throw new Error(
      "Notification callback অবশ্যই function হতে হবে।"
    );

  }

  const handler = event => {

    callback(event.detail);

  };

  window.addEventListener(
    "ayna:notification",
    handler
  );

  return () => {

    window.removeEventListener(
      "ayna:notification",
      handler
    );

  };

}

/* =========================================================
   17. SYSTEM STATUS
   ========================================================= */

export function getNotificationSystemInfo() {

  return {

    supported:
      isNotificationSupported(),

    permission:
      getNotificationStatus(),

    firebaseMessaging:
      Boolean(messaging),

    tokenRegistered:
      Boolean(activeToken),

    authenticated:
      Boolean(auth.currentUser),

    app:
      NOTIFICATION_CONFIG.appName

  };

}

/* =========================================================
   18. EXPORT CONFIGURATION
   ========================================================= */

export {
  NOTIFICATION_CONFIG
};

/* =========================================================
   19. INITIALIZATION MESSAGE
   ========================================================= */

console.info(
  "AYNA BOOK Smart Notification Manager loaded."
);
