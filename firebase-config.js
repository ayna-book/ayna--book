
/* ============================================================
   AYNA BOOK — SMART FIREBASE CONFIGURATION
   File: firebase-config.js
   Firebase SDK: 12.6.0
   Project: ayna-book
   Region: asia-southeast1

   Services:
   Firebase Authentication
   Realtime Database
   Cloud Firestore
   Firebase Storage
   Firebase Analytics
   Firebase Cloud Messaging

   Version: 5.0.0
   ============================================================ */

import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

/* AUTHENTICATION */
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  updateEmail,
  verifyBeforeUpdateEmail,
  sendEmailVerification,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

/* REALTIME DATABASE */
import {
  getDatabase,
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  off,
  query,
  orderByChild,
  orderByKey,
  orderByValue,
  limitToFirst,
  limitToLast,
  startAt,
  endAt,
  equalTo,
  runTransaction,
  onDisconnect,
  serverTimestamp as databaseTimestamp,
  increment
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

/* CLOUD FIRESTORE */
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  where,
  orderBy,
  limit,
  startAfter,
  startAt as firestoreStartAt,
  endAt as firestoreEndAt,
  serverTimestamp,
  Timestamp,
  writeBatch,
  runTransaction as firestoreTransaction,
  increment as firestoreIncrement
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

/* STORAGE */
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  listAll,
  getMetadata
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js";

/* ANALYTICS */
import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
  logEvent,
  setUserId,
  setUserProperties
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-analytics.js";

/* CLOUD MESSAGING */
import {
  getMessaging,
  getToken,
  onMessage,
  isSupported as isMessagingSupported
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging.js";


/* ============================================================
   1. FIREBASE PROJECT CONFIGURATION
   ============================================================ */

export const firebaseConfig = Object.freeze({
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
});


/* ============================================================
   2. INITIALIZE FIREBASE
   ============================================================ */

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);


/* ============================================================
   3. AYNA BOOK GLOBAL CONFIG
   ============================================================ */

export const AYNA_BOOK_CONFIG = Object.freeze({
  name: "AYNA BOOK",
  version: "5.0.0",
  environment: "production",
  firebaseSDK: "12.6.0",
  projectId: "ayna-book",
  region: "asia-southeast1",

  features: Object.freeze({
    authentication: true,
    realtimeDatabase: true,
    firestore: true,
    storage: true,
    analytics: true,
    cloudMessaging: true,
    marketplace: true,
    radio: true,
    television: true,
    gps: true,
    weather: true,
    traffic: true,
    aviationRadar: true,
    gaming: true
  }),

  security: Object.freeze({
    savePasswordsLocally: false,
    savePasswordsInDatabase: false,
    collectBiometrics: false,
    requireAuthentication: true
  })
});


/* ============================================================
   4. FIREBASE AUTHENTICATION
   ============================================================ */

export const auth = getAuth(app);

/*
  Local persistence means Firebase manages its authentication
  session. The application does not save the actual password.
*/

export const authReady = setPersistence(
  auth,
  browserLocalPersistence
).catch(error => {
  console.error(
    "[AYNA BOOK] Authentication persistence error:",
    error
  );

  throw error;
});


/* ============================================================
   5. REALTIME DATABASE
   ============================================================ */

export const database = getDatabase(app);


/* ============================================================
   6. CLOUD FIRESTORE
   ============================================================ */

export const firestore = getFirestore(app);


/* ============================================================
   7. FIREBASE STORAGE
   ============================================================ */

export const storage = getStorage(app);


/* ============================================================
   8. FIREBASE ANALYTICS
   ============================================================ */

export const analyticsReady = (async () => {
  try {
    const supported = await isAnalyticsSupported();

    if (!supported) {
      console.info(
        "[AYNA BOOK] Analytics is not supported in this browser."
      );
      return null;
    }

    return getAnalytics(app);

  } catch (error) {
    console.warn(
      "[AYNA BOOK] Analytics unavailable:",
      error
    );

    return null;
  }
})();


/* ============================================================
   9. FIREBASE CLOUD MESSAGING
   ============================================================ */

export const messagingReady = (async () => {
  try {
    const supported = await isMessagingSupported();

    if (!supported) {
      console.info(
        "[AYNA BOOK] Messaging is not supported in this browser."
      );
      return null;
    }

    return getMessaging(app);

  } catch (error) {
    console.warn(
      "[AYNA BOOK] Messaging unavailable:",
      error
    );

    return null;
  }
})();

/*
  messaging is a Promise because browser support must be checked.
  Use:

  const messagingInstance = await messaging;
*/

export const messaging = messagingReady;


/* ============================================================
   10. REALTIME DATABASE HELPERS
   ============================================================ */

export {
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  off,
  query,
  orderByChild,
  orderByKey,
  orderByValue,
  limitToFirst,
  limitToLast,
  startAt,
  endAt,
  equalTo,
  runTransaction,
  onDisconnect,
  databaseTimestamp,
  increment
};


/* ============================================================
   11. AUTHENTICATION HELPERS
   ============================================================ */

export {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  updateEmail,
  verifyBeforeUpdateEmail,
  sendEmailVerification,
  sendPasswordResetEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider
};


/* ============================================================
   12. FIRESTORE HELPERS
   ============================================================ */

export {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  where,
  orderBy,
  limit,
  startAfter,
  firestoreStartAt,
  firestoreEndAt,
  serverTimestamp,
  Timestamp,
  writeBatch,
  firestoreTransaction,
  firestoreIncrement
};


/* ============================================================
   13. STORAGE HELPERS
   ============================================================ */

export {
  storageRef,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  listAll,
  getMetadata
};


/* ============================================================
   14. ANALYTICS HELPERS
   ============================================================ */

export {
  getAnalytics,
  isAnalyticsSupported,
  logEvent,
  setUserId,
  setUserProperties
};


/* ============================================================
   15. MESSAGING HELPERS
   ============================================================ */

export {
  getMessaging,
  getToken,
  onMessage,
  isMessagingSupported
};


/* ============================================================
   16. CONNECTION STATUS
   ============================================================ */

export async function checkFirebaseConnection() {
  try {
    await authReady;

    const databaseConnected = await get(
      ref(database, ".info/connected")
    );

    return {
      success: true,
      authentication: !!auth,
      database: databaseConnected.exists()
        ? databaseConnected.val()
        : null,
      projectId: firebaseConfig.projectId
    };

  } catch (error) {
    console.error(
      "[AYNA BOOK] Connection check failed:",
      error
    );

    return {
      success: false,
      error: error.message
    };
  }
}


/* ============================================================
   17. AUTHENTICATED USER HELPER
   ============================================================ */

export function getCurrentUser() {
  return auth.currentUser || null;
}

export function requireAuthenticatedUser() {
  const user = getCurrentUser();

  if (!user) {
    throw new Error(
      "এই কাজের জন্য AYNA BOOK-এ লগইন করতে হবে।"
    );
  }

  return user;
}


/* ============================================================
   18. DATABASE USER PATH HELPER
   ============================================================ */

export function userDatabasePath(uid) {
  if (!uid || typeof uid !== "string") {
    throw new Error("Invalid user ID.");
  }

  return `users/${uid}`;
}

export function userDatabaseRef(uid) {
  return ref(database, userDatabasePath(uid));
}


/* ============================================================
   19. SECURE FILE VALIDATION
   ============================================================ */

export function validateMediaFile(
  file,
  options = {}
) {
  const {
    maxSizeMB = 25,
    allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "audio/mpeg",
      "audio/mp4",
      "audio/aac",
      "audio/ogg",
      "video/mp4",
      "video/webm"
    ]
  } = options;

  if (!file) {
    return {
      valid: false,
      message: "কোনো ফাইল নির্বাচন করা হয়নি।"
    };
  }

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      message: "এই ফাইলের ধরন অনুমোদিত নয়।"
    };
  }

  if (file.size > maxSizeMB * 1024 * 1024) {
    return {
      valid: false,
      message: `ফাইলের আকার ${maxSizeMB} MB-এর বেশি হতে পারবে না।`
    };
  }

  return {
    valid: true,
    message: "ফাইল যাচাই হয়েছে।"
  };
}


/* ============================================================
   20. SAFE STORAGE UPLOAD HELPER
   ============================================================ */

export async function uploadAYNAMedia(
  file,
  folder = "media"
) {
  const user = requireAuthenticatedUser();

  const validation = validateMediaFile(file);

  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const safeName = String(file.name || "upload")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 100);

  const path =
    `${folder}/${user.uid}/${Date.now()}_${safeName}`;

  const fileReference = storageRef(storage, path);

  const result = await uploadBytesResumable(
    fileReference,
    file,
    {
      contentType: file.type,
      customMetadata: {
        ownerUid: user.uid,
        app: "AYNA BOOK"
      }
    }
  );

  const downloadURL = await getDownloadURL(
    result.ref
  );

  return {
    path,
    url: downloadURL,
    name: file.name,
    type: file.type,
    size: file.size
  };
}


/* ============================================================
   21. GLOBAL FIREBASE STATUS
   ============================================================ */

console.info(
  "%c AYNA BOOK FIREBASE INITIALIZED ",
  "background:#d6aa3b;color:#000;font-weight:bold;padding:5px"
);

console.info(
  "[AYNA BOOK] Project:",
  firebaseConfig.projectId
);

console.info(
  "[AYNA BOOK] Firebase SDK:",
  AYNA_BOOK_CONFIG.firebaseSDK
);
