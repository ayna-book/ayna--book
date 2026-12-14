
/* =====================================================
   AYNA BOOK — CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 13.5.0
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

/* Firebase Web App Configuration */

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

/* Initialize Firebase */

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

/* Authentication */

const auth = getAuth(app);

const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.info("AYNA: Login persistence ready.");
  return true;
});

/* Database and Storage */

const database = getDatabase(app);
const storage = getStorage(app);
const firestore = getFirestore(app);

/* Analytics is optional */

let analytics = null;

const analyticsReady = (async () => {
  try {
    if (await isSupported()) {
      analytics = getAnalytics(app);
      return analytics;
    }
  } catch (error) {
    console.warn("Analytics unavailable:", error);
  }

  return null;
})();

/* Existing app.js compatibility */

const authReady = authPersistenceReady;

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
