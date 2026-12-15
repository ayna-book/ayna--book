
/* =====================================================
   AYNA BOOK — SERVICE WORKER
   Version: 2.0
   GitHub Pages / PWA
===================================================== */

"use strict";

const CACHE_NAME = "ayna-book-cache-v6";

const CORE_FILES = [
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

      for (const file of CORE_FILES) {
        try {
          await cache.add(file);
        } catch (error) {
          console.warn(
            "AYNA: Could not cache:",
            file,
            error
          );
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
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith("ayna-book-cache-"))
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );

      await self.clients.claim();
    })()
  );
});

/* FETCH */

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  /* Do not cache external services or Firebase requests. */
  if (url.origin !== self.location.origin) return;

  /* Navigation: network first, cached page as fallback. */
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response && response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put("./index.html", response.clone());
          }

          return response;
        } catch (error) {
          const cached = await caches.match("./index.html");

          if (cached) return cached;

          return new Response(
            "AYNA BOOK is offline. Please reconnect to the internet.",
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

  /* Same-origin static files: cache first. */
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);

      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response && response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        return new Response(
          "This resource is unavailable offline.",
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

/* MESSAGE */

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
