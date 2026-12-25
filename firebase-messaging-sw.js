
/* =========================================================
   AYNA BOOK - FIREBASE MESSAGING SERVICE WORKER
   Background Push Notification
========================================================= */

importScripts(
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-messaging-compat.js"
);


/* =========================================================
   1. FIREBASE CONFIGURATION
========================================================= */

firebase.initializeApp({
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
});


/* =========================================================
   2. MESSAGING
========================================================= */

const messaging = firebase.messaging();


/* =========================================================
   3. BACKGROUND MESSAGE
========================================================= */

messaging.onBackgroundMessage(payload => {
  const data = payload.data || {};

  const notification = payload.notification || {};

  const title =
    notification.title ||
    data.title ||
    "AYNA BOOK";

  const body =
    notification.body ||
    data.body ||
    (
      data.type === "incoming_call"
        ? `${data.callerName || "একজন ব্যবহারকারী"} আপনাকে কল করছেন।`
        : "আপনার নতুন নোটিফিকেশন এসেছে।"
    );

  const callId = data.callId || "";

  const url = callId
    ? `/?callId=${encodeURIComponent(callId)}`
    : "/";

  return self.registration.showNotification(
    title,
    {
      body,
      icon: "/icons/ayna-icon.png",
      badge: "/icons/ayna-badge.png",

      tag: callId
        ? `ayna-call-${callId}`
        : "ayna-notification",

      renotify: true,

      data: {
        url,
        callId,
        callerUid: data.callerUid || "",
        callerName: data.callerName || "",
        videoEnabled: data.videoEnabled || "false",
        type: data.type || "general"
      },

      actions: data.type === "incoming_call"
        ? [
            {
              action: "open-call",
              title: "কল দেখুন"
            },
            {
              action: "dismiss",
              title: "বন্ধ করুন"
            }
          ]
        : [
            {
              action: "open",
              title: "খুলুন"
            }
          ]
    }
  );
});


/* =========================================================
   4. NOTIFICATION CLICK
========================================================= */

self.addEventListener(
  "notificationclick",
  event => {
    event.notification.close();

    if (event.action === "dismiss") {
      return;
    }

    const data = event.notification.data || {};

    const targetUrl = new URL(
      data.url || "/",
      self.location.origin
    );

    if (data.callId) {
      targetUrl.searchParams.set("callId", data.callId);
    }

    event.waitUntil(
      clients.matchAll({
        type: "window",
        includeUncontrolled: true
      }).then(windowClients => {
        for (const client of windowClients) {
          if (
            new URL(client.url).origin === self.location.origin
          ) {
            return client.focus().then(() => {
              return client.navigate(targetUrl.href);
            });
          }
        }

        return clients.openWindow(targetUrl.href);
      })
    );
  }
);


/* =========================================================
   5. SERVICE WORKER INSTALL
========================================================= */

self.addEventListener("install", event => {
  self.skipWaiting();
});


/* =========================================================
   6. SERVICE WORKER ACTIVATE
========================================================= */

self.addEventListener("activate", event => {
  event.waitUntil(clients.claim());
});
