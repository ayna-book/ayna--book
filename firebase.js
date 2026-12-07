
/* AYNA BOOK — Firebase Configuration
   Project: ayna-c4ed8
   Firebase SDK: 10.12.2
*/

import { initializeApp, getApps, getApp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyBThepTkkJ2-Pc0DpnzGM9oLNLE8BmXhIY",
  authDomain: "ayna-c4ed8.firebaseapp.com",
  projectId: "ayna-c4ed8",
  storageBucket: "ayna-c4ed8.firebasestorage.app",
  messagingSenderId: "437974450921",
  appId: "1:437974450921:web:76439afb5448786beee678",
  measurementId: "G-CGQ382ZD11"
};

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const firestore = db;
export const storage = getStorage(app);

export const authPersistenceReady =
  setPersistence(auth, browserLocalPersistence);

export { firebaseConfig };
