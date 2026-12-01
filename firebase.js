
/**
 * AYNA BOOK
 * Firebase Connection Module
 * Firebase SDK Version: 10.12.2
 */

import {
  app,
  auth,
  db,
  storage,
  firestore,
  firebaseConfig
} from "../firebase-init.js";

// Firebase Services
export {
  app,
  auth,
  db,
  storage,
  firestore,
  firebaseConfig
};

// Compatibility: database নামে ব্যবহার করা যাবে
export { db as database };

// Default export
export default {
  app,
  auth,
  db,
  database: db,
  storage,
  firestore,
  firebaseConfig
};
