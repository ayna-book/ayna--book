
/* ============================================================
   AYNA BOOK ★
   CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 10.12.2
   ============================================================ */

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

/* Firebase Configuration */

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

/* Initialize ONE Firebase App */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* Initialize Firebase Services */

export const auth = getAuth(app);

export const database = getDatabase(app);

export const db = database;

export const firestore = getFirestore(app);

export const storage = getStorage(app);

/* Firebase Status */

export const firebaseReady = true;

console.log(
  "AYNA BOOK ★ Firebase Core Initialized",
  firebaseConfig.projectId
);
