
/* =========================================
   AYNA BOOK - MAIN DASHBOARD CONTROLLER
   File: index.js
   ========================================= */

"use strict";

const AynaBook = (() => {

  const $ = (id) => document.getElementById(id);

  const state = {
    user: null,
    firebaseReady: false
  };

  function toast(message) {
    const el = $("toast");
    if (!el) return;

    el.textContent = message;
    el.style.display = "block";

    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => {
      el.style.display = "none";
    }, 3000);
  }

  function openMenu() {
    $("drawer")?.classList.add("open");
    $("drawerBackdrop")?.classList.add("open");
  }

  function closeMenu() {
    $("drawer")?.classList.remove("open");
    $("drawerBackdrop")?.classList.remove("open");
  }

  function bindMenu() {
    $("menuButton")?.addEventListener("click", openMenu);
    $("closeMenu")?.addEventListener("click", closeMenu);
    $("drawerBackdrop")?.addEventListener("click", closeMenu);

    $("moreButton")?.addEventListener("click", (event) => {
      event.preventDefault();
      openMenu();
    });
  }

  function updateProfile(user) {
    if (!user) return;

    state.user = user;

    const name =
      user.displayName ||
      user.name ||
      "AYNA BOOK User";

    const email =
      user.email ||
      "AYNA BOOK GLOBAL MEMBER";

    const photo =
      user.photoURL ||
      user.photo ||
      "https://placehold.co/150x150/ffffff/071b49?text=AYNA";

    if ($("userName")) {
      $("userName").textContent = name;
    }

    if ($("userEmail")) {
      $("userEmail").textContent = email;
    }

    if ($("profilePhoto")) {
      $("profilePhoto").src = photo;
      $("profilePhoto").onerror = () => {
        $("profilePhoto").src =
          "https://placehold.co/150x150/ffffff/071b49?text=AYNA";
      };
    }

    generateQR(user.uid || user.email || name);
  }

  function generateQR(value) {
    const container = $("qrCode");
    if (!container) return;

    container.replaceChildren();

    if (typeof window.QRCode !== "function") {
      container.textContent = "QR";
      return;
    }

    try {
      new window.QRCode(container, {
        text: String(value),
        width: 90,
        height: 90,
        correctLevel: window.QRCode.CorrectLevel.M
      });
    } catch (error) {
      console.error("AYNA QR Error:", error);
      container.textContent = "QR";
    }
  }

  function setupFirebase() {
    /*
      Firebase is NOT initialized here.
      Existing Firebase configuration and
      initialization files remain untouched.
    */

    if (
      window.firebase &&
      typeof window.firebase.auth === "function"
    ) {
      try {
        const auth = window.firebase.auth();

        state.firebaseReady = true;

        auth.onAuthStateChanged((user) => {
          if (user) {
            updateProfile(user);

            if ($("syncStatus")) {
              $("syncStatus").textContent =
                "Firebase Connected • Welcome to AYNA BOOK";
            }
          } else {
            state.user = null;

            if ($("userName")) {
              $("userName").textContent = "AYNA User";
            }

            if ($("userEmail")) {
              $("userEmail").textContent =
                "Welcome to AYNA BOOK";
            }

            if ($("syncStatus")) {
              $("syncStatus").textContent =
                "Dashboard Ready • Login to your account";
            }

            generateQR(
              window.location.origin +
              window.location.pathname
            );
          }
        });

        return;
      } catch (error) {
        console.error("Firebase Auth Error:", error);
      }
    }

    if ($("syncStatus")) {
      $("syncStatus").textContent =
        "Dashboard Ready • Firebase connection requires verification";
    }

    generateQR(window.location.href);
  }

  async function logout() {
    if (!state.firebaseReady) {
      toast("Firebase Authentication সংযুক্ত নেই।");
      return;
    }

    try {
      await window.firebase.auth().signOut();

      toast("Logout successful");

      window.location.href = "login.html";

    } catch (error) {
      console.error("Logout Error:", error);
      toast("Logout failed: " + error.message);
    }
  }

  function bindLogout() {
    $("logout")?.addEventListener("click", logout);
  }

  function setYear() {
    if ($("year")) {
      $("year").textContent =
        new Date().getFullYear();
    }
  }

  function init() {
    bindMenu();
    bindLogout();
    setYear();
    setupFirebase();

    console.log(
      "AYNA BOOK Dashboard initialized successfully."
    );
  }

  return {
    init,
    openMenu,
    closeMenu,
    updateProfile,
    generateQR,
    logout
  };

})();

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    AynaBook.init,
    { once: true }
  );
} else {
  AynaBook.init();
}

window.AynaBook = AynaBook;
