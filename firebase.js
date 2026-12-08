
/* =========================================================
   AYNA BOOK
   FILE: firebase.js
   FIREBASE PROJECT: ayna-c4ed8
   FIREBASE SDK: 10.12.2

   SERVICES:
   1. Firebase App
   2. Authentication
   3. Cloud Firestore
   4. Firebase Storage
   5. Realtime Database
   ========================================================= */

// 1. FIREBASE APP
import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

// 2. AUTHENTICATION
import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// 3. FIRESTORE
import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 4. STORAGE
import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// 5. REALTIME DATABASE
import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// =========================================================
// FIREBASE CONFIGURATION
// FINAL PROJECT: ayna-c4ed8
// =========================================================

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
    "1:437974450921:web:714116a8471ca5e8eee678",

  measurementId: "G-K9VV819HKS"
};

// =========================================================
// 6. INITIALIZE FIREBASE APP
// =========================================================

const existingApps = getApps();

export const app = existingApps.length > 0
  ? getApp()
  : initializeApp(firebaseConfig);

// =========================================================
// 7. AUTHENTICATION
// =========================================================

export const auth = getAuth(app);

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
);

// =========================================================
// 8. CLOUD FIRESTORE
// =========================================================

export const db = getFirestore(app);

export const firestore = db;

// =========================================================
// 9. FIREBASE STORAGE
// =========================================================

export const storage = getStorage(app);

// =========================================================
// 10. REALTIME DATABASE
// =========================================================

export const rtdb = getDatabase(app);

export const database = rtdb;

// =========================================================
// 11. PROJECT INFORMATION
// =========================================================

export const PROJECT_ID = "ayna-c4ed8";

// =========================================================
// 12. DEFAULT EXPORT
// =========================================================

export default app;

console.log(
  "AYNA BOOK Firebase App initialized:",
  PROJECT_ID
);
