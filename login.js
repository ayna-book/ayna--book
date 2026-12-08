
/* =====================================================
   AYNA BOOK
   FILE: login.js
   SAFE LOGIN HANDLER
   FIREBASE SDK: 10.12.2
   ===================================================== */

import { loginUser } from "./auth.js";
import { authPersistenceReady } from "./firebase.js";

const form = document.getElementById("loginForm");

const emailInput =
  document.getElementById("email") ||
  document.getElementById("loginEmail");

const passwordInput =
  document.getElementById("password") ||
  document.getElementById("loginPassword");

const loginButton =
  document.getElementById("loginButton");

const messageBox =
  document.getElementById("loginMessage");

const rememberMe =
  document.getElementById("rememberMe");

// SAFE MESSAGE
function showMessage(message, type = "error") {
  if (!messageBox) {
    alert(message);
    return;
  }

  messageBox.textContent = message;
  messageBox.hidden = false;
  messageBox.style.display = "block";

  messageBox.style.color =
    type === "success" ? "#22c55e" : "#ff7777";
}

// SAFE INPUT VALUE
function safeValue(input) {
  return typeof input?.value === "string"
    ? input.value
    : "";
}

// LOGIN FORM
if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (loginButton) {
      loginButton.disabled = true;
      loginButton.textContent = "লগইন হচ্ছে...";
    }

    try {
      await authPersistenceReady;

      // Email safely read and trimmed
      const email = safeValue(emailInput).trim();

      // Password is not trimmed
      const password = safeValue(passwordInput);

      if (!email) {
        throw new Error("আপনার Gmail Address লিখুন।");
      }

      if (!password) {
        throw new Error("আপনার Password লিখুন।");
      }

      if (!emailInput || !passwordInput) {
        throw new Error(
          "Login form-এর Email অথবা Password field পাওয়া যায়নি।"
        );
      }

      if (!email.includes("@")) {
        throw new Error("সঠিক Email Address লিখুন।");
      }

      const result = await loginUser({
        email,
        password
      });

      if (!result || result.success !== true) {
        if (result?.verificationRequired) {
          showMessage(
            "আপনার Email Verify করা হয়নি। আগে Email Verification সম্পন্ন করুন।"
          );
          return;
        }

        throw new Error(
          result?.error?.message ||
          result?.message ||
          "Login করা যায়নি। আবার চেষ্টা করুন।"
        );
      }

      showMessage("লগইন সফল হয়েছে।", "success");

      // Successful login
      window.location.href = "./index.html";

    } catch (error) {
      console.error("AYNA Login Error:", error);

      showMessage(
        error?.message ||
        "লগইন করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।"
      );

    } finally {
      if (loginButton) {
        loginButton.disabled = false;
        loginButton.textContent = "Login করুন";
      }
    }
  });

} else {
  console.error("Login form পাওয়া যায়নি: loginForm");
}
