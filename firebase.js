
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: firebase.js
   FIREBASE SDK: 10.12.2

   PROJECT: ayna-c4ed8

   SERVICES:
   1. Firebase Authentication
   2. Cloud Firestore
   3. Firebase Storage

   DATABASE: CLOUD FIRESTORE ONLY
   ============================================================ */


/* 1. FIREBASE APP */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";


/* 2. FIREBASE AUTH */

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* 3. CLOUD FIRESTORE */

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


/* 4. FIREBASE STORAGE */

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


/* ============================================================
   5. ACTUAL FIREBASE CONFIGURATION
   PROJECT: ayna-c4ed8
   ============================================================ */

const firebaseConfig = {

  apiKey: "AIzaSyBThepTkkJ2-Pc0DpnzGM9oLNLE8BmXhIY",

  authDomain: "ayna-c4ed8.firebaseapp.com",

  projectId: "ayna-c4ed8",

  storageBucket: "ayna-c4ed8.firebasestorage.app",

  messagingSenderId: "437974450921",

  appId: "1:437974450921:web:76439afb5448786beee678",

  measurementId: "G-CGQ382ZD11"

};


/* ============================================================
   6. INITIALIZE FIREBASE
   ============================================================ */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);


/* ============================================================
   7. AUTHENTICATION
   ============================================================ */

export const auth = getAuth(app);


/* ============================================================
   8. AUTH PERSISTENCE
   ============================================================ */

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
);


/* ============================================================
   9. AUTH STATE READY
   ============================================================ */

export const authStateReady = new Promise((resolve, reject) => {

  let unsubscribe = () => {};

  unsubscribe = onAuthStateChanged(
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
   10. FIRESTORE DATABASE
   ============================================================ */

export const db = getFirestore(app);

export const firestore = db;


/* ============================================================
   11. FIREBASE STORAGE
   ============================================================ */

export const storage = getStorage(app);


/* ============================================================
   12. FIRESTORE FUNCTION EXPORTS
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
   13. INITIALIZATION STATUS
   ============================================================ */

export const firebaseInitializationReady = Promise.resolve(app);


/* ============================================================
   14. DEBUG INFORMATION
   ============================================================ */

console.log("==================================");
console.log("AYNA BOOK FIREBASE INITIALIZED");
console.log("Project ID: ayna-c4ed8");
console.log("Authentication: READY");
console.log("Cloud Firestore: READY");
console.log("Firebase Storage: READY");
console.log("Realtime Database: NOT USED");
console.log("==================================");
