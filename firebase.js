
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: firebase.js
   FIREBASE SDK: 10.12.2

   SERVICES:
   1. Firebase App
   2. Authentication
   3. Cloud Firestore
   4. Firebase Storage
   5. Realtime Database
   ============================================================ */

// 1. Firebase App
import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

// 2. Authentication
import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// 3. Firestore
import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 4. Storage
import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// 5. Realtime Database
import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ============================================================
// 6. FIREBASE CONFIGURATION
// ============================================================

export const firebaseConfig = {
  apiKey: "AIzaSyBThepTkkJ2-Pc0DpnzGM9oLNLE8BmXhIY",
  authDomain: "ayna-c4ed8.firebaseapp.com",
  databaseURL: "https://ayna-c4ed8-default-rtdb.firebaseio.com",
  projectId: "ayna-c4ed8",

  // Firebase Storage Bucket
  storageBucket: "ayna-c4ed8.firebasestorage.app",

  messagingSenderId: "437974450921",
  appId: "1:437974450921:web:76439afb5448786beee678",
  measurementId: "G-CGQ382ZD11"
};

// ============================================================
// 7. INITIALIZE FIREBASE APP
// ============================================================

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// ============================================================
// 8. AUTHENTICATION
// ============================================================

export const auth = getAuth(app);

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
);

// ============================================================
// 9. CLOUD FIRESTORE
// ============================================================

export const db = getFirestore(app);
export const firestore = db;

// ============================================================
// 10. FIREBASE STORAGE
// ============================================================

export const storage = getStorage(app);

// ============================================================
// 11. REALTIME DATABASE
// ============================================================

export const rtdb = getDatabase(app);
export const database = rtdb;

// ============================================================
// 12. READY
// ============================================================

console.log("AYNA BOOK Firebase initialized successfully.");
console.log("Authentication: Ready");
console.log("Firestore: Ready");
console.log("Storage: Ready");
console.log("Realtime Database: Ready");
