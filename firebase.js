
/* =========================================================
   AYNA BOOK ★
   FILE: firebase.js
   Firebase SDK: 10.12.2
   Project: ayna-c4ed8

   Services:
   1. Firebase Authentication
   2. Cloud Firestore
   3. Browser Local Persistence
   ========================================================= */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* =========================================================
   1. FIREBASE CONFIGURATION
   ========================================================= */

const firebaseConfig = {
  apiKey: "AIzaSyBThepTkkJ2-Pc0DpnzGM9oLNLE8BmXhIY",
  authDomain: "ayna-c4ed8.firebaseapp.com",
  projectId: "ayna-c4ed8",
  storageBucket: "ayna-c4ed8.firebasestorage.app",
  messagingSenderId: "437974450921",
  appId: "1:437974450921:web:76439afb5448786beee678",
  measurementId: "G-CGQ382ZD11"
};

/* =========================================================
   2. INITIALIZE FIREBASE
   ========================================================= */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

/* =========================================================
   3. FIREBASE AUTHENTICATION
   ========================================================= */

export const auth = getAuth(app);

export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
);

/* =========================================================
   4. CLOUD FIRESTORE
   ========================================================= */

export const db = getFirestore(app);
export const firestore = db;

/* =========================================================
   5. AUTH STATE READY
   ========================================================= */

export const authStateReady = new Promise((resolve) => {
  let unsubscribe = null;

  unsubscribe = onAuthStateChanged(
    auth,
    (user) => {
      if (unsubscribe) unsubscribe();
      resolve(user);
    },
    (error) => {
      if (unsubscribe) unsubscribe();
      console.error("AYNA Auth State Error:", error);
      resolve(null);
    }
  );
});

/* =========================================================
   6. FIREBASE INITIALIZATION READY
   ========================================================= */

export const firebaseInitializationReady = Promise.all([
  authPersistenceReady,
  authStateReady
]).then(() => true);

/* =========================================================
   7. FIRESTORE COLLECTION REFERENCES
   ========================================================= */

export const usersCollection = collection(db, "users");
export const postsCollection = collection(db, "posts");
export const commentsCollection = collection(db, "comments");
export const likesCollection = collection(db, "likes");
export const notificationsCollection = collection(db, "notifications");
export const chatsCollection = collection(db, "chats");

/* =========================================================
   8. GLOBAL FIREBASE BRIDGE
   ========================================================= */

window.AYNA_FIREBASE = {
  app,
  auth,
  db,
  firestore,
  authPersistenceReady,
  firebaseInitializationReady,
  authStateReady
};

/* =========================================================
   9. FIREBASE STATUS
   ========================================================= */

console.log("AYNA BOOK Firebase initialized.");
console.log("Firebase Project:", firebaseConfig.projectId);
console.log("Database: Cloud Firestore");
console.log("Authentication: Firebase Auth");

/* =========================================================
   10. EXPORT FIRESTORE FUNCTIONS
   ========================================================= */

export {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  runTransaction
};
