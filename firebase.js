
/* =====================================================
   AYNA BOOK
   FILE: firebase.js
   FIREBASE SDK: 13.5.0
===================================================== */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

/* Firebase configuration */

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

/* Initialize only once */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* Firebase services */

export const auth = getAuth(app);

export const database = getDatabase(app);

export const storage = getStorage(app);

/* Shared connection for existing app.js */

window.AYNA_FIREBASE = {
  app,
  auth,
  database,
  storage,
  firebaseConfig
};

console.log("AYNA BOOK Firebase initialized.");
