
// ============================================================
// AYNA BOOK
// CENTRAL FIREBASE INITIALIZATION
// Firebase SDK: 10.12.2
// ============================================================

// Import shared Firebase services
import {
  app,
  auth,
  firestore,
  database,
  storage
} from "./firebase.js";

// Import Authentication state listener
import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ============================================================
// Wait for Firebase Authentication Initialization
// ============================================================

const authReady = new Promise((resolve, reject) => {
  let unsubscribe = null;

  try {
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

        console.error(
          "AYNA BOOK Authentication Error:",
          error
        );

        reject(error);
      }
    );
  } catch (error) {
    reject(error);
  }
});

// ============================================================
// Export Shared Firebase Services
// ============================================================

export {
  app,
  auth,
  firestore,
  database,
  storage,
  authReady
};

// ============================================================
// Initialization Status
// ============================================================

console.log(
  "AYNA BOOK Firebase initialization completed:",
  app.name
);
