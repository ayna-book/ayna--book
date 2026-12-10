/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: firebase-init.js

   FIREBASE SDK: 13.5.0

   FUNCTIONS:
   1. Firebase initialization & ready promise
   2. Authentication state monitoring
   3. Realtime Database connection monitoring
   4. Login user information
   5. Global AYNA connection status
   6. Auth ready promise & login guard
   ============================================================ */

import {
  auth,
  app,
  authPersistenceReady,
  rtdb
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  onValue
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

const realtimeDb = rtdb;

/* ============================================================
   1. INITIAL STATUS
   ============================================================ */

const AYNA_STATUS = {
  initialized: false,
  authReady: false,
  databaseConnected: false,
  loggedIn: false,
  user: null,
  uid: null,
  email: null,
  displayName: null,
  lastError: null
};

/* ============================================================
   2. GLOBAL STATE ACCESS
   ============================================================ */

export function getAynaStatus() {
  return {
    ...AYNA_STATUS
  };
}

/* ============================================================
   3. UPDATE GLOBAL STATUS
   ============================================================ */

function publishStatus() {
  if (typeof window !== "undefined") {
    const snapshot = getAynaStatus();
    window.AYNA_STATUS = snapshot;

    window.dispatchEvent(
      new CustomEvent("ayna:firebase-status", {
        detail: snapshot
      })
    );
  }
}

/* ============================================================
   4. AUTHENTICATION STATE
   ============================================================ */

let authUnsubscribe = null;

export const authStateReady = authPersistenceReady.then(() => {
  return new Promise((resolve, reject) => {
    let firstStateReceived = false;

    if (authUnsubscribe) {
      authUnsubscribe();
      authUnsubscribe = null;
    }

    authUnsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        AYNA_STATUS.authReady = true;
        AYNA_STATUS.loggedIn = Boolean(user);
        AYNA_STATUS.user = user || null;
        AYNA_STATUS.uid = user?.uid || null;
        AYNA_STATUS.email = user?.email || null;
        AYNA_STATUS.displayName = user?.displayName || null;
        AYNA_STATUS.lastError = null;

        publishStatus();

        if (!firstStateReceived) {
          firstStateReceived = true;
          resolve({
            ready: true,
            user: user || null
          });
        }
      },
      (error) => {
        AYNA_STATUS.lastError =
          error?.message || "Authentication error";

        publishStatus();

        if (!firstStateReceived) {
          firstStateReceived = true;
          reject(error);
        }
      }
    );
  });
});

/* ============================================================
   5. REALTIME DATABASE CONNECTION
   ============================================================ */

let databaseUnsubscribe = null;

export function startDatabaseMonitor() {
  if (databaseUnsubscribe) {
    return;
  }

  if (!realtimeDb) {
    console.warn("AYNA BOOK: Realtime Database instance not found.");
    return;
  }

  const connectedRef = ref(realtimeDb, ".info/connected");

  databaseUnsubscribe = onValue(
    connectedRef,
    (snapshot) => {
      AYNA_STATUS.databaseConnected = snapshot.val() === true;
      publishStatus();

      console.info(
        "AYNA BOOK Database:",
        AYNA_STATUS.databaseConnected ? "CONNECTED" : "DISCONNECTED"
      );
    },
    (error) => {
      AYNA_STATUS.databaseConnected = false;
      AYNA_STATUS.lastError =
        error?.message || "Database connection error";

      publishStatus();

      console.error("AYNA BOOK Database monitor error:", error);
    }
  );
}

/* ============================================================
   6. STOP DATABASE MONITOR
   ============================================================ */

export function stopDatabaseMonitor() {
  if (databaseUnsubscribe) {
    databaseUnsubscribe();
    databaseUnsubscribe = null;
  }
}

/* ============================================================
   7. START FIREBASE SYSTEM
   ============================================================ */

export const aynaFirebaseReady = Promise.all([
  authPersistenceReady,
  authStateReady
])
  .then((results) => {
    AYNA_STATUS.initialized = true;

    startDatabaseMonitor();
    publishStatus();

    console.info("AYNA BOOK Firebase initialized successfully.");

    return {
      ready: true,
      app,
      auth,
      rtdb: realtimeDb,
      user: results[1].user,
      status: getAynaStatus()
    };
  })
  .catch((error) => {
    AYNA_STATUS.initialized = false;
    AYNA_STATUS.lastError =
      error?.message || "Firebase initialization failed";

    publishStatus();

    console.error("AYNA BOOK Firebase initialization failed:", error);
    throw error;
  });

/* ============================================================
   8. WAIT FOR AUTHENTICATION
   ============================================================ */

export async function waitForAuth() {
  await authStateReady;
  return auth.currentUser;
}

/* ============================================================
   9. REQUIRE LOGIN
   ============================================================ */

export async function requireLogin() {
  const user = await waitForAuth();

  if (!user) {
    window.location.href = "./login.html";
    return null;
  }

  return user;
}

/* ============================================================
   10. GET CURRENT USER
   ============================================================ */

export function getCurrentUser() {
  return auth.currentUser;
}

/* ============================================================
   11. GET CONNECTION STATUS
   ============================================================ */

export function getConnectionStatus() {
  return getAynaStatus();
}

/* ============================================================
   12. GLOBAL AYNA BRIDGE
   ============================================================ */

if (typeof window !== "undefined") {
  window.AYNA_INIT = {
    ready: aynaFirebaseReady,
    waitForAuth,
    requireLogin,
    getCurrentUser,
    getConnectionStatus,
    getAynaStatus,
    startDatabaseMonitor,
    stopDatabaseMonitor
  };
}

/* ============================================================
   13. STARTUP
   ============================================================ */

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    stopDatabaseMonitor();
    if (authUnsubscribe) {
      authUnsubscribe();
      authUnsubscribe = null;
    }
  });
}

aynaFirebaseReady.catch((error) => {
  console.error("AYNA BOOK startup error:", error);
});

/* ============================================================
   END OF FIREBASE-INIT.JS
   ============================================================ */