
/* =====================================================
   AYNA BOOK — PROGRESSIVE WEB APP SERVICE WORKER
   Cache Version: v5
===================================================== */

"use strict";

const CACHE_NAME = "ayna-book-cache-v5";

const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./firebase.js",
  "./app.js",
  "./register.js",
  "./login.js",
  "./starlink.js",
  "./manifest.json",
  "./assets/default-profile.svg"
];

/* INSTALL */
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      for (const file of APP_FILES) {
        try {
          await cache.add(file);
        } catch (error) {
          /* Missing optional assets must not stop installation. */
          console.warn("Cache skipped:", file, error);
        }
      }

      await self.skipWaiting();
    })()
  );
});

/* ACTIVATE */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheKeys = await caches.keys();

      await Promise.all(
        cacheKeys
          .filter((key) =>
            key.startsWith("ayna-book-cache-") &&
            key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

/* FETCH */
self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const requestURL = new URL(request.url);

  /* Do not intercept external Firebase or third-party requests. */
  if (requestURL.origin !== self.location.origin) return;

  /* HTML navigation: network first, cached page as fallback. */
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response && response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;

        } catch (error) {
          const cachedPage =
            await caches.match(request) ||
            await caches.match("./index.html");

          if (cachedPage) return cachedPage;

          return new Response(
            "AYNA BOOK is offline. Please connect to the internet.",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain; charset=utf-8"
              }
            }
          );
        }
      })()
    );

    return;
  }

  /* Static files: cache first, then network. */
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);

      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;

      } catch (error) {
        return new Response(
          "Offline: resource unavailable.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain; charset=utf-8"
            }
          }
        );
      }
    })()
  );
});
