import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

let authInstance = null;

export function initFirebaseAuth() {
  if (!isFirebaseConfigured(firebaseConfig)) {
    return null;
  }
  if (!authInstance) {
    const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(app);
  }
  return authInstance;
}

export async function firebaseSignup({ name, email, password }) {
  const auth = initFirebaseAuth();
  if (!auth) throw new Error("Firebase কনফিগার করা নেই।");

  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (name && cred.user) {
    await updateProfile(cred.user, { displayName: name });
  }
  return {
    uid: cred.user.uid,
    name: name || cred.user.displayName || email.split("@")[0],
    email: cred.user.email
  };
}

export async function firebaseLogin({ email, password }) {
  const auth = initFirebaseAuth();
  if (!auth) throw new Error("Firebase কনফিগার করা নেই।");

  const cred = await signInWithEmailAndPassword(auth, email, password);
  return {
    uid: cred.user.uid,
    name: cred.user.displayName || email.split("@")[0],
    email: cred.user.email
  };
}

export async function firebaseResetPassword(email) {
  const auth = initFirebaseAuth();
  if (!auth) throw new Error("Firebase কনফিগার করা নেই।");

  await sendPasswordResetEmail(auth, email);
}

export async function firebaseLogout() {
  const auth = initFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export function observeFirebaseAuthState(callback) {
  const auth = initFirebaseAuth();
  if (!auth) return () => {};
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      callback({
        uid: user.uid,
        name: user.displayName || user.email?.split("@")[0] || "ইউজার",
        email: user.email || ""
      });
    } else {
      callback(null);
    }
  });
}