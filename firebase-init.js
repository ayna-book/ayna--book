
/* =========================================================
   AYNA BOOK — CENTRAL FIREBASE INITIALIZATION
   File: firebase-init.js
   Firebase SDK: 11.10.0
========================================================= */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-analytics.js";


/* =========================================================
   FIREBASE CONFIGURATION
========================================================= */

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};


/* =========================================================
   INITIALIZE FIREBASE APP
========================================================= */

const app = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);


/* =========================================================
   FIREBASE SERVICES
========================================================= */

// Authentication
const auth = getAuth(app);

// Firestore Database
const firestore = getFirestore(app);

// Realtime Database
const database = getDatabase(app);

// Firebase Storage
const storage = getStorage(app);


/* =========================================================
   AUTHENTICATION PERSISTENCE
========================================================= */

// Browser বন্ধ করে আবার খুললেও Login ধরে রাখবে
const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).catch((error) => {
  console.error(
    "AYNA BOOK Auth Persistence Error:",
    error
  );

  throw error;
});


/* =========================================================
   GOOGLE ANALYTICS
========================================================= */

// Analytics কেবল সমর্থিত পরিবেশে চালু হবে
const analyticsReady = (async () => {
  try {
    const supported = await isSupported();

    if (!supported) {
      console.info(
        "AYNA BOOK: Analytics is not supported."
      );

      return null;
    }

    return getAnalytics(app);

  } catch (error) {
    console.warn(
      "AYNA BOOK Analytics Unavailable:",
      error
    );

    return null;
  }
})();


/* =========================================================
   FIREBASE INITIALIZATION STATUS
========================================================= */

console.info(
  "AYNA BOOK Firebase App Initialized."
);


/* =========================================================
   EXPORT FIREBASE SERVICES
========================================================= */

export {
  app,
  auth,
  firestore,
  database,
  database as db,
  storage,
  analyticsReady,
  authPersistenceReady
};
