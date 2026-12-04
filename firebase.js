
// ==========================================
// AYNA BOOK - FIREBASE CONFIGURATION
// ==========================================

// Firebase SDK
import {
  initializeApp,
  getApp,
  getApps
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

// ==========================================
// YOUR FIREBASE PROJECT CONFIGURATION
// ==========================================

const firebaseConfig = {

  apiKey: "YOUR_API_KEY",

  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",

  databaseURL:
    "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",

  projectId: "YOUR_PROJECT_ID",

  storageBucket:
    "YOUR_PROJECT_ID.appspot.com",

  messagingSenderId:
    "YOUR_MESSAGING_SENDER_ID",

  appId: "YOUR_APP_ID"

};

// ==========================================
// INITIALIZE FIREBASE
// ==========================================

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// ==========================================
// FIREBASE SERVICES
// ==========================================

// User Authentication
export const auth = getAuth(app);

// Cloud Firestore
export const firestore = getFirestore(app);

// Realtime Database
export const database = getDatabase(app);

// File and Image Storage
export const storage = getStorage(app);

// Default export
export default app;
