
// ============================================
// AYNA BOOK — Firebase Configuration
// Firebase SDK Version: 10.12.2
// ============================================

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth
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

// ============================================
// AYNA BOOK — Real Firebase Project Configuration
// ============================================

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// ============================================
// Initialize Firebase App
// ============================================

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// ============================================
// Initialize Firebase Services
// ============================================

const auth = getAuth(app);

const firestore = getFirestore(app);

const database = getDatabase(app);

const storage = getStorage(app);

// ============================================
// Export Firebase Services
// ============================================

export {
  app,
  auth,
  firestore,
  database,
  database as db,
  storage
};

// ============================================
// Firebase Initialization Status
// ============================================

console.log("AYNA BOOK Firebase initialized successfully.");
