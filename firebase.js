
/* ============================================================
   AYNA BOOK ★
   FILE: firebase.js
   CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 10.12.2

   Services:
   Firebase App
   Authentication
   Realtime Database
   Cloud Firestore
   Firebase Storage
   ============================================================ */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getDatabase,
  connectDatabaseEmulator
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  getFirestore,
  connectFirestoreEmulator
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


/* ============================================================
   1. FIREBASE PROJECT CONFIGURATION
   ============================================================ */

export const firebaseConfig = {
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


/* ============================================================
   2. INITIALIZE FIREBASE APP
   ============================================================ */

let firebaseApp;

try {
  firebaseApp = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

} catch (error) {
  console.error(
    "AYNA BOOK Firebase initialization failed:",
    error
  );

  throw error;
}

export const app = firebaseApp;


/* ============================================================
   3. FIREBASE AUTHENTICATION
   ============================================================ */

export const auth = getAuth(app);

/*
 * Keep the user signed in across browser restarts.
 * Actual login still requires Firebase Authentication.
 */

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).catch(error => {
  console.error(
    "AYNA BOOK Auth persistence error:",
    error
  );

  throw error;
});


/* ============================================================
   4. FIREBASE REALTIME DATABASE
   ============================================================ */

export const database = getDatabase(app);

export const db = database;


/* ============================================================
   5. CLOUD FIRESTORE
   ============================================================ */

export const firestore = getFirestore(app);


/* ============================================================
   6. FIREBASE STORAGE
   ============================================================ */

export const storage = getStorage(app);


/* ============================================================
   7. SERVICE STATUS
   ============================================================ */

export const firebaseReady = true;

export const firebaseServices = Object.freeze({
  app: true,
  authentication: true,
  realtimeDatabase: true,
  firestore: true,
  storage: true
});


/* ============================================================
   8. FIREBASE CONNECTION INFORMATION
   ============================================================ */

export function getFirebaseStatus() {
  return {
    ready: firebaseReady,

    projectId: firebaseConfig.projectId,

    authDomain: firebaseConfig.authDomain,

    databaseURL: firebaseConfig.databaseURL,

    services: firebaseServices
  };
}


/* ============================================================
   9. AUTHENTICATION READY PROMISE
   ============================================================ */

export const firebaseInitializationReady =
  authPersistenceReady.then(() => {
    return {
      ready: true,
      user: auth.currentUser
    };
  });


/* ============================================================
   10. GLOBAL FIREBASE BRIDGE
   ============================================================ */

if (typeof window !== "undefined") {

  window.AYNA_FIREBASE = Object.freeze({

    getStatus: getFirebaseStatus,

    getCurrentUser() {
      return auth.currentUser;
    },

    isAuthenticated() {
      return Boolean(auth.currentUser);
    },

    async waitUntilReady() {
      return firebaseInitializationReady;
    }

  });

}


/* ============================================================
   11. INITIALIZATION LOG
   ============================================================ */

console.info(
  "AYNA BOOK Firebase initialized.",
  {
    project: firebaseConfig.projectId,
    services: firebaseServices
  }
);


/* ================= END OF FIREBASE.JS ================= */
