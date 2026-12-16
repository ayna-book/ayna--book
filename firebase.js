
/* =========================================================
   AYNA BOOK — CENTRAL FIREBASE ENGINE
   Version: 3.1.0
   Firebase SDK: 13.5.0
========================================================= */

"use strict";

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-analytics.js";

/* 1. FIREBASE CONFIG */

const firebaseConfig = Object.freeze({
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
});

/* 2. INITIALIZE APP */

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* 3. INITIALIZE SERVICES */

const auth = getAuth(app);
const database = getDatabase(app);
const db = database;
const storage = getStorage(app);
const firestore = getFirestore(app);

/* 4. AUTH PERSISTENCE — CENTRAL ONLY */

const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.info("[AYNA FIREBASE] Persistence ready.");
  return true;
});

/* 5. INITIAL AUTH STATE */

const initialAuthReady = authPersistenceReady.then(() => {
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};
    let settled = false;

    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      unsubscribe();
      reject(new Error("Firebase authentication timed out."));
    }, 15000);

    unsubscribe = onAuthStateChanged(
      auth,
      user => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        unsubscribe();
        resolve(user || null);
      },
      error => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        unsubscribe();
        reject(error);
      }
    );
  });
});

/* 6. CENTRAL READY */

const authReady = initialAuthReady.then(user =>
  Object.freeze({
    ready: true,
    user,
    persistenceReady: true
  })
);

/* 7. OPTIONAL ANALYTICS */

let analytics = null;

const analyticsReady = (async () => {
  try {
    if (await isSupported()) {
      analytics = getAnalytics(app);
      console.info("[AYNA FIREBASE] Analytics ready.");
      return analytics;
    }
  } catch (error) {
    console.warn("[AYNA FIREBASE] Analytics unavailable:", error);
  }

  return null;
})();

/* 8. STATUS */

function getFirebaseStatus() {
  return Object.freeze({
    app: Boolean(app),
    auth: Boolean(auth),
    database: Boolean(database),
    storage: Boolean(storage),
    firestore: Boolean(firestore),
    analytics: Boolean(analytics),
    projectId: firebaseConfig.projectId,
    sdkVersion: "13.5.0"
  });
}

/* 9. EXPORTS */

export {
  app,
  auth,
  database,
  db,
  storage,
  firestore,
  analytics,
  analyticsReady,
  authReady,
  authPersistenceReady,
  initialAuthReady,
  firebaseConfig,
  getFirebaseStatus
};

if (typeof window !== "undefined") {
  window.AYNA_FIREBASE_STATUS = getFirebaseStatus;
}

console.info("[AYNA FIREBASE] Module loaded.");
