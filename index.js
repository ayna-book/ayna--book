
"use strict";

/* ==========================================
   AYNA BOOK — QUANTUM HEADER CONTROLLER
   File: index.js
   Version: 1.0.0
========================================== */

(() => {
  // DOM elements
  const boostBtn = document.getElementById("quantumBoostBtn");
  const syncBtn = document.getElementById("autoUpdateNowBtn");
  const statusBox = document.getElementById("headerStatus");

  // Check required HTML elements
  if (!boostBtn || !syncBtn || !statusBox) {
    console.error("AYNA BOOK: Required HTML elements not found.");
    return;
  }

  // Status notification
  function showHeaderStatus(message) {
    statusBox.textContent = message;

    if (typeof window.notify === "function") {
      window.notify(message);
    }
  }

  // Safe delay
  function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /* ======================================
     QUANTUM BOOST
     Browser optimization only
  ====================================== */

  async function quantumBoost() {
    if ("requestIdleCallback" in window) {
      await new Promise(resolve => {
        window.requestIdleCallback(
          () => resolve(),
          { timeout: 1000 }
        );
      });
    } else {
      await delay(100);
    }

    return true;
  }

  boostBtn.addEventListener("click", async () => {
    if (boostBtn.disabled) return;

    boostBtn.disabled = true;
    boostBtn.textContent = "⚡ Boosting...";

    try {
      await quantumBoost();

      boostBtn.textContent = "⚡ Boost Ready";

      showHeaderStatus(
        "Quantum Boost সম্পন্ন হয়েছে।"
      );

    } catch (error) {
      console.error("Quantum Boost error:", error);

      showHeaderStatus(
        "Quantum Boost সম্পন্ন করা যায়নি।"
      );

    } finally {
      setTimeout(() => {
        boostBtn.disabled = false;
        boostBtn.textContent = "⚡ Quantum Boost";
      }, 2000);
    }
  });

  /* ======================================
     AUTO SYNC
     Connects to existing updater
  ====================================== */

  syncBtn.addEventListener("click", async () => {
    if (syncBtn.disabled) return;

    syncBtn.disabled = true;
    syncBtn.textContent = "🔄 Syncing...";

    try {
      const updater = window.QuantumAutoUpdater;

      if (
        !updater ||
        typeof updater.syncOnce !== "function"
      ) {
        throw new Error(
          "QuantumAutoUpdater.syncOnce() পাওয়া যায়নি।"
        );
      }

      await updater.syncOnce();

      syncBtn.textContent = "✓ Synced";

      showHeaderStatus(
        "Auto Sync সম্পন্ন হয়েছে।"
      );

    } catch (error) {
      console.error("Auto Sync error:", error);

      syncBtn.textContent = "⚠ Sync Error";

      showHeaderStatus(
        "Auto Sync চালু হয়নি। Updater পরীক্ষা করুন।"
      );

    } finally {
      setTimeout(() => {
        syncBtn.disabled = false;
        syncBtn.textContent = "🔄 Auto Sync";
      }, 2500);
    }
  });

  /* ======================================
     INTERNET CONNECTION STATUS
  ====================================== */

  window.addEventListener("online", () => {
    showHeaderStatus(
      "ইন্টারনেট সংযোগ পুনরায় চালু হয়েছে।"
    );
  });

  window.addEventListener("offline", () => {
    showHeaderStatus(
      "ইন্টারনেট সংযোগ বিচ্ছিন্ন হয়েছে।"
    );
  });

  /* ======================================
     INITIALIZATION
  ====================================== */

  showHeaderStatus(
    navigator.onLine
      ? "AYNA BOOK প্রস্তুত"
      : "ইন্টারনেট সংযোগ বিচ্ছিন্ন"
  );

  console.log(
    "AYNA BOOK Quantum Header initialized successfully."
  );

})();
