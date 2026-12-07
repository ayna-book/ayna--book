
/* ============================================================
   AYNA BOOK ★
   FILE: firebase.js
   CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 10.12.2

   Services:
   1. Firebase App
   2. Authentication
   3. Realtime Database
   4. Cloud Firestore
   5. Firebase Storage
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
  getDatabase
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


// ============================================================
// 1. FIREBASE PROJECT CONFIGURATION
// ============================================================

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


// ============================================================
// 2. INITIALIZE FIREBASE APP
// ============================================================

let firebaseApp;

try {
  firebaseApp = getApps().length > 0
    ? getApp()
    : initializeApp(firebaseConfig);

} catch (error) {
  console.error(
    "AYNA BOOK: Firebase App initialization failed.",
    error
  );

  throw error;
}

export const app = firebaseApp;


// ============================================================
// 3. AUTHENTICATION
// ============================================================

export const auth = getAuth(app);

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {

  console.info(
    "AYNA BOOK: Authentication persistence ready."
  );

  return true;

}).catch((error) => {

  console.error(
    "AYNA BOOK: Authentication persistence failed.",
    error
  );

  throw error;
});


// ============================================================
// 4. REALTIME DATABASE
// ============================================================

export const database = getDatabase(app);

export const db = database;


// ============================================================
// 5. CLOUD FIRESTORE
// ============================================================

export const firestore = getFirestore(app);


// ============================================================
// 6. FIREBASE STORAGE
// ============================================================

export const storage = getStorage(app);


// ============================================================
// 7. FIREBASE SERVICES
// ============================================================

export const firebaseReady = true;

export const firebaseServices = Object.freeze({
  app: true,
  authentication: true,
  realtimeDatabase: true,
  firestore: true,
  storage: true
});


// ============================================================
// 8. FIREBASE STATUS
// ============================================================

export function getFirebaseStatus() {

  return {
    ready: firebaseReady,

    projectId: firebaseConfig.projectId,

    authDomain: firebaseConfig.authDomain,

    databaseURL: firebaseConfig.databaseURL,

    services: firebaseServices,

    authenticationReady: authPersistenceReady
  };

}


// ============================================================
// 9. FIREBASE INITIALIZATION READY
// ============================================================

export const firebaseInitializationReady =
  authPersistenceReady.then(() => {

    return {
      ready: true,
      app,
      user: auth.currentUser
    };

  });


// ============================================================
// 10. GLOBAL FIREBASE BRIDGE
// ============================================================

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
      return await firebaseInitializationReady;
    },

    getApp() {
      return app;
    },

    getAuth() {
      return auth;
    },

    getDatabase() {
      return database;
    },

    getFirestore() {
      return firestore;
    },

    getStorage() {
      return storage;
    }

  });

}


// ============================================================
// 11. INITIALIZATION LOG
// ============================================================

console.info(
  "🌐 AYNA BOOK ★ Firebase initialized.",
  {
    project: firebaseConfig.projectId,
    services: firebaseServices
  }
);


// ============================================================
// 12. PUBLIC EXPORTS
// ============================================================

export {
  // Firebase App
  // Authentication
  // Database
  // Firestore
  // Storage
  // Configuration
  // Readiness
  // Status
  app,
  auth,
  database,
  db,
  firestore,
  storage
};


// ================= END OF FIREBASE.JS =================
