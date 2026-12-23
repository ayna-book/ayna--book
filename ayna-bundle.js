import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getDatabase, ref as dbRef, push, set, update, remove, get, onValue } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import { getStorage, ref as sRef, uploadBytesResumable, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

export const AYNA_BUNDLE_MANIFEST = {
  totalDeclared: 525,
  excludedSecrets: ["serviceAccountKey.json"],
  groups: {
    webCore: ["index.html", "app.js", "auth.js", "styles.css", "sw.js", "manifest.json"],
    market: ["products.json", "market-store.js", "market-importer.js", "market-delta-worker.js", "ayna-live-daily-market-engine.js"],
    messengerAndMedia: ["messenger.js", "messenger-bind.js", "post.js", "post-service.js", "storage-rtdb-post.js", "ayna-idb.js"],
    radarAndClock: ["ayna-150-geo-alerts.js", "ayna-alert-relay.js", "gps-ai-module.js", "clock-reminder.js", "ayna-ai-speaking-clock.js"],
    androidNativeMeta: ["MainActivity.kt", "AynaClockBridge.kt", "SpokenClockForegroundService.kt", "AndroidManifest.xml"]
  }
};

export function createAynaFirebaseHit(firebaseConfig) {
  const app = getApps()[0] || initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getDatabase(app);
  const storage = getStorage(app);

  async function ensureAuth() {
    if (!auth.currentUser) {
      await signInAnonymously(auth).catch(() => {});
    }
    return auth.currentUser;
  }

  async function hitWrite(rtdbPath, payload) {
    await ensureAuth();
    const nodeRef = push(dbRef(db, rtdbPath));
    const record = { id: nodeRef.key, ...payload, updatedAt: Date.now() };
    await set(nodeRef, record);
    return record;
  }

  async function hitUpload(storagePath, file, onProgress) {
    await ensureAuth();
    const target = sRef(storage, storagePath);
    const task = uploadBytesResumable(target, file);
    await new Promise((resolve, reject) => {
      task.on("state_changed", (snap) => {
        if (typeof onProgress === "function") {
          onProgress(Math.round((snap.bytesTransferred / Math.max(1, snap.totalBytes)) * 100));
        }
      }, reject, resolve);
    });
    return getDownloadURL(task.snapshot.ref);
  }

  function hitWatch(rtdbPath, callback) {
    return onValue(dbRef(db, rtdbPath), (snap) => callback(snap.val() || {}));
  }

  return {
    app, auth, db, storage,
    manifest: AYNA_BUNDLE_MANIFEST,
    ensureAuth, hitWrite, hitUpload, hitWatch,
    patch: (p, v) => update(dbRef(db, p), v),
    remove: (p) => remove(dbRef(db, p)),
    readOnce: async (p) => (await get(dbRef(db, p))).val()
  };
}

if (typeof window !== "undefined") {
  window.AynaBundleManifest = AYNA_BUNDLE_MANIFEST;
  window.createAynaFirebaseHit = createAynaFirebaseHit;
}