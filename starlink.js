
/* =====================================================
   AYNA BOOK — NETWORK MONITOR
   File: starlink.js
   Compatible with app.js
===================================================== */

"use strict";

function getConnection() {
  return navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection ||
    null;
}

export function getNetworkInfo() {
  const connection = getConnection();

  return {
    online: navigator.onLine,
    type: connection?.type || "unknown",
    effectiveType: connection?.effectiveType || "unknown",
    downlink: connection?.downlink ?? null,
    rtt: connection?.rtt ?? null,
    saveData: connection?.saveData ?? false,
    starlinkCompatible: true,
    starlinkDeviceDetected: false,
    checkedAt: new Date().toISOString()
  };
}

export function startStarlinkMonitor(options = {}) {
  const elementId = options.elementId || "headerStatus";
  const statusElement = document.getElementById(elementId);

  let stopped = false;

  function refresh() {
    if (stopped) return;

    const info = getNetworkInfo();

    if (statusElement) {
      if (info.online) {
        statusElement.textContent =
          `ONLINE · ${info.type}`;

        statusElement.style.color = "#4ADE80";
        statusElement.dataset.network = "online";
      } else {
        statusElement.textContent = "OFFLINE";
        statusElement.style.color = "#FF4545";
        statusElement.dataset.network = "offline";
      }
    }

    window.dispatchEvent(
      new CustomEvent("ayna:networkchange", {
        detail: info
      })
    );
  }

  const connection = getConnection();

  window.addEventListener("online", refresh);
  window.addEventListener("offline", refresh);

  connection?.addEventListener("change", refresh);

  refresh();

  return function stopStarlinkMonitor() {
    stopped = true;

    window.removeEventListener("online", refresh);
    window.removeEventListener("offline", refresh);

    connection?.removeEventListener("change", refresh);
  };
}
