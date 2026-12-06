
/* ============================================================
   AYNA BOOK ★
   FILE #45: admin-settings.js

   ADMIN SETTINGS MANAGEMENT

   Features:
   - Admin Authentication
   - Backend API Diagnostics
   - System Health Check
   - Local Admin Preferences
   - Diagnostic Auto Refresh
   - Save Settings
   - Reset Settings
   - Admin Logout

   Firebase Project: ayna-book
   ============================================================ */

import {
  verifyAdminSession,
  adminLogout
} from "./admin-auth.js";

import {
  testAdminAPI,
  getAdminAPIStatus
} from "./admin-api-client.js";

// ============================================================
// CONFIGURATION
// ============================================================

const STORAGE_KEY = "ayna_admin_preferences_v1";

const DEFAULT_SETTINGS = {
  diagnosticInterval: 0,
  showDiagnostics: true
};

const state = {
  authorized: false,
  checking: false,
  timer: null,
  settings: { ...DEFAULT_SETTINGS }
};

// ============================================================
// DOM HELPERS
// ============================================================

const $ = (id) => document.getElementById(id);

function updateText(id, value) {

  const element = $(id);

  if (element) {
    element.textContent =
      value === undefined || value === null
        ? "—"
        : String(value);
  }

}

function updateStatus(message, type = "info") {

  updateText("settingsPageStatus", message);

  const element = $("settingsPageStatus");

  if (element) {
    element.dataset.status = type;
  }

  console.log("[AYNA SETTINGS]", message);

}

// ============================================================
// LOCAL PREFERENCES
// ============================================================

function loadPreferences() {

  try {

    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      state.settings = { ...DEFAULT_SETTINGS };
      return;
    }

    const parsed = JSON.parse(saved);

    const allowedIntervals = [0, 5, 15, 30];

    const interval = Number(
      parsed.diagnosticInterval
    );

    state.settings = {

      diagnosticInterval:
        allowedIntervals.includes(interval)
          ? interval
          : 0,

      showDiagnostics:
        parsed.showDiagnostics !== false

    };

  } catch (error) {

    console.error(
      "Could not load admin preferences:",
      error
    );

    state.settings = { ...DEFAULT_SETTINGS };

  }

}

function savePreferences() {

  try {

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state.settings)
    );

    updateStatus(
      "Preferences saved on this device.",
      "success"
    );

    configureAutoDiagnostics();

    return true;

  } catch (error) {

    console.error(
      "Preference save failed:",
      error
    );

    updateStatus(
      "Could not save preferences.",
      "error"
    );

    return false;

  }

}

function resetPreferences() {

  state.settings = { ...DEFAULT_SETTINGS };

  savePreferences();

  renderPreferences();

}

// ============================================================
// RENDER SETTINGS PANEL
// ============================================================

function renderSettingsPanel() {

  if ($("adminAdvancedSettings")) return;

  const container = document.createElement("section");

  container.className = "admin-section";

  container.id = "adminAdvancedSettings";

  container.innerHTML = `

    <h2 class="admin-section-title">
      ⚙️ Advanced Admin Preferences
    </h2>

    <div class="settings-grid">

      <article class="settings-card">

        <h2>🌐 Backend Diagnostics</h2>

        <p>
          Test the connection to the AYNA BOOK Admin Backend.
        </p>

        <div class="settings-field">

          <label>Backend Status</label>

          <span
            class="settings-value"
            id="settingsBackendStatus"
          >
            Not checked
          </span>

        </div>

        <div class="settings-field">

          <label>Last Diagnostic</label>

          <span
            class="settings-value"
            id="settingsLastDiagnostic"
          >
            —
          </span>

        </div>

        <button
          type="button"
          class="admin-btn admin-btn-primary"
          id="settingsTestAPI"
        >
          Test Backend Connection
        </button>

      </article>


      <article class="settings-card">

        <h2>🔄 Automatic Diagnostics</h2>

        <p>
          Select how often this page checks backend connectivity.
        </p>

        <div class="settings-field">

          <label for="settingsDiagnosticInterval">
            Diagnostic Interval
          </label>

          <select
            id="settingsDiagnosticInterval"
            class="admin-select"
          >

            <option value="0">
              Disabled
            </option>

            <option value="5">
              Every 5 minutes
            </option>

            <option value="15">
              Every 15 minutes
            </option>

            <option value="30">
              Every 30 minutes
            </option>

          </select>

        </div>

        <label class="settings-check">

          <input
            type="checkbox"
            id="settingsShowDiagnostics"
          >

          <span>
            Show diagnostic information
          </span>

        </label>

        <div class="settings-actions">

          <button
            type="button"
            class="admin-btn admin-btn-primary"
            id="settingsSaveButton"
          >
            Save Preferences
          </button>

          <button
            type="button"
            class="admin-btn"
            id="settingsResetButton"
          >
            Reset
          </button>

        </div>

      </article>

    </div>

    <div
      class="settings-status"
      id="settingsActionStatus"
      role="status"
      aria-live="polite"
    >
      Admin settings ready.
    </div>

  `;

  const footer = document.querySelector(
    ".admin-footer"
  );

  const main = document.querySelector(
    ".admin-container"
  );

  if (footer && main) {
    main.insertBefore(container, footer);
  } else if (main) {
    main.appendChild(container);
  }

}

// ============================================================
// RENDER PREFERENCES
// ============================================================

function renderPreferences() {

  const interval = $(
    "settingsDiagnosticInterval"
  );

  const diagnostics = $(
    "settingsShowDiagnostics"
  );

  if (interval) {

    interval.value = String(
      state.settings.diagnosticInterval
    );

  }

  if (diagnostics) {

    diagnostics.checked =
      state.settings.showDiagnostics;

  }

}

// ============================================================
// READ PREFERENCES
// ============================================================

function readPreferences() {

  const interval = Number(
    $("settingsDiagnosticInterval")?.value ?? 0
  );

  const allowedIntervals = [0, 5, 15, 30];

  state.settings = {

    diagnosticInterval:
      allowedIntervals.includes(interval)
        ? interval
        : 0,

    showDiagnostics:
      $("settingsShowDiagnostics")?.checked !== false

  };

}

// ============================================================
// BACKEND DIAGNOSTICS
// ============================================================

async function runBackendDiagnostics() {

  if (!state.authorized) {

    updateStatus(
      "Admin authorization required.",
      "error"
    );

    return false;

  }

  if (state.checking) return false;

  state.checking = true;

  const button = $("settingsTestAPI");

  const status = $("settingsBackendStatus");

  if (button) {
    button.disabled = true;
    button.textContent = "Testing...";
  }

  if (status) {
    status.textContent = "Checking connection...";
  }

  try {

    const result = await testAdminAPI();

    const connected =
      result === true ||
      result?.success === true;

    if (status) {

      status.textContent = connected
        ? "Connected"
        : "Disconnected";

      status.dataset.status = connected
        ? "connected"
        : "disconnected";

    }

    updateText(
      "settingsLastDiagnostic",
      new Date().toLocaleString()
    );

    const details = $("settingsActionStatus");

    if (details) {

      details.textContent = connected
        ? "Backend connection test successful."
        : "Backend connection test failed.";

      details.dataset.status = connected
        ? "success"
        : "error";

    }

    return connected;

  } catch (error) {

    console.error(
      "Backend diagnostics error:",
      error
    );

    if (status) {
      status.textContent = "Connection Error";
      status.dataset.status = "disconnected";
    }

    updateText(
      "settingsLastDiagnostic",
      new Date().toLocaleString()
    );

    const details = $("settingsActionStatus");

    if (details) {
      details.textContent =
        error.message || "Backend connection failed.";

      details.dataset.status = "error";
    }

    return false;

  } finally {

    state.checking = false;

    if (button) {
      button.disabled = false;
      button.textContent = "Test Backend Connection";
    }

  }

}

// ============================================================
// API STATUS INFORMATION
// ============================================================

function displayAPIInformation() {

  try {

    const info = getAdminAPIStatus();

    console.info(
      "[AYNA ADMIN API STATUS]",
      info
    );

  } catch (error) {

    console.warn(
      "API status information unavailable:",
      error
    );

  }

}

// ============================================================
// AUTOMATIC DIAGNOSTICS
// ============================================================

function configureAutoDiagnostics() {

  if (state.timer) {

    clearInterval(state.timer);

    state.timer = null;

  }

  const minutes =
    state.settings.diagnosticInterval;

  if (!minutes || !state.authorized) {
    return;
  }

  state.timer = setInterval(() => {

    if (
      document.visibilityState === "visible"
    ) {

      runBackendDiagnostics();

    }

  }, minutes * 60 * 1000);

}

// ============================================================
// EVENT LISTENERS
// ============================================================

function setupEvents() {

  $("settingsTestAPI")
    ?.addEventListener(
      "click",
      runBackendDiagnostics
    );

  $("settingsSaveButton")
    ?.addEventListener("click", () => {

      readPreferences();

      savePreferences();

    });

  $("settingsResetButton")
    ?.addEventListener(
      "click",
      resetPreferences
    );

  $("adminSettingsLogout")
    ?.addEventListener("click", async () => {

      try {

        await adminLogout();

      } catch (error) {

        console.error(
          "Admin logout failed:",
          error
        );

        updateStatus(
          "Logout failed. Please try again.",
          "error"
        );

      }

    });

}

// ============================================================
// ADMIN AUTHORIZATION
// ============================================================

async function authorizeAdmin() {

  updateText(
    "settingsAuthStatus",
    "Verifying..."
  );

  const result = await verifyAdminSession();

  const authorized =
    result === true ||
    (
      result !== null &&
      result !== false &&
      result?.success !== false &&
      result?.isAdmin !== false
    );

  if (!authorized) {

    state.authorized = false;

    updateText(
      "settingsAuthStatus",
      "Access Denied"
    );

    updateStatus(
      "Admin authorization failed.",
      "error"
    );

    return false;

  }

  state.authorized = true;

  updateText(
    "settingsAuthStatus",
    "Verified Admin"
  );

  return true;

}

// ============================================================
// INITIALIZATION
// ============================================================

export async function initializeAdminSettings() {

  try {

    updateStatus(
      "Initializing Admin Settings...",
      "loading"
    );

    const authorized = await authorizeAdmin();

    if (!authorized) {

      const container = $(
        "adminAdvancedSettings"
      );

      if (container) {
        container.remove();
      }

      return false;

    }

    loadPreferences();

    renderSettingsPanel();

    renderPreferences();

    setupEvents();

    displayAPIInformation();

    configureAutoDiagnostics();

    updateStatus(
      "Admin Settings initialized.",
      "success"
    );

    return true;

  } catch (error) {

    console.error(
      "Admin Settings Initialization Error:",
      error
    );

    updateStatus(
      "Settings initialization failed.",
      "error"
    );

    return false;

  }

}

// ============================================================
// CLEANUP
// ============================================================

window.addEventListener(
  "pagehide",
  () => {

    if (state.timer) {

      clearInterval(state.timer);

      state.timer = null;

    }

  }
);

// ============================================================
// GLOBAL ACCESS
// ============================================================

window.AYNA_ADMIN_SETTINGS = {

  initialize: initializeAdminSettings,

  testBackend: runBackendDiagnostics,

  save: () => {

    readPreferences();

    return savePreferences();

  },

  reset: resetPreferences,

  getPreferences: () => ({
    ...state.settings
  })

};

// ============================================================
// AUTO START
// ============================================================

initializeAdminSettings();

console.log(
  "AYNA BOOK ★ Admin Settings Loaded"
);
