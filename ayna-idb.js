const DB_NAME = "AynaBookQuantumDB";
const DB_VERSION = 1;
const STORE_NAME = "ayna_records";

function openAynaDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB সমর্থিত নয়"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("bucket", "bucket", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPutRecord(bucket, id, payload) {
  const db = await openAynaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const record = {
      id: `${bucket}:${id}`,
      bucket,
      rawId: id,
      payload,
      updatedAt: Date.now()
    };
    const req = store.put(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGetBucketRecords(bucket) {
  const db = await openAynaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const idx = tx.objectStore(STORE_NAME).index("bucket");
    const req = idx.getAll(bucket);
    req.onsuccess = () => {
      const rows = (req.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      resolve(rows.map((r) => r.payload));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function idbDeleteRecord(bucket, id) {
  const db = await openAynaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const req = tx.objectStore(STORE_NAME).delete(`${bucket}:${id}`);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}