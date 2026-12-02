
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";

// =====================================
// AYNA BOOK - Firebase Configuration
// =====================================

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

// =====================================
// Initialize Firebase App
// =====================================

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

// =====================================
// Firebase Services
// =====================================

const auth = getAuth(app);

const db = getDatabase(app);

const storage = getStorage(app);

const firestore = getFirestore(app);

// =====================================
// Firebase Analytics
// =====================================

let analytics = null;

const analyticsReady = (async () => {
  try {
    if (typeof window !== "undefined") {
      const supported = await isSupported();

      if (supported) {
        analytics = getAnalytics(app);
      }
    }
  } catch (error) {
    console.warn(
      "AYNA BOOK Analytics unavailable:",
      error
    );
  }

  return analytics;
})();

// =====================================
// Export Firebase Services
// =====================================

export {
  app,
  auth,
  db,
  storage,
  firestore,
  analytics,
  analyticsReady,
  firebaseConfig
};
