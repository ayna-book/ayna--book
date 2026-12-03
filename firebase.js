// firebase.js
// AYNA BOOK — Central Firebase Configuration

import { initializeApp, getApp, getApps } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import { getAuth } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import { getDatabase } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import { getStorage } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import { getFirestore } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getDatabase(app, firebaseConfig.databaseURL);
export const database = db;
export const storage = getStorage(app);
export const firestore = getFirestore(app);

export default app;