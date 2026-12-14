
/* =====================================================
   AYNA BOOK — CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 13.5.0
   Platform: GitHub Pages + Render API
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

/* =====================================================
   1. FIREBASE CONFIGURATION
===================================================== */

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

/* =====================================================
   2. INITIALIZE FIREBASE ONCE
===================================================== */

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* =====================================================
   3. AUTHENTICATION
===================================================== */

const auth = getAuth(app);

const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
)
  .then(() => {
    console.info("AYNA: Authentication persistence ready.");
    return true;
  })
  .catch((error) => {
    console.error("AYNA: Persistence error:", error);
    throw error;
  });

const authReady = authPersistenceReady;

/* =====================================================
   4. DATABASE / STORAGE / FIRESTORE
===================================================== */

const database = getDatabase(app);

const storage = getStorage(app);

const firestore = getFirestore(app);

/* =====================================================
   5. OPTIONAL ANALYTICS
===================================================== */

let analytics = null;

const analyticsReady = (async () => {
  try {
    const supported = await isSupported();

    if (!supported) {
      console.info("AYNA: Analytics not supported.");
      return null;
    }

    analytics = getAnalytics(app);

    console.info("AYNA: Analytics initialized.");

    return analytics;

  } catch (error) {
    console.warn("AYNA: Analytics unavailable:", error);
    return null;
  }
})();

/* =====================================================
   6. CENTRAL EXPORTS
===================================================== */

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

/* =====================================================
   END — AYNA BOOK FIREBASE
===================================================== */
