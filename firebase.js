
/* =====================================================
   AYNA BOOK — FIREBASE CONFIGURATION
   FILE: firebase.js
   FIREBASE SDK: 13.5.0
   PLATFORM: GITHUB PAGES / WEB / ANDROID
===================================================== */

// Firebase App
import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

// Firebase Authentication
import {
  getAuth
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

// Realtime Database
import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

// Firebase Storage
import {
  getStorage
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

// =====================================================
// FIREBASE PROJECT CONFIGURATION
// =====================================================

export const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// =====================================================
// INITIALIZE FIREBASE
// =====================================================

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// =====================================================
// FIREBASE SERVICES
// =====================================================

export const auth = getAuth(app);

export const database = getDatabase(app);

export const storage = getStorage(app);

// =====================================================
// CONNECTION STATUS
// =====================================================

console.log("AYNA BOOK Firebase initialized successfully.");

