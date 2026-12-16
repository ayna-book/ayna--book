
/* =========================================================
   AYNA BOOK — CENTRAL FIREBASE ENGINE
   File: firebase.js
   Firebase SDK: 13.5.0
   ========================================================= */

"use strict";

/* ---------- FIREBASE SDK IMPORTS ---------- */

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


/* ---------- FIREBASE PROJECT CONFIG ---------- */

// Existing configuration read from the AYNA BOOK repository.
// Keep these values matched with Firebase Console > Project settings.

const firebaseConfig = Object.freeze({
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
});


/* ---------- INITIALIZE ONE FIREBASE APP ---------- */

const app = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);


/* ---------- INITIALIZE FIREBASE SERVICES ---------- */

const auth = getAuth(app);

const database = getDatabase(app);

const db = database;

const storage = getStorage(app);

const firestore = getFirestore(app);


/* ---------- AUTHENTICATION PERSISTENCE ---------- */

const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.info(
    "[AYNA FIREBASE] Authentication persistence ready."
  );

  return true;

}).catch(error => {
  console.error(
    "[AYNA FIREBASE] Persistence error:",
    error
  );

  throw error;
});


/* ---------- INITIAL AUTH STATE ---------- */

const initialAuthReady = authPersistenceReady.then(() => {

  return new Promise((resolve, reject) => {

    let unsubscribe = () => {};

    const timeout = setTimeout(() => {
      unsubscribe();

      reject(
        new Error(
          "Firebase authentication timed out."
        )
      );
    }, 15000);

    unsubscribe = onAuthStateChanged(
      auth,

      user => {
        clearTimeout(timeout);
        unsubscribe();

        console.info(
          "[AYNA FIREBASE] Initial auth state:",
          user ? "SIGNED IN" : "SIGNED OUT"
        );

        resolve(user || null);
      },

      error => {
        clearTimeout(timeout);
        unsubscribe();

        console.error(
          "[AYNA FIREBASE] Auth state error:",
          error
        );

        reject(error);
      }
    );

  });

});


/* ---------- CENTRAL AUTH READY ---------- */

const authReady = initialAuthReady.then(user => {

  return Object.freeze({
    ready: true,
    user,
    persistenceReady: true
  });

});


/* ---------- OPTIONAL ANALYTICS ---------- */

let analytics = null;

const analyticsReady = (async () => {

  try {
    const supported = await isSupported();

    if (!supported) {
      console.info(
        "[AYNA FIREBASE] Analytics not supported."
      );

      return null;
    }

    analytics = getAnalytics(app);

    console.info(
      "[AYNA FIREBASE] Analytics initialized."
    );

    return analytics;

  } catch (error) {
    console.warn(
      "[AYNA FIREBASE] Analytics unavailable:",
      error
    );

    return null;
  }

})();


/* ---------- FIREBASE STATUS ---------- */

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


/* ---------- EXPORT ALL SERVICES ---------- */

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


/* ---------- GLOBAL DIAGNOSTIC ACCESS ---------- */

if (typeof window !== "undefined") {
  window.AYNA_FIREBASE_STATUS = getFirebaseStatus;
}

console.info(
  "[AYNA FIREBASE] Central Firebase module loaded."
);

/* ================= END FIREBASE.JS ================= */
