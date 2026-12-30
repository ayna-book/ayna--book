
/* =========================================
   AYNA BOOK
   Progressive Web App Service Worker
   Version: 1.0.0
========================================= */

"use strict";

const CACHE_PREFIX = "ayna-book-";
const CACHE_VERSION = "v1";
const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `${CACHE_PREFIX}runtime-${CACHE_VERSION}`;

const APP_SHELL = [
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest"
];

/* INSTALL */

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(error => {
        console.error("AYNA BOOK cache install failed:", error);
      })
  );
});

/* ACTIVATE */

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key =>
              key.startsWith(CACHE_PREFIX) &&
              key !== STATIC_CACHE &&
              key !== RUNTIME_CACHE
            )
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

/* FETCH */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // External services and Firebase requests bypass cache.
  if (url.origin !== self.location.origin) return;

  // Never cache API responses or authentication-sensitive paths.
  if (
    url.pathname.includes("/api/") ||
    url.pathname.includes("/__/") ||
    url.pathname.includes("/auth/")
  ) return;

  // Navigation: network first, cached app fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE)
              .then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          return (
            await caches.match(request) ||
            await caches.match("./index.html") ||
            new Response(
              "AYNA BOOK offline. ইন্টারনেট সংযোগ ফিরে এলে আবার চেষ্টা করুন।",
              {
                status: 503,
                headers: {
                  "Content-Type": "text/plain; charset=utf-8"
                }
              }
            )
          );
        })
    );

    return;
  }

  // Static same-origin assets: cache first.
  event.respondWith(
    caches.match(request)
      .then(cached => {
        if (cached) return cached;

        return fetch(request).then(response => {
          if (
            response.ok &&
            response.type === "basic"
          ) {
            const copy = response.clone();

            caches.open(RUNTIME_CACHE)
              .then(cache => cache.put(request, copy));
          }

          return response;
        });
      })
  );
});

/* BACKGROUND MESSAGE */

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

/* PUSH NOTIFICATIONS */

self.addEventListener("push", event => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {
      title: "AYNA BOOK",
      body: event.data?.text() || "আপনার নতুন নোটিফিকেশন এসেছে।"
    };
  }

  const title = data.title || "AYNA BOOK";

  const options = {
    body: data.body || "আপনার জন্য নতুন আপডেট রয়েছে।",
    icon: "./icons/icon-192.png",
    badge: "./icons/badge-72.png",
    tag: data.tag || "ayna-book-notification",
    data: {
      url: data.url || "./"
    }
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

/* NOTIFICATION CLICK */

self.addEventListener("notificationclick", event => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || "./",
    self.location.origin
  ).href;

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(windowClients => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin)) {
          return client.navigate(targetUrl)
            .then(() => client.focus());
        }
      }

      return clients.openWindow(targetUrl);
    })
  );
});
