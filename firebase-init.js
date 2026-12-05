/* =====================================================
   AYNA BOOK
   CENTRAL FIREBASE INIT & AI BRIDGE
   File: firebase-init.js
   Firebase SDK: 10.12.2
   ===================================================== */

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import { getAnalytics, isSupported } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";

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

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const database = getDatabase(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

let analytics = null;
isSupported()
  .then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  })
  .catch(() => {});

export { analytics };

// Resolves once Firebase Auth finishes initial session check
export const authReady = new Promise((resolve) => {
  const unsubscribe = onAuthStateChanged(
    auth,
    (user) => {
      unsubscribe();
      resolve(user || null);
    },
    (error) => {
      console.warn("AYNA BOOK authReady warning:", error);
      unsubscribe();
      resolve(auth.currentUser || null);
    }
  );
});

// Register Firebase & AI readiness on global bridge
window.AYNA_FIREBASE_BRIDGE = window.AYNA_FIREBASE_BRIDGE || {
  version: "2026.3",
  ready: false,
  modules: {},
  registerModule(name, mod) {
    this.modules[name] = mod;
  }
};

window.AYNA_FIREBASE_BRIDGE.ready = true;
window.AYNA_FIREBASE_BRIDGE.registerModule("firebase-init", {
  app,
  auth,
  database,
  db,
  storage,
  authReady
});

// Attach helper for AI modules to check live auth & database state
window.AYNA_AI = window.AYNA_AI || {};
if (typeof window.AYNA_AI.getFirebaseStatus !== "function") {
  window.AYNA_AI.getFirebaseStatus = function () {
    const u = auth.currentUser;
    return {
      projectId: firebaseConfig.projectId,
      authenticated: Boolean(u),
      email: u?.email || null,
      emailVerified: Boolean(u?.emailVerified)
    };
  };
}