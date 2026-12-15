
/* =========================================================
   AYNA BOOK — SMART CONNECT APPLICATION
   Version: 1.0.0
   Works with:
   - index.html
   - styles.css
   - network.js

   Features:
   1. Automatic network monitoring
   2. Online / Offline detection
   3. Wi-Fi / Mobile network information when supported
   4. Low Data Mode status
   5. Automatic status refresh
   6. Bangladesh local clock (optional)
   7. Network diagnostics
========================================================= */

import {
  startAynaSmartConnect,
  getAynaNetworkState,
  refreshAynaNetwork
} from "./network.js";

/* =========================================================
   1. APPLICATION CONFIGURATION
========================================================= */

const AYNA_APP = {
  name: "AYNA BOOK",
  version: "1.0.0",
  countryTimeZone: "Asia/Dhaka"
};

/* =========================================================
   2. DOM HELPER
========================================================= */

const $ = (id) => document.getElementById(id);

/* =========================================================
   3. UI ELEMENTS
========================================================= */

const ui = {
  networkStatus: $("networkStatus"),
  headerStatus: $("headerStatus"),
  connectionType: $("connectionType"),
  networkSpeed: $("networkSpeed"),
  dataSaverStatus: $("dataSaverStatus"),
  internetStatus: $("internetStatus"),
  networkMessage: $("networkMessage"),
  clock: $("aynaClock")
};

/* =========================================================
   4. CHECK REQUIRED ELEMENTS
========================================================= */

const requiredElements = [
  "networkStatus",
  "headerStatus",
  "connectionType",
  "networkSpeed",
  "dataSaverStatus",
  "internetStatus",
  "networkMessage"
];

const missingElements = requiredElements.filter(
  (id) => !$(id)
);

if (missingElements.length > 0) {
  console.error(
    "AYNA SMART CONNECT: Missing HTML elements:",
    missingElements
  );

  throw new Error(
    "Missing elements: " +
    missingElements.join(", ")
  );
}

/* =========================================================
   5. SAFE TEXT UPDATE
========================================================= */

function setText(element, value) {
  if (!element) return;

  element.textContent = String(value);
}

/* =========================================================
   6. BANGLADESH CLOCK
========================================================= */

function updateClock() {
  if (!ui.clock) return;

  try {
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone: AYNA_APP.countryTimeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    }).format(new Date());

    setText(ui.clock, time);

  } catch (error) {
    console.warn(
      "AYNA clock unavailable:",
      error
    );
  }
}

updateClock();

const clockTimer = window.setInterval(
  updateClock,
  1000
);

/* =========================================================
   7. NETWORK LABELS
========================================================= */

function getConnectionLabel(state) {
  if (!state.online) {
    return "OFFLINE";
  }

  if (state.type === "wifi") {
    return "WI-FI";
  }

  if (state.type === "cellular") {
    return "MOBILE NETWORK";
  }

  return "INTERNET AVAILABLE";
}

function getSpeedLabel(state) {
  if (!state.online) {
    return "NOT AVAILABLE";
  }

  const labels = {
    "slow-2g": "SLOW 2G",
    "2g": "2G",
    "3g": "3G",
    "4g": "4G"
  };

  return labels[state.speed] ||
    "NOT IDENTIFIED BY BROWSER";
}

/* =========================================================
   8. UPDATE NETWORK DASHBOARD
========================================================= */

function updateNetworkDashboard(state) {
  const connectionLabel =
    getConnectionLabel(state);

  const speedLabel =
    getSpeedLabel(state);

  setText(
    ui.networkStatus,
    state.online ? "ONLINE" : "OFFLINE"
  );

  setText(
    ui.headerStatus,
    state.online
      ? "AYNA CONNECTED"
      : "WAITING FOR INTERNET"
  );

  setText(
    ui.connectionType,
    connectionLabel
  );

  setText(
    ui.networkSpeed,
    speedLabel
  );

  setText(
    ui.dataSaverStatus,
    state.lowData ? "ACTIVE" : "NORMAL"
  );

  setText(
    ui.internetStatus,
    state.online ? "AVAILABLE" : "NOT AVAILABLE"
  );

  if (!state.online) {
    setText(
      ui.networkMessage,
      "ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। Wi-Fi অথবা Mobile Data পরীক্ষা করুন।"
    );

  } else if (state.lowData) {
    setText(
      ui.networkMessage,
      "কম গতির সংযোগ শনাক্ত হয়েছে। Low Data Mode সুপারিশ করা হচ্ছে।"
    );

  } else {
    setText(
      ui.networkMessage,
      "আপনার ডিভাইসে ইন্টারনেট সংযোগ পাওয়া যাচ্ছে। AYNA BOOK এই সংযোগ ব্যবহার করবে।"
    );
  }

  document.documentElement.dataset.aynaNetwork =
    state.online ? "online" : "offline";

  document.documentElement.dataset.aynaLowData =
    state.lowData ? "on" : "off";
}

/* =========================================================
   9. NETWORK CHANGE EVENT
========================================================= */

function handleNetworkChange(event) {
  const state = event.detail;

  if (!state) return;

  updateNetworkDashboard(state);

  console.info(
    "AYNA network updated:",
    state
  );
}

window.addEventListener(
  "ayna:networkchange",
  handleNetworkChange
);

/* =========================================================
   10. DATA MODE EVENT
========================================================= */

window.addEventListener(
  "ayna:datamode",
  (event) => {
    const detail = event.detail || {};

    document.documentElement.dataset.aynaLowData =
      detail.lowDataMode ? "on" : "off";
  }
);

/* =========================================================
   11. INITIALIZE SMART CONNECT
========================================================= */

function initializeSmartConnect() {
  try {
    const initialState =
      startAynaSmartConnect();

    updateNetworkDashboard(initialState);

    console.info(
      `${AYNA_APP.name} Smart Connect initialized.`,
      initialState
    );

  } catch (error) {
    console.error(
      "AYNA Smart Connect initialization error:",
      error
    );

    setText(
      ui.headerStatus,
      "NETWORK MONITOR ERROR"
    );

    setText(
      ui.networkStatus,
      navigator.onLine ? "ONLINE" : "OFFLINE"
    );

    setText(
      ui.networkMessage,
      "Network monitor চালু করা যায়নি। পৃষ্ঠা Reload করুন।"
    );
  }
}

/* =========================================================
   12. MANUAL NETWORK REFRESH
========================================================= */

function refreshNetworkDashboard() {
  try {
    const state = refreshAynaNetwork();

    updateNetworkDashboard(state);

    return state;

  } catch (error) {
    console.error(
      "AYNA network refresh error:",
      error
    );

    return getAynaNetworkState();
  }
}

/* =========================================================
   13. PUBLIC AYNA NETWORK API
========================================================= */

window.AYNA_NETWORK = Object.freeze({
  getState: getAynaNetworkState,

  refresh: refreshNetworkDashboard,

  isOnline: () => navigator.onLine,

  version: AYNA_APP.version
});

/* =========================================================
   14. PAGE VISIBILITY RECOVERY
========================================================= */

document.addEventListener(
  "visibilitychange",
  () => {
    if (!document.hidden) {
      refreshNetworkDashboard();
    }
  }
);

/* =========================================================
   15. START APPLICATION
========================================================= */

initializeSmartConnect();

/* =========================================================
   16. CLEANUP
========================================================= */

window.addEventListener(
  "pagehide",
  () => {
    window.clearInterval(clockTimer);
  },
  { once: true }
);

/* =========================================================
   END — AYNA BOOK SMART CONNECT
========================================================= */
