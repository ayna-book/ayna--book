
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-analytics.js";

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
export const app = initializeApp(firebaseConfig);

// Authentication
export const auth = getAuth(app);

// Local login persistence
export const authReady = setPersistence(
  auth,
  browserLocalPersistence
);

// Realtime Database
export const db = getDatabase(app);

// Analytics (only when supported)
export const analyticsReady = isSupported()
  .then(supported => supported ? getAnalytics(app) : null)
  .catch(() => null);

// Project information
export const AYNA_CONFIG = Object.freeze({
  name: "AYNA BOOK",
  projectId: "ayna-book",
  version: "2.0.0",
  environment: "production"
});
