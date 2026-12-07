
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

// ============================================================
// 1. FIREBASE APP
// ============================================================

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

// ============================================================
// 2. AUTHENTICATION
// ============================================================

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ============================================================
// 3. REALTIME DATABASE
// ============================================================

import {
  getDatabase,
  ref,
  get,
  set,
  push,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ============================================================
// 4. FIRESTORE
// ============================================================

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ============================================================
// 5. STORAGE
// ============================================================

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// ============================================================
// 6. FIREBASE CONFIGURATION
// ============================================================

export const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// ============================================================
// 7. INITIALIZE FIREBASE APP
// ============================================================

let firebaseApp;

try {
  firebaseApp = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

  console.info("AYNA BOOK: Firebase App initialized.");

} catch (error) {
  console.error("Firebase App Error:", error);
  throw error;
}

export const app = firebaseApp;

// ============================================================
// 8. AUTHENTICATION INITIALIZATION
// ============================================================

export const auth = getAuth(app);

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.info("AYNA BOOK: Auth persistence ready.");
  return true;
}).catch((error) => {
  console.error("AYNA BOOK: Auth persistence error:", error);
  throw error;
});

// ============================================================
// 9. REALTIME DATABASE
// ============================================================

export const database = getDatabase(app);

export const db = database;

// ============================================================
// 10. FIRESTORE
// ============================================================

export const firestore = getFirestore(app);

// ============================================================
// 11. STORAGE
// ============================================================

export const storage = getStorage(app);

// ============================================================
// 12. SERVICES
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
// 13. WAIT FOR FIREBASE AUTH READY
// ============================================================

export const firebaseInitializationReady =
  authPersistenceReady.then(() => {
    return new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(
        auth,
        (user) => {
          unsubscribe();

          resolve({
            ready: true,
            app,
            auth,
            database,
            user
          });
        },
        (error) => {
          unsubscribe();
          throw error;
        }
      );
    });
  });

// ============================================================
// 14. STATUS
// ============================================================

export function getFirebaseStatus() {
  return {
    ready: firebaseReady,
    projectId: firebaseConfig.projectId,
    authDomain: firebaseConfig.authDomain,
    databaseURL: firebaseConfig.databaseURL,
    services: firebaseServices
  };
}

// ============================================================
// 15. DATABASE HELPERS
// ============================================================

export const databaseHelpers = Object.freeze({
  ref,
  get,
  set,
  push,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast
});

// ============================================================
// 16. GLOBAL FIREBASE BRIDGE
// ============================================================

if (typeof window !== "undefined") {
  window.AYNA_FIREBASE = Object.freeze({

    getStatus() {
      return getFirebaseStatus();
    },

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
// 17. INITIALIZATION LOG
// ============================================================

console.info("🌐 AYNA BOOK Firebase initialized.", {
  project: firebaseConfig.projectId,
  services: firebaseServices
});

// ============================================================
// END OF FIREBASE.JS
// ============================================================
