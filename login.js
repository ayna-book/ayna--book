
/* =====================================================
   AYNA BOOK
   FILE: login.js
   FIX: Cannot read properties of undefined (reading 'trim')
   FIREBASE SDK: 10.12.2
   ===================================================== */

import { loginUser } from "./auth.js";
import { authPersistenceReady } from "./firebase.js";

const $ = (id) => document.getElementById(id);

// Never call trim() on undefined or null.
function safeTrim(value) {
  return String(value ?? "").trim();
}

function getInputValue(...ids) {
  for (const id of ids) {
    const element = $(id);
    if (element && "value" in element) {
      return element.value ?? "";
    }
  }
  return "";
}

function showMessage(message, type = "error") {
  const box = $("loginMessage");

  if (!box) {
    console.log(message);
    return;
  }

  box.textContent = message;
  box.style.display = "block";
  box.style.color = type === "success" ? "#00d68f" : "#ff7777";
}

function setLoading(loading) {
  const button = $("loginButton");

  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "Login হচ্ছে..." : "Login";
}

const form = $("loginForm");

if (!form) {
  console.error("AYNA BOOK: loginForm পাওয়া যায়নি।");
  showMessage("Login Form পাওয়া যায়নি। login.html পরীক্ষা করুন।");
} else {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (form.dataset.submitting === "true") return;
    form.dataset.submitting = "true";

    setLoading(true);
    showMessage("");

    try {
      await authPersistenceReady;

      // Read values safely. Password is NOT trimmed.
      const email = safeTrim(
        getInputValue("email", "loginEmail")
      );

      const password = String(
        getInputValue("password", "loginPassword") ?? ""
      );

      if (!email) {
        showMessage("আপনার Email লিখুন।");
        return;
      }

      if (!password) {
        showMessage("আপনার Password লিখুন।");
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showMessage("সঠিক Email Address লিখুন।");
        return;
      }

      // Send only validated values to Firebase authentication.
      const result = await loginUser({
        email: email,
        password: password
      });

      if (!result || typeof result !== "object") {
        showMessage("Login Response পাওয়া যায়নি।");
        return;
      }

      if (result.verificationRequired) {
        showMessage(
          "আপনার Email এখনো Verify হয়নি। Email Verify করে আবার Login করুন।"
        );
        return;
      }

      if (!result.success) {
        showMessage(
          result.message ||
          result.error?.message ||
          "Login ব্যর্থ হয়েছে। Email ও Password পরীক্ষা করুন।"
        );
        return;
      }

      showMessage("Login সফল হয়েছে। Dashboard খুলছে...", "success");

      window.location.replace("./index.html");

    } catch (error) {
      console.error("AYNA BOOK Login Error:", error);

      const code = error?.code || "";

      if (code === "auth/invalid-credential" ||
          code === "auth/wrong-password" ||
          code === "auth/user-not-found") {
        showMessage("Email অথবা Password সঠিক নয়।");
      } else if (code === "auth/invalid-email") {
        showMessage("সঠিক Email Address লিখুন।");
      } else if (code === "auth/too-many-requests") {
        showMessage("অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।");
      } else if (code === "auth/api-key-not-valid") {
        showMessage("Firebase API Key সঠিক নয়। Firebase Configuration পরীক্ষা করুন।");
      } else {
        showMessage(
          error?.message || "Login করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।"
        );
      }

    } finally {
      setLoading(false);
      form.dataset.submitting = "false";
    }
  });
}
