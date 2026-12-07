
/* ============================================================
   AYNA BOOK ★
   FILE: firebase.js
   CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 10.12.2
   ============================================================ */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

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
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


/* 1. FIREBASE CONFIG */

export const firebaseConfig = {
  apiKey: "YOUR_EXISTING_FIREBASE_API_KEY",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};


/* 2. INITIALIZE APP */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);


/* 3. AUTHENTICATION */

export const auth = getAuth(app);

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
);


/* 4. REALTIME DATABASE */

export const database = getDatabase(app);
export const db = database;


/* 5. FIRESTORE */

export const firestore = getFirestore(app);


/* 6. STORAGE */

export const storage = getStorage(app);


/* 7. SERVICE STATUS */

export const firebaseReady = true;

export const firebaseServices = Object.freeze({
  app: true,
  authentication: true,
  realtimeDatabase: true,
  firestore: true,
  storage: true
});


/* 8. WAIT FOR AUTH STATE */

export const firebaseInitializationReady =
  authPersistenceReady.then(() => {

    return new Promise((resolve, reject) => {

      let unsubscribe = () => {};

      unsubscribe = onAuthStateChanged(
        auth,

        user => {
          unsubscribe();

          resolve({
            ready: true,
            app,
            auth,
            database,
            user
          });
        },

        error => {
          unsubscribe();
          reject(error);
        }
      );

    });

  });


/* 9. FIREBASE STATUS */

export function getFirebaseStatus() {
  return {
    ready: firebaseReady,
    projectId: firebaseConfig.projectId,
    authDomain: firebaseConfig.authDomain,
    databaseURL: firebaseConfig.databaseURL,
    services: firebaseServices
  };
}


/* 10. DATABASE HELPERS */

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
  limitToLast,
  serverTimestamp
});


/* 11. GLOBAL BRIDGE */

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


/* 12. INITIALIZATION LOG */

console.info("AYNA BOOK Firebase initialized.", {
  project: firebaseConfig.projectId,
  services: firebaseServices
});
