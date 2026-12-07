
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: firebase.js

   FIREBASE SDK: 10.12.2

   SERVICES:
   1. Firebase App
   2. Authentication
   3. Realtime Database
   4. Cloud Firestore
   5. Firebase Storage
   ============================================================ */

import {
  initializeApp,
  getApp,
  getApps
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
  serverTimestamp,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp as firestoreServerTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


/* ============================================================
   1. FIREBASE CONFIGURATION
   ============================================================ */

export const firebaseConfig = {

  apiKey: "YOUR_EXISTING_FIREBASE_API_KEY",

  authDomain: "ayna-book.firebaseapp.com",

  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",

  projectId: "ayna-book",

  storageBucket:
    "ayna-book.firebasestorage.app",

  messagingSenderId: "805601138500",

  appId:
    "1:805601138500:web:47acdc90cb0cb521626911",

  measurementId: "G-RKHHSKNB4B"

};


/* ============================================================
   2. INITIALIZE FIREBASE APP
   ============================================================ */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);


/* ============================================================
   3. FIREBASE AUTHENTICATION
   ============================================================ */

export const auth = getAuth(app);

/*
  Local persistence keeps the login session
  across browser restarts where supported.
*/

export const authPersistenceReady =
  setPersistence(auth, browserLocalPersistence);


/* ============================================================
   4. REALTIME DATABASE
   ============================================================ */

export const db = getDatabase(app);

export const database = db;


/* ============================================================
   5. CLOUD FIRESTORE
   ============================================================ */

export const firestore = getFirestore(app);


/* ============================================================
   6. FIREBASE STORAGE
   ============================================================ */

export const storage = getStorage(app);


/* ============================================================
   7. AUTHENTICATION READY PROMISE
   ============================================================ */

export const firebaseInitializationReady =
  authPersistenceReady.then(() => {

    return new Promise((resolve, reject) => {

      const unsubscribe = onAuthStateChanged(
        auth,

        user => {
          unsubscribe();

          resolve({
            ready: true,
            app,
            auth,
            database: db,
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


/* ============================================================
   8. FIREBASE STATUS
   ============================================================ */

export function getFirebaseStatus() {

  return {
    appInitialized: !!app,
    authenticationInitialized: !!auth,
    realtimeDatabaseInitialized: !!db,
    firestoreInitialized: !!firestore,
    storageInitialized: !!storage
  };

}


/* ============================================================
   9. DATABASE HELPERS
   ============================================================ */

export const databaseHelpers = {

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

  serverTimestamp,

  runTransaction

};


/* ============================================================
   10. STORAGE HELPERS
   ============================================================ */

export const storageHelpers = {

  storageRef,

  uploadBytes,

  uploadBytesResumable,

  getDownloadURL,

  deleteObject

};


/* ============================================================
   11. FIRESTORE HELPERS
   ============================================================ */

export const firestoreHelpers = {

  collection,

  doc,

  getDoc,

  getDocs,

  addDoc,

  setDoc,

  updateDoc,

  deleteDoc,

  onSnapshot,

  serverTimestamp: firestoreServerTimestamp

};


/* ============================================================
   12. GLOBAL AYNA FIREBASE BRIDGE
   ============================================================ */

if (typeof window !== "undefined") {

  window.AYNA_FIREBASE = {

    app,

    auth,

    db,

    database: db,

    firestore,

    storage,

    firebaseConfig,

    getFirebaseStatus

  };

}


/* ============================================================
   13. EXPORT DEFAULT SERVICES
   ============================================================ */

export const firebaseServices = {

  app,

  auth,

  db,

  database: db,

  firestore,

  storage,

  authPersistenceReady,

  firebaseInitializationReady,

  getFirebaseStatus,

  databaseHelpers,

  storageHelpers,

  firestoreHelpers

};


/* ============================================================
   END OF AYNA BOOK FIREBASE.JS
   ============================================================ */
