
import {
  initializeApp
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
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";

// AYNA BOOK Firebase Configuration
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
const auth = getAuth(app);
const database = getDatabase(app);
const storage = getStorage(app);

// Initialize Analytics
let analytics = null;

isSupported()
  .then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  })
  .catch((error) => {
    console.warn("Analytics Error:", error);
  });

// Export Services
export {
  app,
  auth,
  database,
  storage,
  analytics
};

console.log("AYNA BOOK Firebase Initialized");
