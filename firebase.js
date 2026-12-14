
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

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

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-analytics.js";

// ===================================
// AYNA BOOK FIREBASE CONFIGURATION
// ===================================

const firebaseConfig = {
  apiKey: "আপনার-Firebase-API-KEY",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// ===================================
// INITIALIZE FIREBASE
// ===================================

const app = initializeApp(firebaseConfig);

// ===================================
// AUTHENTICATION
// ===================================

const auth = getAuth(app);

// Keep login active between browser sessions
const authReady = setPersistence(
  auth,
  browserLocalPersistence
);

// ===================================
// REALTIME DATABASE
// ===================================

const database = getDatabase(app);

// ===================================
// FIREBASE STORAGE
// ===================================

const storage = getStorage(app);

// ===================================
// GOOGLE ANALYTICS
// ===================================

let analytics = null;

const analyticsReady = isSupported()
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

// ===================================
// EXPORT ALL SERVICES
// ===================================

export {
  app,
  auth,
  authReady,
  database,
  storage,
  analytics,
  analyticsReady,
  firebaseConfig
};
