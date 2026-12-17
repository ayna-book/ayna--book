/**
 * AYNA BOOK — Main Application Controller (js/app.js)
 * Connects UI controls, Language Switcher, Network Status,
 * Navigation, and Spot Module.
 */

import { initCardSpotlight, getCurrentSpot } from "./spot.js";

// =========================================================
// 1. DOM ELEMENTS
// =========================================================
const languageSelect = document.getElementById("languageSelect");
const sosHeaderBtn = document.getElementById("sosHeaderBtn");
const loginBtn = document.getElementById("loginBtn");
const registerBtn = document.getElementById("registerBtn");
const passkeyBtn = document.getElementById("passkeyBtn");
const navItems = document.querySelectorAll(".bottom-nav .nav-item");

// =========================================================
// 2. TOAST NOTIFICATION (24K Gold Style)
// =========================================================
export function showToast(message, type = "info") {
  let toast = document.getElementById("ayna-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "ayna-toast";
    Object.assign(toast.style, {
      position: "fixed",
      bottom: "92px",
      left: "50%",
      transform: "translateX(-50%)",
      padding: "12px 20px",
      borderRadius: "12px",
      fontSize: "0.9rem",
      fontWeight: "600",
      zIndex: "9999",
      maxWidth: "90%",
      textAlign: "center",
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.5)",
      transition: "opacity 0.25s ease",
      border: "1px solid rgba(212, 175, 55, 0.5)",
    });
    document.body.appendChild(toast);
  }

  if (type === "danger") {
    toast.style.background = "#b71c1c";
    toast.style.color = "#fff";
  } else if (type === "success") {
    toast.style.background = "linear-gradient(135deg, #f5c542, #d4af37)";
    toast.style.color = "#141005";
  } else {
    toast.style.background = "#181818";
    toast.style.color = "#fff0a8";
  }

  toast.textContent = message;
  toast.style.opacity = "1";

  clearTimeout(window.__aynaToastTimer);
  window.__aynaToastTimer = setTimeout(() => {
    toast.style.opacity = "0";
  }, 3200);
}

// =========================================================
// 3. LANGUAGE PREFERENCE
// =========================================================
function initLanguage() {
  if (!languageSelect) return;

  const savedLang = localStorage.getItem("ayna_lang") || "bn";
  languageSelect.value = savedLang;
  document.documentElement.lang = savedLang;

  languageSelect.addEventListener("change", (e) => {
    const selected = e.target.value;
    localStorage.setItem("ayna_lang", selected);
    document.documentElement.lang = selected;
    showToast(`ভাষা পরিবর্তন হয়েছে: ${selected.toUpperCase()}`, "success");
    // ভবিষ্যতে js/language.js যুক্ত করলে এখানে Dictionary আপডেট কল করবেন
  });
}

// =========================================================
// 4. AUTH & PASSKEY BUTTON HANDLERS
// =========================================================
function initAuthButtons() {
  if (loginBtn) {
    loginBtn.addEventListener("click", () => {
      showToast("Login মডিউল প্রস্তুত হচ্ছে (js/auth.js যুক্ত করুন)");
    });
  }

  if (registerBtn) {
    registerBtn.addEventListener("click", () => {
      showToast("Registration মডিউল প্রস্তুত হচ্ছে (js/register.js যুক্ত করুন)");
    });
  }

  if (passkeyBtn) {
    passkeyBtn.addEventListener("click", () => {
      if (!window.PublicKeyCredential) {
        showToast("আপনার ডিভাইস Passkey/WebAuthn সমর্থন করে না।", "danger");
        return;
      }
      showToast("Biometric / Passkey যাচাইকরণ শুরু হচ্ছে...");
      // এখানে ভবিষ্যতে js/passkey.js এর WebAuthn কল যুক্ত হবে
    });
  }
}

// =========================================================
// 5. EMERGENCY SOS & GPS SPOT
// =========================================================
function initSOS() {
  if (!sosHeaderBtn) return;

  sosHeaderBtn.addEventListener("click", () => {
    showToast("জরুরি লোকেশন (GPS) খোঁজা হচ্ছে...", "danger");

    getCurrentSpot(
      (spot) => {
        console.log("Emergency GPS Spot:", spot);
        showToast(
          `লোকেশন পাওয়া গেছে: ${spot.lat}, ${spot.lng}`,
          "success"
        );
      },
      (errMessage) => {
        showToast(errMessage, "danger");
      }
    );
  });
}

// =========================================================
// 6. BOTTOM NAVIGATION ACTIVE STATE
// =========================================================
function initNavigation() {
  navItems.forEach((item) => {
    item.addEventListener("click", () => {
      navItems.forEach((nav) => nav.classList.remove("active"));
      item.classList.add("active");
    });
  });
}

// =========================================================
// 7. OFFLINE / ONLINE MONITOR (LOW-DATA SUPPORT)
// =========================================================
function initNetworkMonitor() {
  window.addEventListener("offline", () => {
    showToast("আপনি এখন অফলাইনে আছেন। Cached কনটেন্ট ব্যবহার হবে।", "danger");
  });

  window.addEventListener("online", () => {
    showToast("ইন্টারনেট সংযোগ ফিরে এসেছে!", "success");
  });
}

// =========================================================
// 8. INITIALIZE AYNA BOOK APP
// =========================================================
function initApp() {
  initCardSpotlight();
  initLanguage();
  initAuthButtons();
  initSOS();
  initNavigation();
  initNetworkMonitor();
  console.log("AYNA BOOK App Initialized Successfully.");
}

document.addEventListener("DOMContentLoaded", initApp);