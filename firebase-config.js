
/* =========================================================
   AYNA BOOK — SMART FIREBASE CORE
   File: firebase-config.js
   Firebase SDK: 12.6.0
   Project: ayna-book
   ========================================================= */

import {
  initializeApp,
  getApps,
  getApp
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


/* 1. FIREBASE PROJECT CONFIGURATION */

export const firebaseConfig = Object.freeze({
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
});


/* 2. INITIALIZE FIREBASE */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);


/* 3. FIREBASE SERVICES */

export const auth = getAuth(app);

export const database = getDatabase(app);

export const firestore = getFirestore(app);

export const storage = getStorage(app);


/* 4. AUTHENTICATION PERSISTENCE */

export const authReady = setPersistence(
  auth,
  browserLocalPersistence
).then(() => {
  console.info("AYNA BOOK: Authentication persistence ready.");
  return true;
}).catch(error => {
  console.error(
    "AYNA BOOK: Authentication persistence error:",
    error
  );
  throw error;
});


/* 5. ANALYTICS */

export const analyticsReady = isSupported()
  .then(supported => {
    if (!supported) return null;

    return getAnalytics(app);
  })
  .catch(error => {
    console.warn(
      "AYNA BOOK: Analytics unavailable:",
      error
    );

    return null;
  });


/* 6. FIREBASE CLOUD MESSAGING */

export let messaging = null;

export const messagingReady = (async () => {
  try {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("Notification" in window)
    ) {
      return null;
    }

    const registrations =
      await navigator.serviceWorker.getRegistrations();

    if (!registrations.length) {
      return null;
    }

    messaging = getMessaging(app);

    return messaging;

  } catch (error) {
    console.warn(
      "AYNA BOOK: Messaging unavailable:",
      error
    );

    return null;
  }
})();


/* 7. APPLICATION INFORMATION */

export const AYNA_BOOK_CONFIG = Object.freeze({
  name: "AYNA BOOK",
  version: "3.3.0",
  projectId: "ayna-book",
  defaultLanguage: "bn",

  languages: [
    "bn", "en", "ar", "hi", "ur",
    "fr", "es", "de", "zh", "ja"
  ],

  platforms: [
    "Android",
    "iOS",
    "Web",
    "Tablet",
    "Desktop",
    "PWA"
  ],

  services: {
    authentication: true,
    realtimeDatabase: true,
    firestore: true,
    mediaStorage: true,
    analytics: true,
    pushNotifications: true
  },

  roadmap: {
    multiAgentAI: "provider_required",
    multimodalAI: "provider_required",
    machineLearning: "backend_required",
    deepLearning: "backend_required",
    computerVision: "provider_required",
    speechRecognition: "provider_required",
    translationAI: "provider_required",
    moderationAI: "provider_required",
    recommendationAI: "backend_required",
    explainableAI: "implementation_required",
    federatedLearning: "research_required",
    quantumComputing: "research_stage",
    quantumAI: "research_stage",
    postQuantumCryptography: "future_migration",
    augmentedReality: "future_integration",
    virtualReality: "future_integration",
    network6G: "future_roadmap",
    network7G: "long_term_research"
  }
});


/* 8. READY MESSAGE */

console.info(
  "AYNA BOOK Firebase Core initialized.",
  {
    project: firebaseConfig.projectId,
    sdk: "12.6.0"
  }
);


/* 9. EXPORT FIREBASE FUNCTIONS */

export {
  getAuth,
  setPersistence,
  browserLocalPersistence,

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

  storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,

  getToken,
  onMessage
};
