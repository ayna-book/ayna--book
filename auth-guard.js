
/* =========================================================
   AYNA BOOK ★
   AUTHENTICATION GUARD
   File: auth-guard.js
   Firebase SDK: 10.12.2

   REQUIREMENTS:
   - Firebase login required
   - Email verification required
   - Persistent login session
   - Redirect unverified users
   - Protect private pages
========================================================= */

import {
  auth,
  authReady
} from "./firebase-init.js";

import {
  onAuthStateChanged,
  reload
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* =========================================================
   1. CONFIGURATION
========================================================= */

const LOGIN_PAGE = "./login.html";
const VERIFY_PAGE = "./verify-email.html";
const DASHBOARD_PAGE = "./dashboard.html";

const PUBLIC_PAGES = [
  "index.html",
  "login.html",
  "register.html",
  "signup.html",
  "verify-email.html",
  "forgot-password.html"
];


/* =========================================================
   2. CURRENT PAGE
========================================================= */

const currentPage = (
  window.location.pathname.split("/").pop() || "index.html"
).toLowerCase();

const isPublicPage = PUBLIC_PAGES.includes(currentPage);


/* =========================================================
   3. REDIRECT CONTROL
========================================================= */

let redirecting = false;

function redirectTo(page) {

  if (redirecting) return;

  redirecting = true;

  window.location.replace(page);

}


/* =========================================================
   4. AUTH STATUS
========================================================= */

function setGuardStatus(status, user = null) {

  window.AYNA_AUTH_STATUS = {
    status,
    uid: user?.uid || null,
    email: user?.email || null,
    emailVerified: Boolean(user?.emailVerified),
    checkedAt: Date.now()
  };

  window.dispatchEvent(
    new CustomEvent("ayna-auth-status", {
      detail: window.AYNA_AUTH_STATUS
    })
  );

}


/* =========================================================
   5. GLOBAL AUTH API
========================================================= */

window.AYNA_AUTH_GUARD = {

  getStatus() {

    return window.AYNA_AUTH_STATUS || {
      status: "checking",
      uid: null,
      email: null,
      emailVerified: false
    };

  },

  isVerified() {

    return window.AYNA_AUTH_STATUS?.status === "verified";

  },

  isAuthenticated() {

    return Boolean(auth.currentUser);

  },

  isChecking() {

    return window.AYNA_AUTH_STATUS?.status === "checking";

  }

};


/* =========================================================
   6. AUTH GUARD
========================================================= */

async function startAuthGuard() {

  try {

    /*
      Wait until Firebase restores
      the saved authentication session.
    */

    await authReady;

    if (!auth) {
      throw new Error(
        "Firebase Authentication unavailable."
      );
    }

    /*
      Start a single authentication listener.
    */

    onAuthStateChanged(
      auth,

      async user => {

        if (redirecting) return;

        /* -----------------------------------------------
           PUBLIC PAGES
        ------------------------------------------------ */

        if (isPublicPage) {

          /*
            Verified users should not remain
            on Login or Registration pages.
          */

          if (
            user &&
            currentPage !== "verify-email.html"
          ) {

            try {

              await reload(user);

            } catch (error) {

              console.error(
                "AYNA Auth Reload Error:",
                error
              );

              setGuardStatus("error", user);

              return;
            }

            const refreshedUser = auth.currentUser || user;

            if (
              refreshedUser.emailVerified &&
              (
                currentPage === "login.html" ||
                currentPage === "register.html" ||
                currentPage === "signup.html"
              )
            ) {

              setGuardStatus(
                "verified",
                refreshedUser
              );

              redirectTo(DASHBOARD_PAGE);

              return;

            }

            if (!refreshedUser.emailVerified) {

              setGuardStatus(
                "unverified",
                refreshedUser
              );

              /*
                Keep the user on Verify page
                or send them there from Login/Register.
              */

              if (
                currentPage !== "verify-email.html" &&
                currentPage !== "index.html" &&
                currentPage !== "forgot-password.html"
              ) {

                redirectTo(VERIFY_PAGE);

                return;

              }

              return;

            }

            setGuardStatus(
              "verified",
              refreshedUser
            );

            return;

          }

          setGuardStatus(
            user ? "authenticated" : "guest",
            user
          );

          return;

        }


        /* -----------------------------------------------
           PRIVATE PAGES
        ------------------------------------------------ */

        /*
          No authenticated user:
          Redirect to Login.
        */

        if (!user) {

          setGuardStatus("guest");

          redirectTo(LOGIN_PAGE);

          return;

        }


        /* -----------------------------------------------
           REFRESH USER INFORMATION
        ------------------------------------------------ */

        try {

          await reload(user);

        } catch (error) {

          console.error(
            "AYNA BOOK user reload error:",
            error
          );

          setGuardStatus("error");

          redirectTo(LOGIN_PAGE);

          return;

        }

        const currentUser = auth.currentUser || user;


        /* -----------------------------------------------
           EMAIL VERIFICATION REQUIRED
        ------------------------------------------------ */

        if (!currentUser.emailVerified) {

          setGuardStatus(
            "unverified",
            currentUser
          );

          redirectTo(VERIFY_PAGE);

          return;

        }


        /* -----------------------------------------------
           VERIFIED USER
        ------------------------------------------------ */

        setGuardStatus(
          "verified",
          currentUser
        );

      },

      error => {

        console.error(
          "AYNA BOOK Auth Listener Error:",
          error
        );

        setGuardStatus("error");

        if (!isPublicPage) {

          redirectTo(LOGIN_PAGE);

        }

      }
    );

  } catch (error) {

    console.error(
      "AYNA BOOK Auth Guard Error:",
      error
    );

    setGuardStatus("error");

    if (!isPublicPage) {

      redirectTo(LOGIN_PAGE);

    }

  }

}


/* =========================================================
   7. START GUARD
========================================================= */

startAuthGuard();


/* =========================================================
   8. INITIALIZATION LOG
========================================================= */

console.log(
  "=========================================="
);

console.log(
  "AYNA BOOK ★ AUTH GUARD LOADED"
);

console.log(
  "Current Page:",
  currentPage
);

console.log(
  "Public Page:",
  isPublicPage
);

console.log(
  "Firebase SDK: 10.12.2"
);

console.log(
  "=========================================="
);
