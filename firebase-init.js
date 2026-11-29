// AYNA BOOK ★
// FIREBASE INITIALIZATION
// Firebase SDK 13.4.0

import {
  app,
  auth,
  database,
  storage,
  firebaseConfig
} from "./app.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const authReady = new Promise((resolve, reject) => {
  const unsubscribe = onAuthStateChanged(
    auth,
    user => {
      unsubscribe();
      resolve(user);
    },
    error => {
      unsubscribe();
      reject(error);
    }
  );
});

export {
  app,
  auth,
  database,
  storage,
  firebaseConfig,
  authReady
};