
/* =========================================================
   AYNA BOOK
   FILE: firebase.js
   FIREBASE SDK: 10.12.2

   Services:
   1. Firebase App
   2. Authentication
   3. Cloud Firestore
   4. Firebase Storage
   5. Realtime Database
   ========================================================= */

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
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// =========================================================
// 1. FIREBASE CONFIGURATION
// =========================================================

// নিচের তথ্য আপনার আগে দেওয়া ayna-c4ed8 কনফিগ থেকে নেওয়া।
// Firebase Console > Project settings > General
// থেকে প্রতিটি মান মিলিয়ে নেবেন।

export const firebaseConfig = {
  apiKey: "AIzaSyBThepTkkJ2-Pc0DpnzGM9oLNLE8BmXhIY",

  authDomain: "ayna-c4ed8.firebaseapp.com",

  databaseURL:
    "https://ayna-c4ed8-default-rtdb.firebaseio.com",

  projectId: "ayna-c4ed8",

  storageBucket:
    "ayna-c4ed8.firebasestorage.app",

  messagingSenderId: "437974450921",

  appId:
    "1:437974450921:web:76439afb5448786beee678",

  measurementId: "G-CGQ382ZD11"
};

// =========================================================
// 2. INITIALIZE FIREBASE APP
// =========================================================

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// =========================================================
// 3. FIREBASE AUTHENTICATION
// =========================================================

export const auth = getAuth(app);

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
);

// =========================================================
// 4. CLOUD FIRESTORE
// =========================================================

export const db = getFirestore(app);

export const firestore = db;

// =========================================================
// 5. FIREBASE STORAGE
// =========================================================

export const storage = getStorage(app);

// =========================================================
// 6. REALTIME DATABASE
// =========================================================

export const rtdb = getDatabase(app);

export const database = rtdb;

// =========================================================
// 7. EXPORT ALL SERVICES
// =========================================================

export default app;

console.log("AYNA BOOK Firebase initialized.");
