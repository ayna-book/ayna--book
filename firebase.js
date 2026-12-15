
/* =====================================================
   AYNA BOOK — SINGLE FIREBASE INITIALIZATION
   Firebase SDK: 13.5.0
   One shared app for the complete application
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

/* Initialize Firebase only once */
const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* Shared services */
const auth = getAuth(app);
const database = getDatabase(app);
const db = database;
const storage = getStorage(app);
const firestore = getFirestore(app);

/* Keep login session on this browser */
const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.info("AYNA BOOK: Authentication persistence ready");
  return true;
}).catch((error) => {
  console.error("AYNA BOOK: Persistence error", error);
  throw error;
});

const authReady = authPersistenceReady;

/* Analytics is optional */
let analytics = null;

const analyticsReady = (async () => {
  try {
    if (await isSupported()) {
      analytics = getAnalytics(app);
      return analytics;
    }
  } catch (error) {
    console.warn("AYNA BOOK: Analytics unavailable", error);
  }

  return null;
})();

/* Public exports */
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
