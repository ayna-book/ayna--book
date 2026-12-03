// ==========================================
// AYNA BOOK — CENTRAL FIREBASE CONFIGURATION
// Firebase SDK Version: 10.12.2
// ==========================================

import {
  initializeApp,
  getApp,
  getApps
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


// ==========================================
// FIREBASE PROJECT CONFIGURATION
// ==========================================

export const firebaseConfig = {

  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",

  authDomain: "ayna-book.firebaseapp.com",

  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",

  projectId: "ayna-book",

  storageBucket: "ayna-book.firebasestorage.app",

  messagingSenderId: "805601138500",

  appId: "1:805601138500:web:47acdc90cb0cb521626911",

  measurementId: "G-RKHHSKNB4B"

};


// ==========================================
// INITIALIZE FIREBASE APP
// ==========================================

export const app = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);


// ==========================================
// FIREBASE AUTHENTICATION
// ==========================================

export const auth = getAuth(app);


// ==========================================
// FIREBASE REALTIME DATABASE
// ==========================================

export const db = getDatabase(
  app,
  firebaseConfig.databaseURL
);

export const database = db;


// ==========================================
// FIREBASE STORAGE
// ==========================================

export const storage = getStorage(app);


// ==========================================
// FIREBASE FIRESTORE
// ==========================================

export const firestore = getFirestore(app);


// ==========================================
// DEFAULT EXPORT
// ==========================================

export default app;