
import { auth, database } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

const API_BASE_URL = "https://YOUR-RENDER-SERVICE.onrender.com";

export async function registerUser({
  fullName,
  email,
  password
}) {
  const name = String(fullName || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();

  if (name.length < 2 || name.length > 100) {
    throw new Error("নাম ২ থেকে ১০০ অক্ষরের মধ্যে দিন।");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা দিন।");
  }

  if (String(password).length < 8) {
    throw new Error("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
  }

  const credential = await createUserWithEmailAndPassword(
    auth,
    cleanEmail,
    password
  );

  const user = credential.user;

  try {
    await updateProfile(user, {
      displayName: name
    });

    const idToken = await user.getIdToken(true);

    const response = await fetch(
      `${API_BASE_URL}/api/ayna-id`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify({})
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success || !result.aynaId) {
      throw new Error(result.error || "AYNA ID তৈরি করা যায়নি।");
    }

    await set(ref(database, `users/${user.uid}`), {
      uid: user.uid,
      aynaId: result.aynaId,
      fullName: name,
      email: cleanEmail,
      plan: "free",
      status: "active",
      emailVerified: false,
      createdAt: serverTimestamp()
    });

    await sendEmailVerification(user);

    return {
      success: true,
      user,
      aynaId: result.aynaId,
      verificationSent: true
    };

  } catch (error) {
    console.error("Registration error:", error);

    throw new Error(
      "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু প্রোফাইল বা AYNA ID সম্পন্ন হয়নি। আবার চেষ্টা করার আগে সহায়তা নিন।"
    );
  }
}
