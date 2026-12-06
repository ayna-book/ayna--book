
/* ============================================================
   AYNA BOOK ★
   CENTRAL FIREBASE INIT & AI BRIDGE
   File: firebase-init.js
   Firebase SDK: 10.12.2

   Connected with:
   firebase.js
   auth.js
   index.html
   dashboard.html
   verify-email.html
   ============================================================ */

import {
  app,
  auth,
  database,
  db,
  firestore,
  storage,
  firebaseConfig,
  firebaseReady
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

/* ============================================================
   1. AUTHENTICATION READINESS
   Wait for Firebase to restore the saved login session.
   ============================================================ */

let resolveAuthReady;
let initialAuthStateResolved = false;

export const authReady = new Promise((resolve) => {
  resolveAuthReady = resolve;
});

/* ============================================================
   2. GLOBAL AYNA FIREBASE BRIDGE
   ============================================================ */

if (typeof window !== "undefined") {

  window.AYNA_FIREBASE_BRIDGE =
    window.AYNA_FIREBASE_BRIDGE || {
      version: "2026.12",
      ready: false,
      modules: {},

      registerModule(name, module) {
        if (!name || !module) {
          console.warn(
            "AYNA Bridge: Invalid module registration."
          );
          return false;
        }

        this.modules[name] = module;

        console.log(
          "AYNA Bridge Module Registered:",
          name
        );

        return true;
      },

      getModule(name) {
        return this.modules[name] || null;
      }
    };
}

/* ============================================================
   3. FIREBASE MODULE
   ============================================================ */

const firebaseModule = {
  app,
  auth,
  database,
  db,
  firestore,
  storage,
  firebaseConfig,
  firebaseReady,
  authReady
};

if (typeof window !== "undefined") {

  window.AYNA_FIREBASE_BRIDGE.registerModule(
    "firebase-init",
    firebaseModule
  );
}

/* ============================================================
   4. AUTH STATUS
   ============================================================ */

export function getFirebaseStatus() {

  const user = auth.currentUser;

  return {
    projectId: firebaseConfig.projectId,
    initialized: firebaseReady === true,
    authStateReady: initialAuthStateResolved,
    authenticated: Boolean(user),
    uid: user?.uid || null,
    email: user?.email || null,
    emailVerified: Boolean(user?.emailVerified)
  };
}

/* ============================================================
   5. AI BRIDGE
   This only provides Firebase status.
   It does NOT connect an AI model or API.
   ============================================================ */

if (typeof window !== "undefined") {

  window.AYNA_AI = window.AYNA_AI || {};

  window.AYNA_AI.getFirebaseStatus =
    getFirebaseStatus;
}

/* ============================================================
   6. SINGLE AUTH STATE LISTENER
   One listener handles readiness and auth events.
   ============================================================ */

onAuthStateChanged(
  auth,

  (user) => {

    if (!initialAuthStateResolved) {

      initialAuthStateResolved = true;

      resolveAuthReady(user || null);
    }

    if (typeof document !== "undefined") {

      document.dispatchEvent(
        new CustomEvent("ayna-firebase-auth-state", {
          detail: {
            authenticated: Boolean(user),
            uid: user?.uid || null,
            email: user?.email || null,
            emailVerified: Boolean(user?.emailVerified)
          }
        })
      );
    }
  },

  (error) => {

    console.error(
      "AYNA BOOK Auth State Error:",
      error
    );

    if (!initialAuthStateResolved) {

      initialAuthStateResolved = true;

      resolveAuthReady(auth.currentUser || null);
    }
  }
);

/* ============================================================
   7. GLOBAL READINESS
   ============================================================ */

if (typeof window !== "undefined") {

  window.AYNA_FIREBASE_READY =
    firebaseReady === true;

  window.AYNA_AUTH_READY = authReady;
}

/* ============================================================
   8. EXPORT FIREBASE SERVICES
   ============================================================ */

export {
  app,
  auth,
  database,
  db,
  firestore,
  storage,
  firebaseConfig,
  firebaseReady
};

/* ============================================================
   9. INITIALIZATION LOG
   ============================================================ */

console.log(
  "=========================================="
);

console.log(
  "AYNA BOOK ★ FIREBASE BRIDGE INITIALIZED"
);

console.log(
  "Project:",
  firebaseConfig.projectId
);

console.log(
  "Firebase Ready:",
  firebaseReady
);

console.log(
  "Firebase SDK: 10.12.2"
);

console.log(
  "=========================================="
);
