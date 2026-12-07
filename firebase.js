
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

   FIXES:
   1. Firebase Initialization
   2. Safe Auth Persistence
   3. Safe Auth State Listener
   4. Firebase Error Logging
   5. Global AYNA FIREBASE Bridge
   ============================================================ */


/* ============================================================
   1. FIREBASE APP IMPORTS
   ============================================================ */

import {
  initializeApp,
  getApp,
  getApps
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";


/* ============================================================
   2. FIREBASE AUTH IMPORTS
   ============================================================ */

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* ============================================================
   3. REALTIME DATABASE IMPORTS
   ============================================================ */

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


/* ============================================================
   4. FIRESTORE IMPORTS
   ============================================================ */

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


/* ============================================================
   5. STORAGE IMPORTS
   ============================================================ */

import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


/* ============================================================
   6. FIREBASE CONFIGURATION

   IMPORTANT:
   Replace YOUR_EXISTING_FIREBASE_API_KEY with the
   actual Web API Key from Firebase Console.

   Check databaseURL against the exact URL shown
   in Firebase Console -> Realtime Database.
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
   7. CONFIGURATION VALIDATION
   ============================================================ */

const configurationErrors = [];

if (
  !firebaseConfig.apiKey ||
  firebaseConfig.apiKey === "YOUR_EXISTING_FIREBASE_API_KEY"
) {
  configurationErrors.push(
    "Firebase Web API Key এখনো বসানো হয়নি।"
  );
}

if (!firebaseConfig.authDomain) {
  configurationErrors.push("Auth Domain অনুপস্থিত।");
}

if (!firebaseConfig.projectId) {
  configurationErrors.push("Project ID অনুপস্থিত।");
}

if (!firebaseConfig.databaseURL) {
  configurationErrors.push("Realtime Database URL অনুপস্থিত।");
}

if (configurationErrors.length > 0) {

  console.error(
    "AYNA BOOK Firebase Configuration Errors:",
    configurationErrors
  );

}


/* ============================================================
   8. INITIALIZE FIREBASE APP
   ============================================================ */

export const app = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);


/* ============================================================
   9. FIREBASE AUTHENTICATION
   ============================================================ */

export const auth = getAuth(app);


/* ============================================================
   10. AUTHENTICATION PERSISTENCE
   ============================================================ */

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).catch(error => {

  console.error(
    "AYNA BOOK Auth Persistence Error:",
    error
  );

  throw error;

});


/* ============================================================
   11. REALTIME DATABASE
   ============================================================ */

export const db = getDatabase(
  app,
  firebaseConfig.databaseURL
);

export const database = db;


/* ============================================================
   12. CLOUD FIRESTORE
   ============================================================ */

export const firestore = getFirestore(app);


/* ============================================================
   13. FIREBASE STORAGE
   ============================================================ */

export const storage = getStorage(
  app,
  `gs://${firebaseConfig.storageBucket}`
);


/* ============================================================
   14. AUTHENTICATION INITIALIZATION READY

   Safely waits for the first Auth state callback.
   ============================================================ */

export const firebaseInitializationReady =
  authPersistenceReady.then(() => {

    return new Promise((resolve, reject) => {

      let unsubscribe = () => {};
      let finished = false;

      const stopListener = () => {

        finished = true;
        unsubscribe();

      };

      const listener = onAuthStateChanged(
        auth,

        user => {

          if (finished) return;

          stopListener();

          resolve({

            ready: true,
            app,
            auth,
            database: db,
            user

          });

        },

        error => {

          if (finished) return;

          stopListener();

          console.error(
            "AYNA BOOK Auth Initialization Error:",
            error
          );

          reject(error);

        }
      );

      unsubscribe = listener;

      /*
        Handles a callback that may have completed
        before the unsubscribe function was assigned.
      */

      if (finished) {
        listener();
      }

    });

  });


/* ============================================================
   15. FIREBASE STATUS
   ============================================================ */

export function getFirebaseStatus() {

  return {

    appInitialized: !!app,

    authenticationInitialized: !!auth,

    realtimeDatabaseInitialized: !!db,

    firestoreInitialized: !!firestore,

    storageInitialized: !!storage,

    projectId: firebaseConfig.projectId,

    configurationValid:
      configurationErrors.length === 0

  };

}


/* ============================================================
   16. DATABASE HELPERS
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
   17. STORAGE HELPERS
   ============================================================ */

export const storageHelpers = {

  storageRef,

  uploadBytes,

  uploadBytesResumable,

  getDownloadURL,

  deleteObject

};


/* ============================================================
   18. FIRESTORE HELPERS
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
   19. GLOBAL AYNA FIREBASE BRIDGE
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

    authPersistenceReady,

    firebaseInitializationReady,

    getFirebaseStatus

  };

}


/* ============================================================
   20. DEFAULT FIREBASE SERVICES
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
   21. FIREBASE INITIALIZATION LOG
   ============================================================ */

firebaseInitializationReady
  .then(() => {

    console.info(
      "AYNA BOOK Firebase initialized successfully."
    );

  })
  .catch(error => {

    console.error(
      "AYNA BOOK Firebase initialization failed:",
      error
    );

  });


/* ============================================================
   END OF AYNA BOOK FIREBASE.JS
   ============================================================ */
