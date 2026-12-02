
import { auth } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// =====================================
// AYNA BOOK MAIN WEBSITE JAVASCRIPT
// =====================================

const $ = id => document.getElementById(id);

let currentUser = null;
let authReady = false;

// =====================================
// AUTHENTICATION STATE
// =====================================

onAuthStateChanged(
  auth,
  user => {
    currentUser = user;
    authReady = true;

    updateNavigation(user);
  },
  error => {
    console.error("Firebase Auth Error:", error);
  }
);

// =====================================
// UPDATE NAVIGATION
// =====================================

function updateNavigation(user) {
  const loginLinks = document.querySelectorAll(
    '[data-action="login"]'
  );

  const dashboardLinks = document.querySelectorAll(
    '[data-action="dashboard"]'
  );

  const logoutButtons = document.querySelectorAll(
    '[data-action="logout"]'
  );

  loginLinks.forEach(link => {
    link.classList.toggle("hidden", !!user);
  });

  dashboardLinks.forEach(link => {
    link.classList.toggle("hidden", !user);
  });

  logoutButtons.forEach(button => {
    button.classList.toggle("hidden", !user);
  });
}

// =====================================
// LOGIN NAVIGATION
// =====================================

document.querySelectorAll(
  '[data-action="login"]'
).forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();

    if (currentUser) {
      window.location.href = "./dashboard.html";
    } else {
      window.location.href = "./index.html";
    }
  });
});

// =====================================
// DASHBOARD NAVIGATION
// =====================================

document.querySelectorAll(
  '[data-action="dashboard"]'
).forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();

    if (!authReady) return;

    if (currentUser) {
      window.location.href = "./dashboard.html";
    } else {
      window.location.href = "./index.html";
    }
  });
});

// =====================================
// AI ASSISTANT NAVIGATION
// =====================================

document.querySelectorAll(
  '[data-action="ai"]'
).forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();

    if (!authReady) return;

    if (currentUser) {
      window.location.href = "./ai.html";
    } else {
      window.location.href = "./index.html";
    }
  });
});

// =====================================
// LOGOUT
// =====================================

document.querySelectorAll(
  '[data-action="logout"]'
).forEach(button => {
  button.addEventListener("click", async () => {
    button.disabled = true;

    try {
      await signOut(auth);

      window.location.replace("./aynabook.html");

    } catch (error) {
      console.error("Logout Error:", error);

      alert("Logout করা যায়নি। আবার চেষ্টা করুন।");

      button.disabled = false;
    }
  });
});

// =====================================
// MOBILE MENU
// =====================================

const menuButton = $("menuButton");
const mobileMenu = $("mobileMenu");

if (menuButton && mobileMenu) {
  menuButton.addEventListener("click", () => {
    const isOpen =
      mobileMenu.classList.toggle("open");

    menuButton.setAttribute(
      "aria-expanded",
      String(isOpen)
    );
  });

  mobileMenu.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      mobileMenu.classList.remove("open");

      menuButton.setAttribute(
        "aria-expanded",
        "false"
      );
    });
  });
}

// =====================================
// SMOOTH SCROLL
// =====================================

document.querySelectorAll(
  'a[href^="#"]'
).forEach(link => {
  link.addEventListener("click", event => {
    const targetId = link.getAttribute("href");

    if (!targetId || targetId === "#") return;

    const target = document.querySelector(targetId);

    if (target) {
      event.preventDefault();

      target.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  });
});

// =====================================
// CURRENT YEAR
// =====================================

const yearElement = $("currentYear");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

// =====================================
// PAGE INITIALIZED
// =====================================

console.log("AYNA BOOK Website Initialized");
