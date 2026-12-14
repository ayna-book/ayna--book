
/* =====================================================
   AYNA BOOK — NETWORK MONITOR
   File: starlink.js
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
  const header = document.getElementById(
    options.elementId || "headerStatus"
  );

  const networkStatus = document.getElementById(
    "networkStatus"
  );

  let stopped = false;

  function refresh() {
    if (stopped) return;

    const info = getNetworkInfo();

    const statusText = info.online
      ? `ONLINE · ${info.effectiveType}`
      : "OFFLINE";

    if (header) {
      header.textContent = statusText;
      header.dataset.network = info.online
        ? "online"
        : "offline";
    }

    if (networkStatus) {
      if (info.online) {
        networkStatus.textContent =
          `ইন্টারনেট সংযুক্ত · ${info.effectiveType}` +
          (info.downlink !== null
            ? ` · আনুমানিক ${info.downlink} Mbps`
            : "");
      } else {
        networkStatus.textContent =
          "ইন্টারনেট সংযোগ বিচ্ছিন্ন।";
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
