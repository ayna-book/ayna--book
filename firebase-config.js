// ======================================================
// AYNA BOOK — FIREBASE CORE CONFIGURATION
// Project: ayna-book | Firebase SDK: 12.6.0
// ======================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-analytics.js";
import { getAuth, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  getDatabase, ref, set, get, update, push, remove, onValue,
  query, orderByChild, limitToLast, runTransaction, onDisconnect,
  serverTimestamp as databaseTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";
import {
  getFirestore, collection, doc, addDoc, getDoc, getDocs,
  updateDoc, deleteDoc, onSnapshot, where, orderBy, limit, startAfter, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import {
  getStorage, ref as storageRef, uploadBytes, uploadBytesResumable,
  getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js";
import { getMessaging, getToken, onMessage } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging.js";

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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);
const firestore = getFirestore(app);
const storage = getStorage(app);

const authReady = setPersistence(auth, browserLocalPersistence)
  .then(() => true)
  .catch(error => {
    console.warn("AYNA BOOK Authentication Persistence fallback:", error);
    return false;
  });

const analyticsReady = isSupported()
  .then(supported => (supported ? getAnalytics(app) : null))
  .catch(error => {
    console.warn("Firebase Analytics unavailable:", error);
    return null;
  });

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
    if (!registrations.length) return null;
    messaging = getMessaging(app);
    return messaging;
  } catch (error) {
    console.warn("Firebase Messaging unavailable:", error);
    return null;
  }
})();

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

export const AYNA_BOOK_CONFIG = Object.freeze({
  name: "AYNA BOOK",
  version: "3.2.0",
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
    network6G: "future_network_roadmap",
    network7G: "long_term_research"
  }
});

console.info("AYNA BOOK Firebase configuration initialized.");