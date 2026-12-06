
/* ============================================================
   AYNA BOOK ★
   PROGRESSIVE WEB APP — SERVICE WORKER
   File: sw.js
   Version: 1.0.0

   Features:
   - PWA installation support
   - Safe static asset caching
   - Offline homepage fallback
   - Automatic old-cache cleanup
   - Network-first navigation
   - Cache-first local static assets

   Security:
   - Does not cache Firebase data or authentication requests
   - Does not cache private user information
   - Does not cache POST requests
   ============================================================ */

"use strict";

/* ------------------------------------------------------------
   1. CACHE SETTINGS
------------------------------------------------------------ */

const CACHE_VERSION = "ayna-book-v1.0.0";

const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js"
];


/* ------------------------------------------------------------
   2. INSTALL EVENT
------------------------------------------------------------ */

self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);

      // Cache available app-shell files individually.
      // One missing file will not cancel the whole installation.
      await Promise.allSettled(
        APP_SHELL.map(async file => {
          try {
            const response = await fetch(file, {
              cache: "no-cache"
            });

            if (response.ok && response.type === "basic") {
              await cache.put(file, response);
            }
          } catch (error) {
            console.warn(
              "[AYNA BOOK] Could not cache:",
              file
            );
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});


/* ------------------------------------------------------------
   3. ACTIVATE EVENT
------------------------------------------------------------ */

self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys.map(async key => {
          if (
            key.startsWith("ayna-book-") &&
            key !== CACHE_VERSION
          ) {
            await caches.delete(key);
          }
        })
      );

      await self.clients.claim();

      console.log("[AYNA BOOK] Service Worker activated.");
    })()
  );
});


/* ------------------------------------------------------------
   4. REQUEST SAFETY CHECK
------------------------------------------------------------ */

function isSafeSameOriginRequest(request, url) {
  if (request.method !== "GET") {
    return false;
  }

  if (url.origin !== self.location.origin) {
    return false;
  }

  if (request.headers.has("Authorization")) {
    return false;
  }

  const path = url.pathname.toLowerCase();

  // Never cache authentication or private API routes.
  const blockedPaths = [
    "/api/",
    "/__/auth/",
    "/__/firebase/",
    "/identitytoolkit/",
    "/securetoken/",
    "/v1/accounts/",
    "/v1/token"
  ];

  if (
    blockedPaths.some(blocked =>
      path.includes(blocked)
    )
  ) {
    return false;
  }

  return true;
}


/* ------------------------------------------------------------
   5. NAVIGATION — NETWORK FIRST
------------------------------------------------------------ */

async function handleNavigation(request) {
  const cache = await caches.open(CACHE_VERSION);

  try {
    const response = await fetch(request);

    if (
      response &&
      response.ok &&
      response.type === "basic"
    ) {
      await cache.put("./index.html", response.clone());
    }

    return response;

  } catch (error) {
    const cachedPage = await cache.match(request);

    if (cachedPage) {
      return cachedPage;
    }

    const cachedHome = await cache.match("./index.html");

    if (cachedHome) {
      return cachedHome;
    }

    return new Response(
      `<!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport"
          content="width=device-width, initial-scale=1">
        <meta name="theme-color" content="#080808">
        <title>AYNA BOOK — Offline</title>
        <style>
          body {
            margin: 0;
            min-height: 100vh;
            display: grid;
            place-items: center;
            background: #080808;
            color: white;
            font-family: Arial, sans-serif;
            text-align: center;
            padding: 24px;
            box-sizing: border-box;
          }
          main { max-width: 420px; }
          h1 { color: #ffd700; }
          p { line-height: 1.7; }
          button {
            background: #ffd700;
            color: #111;
            border: 0;
            border-radius: 10px;
            padding: 14px 22px;
            font-size: 17px;
            font-weight: bold;
          }
        </style>
      </head>
      <body>
        <main>
          <h1>🌐 AYNA BOOK</h1>
          <h2>আপনি এখন অফলাইনে আছেন</h2>
          <p>
            ইন্টারনেট সংযোগ চালু করে আবার চেষ্টা করুন।
            অনলাইনে সংরক্ষিত অ্যাকাউন্ট ও ডেটা
            দেখতে ইন্টারনেট প্রয়োজন।
          </p>
          <button onclick="location.reload()">
            আবার চেষ্টা করুন
          </button>
        </main>
      </body>
      </html>`,
      {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8"
        }
      }
    );
  }
}


/* ------------------------------------------------------------
   6. STATIC FILES — CACHE FIRST
------------------------------------------------------------ */

async function handleStaticAsset(request) {
  const cache = await caches.open(CACHE_VERSION);

  const cachedResponse = await cache.match(request);

  if (cachedResponse) {
    // Update cache in the background when possible.
    fetch(request)
      .then(response => {
        if (
          response.ok &&
          response.type === "basic"
        ) {
          return cache.put(request, response.clone());
        }
      })
      .catch(() => {});

    return cachedResponse;
  }

  try {
    const response = await fetch(request);

    if (
      response &&
      response.ok &&
      response.type === "basic"
    ) {
      await cache.put(request, response.clone());
    }

    return response;

  } catch (error) {
    return new Response(
      "AYNA BOOK: This file is unavailable offline.",
      {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      }
    );
  }
}


/* ------------------------------------------------------------
   7. FETCH EVENT
------------------------------------------------------------ */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (!isSafeSameOriginRequest(request, url)) {
    return;
  }

  // Page navigation.
  if (request.mode === "navigate") {
    event.respondWith(
      handleNavigation(request)
    );
    return;
  }

  // Local static files only.
  event.respondWith(
    handleStaticAsset(request)
  );
});


/* ------------------------------------------------------------
   8. MESSAGE EVENT
------------------------------------------------------------ */

self.addEventListener("message", event => {
  const data = event.data || {};

  if (data.action === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (data.action === "GET_VERSION") {
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({
        app: "AYNA BOOK",
        version: CACHE_VERSION
      });
    }
  }
});


/* ------------------------------------------------------------
   9. SERVICE WORKER READY
------------------------------------------------------------ */

console.log(
  "[AYNA BOOK] Service Worker script loaded:",
  CACHE_VERSION
);
