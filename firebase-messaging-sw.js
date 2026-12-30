
/* =====================================================
   AYNA BOOK
   FIREBASE CLOUD MESSAGING SERVICE WORKER
   Firebase SDK: 12.6.0
   ===================================================== */

"use strict";

/* 1. FIREBASE SDK */

importScripts(
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging-compat.js"
);

/* 2. FIREBASE PROJECT CONFIGURATION */

firebase.initializeApp({
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
});

/* 3. INITIALIZE MESSAGING */

const messaging = firebase.messaging();

/* 4. BACKGROUND NOTIFICATIONS */

messaging.onBackgroundMessage(payload => {
  console.log(
    "AYNA BOOK background notification:",
    payload
  );

  const notification =
    payload.notification || {};

  const data = payload.data || {};

  const title =
    notification.title ||
    data.title ||
    "AYNA BOOK";

  const options = {
    body:
      notification.body ||
      data.body ||
      "আপনার জন্য নতুন আপডেট এসেছে।",

    icon: "./icons/icon-192.png",
    badge: "./icons/badge-72.png",

    tag:
      data.tag ||
      "ayna-book-notification",

    renotify: false,

    data: {
      url: data.url || "./"
    }
  };

  return self.registration.showNotification(
    title,
    options
  );
});

/* 5. NOTIFICATION CLICK */

self.addEventListener(
  "notificationclick",
  event => {

    event.notification.close();

    const target = new URL(
      event.notification.data?.url || "./",
      self.location.origin
    );

    // Only open AYNA BOOK same-origin pages.
    if (target.origin !== self.location.origin) {
      return;
    }

    event.waitUntil(
      clients.matchAll({
        type: "window",
        includeUncontrolled: true
      }).then(async windows => {

        for (const client of windows) {

          if (
            new URL(client.url).origin ===
            self.location.origin
          ) {
            await client.navigate(target.href);
            return client.focus();
          }
        }

        return clients.openWindow(target.href);
      })
    );
  }
);

/* 6. ERROR HANDLING */

self.addEventListener("error", event => {
  console.error(
    "AYNA BOOK FCM Worker Error:",
    event.message
  );
});

self.addEventListener(
  "unhandledrejection",
  event => {
    console.error(
      "AYNA BOOK FCM Promise Error:",
      event.reason
    );
  }
);

console.info(
  "AYNA BOOK Firebase Messaging Worker initialized."
);
