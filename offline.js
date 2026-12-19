const CACHE_NAME = "ayna-book-v1.0.0";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./products.json",
  "./streams.json"
];

// ইনস্টল: মূল ফাইলগুলো ক্যাশ করা
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        STATIC_ASSETS.map((url) => cache.add(url))
      );
    }).then(() => self.skipWaiting())
  );
});

// অ্যাক্টিভেট: পুরোনো ক্যাশ পরিষ্কার করা
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ফেচ: স্ট্যাটিক ফাইল ক্যাশ-ফার্স্ট, কিন্তু Firebase/API/স্ট্রিম নেটওয়ার্ক-অনলি
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Firebase, Google APIs, লাইভ অডিও/ভিডিও স্ট্রিম ক্যাশ করা যাবে না
  const isLiveOrApi =
    url.hostname.includes("firebase") ||
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("gstatic.com") ||
    /\.(m3u8|mp4|mp3|aac|ts)(\?|$)/i.test(url.pathname);

  if (isLiveOrApi) return;

  // HTML পেজের জন্য Network First (যাতে সবসময় আপডেট পাওয়া যায়)
  if (req.mode === "navigate" || url.pathname.endsWith(".html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
    );
    return;
  }

  // অন্যান্য স্ট্যাটিক ফাইলের জন্য Stale-While-Revalidate (অতি দ্রুত লোড)
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});