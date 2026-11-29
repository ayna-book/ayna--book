
// =========================================================
// AYNA BOOK ★
// FIREBASE INITIALIZATION COMPATIBILITY
// Firebase SDK 13.4.0
// =========================================================

import {
  app,
  auth,
  database,
  firebaseConfig
} from "./app.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// =========================================================
// AUTH READY
// =========================================================

const authReady = new Promise((resolve, reject) => {

  let unsubscribe = null;

  unsubscribe = onAuthStateChanged(
    auth,

    user => {

      if (unsubscribe) {
        unsubscribe();
      }

      resolve(user);

    },

    error => {

      if (unsubscribe) {
        unsubscribe();
      }

      reject(error);

    }
  );

});

// =========================================================
// EXPORT
// =========================================================

export {
  app,
  auth,
  database,
  firebaseConfig,
  authReady
};
