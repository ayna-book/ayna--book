// ======================================================
// AYNA BOOK
// FIREBASE CORE CONFIGURATION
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
// 1. REAL FIREBASE PROJECT CONFIGURATION
// ======================================================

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


// ======================================================
// 2. INITIALIZE FIREBASE
// ======================================================

const app = initializeApp(firebaseConfig);


// ======================================================
// 3. AUTHENTICATION
// ======================================================

const auth = getAuth(app);

const authReady = setPersistence(
  auth,
  browserLocalPersistence
).catch(error => {
  console.error(
    "AYNA BOOK Authentication Persistence:",
    error
  );
  throw error;
});


// ======================================================
// 4. REALTIME DATABASE
// ======================================================

const database = getDatabase(app);


// ======================================================
// 5. CLOUD FIRESTORE
// ======================================================

const firestore = getFirestore(app);


// ======================================================
// 6. FIREBASE STORAGE
// ======================================================

const storage = getStorage(app);


// ======================================================
// 7. FIREBASE ANALYTICS
// ======================================================

const analyticsReady = isSupported()
  .then(supported => {
    if (supported) {
      return getAnalytics(app);
    }

    return null;
  })
  .catch(error => {
    console.warn(
      "Firebase Analytics unavailable:",
      error
    );

    return null;
  });


// ======================================================
// 8. FIREBASE CLOUD MESSAGING
// ======================================================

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

    messaging = getMessaging(app);

    return messaging;

  } catch (error) {
    console.warn(
      "Firebase Messaging unavailable:",
      error
    );

    return null;
  }
})();


// ======================================================
// 9. EXPORT FIREBASE SERVICES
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
  messagingReady
};


// ======================================================
// 10. EXPORT AUTHENTICATION FUNCTIONS
// ======================================================

export {
  getAuth,
  setPersistence,
  browserLocalPersistence
};


// ======================================================
// 11. EXPORT REALTIME DATABASE FUNCTIONS
// ======================================================

export {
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
  databaseTimestamp
};


// ======================================================
// 12. EXPORT FIRESTORE FUNCTIONS
// ======================================================

export {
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
};


// ======================================================
// 13. EXPORT STORAGE FUNCTIONS
// ======================================================

export {
  storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
};


// ======================================================
// 14. EXPORT NOTIFICATION FUNCTIONS
// ======================================================

export {
  getToken,
  onMessage
};


// ======================================================
// 15. AYNA BOOK PLATFORM CONFIGURATION
// ======================================================

export const AYNA_BOOK_CONFIG = {
  name: "AYNA BOOK",
  version: "2.0.0",
  projectId: "ayna-book",
  defaultLanguage: "bn",

  languages: [
    "bn",
    "en",
    "ar",
    "hi",
    "ur",
    "fr",
    "es",
    "de",
    "zh",
    "ja"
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

  technologyRoadmap: {
    multiAgentAI: "provider_required",
    multimodalAI: "provider_required",
    machineLearning: "backend_required",
    deepLearning: "backend_required",
    naturalLanguageProcessing: "provider_required",
    computerVision: "provider_required",
    speechRecognition: "provider_required",
    translationAI: "provider_required",
    moderationAI: "provider_required",
    recommendationAI: "backend_required",
    predictiveAI: "backend_required",
    explainableAI: "implementation_required",
    federatedLearning: "research_and_backend_required",
    physicalAI: "future_research",
    quantumComputing: "research_stage",
    quantumAI: "research_stage",
    postQuantumCryptography: "migration_ready",
    spatialComputing: "future_integration",
    augmentedReality: "future_integration",
    virtualReality: "future_integration",
    neuromorphicComputing: "research_stage",
    photonicComputing: "research_stage",
    brainComputerInterface: "future_research",
    6G: "future_network_roadmap",
    7G: "long_term_research"
  }
};

console.info(
  "AYNA BOOK Firebase configuration initialized."
);
