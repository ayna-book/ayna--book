// firebase-config.js — AYNA BOOK Central Firebase Configuration
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSy...", // <-- এখানে আপনার আসল Firebase Web API Key বসান
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.appspot.com",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:..." // <-- এখানে আপনার আসল Firebase Web App ID বসান
};

// গ্লোবাল মডিউলগুলোর সাথে সামঞ্জস্য রাখার জন্য window-এ যুক্ত করা
window.AYNA_FIREBASE_CONFIG = firebaseConfig;
window.firebaseConfig = firebaseConfig;

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
export const firestore = getFirestore(app);
export const storage = getStorage(app);

window.AYNA_FIREBASE = { app, auth, db, firestore, storage };