
/* ============================================================
   AYNA BOOK ★
   FIREBASE INITIALIZATION & AUTH STATE MANAGER
   File: firebase-init.js
   Firebase SDK: 10.12.2

   কাজ:
   1. Firebase initialization যাচাই
   2. Authentication state পর্যবেক্ষণ
   3. RTDB connection status পর্যবেক্ষণ
   4. Global Firebase bridge তৈরি
   5. অন্যান্য JavaScript ফাইলের জন্য Auth Ready Promise
   ============================================================ */

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  app,
  auth,
  database,
  firestore,
  storage,
  firebaseConfig,
  firebaseReady,
  authPersistenceReady,
  firebaseInitializationReady,
  getFirebaseStatus
} from "./firebase.js";


// ============================================================
// 1. INITIALIZATION STATUS
// ============================================================

const AYNA_FIREBASE_STATUS = {
  initialized: false,
  authenticationReady: false,
  authenticated: false,
  databaseConnected: false,
  databaseStatusKnown: false,
  firestoreInitialized: false,
  storageInitialized: false,
  error: null,
  lastUpdated: null
};


// ============================================================
// 2. AUTHENTICATION STATE
// ============================================================

let currentUser = null;
let authFirstCheckCompleted = false;
let authUnsubscribe = null;

let resolveAuthReady;

const authReady = new Promise((resolve) => {
  resolveAuthReady = resolve;
});


// ============================================================
// 3. STATUS UPDATE
// ============================================================

function updateFirebaseStatus(changes = {}) {
  Object.assign(AYNA_FIREBASE_STATUS, changes);

  AYNA_FIREBASE_STATUS.lastUpdated = new Date().toISOString();

  return getFirebaseStatusSnapshot();
}


function getFirebaseStatusSnapshot() {
  return {
    ...AYNA_FIREBASE_STATUS,
    user: currentUser
      ? {
          uid: currentUser.uid,
          email: currentUser.email || null,
          displayName: currentUser.displayName || null,
          emailVerified: Boolean(currentUser.emailVerified),
          isAnonymous: Boolean(currentUser.isAnonymous)
        }
      : null
  };
}


// ============================================================
// 4. AUTH STATE EVENT
// ============================================================

function dispatchAuthState(user) {
  const eventDetail = {
    user,
    isAuthenticated: Boolean(user),
    emailVerified: Boolean(user && user.emailVerified),
    status: getFirebaseStatusSnapshot()
  };

  window.dispatchEvent(
    new CustomEvent("ayna:authstate", {
      detail: eventDetail
    })
  );

  // Backward-compatible event name
  window.dispatchEvent(
    new CustomEvent("ayna-firebase-auth-state", {
      detail: eventDetail
    })
  );
}


// ============================================================
// 5. AUTHENTICATION LISTENER
// ============================================================

async function initializeAuthentication() {
  try {
    await authPersistenceReady;

    authUnsubscribe = onAuthStateChanged(
      auth,

      (user) => {
        currentUser = user || null;

        updateFirebaseStatus({
          authenticationReady: true,
          authenticated: Boolean(user),
          error: null
        });

        dispatchAuthState(currentUser);

        if (!authFirstCheckCompleted) {
          authFirstCheckCompleted = true;
          resolveAuthReady(currentUser);
        }

        console.info(
          "AYNA BOOK: Authentication state updated.",
          user ? "Signed in" : "Guest"
        );
      },

      (error) => {
        console.error(
          "AYNA BOOK: Authentication listener error:",
          error
        );

        updateFirebaseStatus({
          authenticationReady: false,
          error: error.message || "Authentication listener failed."
        });

        if (!authFirstCheckCompleted) {
          authFirstCheckCompleted = true;
          resolveAuthReady(null);
        }

        window.dispatchEvent(
          new CustomEvent("ayna:firebase-error", {
            detail: {
              service: "authentication",
              message: error.message || "Authentication error"
            }
          })
        );
      }
    );

  } catch (error) {
    console.error(
      "AYNA BOOK: Authentication initialization failed:",
      error
    );

    updateFirebaseStatus({
      authenticationReady: false,
      error: error.message || "Authentication initialization failed."
    });

    if (!authFirstCheckCompleted) {
      authFirstCheckCompleted = true;
      resolveAuthReady(null);
    }
  }
}


// ============================================================
// 6. REALTIME DATABASE CONNECTION STATUS
// ============================================================

function initializeDatabaseConnectionMonitor() {
  try {
    const connectedRef = ref(database, ".info/connected");

    onValue(
      connectedRef,

      (snapshot) => {
        const connected = snapshot.val() === true;

        updateFirebaseStatus({
          databaseConnected: connected,
          databaseStatusKnown: true
        });

        window.dispatchEvent(
          new CustomEvent("ayna:database-status", {
            detail: {
              connected,
              status: getFirebaseStatusSnapshot()
            }
          })
        );

        console.info(
          "AYNA BOOK: Realtime Database:",
          connected ? "Connected" : "Disconnected"
        );
      },

      (error) => {
        console.error(
          "AYNA BOOK: Database connection monitor error:",
          error
        );

        updateFirebaseStatus({
          databaseConnected: false,
          databaseStatusKnown: true,
          error: error.message || "Database connection check failed."
        });
      }
    );

  } catch (error) {
    console.error(
      "AYNA BOOK: Database monitor initialization failed:",
      error
    );

    updateFirebaseStatus({
      databaseConnected: false,
      databaseStatusKnown: false,
      error: error.message || "Database monitor unavailable."
    });
  }
}


// ============================================================
// 7. WAIT FOR AUTHENTICATION
// ============================================================

async function waitForAuth() {
  return await authReady;
}


// ============================================================
// 8. GET CURRENT USER
// ============================================================

function getCurrentUser() {
  return currentUser || auth.currentUser || null;
}


// ============================================================
// 9. AUTHENTICATION CHECK
// ============================================================

function isAuthenticated() {
  return Boolean(getCurrentUser());
}


// ============================================================
// 10. EMAIL VERIFICATION CHECK
// ============================================================

function isEmailVerified() {
  const user = getCurrentUser();

  return Boolean(user && user.emailVerified);
}


// ============================================================
// 11. FIREBASE STATUS
// ============================================================

function getStatus() {
  return getFirebaseStatusSnapshot();
}


// ============================================================
// 12. GLOBAL FIREBASE BRIDGE
// ============================================================

const AYNA_FIREBASE_BRIDGE = Object.freeze({

  getStatus,

  getCurrentUser,

  isAuthenticated,

  isEmailVerified,

  waitForAuth,

  getAuthReady: () => authReady,

  getFirebaseApp: () => app,

  getDatabase: () => database,

  getFirestore: () => firestore,

  getStorage: () => storage

});


// ============================================================
// 13. GLOBAL EXPORTS
// ============================================================

window.AYNA_FIREBASE_BRIDGE = AYNA_FIREBASE_BRIDGE;

window.AYNA_FIREBASE_READY = firebaseInitializationReady;

window.AYNA_AUTH_READY = authReady;


// ============================================================
// 14. MAIN INITIALIZATION
// ============================================================

async function initializeAynaBookFirebase() {
  try {
    await firebaseInitializationReady;

    updateFirebaseStatus({
      initialized: true,
      firestoreInitialized: Boolean(firestore),
      storageInitialized: Boolean(storage),
      error: null
    });

    console.info(
      "AYNA BOOK: Firebase application initialized."
    );

    initializeDatabaseConnectionMonitor();

    await initializeAuthentication();

    window.dispatchEvent(
      new CustomEvent("ayna:firebase-ready", {
        detail: {
          status: getFirebaseStatusSnapshot()
        }
      })
    );

    return getFirebaseStatusSnapshot();

  } catch (error) {
    console.error(
      "AYNA BOOK: Firebase initialization failed:",
      error
    );

    updateFirebaseStatus({
      initialized: false,
      error: error.message || "Firebase initialization failed."
    });

    window.dispatchEvent(
      new CustomEvent("ayna:firebase-error", {
        detail: {
          service: "firebase",
          message: error.message || "Firebase initialization failed."
        }
      })
    );

    if (!authFirstCheckCompleted) {
      authFirstCheckCompleted = true;
      resolveAuthReady(null);
    }

    return getFirebaseStatusSnapshot();
  }
}


// ============================================================
// 15. START APPLICATION
// ============================================================

const firebaseInitPromise = initializeAynaBookFirebase();

window.AYNA_FIREBASE_INIT_PROMISE = firebaseInitPromise;


// ============================================================
// 16. CLEANUP FUNCTION
// ============================================================

window.AYNA_FIREBASE_CLEANUP = function () {
  if (typeof authUnsubscribe === "function") {
    authUnsubscribe();
    authUnsubscribe = null;
  }

  console.info(
    "AYNA BOOK: Authentication listener stopped."
  );
};


// ============================================================
// 17. PUBLIC MODULE EXPORTS
// ============================================================

export {
  AYNA_FIREBASE_BRIDGE,
  AYNA_FIREBASE_STATUS,
  authReady,
  waitForAuth,
  getCurrentUser,
  isAuthenticated,
  isEmailVerified,
  getStatus,
  firebaseInitPromise
};

console.info(
  "🌐 AYNA BOOK ★ Firebase initialization module loaded."
);
