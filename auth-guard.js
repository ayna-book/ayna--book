
import {
  onAuthStateChanged,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  auth,
  authPersistenceReady
} from "./firebase-init.js";

/*
  ব্যবহার:
  <script type="module" src="./auth-guard.js"></script>

  সুরক্ষিত পেজের HTML-এ body-তে
  data-auth-required="true" দিন।
*/

const currentPage = window.location.pathname
  .split("/")
  .pop()
  .toLowerCase();

const publicPages = [
  "",
  "index.html",
  "login.html",
  "register.html",
  "forgot-password.html",
  "reset-password.html",
  "verify-email.html"
];

const requiresAuth =
  document.body.dataset.authRequired === "true" ||
  !publicPages.includes(currentPage);

async function protectPage(user) {
  if (!requiresAuth) return;

  if (!user) {
    window.location.replace("./login.html");
    return;
  }

  try {
    await reload(user);

    if (!user.emailVerified) {
      window.location.replace("./verify-email.html");
      return;
    }

    // লগইন ও ইমেইল ভেরিফিকেশন সফল
    document.documentElement.classList.add("auth-ready");

  } catch (error) {
    console.error("Authentication check failed:", error);

    try {
      await signOut(auth);
    } catch (signOutError) {
      console.error("Sign out failed:", signOutError);
    }

    window.location.replace("./login.html");
  }
}

async function startAuthGuard() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async (user) => {
      await protectPage(user);
    });

  } catch (error) {
    console.error("Auth guard initialization failed:", error);

    if (requiresAuth) {
      window.location.replace("./login.html");
    }
  }
}

startAuthGuard();
