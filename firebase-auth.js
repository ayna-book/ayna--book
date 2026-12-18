import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  GoogleAuthProvider,
  signInWithPopup,
  linkWithPopup,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

// আপনার AYNA BOOK প্রোজেক্টের Firebase Config বসান
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "ayna-book.firebaseapp.com",
  projectId: "ayna-book",
  storageBucket: "ayna-book.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// 1. Email/Password সাইন-আপ
export async function signUpWithEmail(email, password, displayName = "") {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName) {
    await updateProfile(credential.user, { displayName });
  }
  await sendEmailVerification(credential.user);
  return credential.user;
}

// 2. Email/Password লগইন
export async function signInWithEmail(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

// 3. Google সাইন-আপ / লগইন
export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

// 4. পাসওয়ার্ড রিসেট ইমেইল
export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email);
}

// 5. Anonymous গেস্ট অ্যাকাউন্টকে স্থায়ী Google বা Email অ্যাকাউন্টে রূপান্তর
export async function upgradeAnonymousToGoogle() {
  if (!auth.currentUser || !auth.currentUser.isAnonymous) {
    return signInWithGoogle();
  }
  const result = await linkWithPopup(auth.currentUser, googleProvider);
  return result.user;
}

export async function upgradeAnonymousToEmail(email, password) {
  if (!auth.currentUser || !auth.currentUser.isAnonymous) {
    return signUpWithEmail(email, password);
  }
  const credential = EmailAuthProvider.credential(email, password);
  const result = await linkWithCredential(auth.currentUser, credential);
  return result.user;
}

// 6. Auth State Listener
export function watchAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}