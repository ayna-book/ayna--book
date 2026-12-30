// ======================================================
// AYNA BOOK
// FIREBASE CORE CONFIGURATION (HARDENED)
// Project: ayna-book
// Firebase SDK: 12.6.0
// ======================================================

import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-analytics.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  runTransaction,
  onDisconnect,
  serverTimestamp as databaseTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import {
  getFirestore,
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js";

import {
  getMessaging,
  getToken,
  onMessage
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging.js";

// ======================================================
// 1. FIREBASE PROJECT CONFIGURATION
// ======================================================

export const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// ======================================================
// 2. INITIALIZE CORE SERVICES
// ======================================================

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);
const firestore = getFirestore(app);
const storage = getStorage(app);

// Persistence ব্যর্থ হলেও যেন পুরো অ্যাপ আটকে না যায়
const authReady = setPersistence(auth, browserLocalPersistence)
  .then(() => true)
  .catch(error => {
    console.warn("AYNA BOOK Auth Persistence fallback:", error);
    return false;
  });

// Analytics (browser/environment safe)
const analyticsReady = isSupported()
  .then(supported => (supported ? getAnalytics(app) : null))
  .catch(error => {
    console.warn("Firebase Analytics unavailable:", error);
    return null;
  });

// Cloud Messaging (only when SW is already registered)
let messaging = null;

const messagingReady = (async () => {
  try {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("Notification" in window)
    ) {
      return null;
    }

    const registrations = await navigator.serviceWorker.getRegistrations();
    if (!registrations.length) {
      return null;
    }

    messaging = getMessaging(app);
    return messaging;
  } catch (error) {
    console.warn("Firebase Messaging unavailable:", error);
    return null;
  }
})();

// ======================================================
// 3. EXPORTS
// ======================================================

export {
  app,
  auth,
  authReady,
  database,
  firestore,
  storage,
  analyticsReady,
  messaging,
  messagingReady,

  // Realtime Database
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  runTransaction,
  onDisconnect,
  databaseTimestamp,

  // Firestore
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  onSnapshot,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,

  // Storage
  storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,

  // Messaging
  getToken,
  onMessage
};

export const AYNA_BOOK_CONFIG = Object.freeze({
  name: "AYNA BOOK",
  version: "2.1.0",
  projectId: "ayna-book",
  defaultLanguage: "bn",
  languages: ["bn", "en", "ar", "hi", "ur", "fr", "es", "de", "zh", "ja"],
  platforms: ["Android", "iOS", "Web", "Tablet", "Desktop", "PWA"],
  services: {
    authentication: true,
    realtimeDatabase: true,
    firestore: true,
    mediaStorage: true,
    analytics: true,
    pushNotifications: true
  }
});

console.info("AYNA BOOK Firebase configuration initialized.");