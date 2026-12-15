
/* =====================================================
   AYNA BOOK — CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 13.5.0
   Platform: GitHub Pages
===================================================== */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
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

/* 1. Firebase configuration */

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

/* 2. Initialize Firebase */

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* 3. Authentication */

const auth = getAuth(app);

const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
)
  .then(() => true)
  .catch((error) => {
    console.error("AYNA Auth persistence error:", error);
    throw error;
  });

const authReady = authPersistenceReady;

/* 4. Database services */

const database = getDatabase(app);
const storage = getStorage(app);
const firestore = getFirestore(app);

/* 5. Optional Analytics */

let analytics = null;

const analyticsReady = (async () => {
  try {
    if (await isSupported()) {
      analytics = getAnalytics(app);
      return analytics;
    }

    return null;
  } catch (error) {
    console.warn("AYNA Analytics unavailable:", error);
    return null;
  }
})();

/* 6. Exports */

export {
  app,
  auth,
  database,
  storage,
  firestore,
  analytics,
  analyticsReady,
  authReady,
  authPersistenceReady,
  firebaseConfig
};
