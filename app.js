
// ============================================================
// AYNA BOOK ★
// FIREBASE APP CONFIGURATION
// GitHub Pages / HTML / JavaScript
// Firebase SDK 13.4.0
// ============================================================

// Firebase App
import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

// Firebase Authentication
import {
  getAuth
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// Firebase Realtime Database
import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// Firebase Storage
import {
  getStorage
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

// ============================================================
// FIREBASE CONFIGURATION
// ============================================================

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",

  authDomain: "ayna-book.firebaseapp.com",

  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",

  projectId: "ayna-book",

  storageBucket: "ayna-book.firebasestorage.app",

  messagingSenderId: "805601138500",

  appId: "1:805601138500:web:47acdc90cb0cb521626911",

  measurementId: "G-RKHHSKNB4B"
};

// ============================================================
// INITIALIZE FIREBASE
// ============================================================

const app = initializeApp(firebaseConfig);

// ============================================================
// AUTHENTICATION
// ============================================================

const auth = getAuth(app);

// ============================================================
// REALTIME DATABASE
// ============================================================

const database = getDatabase(app);

// ============================================================
// STORAGE
// ============================================================

const storage = getStorage(app);

// ============================================================
// FIREBASE CONNECTION STATUS
// ============================================================

console.log("AYNA BOOK Firebase Initialized");
console.log("Authentication Ready");
console.log("Realtime Database Ready");
console.log("Storage Ready");

// ============================================================
// EXPORT FIREBASE SERVICES
// ============================================================

export {
  app,
  auth,
  database,
  storage,
  firebaseConfig
};
