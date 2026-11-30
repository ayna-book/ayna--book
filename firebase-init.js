
/* ==========================================
   AYNA BOOK - CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 10.12.2
   ========================================== */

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


/* FIREBASE CONFIGURATION */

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


/* INITIALIZE FIREBASE ONCE */

export const app = getApps().some(
  item => item.name === "[DEFAULT]"
)
  ? getApp()
  : initializeApp(firebaseConfig);


/* FIREBASE SERVICES */

export const auth = getAuth(app);

export const db = getDatabase(
  app,
  firebaseConfig.databaseURL
);

export const storage = getStorage(app);

export const firestore = getFirestore(app);


/* EXPORT CONFIGURATION */

export { firebaseConfig };

console.log("AYNA BOOK Firebase initialized successfully.");
