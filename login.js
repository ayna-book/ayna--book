
import { auth } from "./firebase.js";

import {
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

const form = document.getElementById("loginForm");
const message = document.getElementById("message");
const button = document.getElementById("loginButton");

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  message.textContent = "";
  message.className = "message";
  button.disabled = true;
  button.textContent = "অপেক্ষা করুন...";

  try {
    await signInWithEmailAndPassword(auth, email, password);

    message.textContent = "সফলভাবে Login হয়েছে।";
    message.classList.add("success");

    window.location.href = "./index.html";

  } catch (error) {
    console.error(error);

    const errors = {
      "auth/invalid-credential": "Email অথবা Password সঠিক নয়।",
      "auth/invalid-email": "সঠিক Email লিখুন।",
      "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। পরে চেষ্টা করুন।",
      "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
    };

    message.textContent =
      errors[error.code] || error.message || "Login করা যায়নি।";

    message.classList.add("error");

  } finally {
    button.disabled = false;
    button.textContent = "LOGIN";
  }
});
