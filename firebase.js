
/* =========================================
   AYNA BOOK
   File: firebase.js
   Firebase SDK: 10.12.2
========================================= */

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

/* Firebase Web App Configuration */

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

/* Initialize Firebase */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* Firebase Authentication */

export const auth = getAuth(app);

/* Cloud Firestore */

export const firestore = getFirestore(app);

/* Realtime Database */

export const database = getDatabase(app);

/* Firebase Storage */

export const storage = getStorage(app);

/* Default Export */

export default app;
