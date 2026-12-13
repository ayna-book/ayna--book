
import { auth, database } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  set
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

const form = document.getElementById("registerForm");
const message = document.getElementById("message");
const button = document.getElementById("registerButton");

function generateAYNAId() {
  const number = Math.floor(
    100000000000 + Math.random() * 900000000000
  );
  return "AYNA-" + number;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const fullName =
    document.getElementById("fullName").value.trim();

  const email =
    document.getElementById("email").value.trim();

  const password =
    document.getElementById("password").value;

  message.textContent = "";
  message.className = "message";

  if (fullName.length < 2 || fullName.length > 100) {
    message.textContent = "নাম ২ থেকে ১০০ অক্ষরের মধ্যে দিন।";
    message.classList.add("error");
    return;
  }

  if (password.length < 8) {
    message.textContent = "Password কমপক্ষে ৮ অক্ষরের দিন।";
    message.classList.add("error");
    return;
  }

  button.disabled = true;
  button.textContent = "অ্যাকাউন্ট তৈরি হচ্ছে...";

  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = result.user;
    const aynaId = generateAYNAId();

    await updateProfile(user, {
      displayName: fullName
    });

    const userData = {
      uid: user.uid,
      aynaId,
      fullName,
      email,
      accountType: "personal",
      plan: "free",
      status: "active",
      createdAt: Date.now()
    };

    await set(
      ref(database, "users/" + user.uid),
      userData
    );

    message.textContent =
      "অভিনন্দন! আপনার অ্যাকাউন্ট তৈরি হয়েছে। AYNA ID: " + aynaId;

    message.classList.add("success");

    form.reset();

    setTimeout(() => {
      window.location.href = "./index.html";
    }, 1800);

  } catch (error) {
    console.error("Registration error:", error);

    const errors = {
      "auth/email-already-in-use": "এই Email দিয়ে অ্যাকাউন্ট আছে।",
      "auth/invalid-email": "সঠিক Email Address লিখুন।",
      "auth/weak-password": "আরও শক্তিশালী Password দিন।",
      "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
    };

    message.textContent =
      errors[error.code] || error.message || "অ্যাকাউন্ট তৈরি হয়নি।";

    message.classList.add("error");

  } finally {
    button.disabled = false;
    button.textContent = "CREATE ACCOUNT";
  }
});
