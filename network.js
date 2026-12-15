
/* =========================================================
   AYNA BOOK — SMART CONNECT ENGINE
   Version: 1.0.0

   Features:
   1. Automatic online/offline detection
   2. Wi-Fi / cellular information when browser supports it
   3. Low Data Mode
   4. Network change events
   5. Automatic online recovery
   6. Connection status display

   IMPORTANT:
   This module does not bypass carrier billing or create
   free mobile data. Zero-rating requires operator approval.
========================================================= */

const AYNA_NETWORK_CONFIG = {
  statusElementId: "networkStatus",
  retryElementId: "headerStatus",
  lowDataOnSlowNetwork: true,
  slowNetworkTypes: ["slow-2g", "2g", "3g"]
};

let networkState = {
  online: navigator.onLine,
  connectionType: "unknown",
  effectiveType: "unknown",
  downlink: null,
  rtt: null,
  saveData: false,
  lowDataMode: false,
  lastChanged: Date.now()
};

let started = false;
let cleanupFunctions = [];

function getConnectionAPI() {
  return navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection ||
    null;
}

function detectNetwork() {
  const connection = getConnectionAPI();

  const online = navigator.onLine;
  const effectiveType = connection?.effectiveType || "unknown";
  const connectionType = connection?.type || "unknown";
  const saveData = connection?.saveData === true;

  const slowConnection =
    AYNA_NETWORK_CONFIG.slowNetworkTypes.includes(effectiveType);

  const lowDataMode =
    saveData ||
    (AYNA_NETWORK_CONFIG.lowDataOnSlowNetwork && slowConnection);

  networkState = {
    online,
    connectionType,
    effectiveType,
    downlink: connection?.downlink ?? null,
    rtt: connection?.rtt ?? null,
    saveData,
    lowDataMode,
    lastChanged: Date.now()
  };

  updateNetworkUI();
  applyNetworkMode();

  window.dispatchEvent(
    new CustomEvent("ayna:networkchange", {
      detail: { ...networkState }
    })
  );

  return { ...networkState };
}

function updateNetworkUI() {
  const status = document.getElementById(
    AYNA_NETWORK_CONFIG.statusElementId
  );

  const header = document.getElementById(
    AYNA_NETWORK_CONFIG.retryElementId
  );

  let label = "ONLINE";

  if (!networkState.online) {
    label = "OFFLINE";
  } else if (networkState.connectionType === "wifi") {
    label = "WI-FI CONNECTED";
  } else if (networkState.connectionType === "cellular") {
    label = "MOBILE INTERNET";
  } else if (networkState.effectiveType !== "unknown") {
    label = `ONLINE · ${networkState.effectiveType.toUpperCase()}`;
  }

  if (status) {
    status.textContent = label;
    status.dataset.online = String(networkState.online);
  }

  if (header) {
    header.textContent = networkState.online
      ? "AYNA CONNECTED"
      : "WAITING FOR INTERNET";
  }

  document.documentElement.dataset.aynaNetwork =
    networkState.online ? "online" : "offline";
}

function applyNetworkMode() {
  const root = document.documentElement;

  root.dataset.aynaLowData =
    networkState.lowDataMode ? "on" : "off";

  root.dataset.aynaOffline =
    networkState.online ? "off" : "on";

  window.dispatchEvent(
    new CustomEvent("ayna:datamode", {
      detail: {
        lowDataMode: networkState.lowDataMode,
        online: networkState.online
      }
    })
  );
}

function addListener(target, eventName, handler) {
  target.addEventListener(eventName, handler);

  cleanupFunctions.push(() => {
    target.removeEventListener(eventName, handler);
  });
}

export function getAynaNetworkState() {
  return { ...networkState };
}

export function isAynaOnline() {
  return navigator.onLine;
}

export function isAynaLowDataMode() {
  return networkState.lowDataMode;
}

export function startAynaSmartConnect() {
  if (started) {
    return getAynaNetworkState();
  }

  started = true;

  const update = () => detectNetwork();

  addListener(window, "online", update);
  addListener(window, "offline", update);

  const connection = getConnectionAPI();

  if (connection) {
    addListener(connection, "change", update);
  }

  addListener(document, "visibilitychange", () => {
    if (!document.hidden) update();
  });

  detectNetwork();

  console.info(
    "AYNA SMART CONNECT started:",
    getAynaNetworkState()
  );

  return getAynaNetworkState();
}

export function stopAynaSmartConnect() {
  cleanupFunctions.forEach(cleanup => cleanup());
  cleanupFunctions = [];
  started = false;

  console.info("AYNA SMART CONNECT stopped.");
}
