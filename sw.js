
/* =====================================================
   AYNA BOOK — SERVICE WORKER
   Cache Version: v3
===================================================== */

"use strict";

const CACHE_NAME = "ayna-book-cache-v3";

const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./firebase.js",
  "./app.js",
  "./register.js",
  "./login.js",
  "./starlink.js",
  "./manifest.webmanifest",
  "./assets/default-profile.svg"
];

/* INSTALL */

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      const results = await Promise.allSettled(
        APP_FILES.map(file => cache.add(file))
      );

      results.forEach((result, index) => {
        if (result.status === "rejected") {
          console.warn(
            "Cache file unavailable:",
            APP_FILES[index]
          );
        }
      });

      await self.skipWaiting();
    })
  );
});

/* ACTIVATE */

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(async keys => {
      await Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })
  );
});

/* FETCH */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  /* Do not cache external Firebase services */

  if (url.origin !== self.location.origin) return;

  /* HTML: network first */

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();

            caches.open(CACHE_NAME).then(cache => {
              cache.put(request, copy);
            });
          }

          return response;
        })
        .catch(async () => {
          return (
            await caches.match(request)
          ) || (
            await caches.match("./index.html")
          );
        })
    );

    return;
  }

  /* Local files: cache first */

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, copy);
          });
        }

        return response;
      });
    })
  );
});
