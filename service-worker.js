
/* =====================================================
   AYNA BOOK — SERVICE WORKER
   File: service-worker.js
   ===================================================== */

"use strict";

const CACHE_NAME = "ayna-book-v4-2-0";

const APP_FILES = [
  "/",
  "/index.html",
  "/styles.css",
  "/app.js",
  "/firebase-config.js",
  "/broadcast.js"
];

/* INSTALL */
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .catch(error => {
        console.error("AYNA cache install error:", error);
      })
  );

  self.skipWaiting();
});

/* ACTIVATE */
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            key.startsWith("ayna-book-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

/* FETCH */
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Firebase ও অন্য API request cache করা হবে না।
  if (
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("firebasestorage.googleapis.com")
  ) {
    return;
  }

  // একই origin-এর app files
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();

            caches.open(CACHE_NAME).then(cache => {
              cache.put(request, copy);
            });
          }

          return response;
        })
        .catch(() =>
          caches.match(request).then(cached =>
            cached || caches.match("/index.html")
          )
        )
    );
  }
});

/* BACKGROUND MESSAGE */
self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

/* PUSH NOTIFICATION */
self.addEventListener("push", event => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {
      title: "AYNA BOOK",
      body: event.data?.text() || "আপনার নতুন বিজ্ঞপ্তি এসেছে।"
    };
  }

  const title = data.notification?.title ||
    data.title || "AYNA BOOK";

  const options = {
    body: data.notification?.body ||
      data.body || "নতুন আপডেট এসেছে।",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: data.data || {
      url: "/"
    }
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

/* NOTIFICATION CLICK */
self.addEventListener("notificationclick", event => {
  event.notification.close();

  const target = event.notification.data?.url || "/";

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(windowClients => {
      for (const client of windowClients) {
        if ("focus" in client) {
          client.navigate(target);
          return client.focus();
        }
      }

      return clients.openWindow(target);
    })
  );
});
