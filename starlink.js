
/* =====================================================
   AYNA BOOK — STARLINK STATUS CLIENT
   File: starlink.js
===================================================== */

"use strict";

const STARLINK_API =
  "http://127.0.0.1:8787/api/starlink/diagnostics";

export async function checkStarlink() {
  const status = document.getElementById("headerStatus");

  if (status) {
    status.textContent = "CHECKING STARLINK...";
  }

  try {
    const response = await fetch(STARLINK_API, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(8000)
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || "Starlink unavailable"
      );
    }

    if (status) {
      status.textContent = "STARLINK DEVICE CONNECTED";
      status.dataset.network = "starlink-device";
    }

    return result;

  } catch (error) {
    if (status) {
      status.textContent = "STARLINK DEVICE UNAVAILABLE";
      status.dataset.network = "unavailable";
    }

    console.error("AYNA Starlink:", error);

    return {
      success: false,
      message: error.message
    };
  }
}

// Check when requested
document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("starlinkCheckButton");

  button?.addEventListener("click", checkStarlink);
});
