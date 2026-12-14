
/* =====================================================
   AYNA BOOK — CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 13.5.0
   Platform: GitHub Pages / Web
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
   1. FIREBASE WEB APP CONFIGURATION
===================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",

  authDomain: "ayna-book.firebaseapp.com",

  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",

  projectId: "ayna-book",

  storageBucket: "ayna-book.firebasestorage.app",

  messagingSenderId: "805601138500",

  appId:
    "1:805601138500:web:47acdc90cb0cb521626911",

  measurementId: "G-RKHHSKNB4B"
};


/* =====================================================
   2. INITIALIZE FIREBASE APP
===================================================== */

const app = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);


/* =====================================================
   3. FIREBASE AUTHENTICATION
===================================================== */

const auth = getAuth(app);


/* =====================================================
   4. LOGIN PERSISTENCE
   Keep login active between browser sessions.
===================================================== */

const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.info("AYNA BOOK: Authentication persistence ready.");
  return true;
}).catch((error) => {
  console.error("AYNA BOOK: Persistence error:", error);
  throw error;
});

// Compatibility with existing files:
const authReady = authPersistenceReady;


/* =====================================================
   5. REALTIME DATABASE
===================================================== */

const database = getDatabase(app);


/* =====================================================
   6. FIREBASE STORAGE
===================================================== */

const storage = getStorage(app);


/* =====================================================
   7. CLOUD FIRESTORE
===================================================== */

const firestore = getFirestore(app);


/* =====================================================
   8. GOOGLE ANALYTICS
===================================================== */

let analytics = null;

const analyticsReady = (async () => {
  try {
    const supported = await isSupported();

    if (!supported) {
      console.info("AYNA BOOK: Analytics not supported here.");
      return null;
    }

    analytics = getAnalytics(app);

    console.info("AYNA BOOK: Analytics initialized.");

    return analytics;

  } catch (error) {
    console.warn("AYNA BOOK: Analytics unavailable:", error);
    return null;
  }
})();


/* =====================================================
   9. EXPORT FIREBASE SERVICES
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
   END OF AYNA BOOK FIREBASE CONFIGURATION
===================================================== */
