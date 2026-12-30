
/* =====================================================
   AYNA BOOK
   FILE: firebase-config.js
   Firebase Configuration
   ===================================================== */

// Firebase SDK imports
import { initializeApp }
from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  runTransaction
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import {
  getFirestore,
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js";

import {
  getMessaging,
  getToken,
  onMessage
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging.js";

// =====================================================
// 1. YOUR FIREBASE PROJECT CONFIGURATION
// =====================================================

const firebaseConfig = {

  apiKey: "PASTE_YOUR_FIREBASE_API_KEY",

  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",

  databaseURL:
    "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",

  projectId: "YOUR_PROJECT_ID",

  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",

  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",

  appId: "YOUR_FIREBASE_APP_ID"

};

// =====================================================
// 2. INITIALIZE FIREBASE
// =====================================================

const app = initializeApp(firebaseConfig);

// Authentication
const auth = getAuth(app);

// Keep login session on browser
setPersistence(auth, browserLocalPersistence)
  .catch(error => {
    console.error("Authentication persistence error:", error);
  });

// Realtime Database
const database = getDatabase(app);

// Cloud Firestore
const firestore = getFirestore(app);

// Firebase Storage
const storage = getStorage(app);

// =====================================================
// 3. EXPORT SERVICES
// =====================================================

export {
  app,
  auth,
  database,
  firestore,
  storage
};

// =====================================================
// 4. EXPORT DATABASE FUNCTIONS
// =====================================================

export {
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  runTransaction
};

// =====================================================
// 5. EXPORT FIRESTORE FUNCTIONS
// =====================================================

export {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  serverTimestamp
};

// =====================================================
// 6. EXPORT STORAGE FUNCTIONS
// =====================================================

export {
  storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
};

// =====================================================
// 7. FIREBASE CLOUD MESSAGING
// Initialize only when supported and configured.
// =====================================================

let messaging = null;

if (
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "Notification" in window &&
  firebaseConfig.messagingSenderId !== "YOUR_MESSAGING_SENDER_ID"
) {
  try {
    messaging = getMessaging(app);
  } catch (error) {
    console.warn("Firebase Messaging unavailable:", error);
  }
}

export { messaging, getToken, onMessage };

// =====================================================
// 8. AYNA BOOK APP INFORMATION
// =====================================================

export const AYNA_BOOK_CONFIG = {
  appName: "AYNA BOOK",
  version: "1.0.0",
  platform: "Global Social Media",
  defaultLanguage: "bn",
  supportedLanguages: [
    "bn",
    "en",
    "ar",
    "hi",
    "ur",
    "fr",
    "es",
    "de",
    "zh",
    "ja"
  ],
  features: {
    authentication: true,
    realtimeDatabase: true,
    firestore: true,
    mediaStorage: true,
    notifications: true,
    globalFeed: true,
    messaging: true,
    aiIntegration: true
  }
};

console.log("AYNA BOOK Firebase module loaded.");
