
// ============================================================
// AYNA BOOK
// CENTRAL FIREBASE INITIALIZATION
// Uses the existing firebase.js configuration
// Firebase SDK: 10.12.2
// ============================================================

import {
  app,
  auth,
  firestore,
  database,
  storage
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Wait until Firebase Auth has initialized
const authReady = new Promise((resolve) => {
  const unsubscribe = onAuthStateChanged(auth, () => {
    unsubscribe();
    resolve();
  });
});

// Export shared Firebase services
export {
  app,
  auth,
  firestore,
  database,
  storage,
  authReady
};

console.log("AYNA BOOK Firebase initialized:", app.name);
