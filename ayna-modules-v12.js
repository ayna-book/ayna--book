// ayna-modules-v12.js — Persistent Media (IndexedDB), Market Cache, GPS & 150km Filtered Alerts

const DB_NAME = "ayna_book_v12_db";
const DB_VERSION = 1;
const STORE_MEDIA = "media_blobs";
const STORE_MARKET = "market_items";

function openAynaDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_MARKET)) {
        db.createObjectStore(STORE_MARKET, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaBlob(id, fileOrBlob, mimeType) {
  const db = await openAynaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDIA, "readwrite");
    tx.objectStore(STORE_MEDIA).put({
      id,
      blob: fileOrBlob,
      mimeType: mimeType || fileOrBlob.type || "application/octet-stream",
      savedAt: Date.now()
    });
    tx.oncomplete = () => resolve(id);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getMediaObjectUrl(id) {
  if (!id) return "";
  const db = await openAynaDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_MEDIA, "readonly");
    const req = tx.objectStore(STORE_MEDIA).get(id);
    req.onsuccess = () => {
      const rec = req.result;
      resolve(rec?.blob ? URL.createObjectURL(rec.blob) : "");
    };
    req.onerror = () => resolve("");
  });
}

export async function deleteMediaBlob(id) {
  if (!id) return;
  const db = await openAynaDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_MEDIA, "readwrite");
    tx.objectStore(STORE_MEDIA).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  });
}

export async function saveMarketBulk(items = []) {
  const db = await openAynaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MARKET, "readwrite");
    const store = tx.objectStore(STORE_MARKET);
    items.forEach((item, idx) => {
      store.put({
        id: String(item.id || `mkt_${idx + 1}`),
        name: String(item.name || `Item ${idx + 1}`),
        category: String(item.category || item.cat || "General"),
        price: item.price ?? item.rate ?? "",
        unit: String(item.unit || "unit"),
        updatedAt: item.updatedAt || new Date().toISOString()
      });
    });
    tx.oncomplete = () => resolve(items.length);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getMarketAll() {
  const db = await openAynaDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_MARKET, "readonly");
    const req = tx.objectStore(STORE_MARKET).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
}

export function getDeviceGps(timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      return reject(new Error("GPS সমর্থিত নয়।"));
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        accuracyM: Math.round(pos.coords.accuracy || 0)
      }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 }
    );
  });
}

export function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Verified advisory/hazard alerts filtered within radiusKm (default 150 km)
export function filterVerifiedAlerts(alerts = [], gps = null, radiusKm = 150) {
  return (Array.isArray(alerts) ? alerts : [])
    .filter((a) => a && a.verified === true && typeof a.lat === "number" && typeof a.lon === "number")
    .map((a) => {
      const dist = gps ? Number(distanceKm(gps.lat, gps.lon, a.lat, a.lon).toFixed(1)) : null;
      return { ...a, distanceKm: dist };
    })
    .filter((a) => (gps ? a.distanceKm <= radiusKm : true))
    .sort((a, b) => (a.distanceKm ?? 999999) - (b.distanceKm ?? 999999));
}