
/* =====================================================
   AYNA BOOK — SINGLE FIREBASE INITIALIZATION
   All modules use Firebase SDK 13.5.0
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

/* Firebase project configuration */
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

/* Initialize only one Firebase app */
const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* Shared Firebase services */
const auth = getAuth(app);
const database = getDatabase(app);
const storage = getStorage(app);
const firestore = getFirestore(app);

/* Compatibility alias for old modules */
const db = database;

/* Authentication persistence */
const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.info("AYNA: Auth persistence ready");
  return true;
}).catch((error) => {
  console.error(
    "AYNA: Auth persistence error:",
    error
  );
  throw error;
});

const authReady = authPersistenceReady;

/* Optional Analytics */
let analytics = null;

const analyticsReady = (async () => {
  try {
    if (await isSupported()) {
      analytics = getAnalytics(app);
      return analytics;
    }
  } catch (error) {
    console.warn(
      "AYNA Analytics unavailable:",
      error
    );
  }

  return null;
})();

/* Export all shared services */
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
  firebaseConfig
};
