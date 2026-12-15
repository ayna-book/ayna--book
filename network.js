
/* =====================================================
   AYNA BOOK — SMART CONNECT ENGINE
   Version: 1.0.0
===================================================== */

const CONFIG = {
  statusId: "networkStatus",
  headerId: "headerStatus",
  connectionId: "connectionType",
  speedId: "networkSpeed",
  saverId: "dataSaverStatus",
  internetId: "internetStatus",
  messageId: "networkMessage"
};

let started = false;
let cleanups = [];

let state = {
  online: navigator.onLine,
  type: "unknown",
  speed: "unknown",
  downlink: null,
  rtt: null,
  saveData: false,
  lowData: false
};

function getConnection() {
  return navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection ||
    null;
}

function setText(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.textContent = value;
  }
}

function readNetwork() {
  const connection = getConnection();

  const online = navigator.onLine;
  const type = connection?.type || "unknown";
  const speed = connection?.effectiveType || "unknown";
  const saveData = connection?.saveData === true;

  const slow = ["slow-2g", "2g", "3g"].includes(speed);

  state = {
    online,
    type,
    speed,
    downlink: connection?.downlink ?? null,
    rtt: connection?.rtt ?? null,
    saveData,
    lowData: saveData || slow
  };

  updateDisplay();

  document.documentElement.dataset.aynaNetwork =
    online ? "online" : "offline";

  document.documentElement.dataset.aynaLowData =
    state.lowData ? "on" : "off";

  window.dispatchEvent(
    new CustomEvent("ayna:networkchange", {
      detail: { ...state }
    })
  );

  return { ...state };
}

function updateDisplay() {
  const online = state.online;

  let connectionLabel = "Unknown";
  if (state.type === "wifi") {
    connectionLabel = "Wi-Fi";
  } else if (state.type === "cellular") {
    connectionLabel = "Mobile Network";
  } else if (online) {
    connectionLabel = "Internet Available";
  }

  setText(
    CONFIG.statusId,
    online ? "ONLINE" : "OFFLINE"
  );

  setText(
    CONFIG.headerId,
    online ? "AYNA CONNECTED" : "WAITING FOR INTERNET"
  );

  setText(CONFIG.connectionId, connectionLabel);

  setText(
    CONFIG.speedId,
    state.speed.toUpperCase()
  );

  setText(
    CONFIG.saverId,
    state.lowData ? "ACTIVE" : "NORMAL"
  );

  setText(
    CONFIG.internetId,
    online ? "AVAILABLE" : "NOT AVAILABLE"
  );

  setText(
    CONFIG.messageId,
    !online
      ? "No internet connection. Please check your network."
      : state.lowData
        ? "Low Data Mode is recommended for this connection."
        : "Your device internet connection is available."
  );
}

function listen(target, event, handler) {
  target.addEventListener(event, handler);

  cleanups.push(() => {
    target.removeEventListener(event, handler);
  });
}

export function startAynaSmartConnect() {
  if (started) return { ...state };

  started = true;

  const refresh = () => readNetwork();

  listen(window, "online", refresh);
  listen(window, "offline", refresh);

  listen(document, "visibilitychange", () => {
    if (!document.hidden) refresh();
  });

  const connection = getConnection();

  if (connection) {
    listen(connection, "change", refresh);
  }

  return readNetwork();
}

export function getAynaNetworkState() {
  return { ...state };
}

export function isAynaOnline() {
  return navigator.onLine;
}

export function isAynaLowDataMode() {
  return state.lowData;
}

export function stopAynaSmartConnect() {
  cleanups.forEach(fn => fn());

  cleanups = [];
  started = false;
}

export function refreshAynaNetwork() {
  return readNetwork();
}
