
/* =====================================================
   AYNA BOOK — LOGIN MODULE
   File: login.js
   Firebase SDK: 13.5.0
===================================================== */

import {
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import { auth } from "./firebase.js";

/* Login */

export async function loginAccount({ email, password }) {
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();

  const loginPassword = String(password || "");

  if (!normalizedEmail) {
    throw new Error("Please enter your email address.");
  }

  if (!loginPassword) {
    throw new Error("Please enter your password.");
  }

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      normalizedEmail,
      loginPassword
    );

    return credential.user;

  } catch (error) {
    console.error("AYNA login error:", error);

    const messages = {
      "auth/invalid-credential":
        "Incorrect email or password.",

      "auth/user-not-found":
        "No account found with this email.",

      "auth/wrong-password":
        "Incorrect password.",

      "auth/too-many-requests":
        "Too many attempts. Please try again later.",

      "auth/network-request-failed":
        "Network connection failed."
    };

    throw new Error(
      messages[error.code] ||
      error.message ||
      "Login failed."
    );
  }
}
