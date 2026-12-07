
/* ============================================================
   AYNA BOOK ★
   FIREBASE INITIALIZATION & AUTH STATE MANAGER
   File: firebase-init.js
   Firebase SDK: 10.12.2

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
// 1. FIREBASE STATUS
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

let currentUser = null;
let authFirstCheckCompleted = false;
let authUnsubscribe = null;
let databaseUnsubscribe = null;

let resolveAuthReady;

const authReady = new Promise((resolve) => {
  resolveAuthReady = resolve;
});


// ============================================================
// 2. STATUS FUNCTIONS
// ============================================================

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

function updateFirebaseStatus(changes = {}) {
  Object.assign(AYNA_FIREBASE_STATUS, changes);
  AYNA_FIREBASE_STATUS.lastUpdated = new Date().toISOString();

  return getFirebaseStatusSnapshot();
}

function getStatus() {
  return getFirebaseStatusSnapshot();
}


// ============================================================
// 3. AUTH STATE EVENTS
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

  window.dispatchEvent(
    new CustomEvent("ayna-firebase-auth-state", {
      detail: eventDetail
    })
  );
}


// ============================================================
// 4. AUTH INITIALIZATION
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
          "AYNA BOOK: Auth state updated.",
          user ? "Signed in" : "Guest"
        );
      },

      (error) => {
        console.error("AYNA BOOK Auth Error:", error);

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
    console.error("AYNA BOOK Auth Initialization Error:", error);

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
// 5. DATABASE CONNECTION MONITOR
// ============================================================

function initializeDatabaseConnectionMonitor() {
  try {
    const connectedRef = ref(database, ".info/connected");

    databaseUnsubscribe = onValue(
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
          "AYNA BOOK RTDB:",
          connected ? "Connected" : "Disconnected"
        );
      },

      (error) => {
        console.error("AYNA BOOK Database Error:", error);

        updateFirebaseStatus({
          databaseConnected: false,
          databaseStatusKnown: true,
          error: error.message || "Database connection check failed."
        });
      }
    );

  } catch (error) {
    console.error("AYNA BOOK Database Monitor Error:", error);

    updateFirebaseStatus({
      databaseConnected: false,
      databaseStatusKnown: false,
      error: error.message || "Database monitor unavailable."
    });
  }
}


// ============================================================
// 6. AUTH HELPER FUNCTIONS
// ============================================================

async function waitForAuth() {
  return await authReady;
}

function getCurrentUser() {
  return currentUser || auth.currentUser || null;
}

function isAuthenticated() {
  return Boolean(getCurrentUser());
}

function isEmailVerified() {
  const user = getCurrentUser();
  return Boolean(user && user.emailVerified);
}


// ============================================================
// 7. GLOBAL FIREBASE BRIDGE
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

window.AYNA_FIREBASE_BRIDGE = AYNA_FIREBASE_BRIDGE;
window.AYNA_FIREBASE_READY = firebaseInitializationReady;
window.AYNA_AUTH_READY = authReady;


// ============================================================
// 8. MAIN INITIALIZATION
// ============================================================

async function initializeAynaBookFirebase() {
  try {
    await firebaseInitializationReady;
    await firebaseReady;

    updateFirebaseStatus({
      initialized: true,
      firestoreInitialized: Boolean(firestore),
      storageInitialized: Boolean(storage),
      error: null
    });

    console.info("AYNA BOOK: Firebase initialized.");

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
    console.error("AYNA BOOK Firebase Initialization Error:", error);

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
// 9. START FIREBASE
// ============================================================

const firebaseInitPromise = initializeAynaBookFirebase();

window.AYNA_FIREBASE_INIT_PROMISE = firebaseInitPromise;


// ============================================================
// 10. CLEANUP
// ============================================================

window.AYNA_FIREBASE_CLEANUP = function () {
  if (typeof authUnsubscribe === "function") {
    authUnsubscribe();
    authUnsubscribe = null;
  }

  if (typeof databaseUnsubscribe === "function") {
    databaseUnsubscribe();
    databaseUnsubscribe = null;
  }

  console.info("AYNA BOOK: Firebase listeners stopped.");
};


// ============================================================
// 11. PUBLIC EXPORTS
// ============================================================

export {
  app,
  auth,
  database,
  firestore,
  storage,
  firebaseConfig,
  firebaseReady,
  authPersistenceReady,
  firebaseInitializationReady,
  getFirebaseStatus,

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
