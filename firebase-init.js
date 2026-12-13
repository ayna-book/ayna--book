
/* =========================================
   AYNA BOOK — FIREBASE INITIALIZATION
   Firebase SDK 13.5.0
   GitHub Pages Compatible
========================================= */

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
  getFirestore
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-analytics.js";

/* FIREBASE CONFIGURATION */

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

/* INITIALIZE APP */

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* FIREBASE SERVICES */

const auth = getAuth(app);
const firestore = getFirestore(app);
const database = getDatabase(app);
const storage = getStorage(app);

/* LOGIN PERSISTENCE */

const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.log("AYNA BOOK: Login persistence ready");
  return true;
}).catch(error => {
  console.error("Firebase Auth Error:", error);
  return false;
});

/* ANALYTICS */

const analyticsReady = (async () => {
  try {
    if (await isSupported()) {
      return getAnalytics(app);
    }
    return null;
  } catch (error) {
    console.warn("Analytics unavailable:", error);
    return null;
  }
})();

/* EXPORT */

export {
  app,
  auth,
  firestore,
  database,
  storage,
  authPersistenceReady,
  analyticsReady
};