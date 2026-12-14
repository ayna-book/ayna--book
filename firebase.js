
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-analytics.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

// AYNA BOOK Firebase Configuration
const firebaseConfig = {
  apiKey: "YOUR_EXISTING_FIREBASE_API_KEY",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// Initialize Firebase once
export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// Firebase Services
export const auth = getAuth(app);
export const database = getDatabase(app);
export const storage = getStorage(app);

// Authentication persistence
export const authPersistenceReady = setPersistence(
  auth,
  browserLocalPersistence
);

// Analytics (browser-supported environments only)
export let analytics = null;

export const analyticsReady = isSupported()
  .then(supported => {
    if (supported) {
      analytics = getAnalytics(app);
    }
    return analytics;
  })
  .catch(error => {
    console.warn("AYNA Analytics unavailable:", error);
    return null;
  });
