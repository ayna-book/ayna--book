// ============================================================
// AYNA BOOK ★
// FIREBASE INITIALIZATION
// Firebase SDK: 13.4.0
// ============================================================

import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";


// ============================================================
// FIREBASE CONFIGURATION
// ============================================================
//
// IMPORTANT:
// Replace the placeholder values below with the EXACT
// Web App configuration from:
// Firebase Console
// → AYNA BOOK
// → Project settings
// → Your apps
// → Web app
// → Config
//
// Do NOT use values from another Firebase project.
// ============================================================

const firebaseConfig = {

  apiKey:
    "YOUR_REAL_FIREBASE_API_KEY",

  authDomain:
    "ayna-book.firebaseapp.com",

  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",

  projectId:
    "ayna-book",

  storageBucket:
    "ayna-book.firebasestorage.app",

  messagingSenderId:
    "YOUR_REAL_MESSAGING_SENDER_ID",

  appId:
    "YOUR_REAL_FIREBASE_APP_ID"

};


// ============================================================
// INITIALIZE APP
// ============================================================

const app =
  initializeApp(firebaseConfig);


// ============================================================
// AUTH
// ============================================================

const auth =
  getAuth(app);


// ============================================================
// REALTIME DATABASE
// ============================================================

const database =
  getDatabase(app);


// ============================================================
// AUTH READY
// ============================================================
//
// register.js uses this Promise before creating an account.
// ============================================================

const authReady =
  new Promise((resolve) => {

    const unsubscribe =
      onAuthStateChanged(
        auth,
        () => {

          unsubscribe();

          resolve();
        }
      );

  });


// ============================================================
// EXPORT
// ============================================================

export {

  app,

  auth,

  database,

  authReady,

  firebaseConfig

};


// ============================================================
// DEBUG
// ============================================================

console.log(
  "AYNA BOOK ★ Firebase initialized successfully."
);

console.log(
  "Firebase Project:",
  firebaseConfig.projectId
);

console.log(
  "Realtime Database:",
  firebaseConfig.databaseURL
);