
/* =====================================================
   AYNA BOOK — MAIN APP ENGINE
   Version: 1.0.0
   Design: 24K GOLD AI
   ===================================================== */

"use strict";

/* ---------- PAGE NAVIGATION ---------- */

function showPage(pageId) {
  const pages = document.querySelectorAll(".page");

  pages.forEach(page => {
    page.classList.remove("active");
  });

  const target = document.getElementById(pageId);

  if (!target) {
    showMessage("Page not found: " + pageId);
    return;
  }

  target.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (pageId === "mainPage") {
    closeMenu();
  }
}

/* ---------- MESSAGE SYSTEM ---------- */

function showMessage(message, duration = 3000) {
  let box = document.getElementById("appMessage");

  if (!box) {
    box = document.createElement("div");
    box.id = "appMessage";
    box.className = "message";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }

  box.textContent = message;
  box.classList.add("visible");

  clearTimeout(window.aynaMessageTimer);

  window.aynaMessageTimer = setTimeout(() => {
    box.classList.remove("visible");
  }, duration);
}

/* ---------- PASSWORD SHOW / HIDE ---------- */

function togglePassword(inputId, button) {
  const input = document.getElementById(inputId);

  if (!input) return;

  const isHidden = input.type === "password";

  input.type = isHidden ? "text" : "password";

  if (button) {
    button.textContent = isHidden ? "HIDE" : "SHOW";
    button.setAttribute(
      "aria-label",
      isHidden ? "Hide password" : "Show password"
    );
  }
}

/* ---------- PROFILE PHOTO PREVIEW ---------- */

function setupProfilePhoto() {
  const fileInput = document.getElementById("profilePhoto");
  const preview = document.getElementById("profilePreview");
  const placeholder = document.getElementById("photoPlaceholder");

  if (!fileInput || !preview) return;

  fileInput.addEventListener("change", event => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showMessage("একটি ছবি নির্বাচন করুন।");
      fileInput.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showMessage("ছবির আকার ৫ MB-এর কম হতে হবে।");
      fileInput.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      preview.src = reader.result;
      preview.style.display = "block";

      if (placeholder) {
        placeholder.style.display = "none";
      }
    };

    reader.onerror = () => {
      showMessage("ছবি খোলা যায়নি। আবার চেষ্টা করুন।");
    };

    reader.readAsDataURL(file);
  });
}

/* ---------- NAVIGATION MENU ---------- */

function toggleMenu() {
  const menu = document.getElementById("mainMenu");

  if (!menu) {
    showMessage("Navigation menu পাওয়া যায়নি।");
    return;
  }

  menu.classList.toggle("menu-open");
}

function closeMenu() {
  const menu = document.getElementById("mainMenu");

  if (menu) {
    menu.classList.remove("menu-open");
  }
}

/* ---------- REGISTRATION PLACEHOLDER ---------- */

async function registerAccount() {
  const name = document.getElementById("fullName")?.value.trim();
  const email = document.getElementById("registerEmail")?.value.trim();
  const phone = document.getElementById("registerPhone")?.value.trim();
  const password = document.getElementById("registerPassword")?.value;
  const confirm = document.getElementById("confirmPassword")?.value;

  if (!name || !email || !password || !confirm) {
    showMessage("প্রয়োজনীয় তথ্য পূরণ করুন।");
    return;
  }

  if (password.length < 8) {
    showMessage("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
    return;
  }

  if (password !== confirm) {
    showMessage("দুটি পাসওয়ার্ড মিলছে না।");
    return;
  }

  showMessage(
    "Registration প্রস্তুত। Firebase Auth ও Storage সংযোগ এখনো বাকি।"
  );

  // এখানে Firebase Auth + Storage integration যুক্ত করতে হবে।
}

/* ---------- LOGIN PLACEHOLDER ---------- */

async function loginAccount() {
  const email = document.getElementById("loginEmail")?.value.trim();
  const password = document.getElementById("loginPassword")?.value;

  if (!email || !password) {
    showMessage("Email ও Password লিখুন।");
    return;
  }

  showMessage(
    "Login প্রস্তুত। Firebase Authentication সংযোগ এখনো বাকি।"
  );

  // এখানে Firebase signInWithEmailAndPassword যুক্ত করতে হবে।
}

/* ---------- PASSWORD RESET PLACEHOLDER ---------- */

async function resetPassword() {
  const email = document.getElementById("resetEmail")?.value.trim();

  if (!email) {
    showMessage("আপনার নিবন্ধিত Email লিখুন।");
    return;
  }

  showMessage(
    "Password reset-এর জন্য Firebase সংযোগ এখনো প্রয়োজন।"
  );

  // এখানে Firebase sendPasswordResetEmail যুক্ত করতে হবে।
}

/* ---------- PASSKEY PLACEHOLDER ---------- */

async function passkeyLogin() {
  if (!window.PublicKeyCredential) {
    showMessage("এই ব্রাউজারে Passkey সমর্থিত নয়।");
    return;
  }

  showMessage(
    "Passkey চালু করতে server-side WebAuthn integration প্রয়োজন।"
  );

  // শুধু browser API থাকলেই নিরাপদ login সম্পন্ন হয় না।
  // Server challenge, credential verification এবং session তৈরি প্রয়োজন।
}

/* ---------- LOGOUT ---------- */

async function logoutAccount() {
  try {
    // Firebase signOut সংযোগ হলে এখানে সেটি কল করতে হবে।
    showPage("loginPage");
    showMessage("আপনি লগআউট করেছেন।");
  } catch (error) {
    console.error("Logout error:", error);
    showMessage("Logout সম্পন্ন হয়নি।");
  }
}

/* ---------- FEATURE ROUTING ---------- */

function showNotice(feature) {
  closeMenu();

  showMessage(
    feature + " পৃষ্ঠা এখনো আলাদা module হিসেবে সংযুক্ত হয়নি।"
  );
}

/* ---------- AI CENTER PLACEHOLDER ---------- */

function openAI() {
  showMessage(
    "AYNA AI চালু করতে নিরাপদ AI API/backend সংযোগ প্রয়োজন।"
  );
}

/* ---------- BUTTON DIAGNOSTICS ---------- */

function checkButtons() {
  const buttons = document.querySelectorAll("button");

  let working = 0;
  let missing = 0;

  buttons.forEach(button => {
    const handler = button.getAttribute("onclick");

    if (handler) {
      working++;
    } else {
      missing++;
    }
  });

  console.info("AYNA BOOK Button Diagnostics", {
    total: buttons.length,
    withInlineHandler: working,
    withoutInlineHandler: missing
  });

  return {
    total: buttons.length,
    withHandler: working,
    withoutHandler: missing
  };
}

/* ---------- APPLICATION START ---------- */

function startAynaBook() {
  setupProfilePhoto();

  console.info("AYNA BOOK APP ENGINE LOADED");
  console.info("24K GOLD DESIGN READY");

  checkButtons();

  // নিরাপত্তার জন্য Firebase session যাচাই না করে
  // কাউকে স্বয়ংক্রিয়ভাবে Main App-এ প্রবেশ করানো হবে না।
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startAynaBook);
} else {
  startAynaBook();
}

/* ---------- GLOBAL FUNCTION EXPORT ---------- */

window.showPage = showPage;
window.showMessage = showMessage;
window.togglePassword = togglePassword;
window.toggleMenu = toggleMenu;
window.registerAccount = registerAccount;
window.loginAccount = loginAccount;
window.resetPassword = resetPassword;
window.passkeyLogin = passkeyLogin;
window.logoutAccount = logoutAccount;
window.showNotice = showNotice;
window.openAI = openAI;
window.checkButtons = checkButtons;
