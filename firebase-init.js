
/* ============================================================
   AYNA BOOK ★
   FILE: firebase-init.js
   FIREBASE INITIALIZATION & AUTH STATE MANAGER

   Firebase SDK: 10.12.2

   কাজ:
   1. Firebase initialization যাচাই
   2. Authentication state পর্যবেক্ষণ
   3. Realtime Database connection পর্যবেক্ষণ
   4. Global Firebase bridge তৈরি
   5. অন্যান্য JavaScript ফাইলের জন্য Ready Promise
   ============================================================ */

import {
  app,
  auth,
  db,
  authPersistenceReady,
  firebaseInitializationReady,
  firebaseServices
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

/* ------------------------------------------------------------
   1. GLOBAL STATUS
------------------------------------------------------------ */

const AYNA_STATUS = {
  initialized: false,
  authReady: false,
  databaseConnected: false,
  currentUser: null,
  error: null
};

/* ------------------------------------------------------------
   2. AUTH READY
------------------------------------------------------------ */

let authUnsubscribe = null;

export const authReady = Promise.resolve(
  authPersistenceReady
).then(() => {
  return new Promise((resolve, reject) => {
    let firstStateReceived = false;

    authUnsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        AYNA_STATUS.authReady = true;
        AYNA_STATUS.currentUser = user || null;

        window.AYNA_CURRENT_USER = user || null;

        if (!firstStateReceived) {
          firstStateReceived = true;
          resolve(user || null);
        }

        window.dispatchEvent(
          new CustomEvent("ayna-auth-changed", {
            detail: { user: user || null }
          })
        );
      },
      (error) => {
        AYNA_STATUS.error = error.message;

        if (!firstStateReceived) {
          firstStateReceived = true;
          reject(error);
        }
      }
    );
  });
});

/* ------------------------------------------------------------
   3. REALTIME DATABASE CONNECTION
------------------------------------------------------------ */

export const databaseConnectionReady = new Promise(
  (resolve) => {
    const connectionRef = ref(db, ".info/connected");

    let firstConnectionState = false;

    onValue(
      connectionRef,
      (snapshot) => {
        const connected = snapshot.val() === true;

        AYNA_STATUS.databaseConnected = connected;

        window.AYNA_DATABASE_CONNECTED = connected;

        if (!firstConnectionState) {
          firstConnectionState = true;
          resolve(connected);
        }

        window.dispatchEvent(
          new CustomEvent("ayna-database-connection", {
            detail: { connected }
          })
        );
      },
      (error) => {
        AYNA_STATUS.error = error.message;
        AYNA_STATUS.databaseConnected = false;

        if (!firstConnectionState) {
          firstConnectionState = true;
          resolve(false);
        }
      }
    );
  }
);

/* ------------------------------------------------------------
   4. FIREBASE INITIALIZATION READY
------------------------------------------------------------ */

export const AYNAFirebaseReady = Promise.all([
  authReady,
  firebaseInitializationReady
]).then(([user]) => {
  AYNA_STATUS.initialized = true;

  return {
    ready: true,
    app,
    auth,
    db,
    user,
    services: firebaseServices
  };
}).catch((error) => {
  AYNA_STATUS.error = error.message;

  console.error(
    "AYNA BOOK Firebase initialization error:",
    error
  );

  throw error;
});

/* ------------------------------------------------------------
   5. GLOBAL FIREBASE BRIDGE
------------------------------------------------------------ */

window.AYNA_FIREBASE_INIT = {
  app,
  auth,
  db,

  ready: AYNAFirebaseReady,
  authReady,
  databaseConnectionReady,

  getStatus() {
    return {
      ...AYNA_STATUS
    };
  },

  getCurrentUser() {
    return auth.currentUser;
  },

  isLoggedIn() {
    return !!auth.currentUser;
  }
};

/* ------------------------------------------------------------
   6. AUTH STATUS HELPER
------------------------------------------------------------ */

export function getCurrentUser() {
  return auth.currentUser;
}

export function isUserLoggedIn() {
  return !!auth.currentUser;
}

/* ------------------------------------------------------------
   7. INITIALIZATION LOG
------------------------------------------------------------ */

AYNAFirebaseReady.then(() => {
  console.log("AYNA BOOK Firebase initialization ready.");

}).catch((error) => {
  console.error("AYNA BOOK Firebase failed:", error);
});

console.log("AYNA BOOK Firebase Init Manager loaded.");
