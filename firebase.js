// ============================================
// AYNA BOOK — Firebase Configuration
// Firebase SDK Version: 10.12.2
// ============================================

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import { getAuth } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import { getFirestore } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { getDatabase } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import { getStorage } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// ============================================
// Firebase Project Configuration
// ============================================

const firebaseConfig = {
  apiKey: "AIzaSyDUMMY_REPLACE_WITH_YOUR_REAL_API_KEY",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.firebaseio.com",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "REPLACE_WITH_YOUR_MESSAGING_SENDER_ID",
  appId: "REPLACE_WITH_YOUR_FIREBASE_APP_ID"
};

// ============================================
// Initialize Firebase
// ============================================

const app = initializeApp(firebaseConfig);

// ============================================
// Initialize Firebase Services
// ============================================

const auth = getAuth(app);

const firestore = getFirestore(app);

const database = getDatabase(app);

const storage = getStorage(app);

// ============================================
// Export Firebase Services
// database এবং db একই Realtime Database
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
// AYNA BOOK Firebase Ready
// ============================================

console.log("AYNA BOOK Firebase initialized successfully.");