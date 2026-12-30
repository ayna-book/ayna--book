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
  .catch(err => {
    console.warn("AYNA Auth persistence fallback:", err);
    return false;
  });

const analyticsReady = isSupported()
  .then(ok => (ok ? getAnalytics(app) : null))
  .catch(() => null);

let messaging = null;
const messagingReady = (async () => {
  try {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("Notification" in window)) {
      return null;
    }
    const regs = await navigator.serviceWorker.getRegistrations();
    if (!regs.length) return null;
    messaging = getMessaging(app);
    return messaging;
  } catch {
    return null;
  }
})();

export {
  app, auth, authReady, database, firestore, storage,
  analyticsReady, messaging, messagingReady,
  ref, set, get, update, push, remove, onValue, query, orderByChild, limitToLast, runTransaction, onDisconnect, databaseTimestamp,
  collection, doc, addDoc, getDoc, getDocs, updateDoc, deleteDoc, onSnapshot, where, orderBy, limit, startAfter, serverTimestamp,
  storageRef, uploadBytes, uploadBytesResumable, getDownloadURL, deleteObject,
  getToken, onMessage
};