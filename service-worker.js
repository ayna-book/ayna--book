
/* =====================================================
   AYNA BOOK
   ADVANCED PROGRESSIVE WEB APP SERVICE WORKER
   Version: 2.0.0
   ===================================================== */

"use strict";

/* 1. CACHE CONFIGURATION */

const CACHE_PREFIX = "ayna-book-";
const CACHE_VERSION = "v2";

const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `${CACHE_PREFIX}runtime-${CACHE_VERSION}`;

/* 2. APP FILES */

const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./offline.html"
];

/* 3. INSTALL */

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then(async cache => {
        for (const file of APP_SHELL) {
          try {
            await cache.add(file);
          } catch (error) {
            console.warn("Cache skipped:", file, error);
          }
        }
      })
      .then(() => self.skipWaiting())
      .catch(error => {
        console.error("Installation failed:", error);
      })
  );
});

/* 4. ACTIVATE */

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

/* 5. FETCH HANDLING */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // External domains bypass this cache.
  if (url.origin !== self.location.origin) return;

  // Never cache API or sensitive authentication requests.
  if (
    url.pathname.includes("/api/") ||
    url.pathname.includes("/auth/") ||
    url.pathname.includes("/__/")
  ) {
    return;
  }

  /* Navigation requests: Network first */

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();

            caches.open(RUNTIME_CACHE)
              .then(cache => cache.put(request, copy))
              .catch(console.warn);
          }

          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);

          if (cachedPage) return cachedPage;

          const offlinePage =
            await caches.match("./offline.html");

          if (offlinePage) return offlinePage;

          return new Response(
            "AYNA BOOK: ইন্টারনেট সংযোগ নেই।",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain; charset=utf-8"
              }
            }
          );
        })
    );

    return;
  }

  /* Static assets: Cache first */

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
              .then(cache => cache.put(request, copy))
              .catch(console.warn);
          }

          return response;
        });
      })
  );
});

/* 6. SERVICE WORKER MESSAGES */

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (event.data?.type === "CLEAR_RUNTIME_CACHE") {
    event.waitUntil(
      caches.delete(RUNTIME_CACHE)
    );
  }
});

/* 7. PUSH NOTIFICATIONS */

self.addEventListener("push", event => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {
      title: "AYNA BOOK",
      body: event.data?.text() ||
        "আপনার জন্য নতুন নোটিফিকেশন এসেছে।"
    };
  }

  const options = {
    body: data.body || "আপনার নতুন আপডেট রয়েছে।",

    icon: "./icons/icon-192.png",
    badge: "./icons/badge-72.png",

    tag: data.tag || "ayna-book-notification",

    data: {
      url: data.url || "./"
    },

    vibrate: [150, 80, 150],

    renotify: false
  };

  event.waitUntil(
    self.registration.showNotification(
      data.title || "AYNA BOOK",
      options
    )
  );
});

/* 8. NOTIFICATION CLICK */

self.addEventListener("notificationclick", event => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || "./",
    self.location.origin
  );

  if (targetUrl.origin !== self.location.origin) {
    return;
  }

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(async windowClients => {

      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin)) {
          await client.navigate(targetUrl.href);
          return client.focus();
        }
      }

      return clients.openWindow(targetUrl.href);
    })
  );
});

/* 9. NOTIFICATION CLOSE */

self.addEventListener("notificationclose", event => {
  console.info(
    "AYNA BOOK notification closed:",
    event.notification.tag
  );
});

/* 10. BACKGROUND SYNC */

self.addEventListener("sync", event => {
  if (event.tag === "ayna-book-background-sync") {
    event.waitUntil(
      Promise.resolve().then(() => {
        console.info(
          "AYNA BOOK background sync event received."
        );
      })
    );
  }
});

/* 11. PERIODIC BACKGROUND SYNC */

self.addEventListener("periodicsync", event => {
  if (event.tag === "ayna-book-periodic-sync") {
    event.waitUntil(
      Promise.resolve().then(() => {
        console.info(
          "AYNA BOOK periodic sync event received."
        );
      })
    );
  }
});

/* 12. ERROR HANDLING */

self.addEventListener("error", event => {
  console.error(
    "AYNA BOOK Service Worker error:",
    event.message
  );
});

self.addEventListener("unhandledrejection", event => {
  console.error(
    "AYNA BOOK Service Worker promise error:",
    event.reason
  );
});

console.info("AYNA BOOK Service Worker v2 loaded.");
