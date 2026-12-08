
/* =====================================================
   AYNA BOOK
   FILE: firebase.js
   FIREBASE SDK: 10.12.2
   ===================================================== */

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

// Firebase Web App Configuration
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

// Initialize Firebase once
export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// Firebase services
export const auth = getAuth(app);

// Firestore database
export const db = getFirestore(app);
export const firestore = db;

// Realtime Database
export const rtdb = getDatabase(app);
export const database = rtdb;

// Firebase Storage
export const storage = getStorage(app);

// Local login persistence
export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.log("AYNA BOOK: Authentication persistence ready.");
  return true;
}).catch((error) => {
  console.error("AYNA BOOK persistence error:", error);
  return false;
});

export default app;
