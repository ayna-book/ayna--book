
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: firebase.js

   FIREBASE PROJECT: ayna-c4ed8
   FIREBASE SDK: 10.12.2

   SERVICES:
   1. Firebase App
   2. Firebase Authentication
   3. Cloud Firestore
   4. Firebase Storage
   5. Auth Persistence
   6. Firestore Functions

   IMPORTANT:
   This project uses Cloud Firestore only.
   No Realtime Database is used here.
   ============================================================ */


/* ============================================================
   1. FIREBASE APP IMPORTS
   ============================================================ */

import {
  initializeApp,
  getApps,
  getApp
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
   3. FIRESTORE IMPORTS
   ============================================================ */

import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


/* ============================================================
   4. FIREBASE STORAGE IMPORTS
   ============================================================ */

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


/* ============================================================
   5. FIREBASE CONFIGURATION
   PROJECT: ayna-c4ed8
   ============================================================ */

const firebaseConfig = {

  apiKey: "YOUR_EXISTING_FIREBASE_API_KEY",

  authDomain: "ayna-c4ed8.firebaseapp.com",

  projectId: "ayna-c4ed8",

  storageBucket: "ayna-c4ed8.firebasestorage.app",

  messagingSenderId: "437974450921",

  appId: "1:437974450921:web:76439afb5448786beee678",

  measurementId: "G-CGQ382ZD11"

};


/* ============================================================
   6. INITIALIZE FIREBASE APP
   ============================================================ */

export const app = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);


/* ============================================================
   7. INITIALIZE AUTHENTICATION
   ============================================================ */

export const auth = getAuth(app);


/* ============================================================
   8. AUTH PERSISTENCE
   Keep user login between page refreshes.
   ============================================================ */

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).catch((error) => {

  console.error(
    "AYNA BOOK Auth Persistence Error:",
    error
  );

  throw error;

});


/* ============================================================
   9. AUTH STATE READY
   Wait until Firebase checks the current login session.
   ============================================================ */

export const authStateReady = new Promise((resolve, reject) => {

  const unsubscribe = onAuthStateChanged(
    auth,

    (user) => {

      unsubscribe();

      resolve(user);

    },

    (error) => {

      unsubscribe();

      reject(error);

    }
  );

});


/* ============================================================
   10. FIREBASE INITIALIZATION READY
   ============================================================ */

export const firebaseInitializationReady = Promise.resolve(app);


/* ============================================================
   11. INITIALIZE CLOUD FIRESTORE
   ============================================================ */

export const db = getFirestore(app);

/* Optional alias for compatibility */
export const firestore = db;


/* ============================================================
   12. INITIALIZE FIREBASE STORAGE
   Profile photos and media files.
   ============================================================ */

export const storage = getStorage(app);


/* ============================================================
   13. FIRESTORE FUNCTIONS EXPORT
   Other JavaScript files can import these functions.
   ============================================================ */

export {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,

  collection,
  addDoc,
  getDocs,

  query,
  where,
  orderBy,
  limit,

  onSnapshot,

  serverTimestamp,
  Timestamp
};


/* ============================================================
   14. FIREBASE CONNECTION INFORMATION
   ============================================================ */

console.log("================================");
console.log("AYNA BOOK FIREBASE INITIALIZED");
console.log("Project: ayna-c4ed8");
console.log("Authentication: READY");
console.log("Cloud Firestore: READY");
console.log("Firebase Storage: READY");
console.log("Database: CLOUD FIRESTORE ONLY");
console.log("================================");
