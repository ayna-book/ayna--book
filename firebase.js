
/* =========================================================
   AYNA BOOK — CENTRAL FIREBASE INITIALIZATION
   File: firebase.js
   Firebase SDK: 13.5.0

   Services:
   Authentication
   Realtime Database
   Cloud Storage
   Firestore
   Optional Analytics
========================================================= */

/* =========================================================
   1. FIREBASE APP
========================================================= */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

/* =========================================================
   2. AUTHENTICATION
========================================================= */

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

/* =========================================================
   3. REALTIME DATABASE
========================================================= */

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

/* =========================================================
   4. CLOUD STORAGE
========================================================= */

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

/* =========================================================
   5. FIRESTORE
========================================================= */

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

/* =========================================================
   6. ANALYTICS
========================================================= */

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-analytics.js";

/* =========================================================
   7. PROJECT CONFIGURATION
========================================================= */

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

/* =========================================================
   8. INITIALIZE ONE DEFAULT APP
========================================================= */

const existingApps = getApps();

const app = existingApps.some(
  item => item.name === "[DEFAULT]"
)
  ? getApp()
  : initializeApp(firebaseConfig);

/* =========================================================
   9. INITIALIZE FIREBASE SERVICES
========================================================= */

const auth = getAuth(app);

const database = getDatabase(app);

const db = database;

const storage = getStorage(app);

const firestore = getFirestore(app);

/* =========================================================
   10. AUTHENTICATION PERSISTENCE
========================================================= */

const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {

  console.info(
    "[AYNA FIREBASE] Local authentication persistence ready."
  );

  return true;

}).catch(error => {

  console.error(
    "[AYNA FIREBASE] Persistence initialization failed:",
    error
  );

  throw error;

});

/* =========================================================
   11. INITIAL AUTH STATE READY
========================================================= */

const initialAuthReady = new Promise((resolve, reject) => {

  let unsubscribe = null;

  const timeout = setTimeout(() => {

    unsubscribe?.();

    reject(
      new Error(
        "Firebase Authentication initial state timed out."
      )
    );

  }, 15000);

  unsubscribe = onAuthStateChanged(
    auth,

    user => {

      clearTimeout(timeout);

      unsubscribe?.();

      console.info(
        "[AYNA FIREBASE] Initial authentication state ready:",
        user ? "SIGNED IN" : "SIGNED OUT"
      );

      resolve(user || null);

    },

    error => {

      clearTimeout(timeout);

      unsubscribe?.();

      console.error(
        "[AYNA FIREBASE] Authentication state error:",
        error
      );

      reject(error);

    }
  );

});

/* =========================================================
   12. CENTRAL AUTH READY
========================================================= */

const authReady = Promise.all([
  authPersistenceReady,
  initialAuthReady
]).then(([persistence, user]) => {

  return Object.freeze({
    persistenceReady: persistence,
    user,
    ready: true
  });

});

/* =========================================================
   13. OPTIONAL ANALYTICS
========================================================= */

let analytics = null;

const analyticsReady = (async () => {

  try {

    const supported = await isSupported();

    if (!supported) {

      console.info(
        "[AYNA FIREBASE] Analytics not supported in this browser."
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

/* =========================================================
   14. FIREBASE SERVICE STATUS
========================================================= */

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

/* =========================================================
   15. PUBLIC EXPORTS
========================================================= */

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

/* =========================================================
   END — AYNA BOOK FIREBASE
========================================================= */
