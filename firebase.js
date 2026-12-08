
/* =====================================================
   AYNA BOOK
   FILE: firebase.js
   FIREBASE SDK: 10.12.2
   PROJECT: ayna-c4ed8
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

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyBThepTkkJ2-Pc0DpnzGM9oLNLE8BmXhIY",
  authDomain: "ayna-c4ed8.firebaseapp.com",
  databaseURL: "https://ayna-c4ed8-default-rtdb.firebaseio.com",
  projectId: "ayna-c4ed8",
  storageBucket: "ayna-c4ed8.firebasestorage.app",
  messagingSenderId: "437974450921",
  appId: "1:437974450921:web:714116a8471ca5e8eee678",
  measurementId: "G-K9VV819HKS"
};

// Initialize Firebase
export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// Authentication
export const auth = getAuth(app);

// Keep user signed in
export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
).catch((error) => {
  console.error("Firebase persistence error:", error);
});

// Firestore
export const db = getFirestore(app);
export const firestore = db;

// Realtime Database
export const rtdb = getDatabase(app);
export const database = rtdb;

// Firebase Storage
export const storage = getStorage(app);

console.log("AYNA BOOK Firebase initialized:", app.options.projectId);
