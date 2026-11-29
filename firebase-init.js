
// =========================================================
// AYNA BOOK ★
// Firebase Compatibility File
// Firebase SDK 13.4.0
// DO NOT initialize Firebase again.
// =========================================================

import {
  auth
} from "./app.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// =========================================================
// EXPORT EXISTING FIREBASE CONNECTION
// =========================================================

export {
  app,
  auth,
  database,
  firebaseConfig
} from "./app.js";

// =========================================================
// AUTH READY
// Wait until Firebase checks the login session.
// =========================================================

export const authReady = new Promise((resolve, reject) => {

  let unsubscribe;

  unsubscribe = onAuthStateChanged(
    auth,

    (user) => {

      if (unsubscribe) {
        unsubscribe();
      }

      resolve(user);

    },

    (error) => {

      if (unsubscribe) {
        unsubscribe();
      }

      reject(error);

    }
  );

});
