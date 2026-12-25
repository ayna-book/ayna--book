
/* =========================================
   AYNA BOOK - FIREBASE MESSAGING SERVICE WORKER
   File: firebase-messaging-sw.js
========================================= */

importScripts(
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-messaging-compat.js"
);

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

const messaging = firebase.messaging();

messaging.onBackgroundMessage(payload => {
  const data = payload.data || {};

  const callerName =
    data.callerName || "AYNA BOOK ব্যবহারকারী";

  const videoEnabled =
    data.videoEnabled === "true";

  const title = videoEnabled
    ? "AYNA BOOK - ভিডিও কল"
    : "AYNA BOOK - অডিও কল";

  const options = {
    body: `${callerName} আপনাকে ${
      videoEnabled ? "ভিডিও" : "অডিও"
    } কল করছেন।`,
    icon: "/icons/ayna-icon.png",
    badge: "/icons/ayna-badge.png",
    tag: `ayna-call-${data.callId || "incoming"}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [300, 150, 300, 150, 500],
    data: {
      url: data.url || "/",
      callId: data.callId || "",
      callerUid: data.callerUid || "",
      videoEnabled: videoEnabled
    },
    actions: [
      {
        action: "open-call",
        title: "কল দেখুন"
      },
      {
        action: "dismiss",
        title: "বন্ধ করুন"
      }
    ]
  };

  return self.registration.showNotification(
    title,
    options
  );
});

/* Notification click */

self.addEventListener("notificationclick", event => {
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
          new URL(client.url).origin === self.location.origin &&
          "focus" in client
        ) {
          return client.navigate(targetUrl.href)
            .then(() => client.focus());
        }
      }

      return clients.openWindow(targetUrl.href);
    })
  );
});

/* Notification closed */

self.addEventListener("notificationclose", event => {
  console.log(
    "AYNA BOOK notification closed",
    event.notification.tag
  );
});
