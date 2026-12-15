
/* =====================================================
   AYNA BOOK — FIREBASE COMPATIBILITY BRIDGE
   Version: 1.0
   Purpose: Share Firebase services from firebase.js
   Do not initialize Firebase again in this file.
===================================================== */

export {
  app,
  auth,
  database,
  db,
  storage,
  firestore,
  analytics,
  analyticsReady,
  authReady,
  authPersistenceReady,
  firebaseConfig
} from "./firebase.js";
