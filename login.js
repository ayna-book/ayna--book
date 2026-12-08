
import { loginUser } from "./auth.js";
import { authPersistenceReady } from "./firebase.js";

const $ = id => document.getElementById(id);

const form = $("loginForm");
const messageBox = $("loginMessage");
const loginButton = $("loginButton");

function showMessage(message, type = "error") {
  if (!messageBox) return;

  messageBox.hidden = false;
  messageBox.style.display = "block";
  messageBox.textContent = message;
  messageBox.style.color =
    type === "success" ? "#00d68f" : "#ff7777";
}

function setLoading(loading) {
  if (!loginButton) return;

  loginButton.disabled = loading;
  loginButton.textContent = loading
    ? "Login হচ্ছে..."
    : "Login করুন";
}

if (!form) {
  console.error("loginForm পাওয়া যায়নি।");
} else {
  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (form.dataset.submitting === "true") return;

    form.dataset.submitting = "true";
    setLoading(true);

    try {
      await authPersistenceReady;

      const email = String($("email")?.value || "")
        .trim()
        .toLowerCase();

      // Password-এর whitespace trim করা হবে না।
      const password = String($("password")?.value || "");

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

      const result = await loginUser({ email, password });

      if (result?.verificationRequired) {
        showMessage(
          "আপনার Email Verify হয়নি। Gmail Inbox অথবা Spam Folder থেকে Verify করুন।"
        );
        return;
      }

      if (!result?.success) {
        showMessage(
          result?.error || "Login ব্যর্থ হয়েছে। আবার চেষ্টা করুন।"
        );
        console.error("Login failure code:", result?.code);
        return;
      }

      showMessage("Login সফল হয়েছে। AYNA BOOK খুলছে...", "success");

      window.location.replace("./index.html");

    } catch (error) {
      console.error("AYNA BOOK Login Error:", error);

      showMessage(
        error?.message || "Login করতে সমস্যা হয়েছে।"
      );

    } finally {
      setLoading(false);
      form.dataset.submitting = "false";
    }
  });
}

// Password show/hide
const passwordField = $("password");
const togglePassword = $("togglePassword");

if (passwordField && togglePassword) {
  togglePassword.addEventListener("click", () => {
    const hidden = passwordField.type === "password";

    passwordField.type = hidden ? "text" : "password";
    togglePassword.textContent = hidden ? "লুকান" : "দেখুন";
  });
}
