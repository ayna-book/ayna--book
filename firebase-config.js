
/* =====================================================
   AYNA BOOK — FIREBASE CONFIG
   Firebase SDK: 12.6.0
   ===================================================== */

import {
  initializeApp,
  getApps
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAnalytics,
  isSupported as isAnalyticsSupported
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
  onMessage,
  isSupported as isMessagingSupported
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging.js";


export const firebaseConfig = {
  apiKey: "আপনার_বর্তমান_API_KEY",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

export const AYNA_BOOK_CONFIG = {
  name: "AYNA BOOK",
  version: "4.2.0",
  firebaseSDK: "12.6.0"
};

const app = getApps().length
  ? getApps()[0]
  : initializeApp(firebaseConfig);

export { app };

export const auth = getAuth(app);
export const database = getDatabase(app);
export const firestore = getFirestore(app);
export const storage = getStorage(app);

export const authReady = setPersistence(
  auth,
  browserLocalPersistence
);

export const analyticsReady = (async () => {
  try {
    if (await isAnalyticsSupported()) {
      return getAnalytics(app);
    }
  } catch (error) {
    console.warn("Analytics unavailable:", error);
  }
  return null;
})();

export const messagingReady = (async () => {
  try {
    if (await isMessagingSupported()) {
      return getMessaging(app);
    }
  } catch (error) {
    console.warn("Messaging unavailable:", error);
  }
  return null;
})();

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
