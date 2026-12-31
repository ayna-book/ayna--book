/* ============================================================
   AYNA BOOK — SMART SERVICE WORKER
   File: public/service-worker.js
   Version: 3.3.0

   Features:
   - PWA support
   - Offline application shell
   - Safe asset caching
   - Network-first navigation
   - Cache cleanup
   - User-approved updates
   ============================================================ */

"use strict";


/* ============================================================
   CONFIGURATION
   ============================================================ */

const APP_VERSION = "3.3.0";

const CACHE_PREFIX = "ayna-book-";

const STATIC_CACHE =
  `${CACHE_PREFIX}static-${APP_VERSION}`;

const PAGE_CACHE =
  `${CACHE_PREFIX}pages-${APP_VERSION}`;

const OFFLINE_PAGE = "/offline.html";


/*
 * Only cache files that should be available offline.
 * Add a path only after confirming that the file exists.
 */

const APP_FILES = [
  "/",
  "/index.html",
  "/styles.css",
  "/app.js",
  "/version.json",
  "/release-manifest.json",
  "/manifest.webmanifest",
  "/offline.html"
];


/* ============================================================
   INSTALL
   ============================================================ */

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);

      /*
       * Cache files individually.
       * One missing optional file must not stop installation.
       */

      await Promise.all(
        APP_FILES.map(async path => {
          try {
            const response = await fetch(path, {
              cache: "reload"
            });

            if (
              response.ok &&
              response.type === "basic"
            ) {
              await cache.put(
                path,
                response.clone()
              );
            }

          } catch (error) {
            console.warn(
              "[AYNA BOOK SW] Could not cache:",
              path
            );
          }
        })
      );

      console.info(
        "[AYNA BOOK SW] Installed:",
        APP_VERSION
      );

      /*
       * Deliberately do not call skipWaiting here.
       * The update manager asks for approval first.
       */
    })()
  );
});


/* ============================================================
   ACTIVATE
   ============================================================ */

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      const oldCaches = cacheNames.filter(name => {
        return (
          name.startsWith(CACHE_PREFIX) &&
          name !== STATIC_CACHE &&
          name !== PAGE_CACHE
        );
      });

      await Promise.all(
        oldCaches.map(name => caches.delete(name))
      );

      await self.clients.claim();

      console.info(
        "[AYNA BOOK SW] Activated:",
        APP_VERSION
      );
    })()
  );
});


/* ============================================================
   USER-APPROVED UPDATE MESSAGE
   ============================================================ */

self.addEventListener("message", event => {
  const message = event.data;

  if (
    message &&
    message.type === "SKIP_WAITING"
  ) {
    event.waitUntil(
      self.skipWaiting()
    );
  }
});


/* ============================================================
   NETWORK-FIRST PAGE NAVIGATION
   ============================================================ */

async function handleNavigation(request) {
  try {
    const response = await fetch(request);

    if (
      response.ok &&
      response.type === "basic"
    ) {
      const cache = await caches.open(PAGE_CACHE);

      await cache.put(
        request,
        response.clone()
      );
    }

    return response;

  } catch (error) {
    const cachedPage = await caches.match(request);

    if (cachedPage) {
      return cachedPage;
    }

    const cachedHome = await caches.match(
      "/index.html"
    );

    if (cachedHome) {
      return cachedHome;
    }

    const offlinePage = await caches.match(
      OFFLINE_PAGE
    );

    if (offlinePage) {
      return offlinePage;
    }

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
}


/* ============================================================
   STATIC ASSET CACHE-FIRST
   ============================================================ */

async function handleStaticAsset(request) {
  const cached = await caches.match(request);

  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);

    if (
      response.ok &&
      response.type === "basic"
    ) {
      const cache = await caches.open(STATIC_CACHE);

      await cache.put(
        request,
        response.clone()
      );
    }

    return response;

  } catch (error) {
    return new Response(
      "Resource unavailable offline.",
      {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      }
    );
  }
}


/* ============================================================
   NETWORK-ONLY REQUESTS
   ============================================================ */

function isNetworkOnlyRequest(url, request) {
  if (request.method !== "GET") {
    return true;
  }

  /*
   * Firebase, APIs, authentication, messaging,
   * and external services must use the network.
   */

  if (
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("firebasestorage.app") ||
    url.hostname.includes("gstatic.com")
  ) {
    return true;
  }

  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/__/")
  ) {
    return true;
  }

  return false;
}


/* ============================================================
   FETCH ROUTER
   ============================================================ */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  /*
   * Do not intercept external websites.
   */

  if (url.origin !== self.location.origin) {
    return;
  }

  /*
   * Never cache API or Firebase requests.
   */

  if (isNetworkOnlyRequest(url, request)) {
    return;
  }

  /*
   * Version files must always be fetched fresh.
   */

  if (
    url.pathname === "/version.json" ||
    url.pathname === "/release-manifest.json" ||
    url.pathname === "/service-worker.js"
  ) {
    event.respondWith(
      fetch(request, {
        cache: "no-store"
      })
    );

    return;
  }

  /*
   * HTML page navigation.
   */

  if (request.mode === "navigate") {
    event.respondWith(
      handleNavigation(request)
    );

    return;
  }

  /*
   * Application static assets.
   */

  event.respondWith(
    handleStaticAsset(request)
  );
});


/* ============================================================
   BACKGROUND SYNC
   ============================================================ */

/*
 * Background Sync is optional.
 * It does not automatically publish offline posts.
 */

self.addEventListener("sync", event => {
  if (event.tag === "ayna-book-background-sync") {
    event.waitUntil(
      Promise.resolve()
    );
  }
});


/* ============================================================
   PUSH NOTIFICATIONS
   ============================================================ */

self.addEventListener("push", event => {
  let data = {};

  try {
    data = event.data
      ? event.data.json()
      : {};
  } catch (error) {
    data = {
      title: "AYNA BOOK",
      body: "আপনার নতুন নোটিফিকেশন এসেছে।"
    };
  }

  const title = data.title || "AYNA BOOK";

  const options = {
    body: data.body || "আপনার নতুন নোটিফিকেশন এসেছে।",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: {
      url: data.url || "/"
    }
  };

  event.waitUntil(
    self.registration.showNotification(
      title,
      options
    )
  );
});


/* ============================================================
   NOTIFICATION CLICK
   ============================================================ */

self.addEventListener(
  "notificationclick",
  event => {
    event.notification.close();

    const targetUrl =
      event.notification.data?.url || "/";

    event.waitUntil(
      (async () => {
        const clientsList =
          await self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
          });

        for (const client of clientsList) {
          if ("focus" in client) {
            await client.focus();

            if ("navigate" in client) {
              await client.navigate(targetUrl);
            }

            return;
          }
        }

        await self.clients.openWindow(targetUrl);
      })()
    );
  }
);


/* ============================================================
   END
   ============================================================ */

console.info(
  "[AYNA BOOK SW] Service Worker loaded:",
  APP_VERSION
);