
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
   Firebase checks the saved login session.
   ============================================================ */

export const authReady = new Promise((resolve) => {
  let unsubscribe = () => {};
  let completed = false;

  const finish = (user) => {
    if (completed) return;

    completed = true;
    unsubscribe();
    resolve(user || null);
  };

  unsubscribe = onAuthStateChanged(
    auth,

    (user) => {
      finish(user);
    },

    (error) => {
      console.error(
        "AYNA BOOK Auth Initialization Error:",
        error
      );

      finish(auth.currentUser || null);
    }
  );
});

/* ============================================================
   2. FIREBASE BRIDGE
   Shared global module registry.
   ============================================================ */

window.AYNA_FIREBASE_BRIDGE =
  window.AYNA_FIREBASE_BRIDGE || {
    version: "2026.3",
    ready: false,
    modules: {},

    registerModule(name, module) {
      if (!name || !module) {
        console.warn(
          "AYNA Bridge: Invalid module registration."
        );
        return;
      }

      this.modules[name] = module;

      console.log(
        "AYNA Bridge Module Registered:",
        name
      );
    },

    getModule(name) {
      return this.modules[name] || null;
    }
  };

/* ============================================================
   3. REGISTER FIREBASE SERVICES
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

window.AYNA_FIREBASE_BRIDGE.registerModule(
  "firebase-init",
  firebaseModule
);

/* ============================================================
   4. AUTH STATUS HELPER
   ============================================================ */

function getFirebaseStatus() {
  const user = auth.currentUser;

  return {
    projectId: firebaseConfig.projectId,
    initialized: Boolean(firebaseReady),
    authenticated: Boolean(user),
    uid: user?.uid || null,
    email: user?.email || null,
    emailVerified: Boolean(user?.emailVerified)
  };
}

/* ============================================================
   5. AI BRIDGE
   This bridge exposes Firebase status.
   It does not create an AI model or API connection.
   ============================================================ */

window.AYNA_AI = window.AYNA_AI || {};

window.AYNA_AI.getFirebaseStatus =
  getFirebaseStatus;

/* ============================================================
   6. GLOBAL AUTH READY
   ============================================================ */

window.AYNA_FIREBASE_READY = true;

window.AYNA_AUTH_READY = authReady;

/* ============================================================
   7. OPTIONAL AUTH STATUS EVENT
   ============================================================ */

onAuthStateChanged(auth, (user) => {
  document.dispatchEvent(
    new CustomEvent("ayna-firebase-auth-state", {
      detail: {
        authenticated: Boolean(user),
        uid: user?.uid || null,
        emailVerified: Boolean(user?.emailVerified)
      }
    })
  );
});

/* ============================================================
   8. EXPORT FIREBASE SERVICES
   Other JS modules can import these.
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
  "=========================================="
);
