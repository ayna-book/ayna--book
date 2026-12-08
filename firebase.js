
import {
  initializeApp,
  getApp,
  getApps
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
  getDatabase
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// =====================================================
// AYNA BOOK — FIREBASE CONFIGURATION
// Firebase SDK 10.12.2
// Project: ayna-c4ed8
// =====================================================

const firebaseConfig = {
  apiKey: "AIzaSyBThepTkkJ2-Pc0DpnZGM9oLNLE8BmXhIY",
  authDomain: "ayna-c4ed8.firebaseapp.com",
  databaseURL: "https://ayna-c4ed8-default-rtdb.firebaseio.com",
  projectId: "ayna-c4ed8",
  storageBucket: "ayna-c4ed8.firebasestorage.app",
  messagingSenderId: "437974450921",
  appId: "1:437974450921:web:714116a8471ca5e8eee678",
  measurementId: "G-K9VV819HKS"
};

// =====================================================
// INITIALIZE FIREBASE APP
// =====================================================

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// =====================================================
// AUTHENTICATION
// =====================================================

export const auth = getAuth(app);

// Keep users signed in across browser sessions.
export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).catch(error => {
  console.error(
    "AYNA BOOK Auth Persistence Error:",
    error
  );

  // Firebase Auth can still operate with its fallback
  // persistence if browser storage is unavailable.
  return false;
});

// =====================================================
// FIRESTORE DATABASE
// =====================================================

export const db = getFirestore(app);
export const firestore = db;

// =====================================================
// REALTIME DATABASE
// =====================================================

export const rtdb = getDatabase(app);
export const database = rtdb;

// =====================================================
// FIREBASE STORAGE
// =====================================================

export const storage = getStorage(app);

// =====================================================
// DEFAULT EXPORT
// =====================================================

export default app;

console.log(
  "AYNA BOOK Firebase Initialized Successfully."
);
