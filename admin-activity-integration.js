
/* ============================================================
   AYNA BOOK ★
   FILE: admin-activity-integration.js

   CENTRAL ADMIN ACTIVITY INTEGRATION

   Connects:
   #35 admin-auth.js
   #46 admin-activity.html
   #47 admin-activity.js
   #48 backend/admin-activity-api.js
   #49 admin-activity-client.js
   #50 admin-activity.css

   Features:
   - Admin Authentication
   - QR Audit
   - Admin Activity History
   - Security History
   - Configuration History
   - Search and Filter
   - CSV Export
   - API Health Check
   - Safe DOM Rendering

   ============================================================ */

import {
  verifyAdminSession,
  adminLogout
} from "./admin-auth.js";

import {
  loadAllActivityData,
  testActivityAPI,
  getActivityAPIStatus
} from "./admin-activity-client.js";


/* ============================================================
   CONFIGURATION
   ============================================================ */

const CONFIG = Object.freeze({

  limit: 100,

  refreshInterval: 0,

  autoRefresh: false,

  exportMaximum: 1000

});


/* ============================================================
   STATE
   ============================================================ */

const state = {

  initialized: false,

  authorized: false,

  loading: false,

  refreshCount: 0,

  lastUpdated: null,

  activity: [],

  security: [],

  configuration: [],

  summary: null,

  errors: []

};


/* ============================================================
   DOM HELPERS
   ============================================================ */

function getElement(id) {

  return document.getElementById(id);

}


function setText(id, value) {

  const node = getElement(id);

  if (node) {

    node.textContent = String(
      value ?? "—"
    );

  }

}


function setStatus(message, type = "normal") {

  const node = getElement("activityMessage");

  if (!node) return;

  node.textContent = message;

  node.className = "settings-status";

  if (type === "error") {
    node.classList.add("activity-error");
  }

  if (type === "success") {
    node.classList.add("activity-success");
  }

  if (type === "loading") {
    node.classList.add("activity-loading");
  }

}


/* ============================================================
   SAFE RECORD HELPERS
   ============================================================ */

function recordsFrom(response) {

  if (Array.isArray(response)) {
    return response;
  }

  if (
    response &&
    Array.isArray(response.records)
  ) {
    return response.records;
  }

  return [];

}


function getActor(record) {

  return (
    record.actorUID ||
    record.uid ||
    "—"
  );

}


function getType(record) {

  return (
    record.eventType ||
    record.type ||
    "UNKNOWN"
  );

}


function getTime(record) {

  const value = record.createdAt ||
    record.timestamp;

  if (!value) return "Unknown";

  const date = new Date(
    typeof value === "number" && value < 1000000000000
      ? value * 1000
      : value
  );

  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }

  return date.toLocaleString();

}


/* ============================================================
   SAFE TABLE RENDERING
   ============================================================ */

function renderTable(
  tableId,
  records,
  columns
) {

  const tbody = getElement(tableId);

  if (!tbody) return;

  tbody.replaceChildren();

  if (!records.length) {

    const row = document.createElement("tr");

    const cell = document.createElement("td");

    cell.colSpan = columns.length;

    cell.textContent = "No records available.";

    cell.className = "activity-empty";

    row.appendChild(cell);

    tbody.appendChild(row);

    return;

  }

  const fragment = document.createDocumentFragment();

  records.forEach(record => {

    const row = document.createElement("tr");

    columns.forEach(column => {

      const cell = document.createElement("td");

      const value = column.value(record);

      cell.textContent = String(
        value ?? "—"
      );

      row.appendChild(cell);

    });

    fragment.appendChild(row);

  });

  tbody.appendChild(fragment);

}


/* ============================================================
   FILTER HELPERS
   ============================================================ */

function matchesSearch(record, query) {

  if (!query) return true;

  const searchable = [

    getActor(record),

    getType(record),

    getTime(record),

    JSON.stringify(record.details || {})

  ].join(" ").toLowerCase();

  return searchable.includes(
    query.toLowerCase()
  );

}


function getFilteredRecords(records, searchId) {

  const query = (
    getElement(searchId)?.value || ""
  ).trim();

  return records.filter(record => {

    return matchesSearch(
      record,
      query
    );

  });

}


/* ============================================================
   FILTERED QR RECORDS

   QR Audit is loaded separately from the existing #40 client.
   This central integration does not assume that the new
   Activity API contains QR audit records.
   ============================================================ */

function getFilteredActivity() {

  const query = (
    getElement("activityQRSearch")?.value || ""
  ).trim().toLowerCase();

  const filter = (
    getElement("activityQRFilter")?.value || "all"
  );

  return state.activity.filter(record => {

    const type = getType(record);

    const searchable = [

      getActor(record),

      type,

      getTime(record)

    ].join(" ").toLowerCase();

    return (
      (!query || searchable.includes(query)) &&
      (filter === "all" || type === filter)
    );

  });

}


/* ============================================================
   RENDER ADMIN ACTIVITY
   ============================================================ */

function renderActivity() {

  const records = getFilteredActivity();

  renderTable(
    "adminActivityHistory",
    records,
    [

      {
        value: getActor
      },

      {
        value: getType
      },

      {
        value: getTime
      }

    ]
  );

}


/* ============================================================
   RENDER SECURITY HISTORY
   ============================================================ */

function renderSecurity() {

  const records = getFilteredRecords(
    state.security,
    "activitySecuritySearch"
  );

  renderTable(
    "activitySecurityTable",
    records,
    [

      {
        value: getType
      },

      {
        value: getActor
      },

      {
        value: record =>
          record.details?.description ||
          record.details?.status ||
          "Recorded"
      },

      {
        value: getTime
      }

    ]
  );

}


/* ============================================================
   RENDER CONFIGURATION HISTORY
   ============================================================ */

function renderConfiguration() {

  renderTable(
    "adminConfigurationHistory",
    state.configuration,
    [

      {
        value: getActor
      },

      {
        value: getType
      },

      {
        value: record =>
          record.details?.key || "—"
      },

      {
        value: getTime
      }

    ]
  );

}


/* ============================================================
   RENDER QR HISTORY

   Uses existing QR audit data if supplied by another module.
   ============================================================ */

function renderQR() {

  const records = getFilteredRecords(
    state.qrActivity || [],
    "activityQRSearch"
  );

  renderTable(
    "activityQRTable",
    records,
    [

      {
        value: getActor
      },

      {
        value: getType
      },

      {
        value: record =>
          record.details?.status ||
          record.status ||
          "Recorded"
      },

      {
        value: getTime
      }

    ]
  );

}


/* ============================================================
   SUMMARY
   ============================================================ */

function updateSummary() {

  setText(
    "activityQRCount",
    state.qrActivity?.length ?? 0
  );

  setText(
    "activitySecurityCount",
    state.security.length
  );

  setText(
    "activityRefreshCount",
    state.refreshCount
  );

  setText(
    "activityLastUpdated",
    state.lastUpdated
      ? state.lastUpdated.toLocaleString()
      : "Not updated"
  );

  setText(
    "activityDataStatus",
    state.errors.length
      ? "Partial / Error"
      : "Loaded"
  );

}


/* ============================================================
   AUTHENTICATION
   ============================================================ */

async function authorize() {

  setText(
    "activityAuthStatus",
    "Verifying..."
  );

  const result = await verifyAdminSession();

  const valid =
    result === true ||
    (
      result &&
      typeof result === "object" &&
      (
        result.success === true ||
        result.isAdmin === true
      )
    );

  if (!valid) {

    state.authorized = false;

    setText(
      "activityAuthStatus",
      "Access Denied"
    );

    throw new Error(
      "Admin access verification failed."
    );

  }

  state.authorized = true;

  setText(
    "activityAuthStatus",
    "Verified Admin"
  );

}


/* ============================================================
   API STATUS
   ============================================================ */

async function checkAPI() {

  const config = getActivityAPIStatus();

  if (!config.configured) {

    throw new Error(
      "Backend API URL is not configured."
    );

  }

  const result = await testActivityAPI();

  if (!result.success) {

    throw new Error(
      result.message || "API connection failed."
    );

  }

  return true;

}


/* ============================================================
   LOAD SERVER ACTIVITY
   ============================================================ */

async function loadServerData() {

  const result = await loadAllActivityData({

    limit: CONFIG.limit

  });

  state.errors = result.errors || [];

  state.activity = recordsFrom(
    result.activity
  );

  state.security = recordsFrom(
    result.security
  );

  state.configuration = recordsFrom(
    result.configuration
  );

  state.summary = result.summary?.summary || null;

  state.refreshCount += 1;

  state.lastUpdated = new Date();

  renderActivity();

  renderSecurity();

  renderConfiguration();

  updateSummary();

  if (state.errors.length) {

    setStatus(
      "Some sections could not be loaded: " +
      state.errors.map(item => item.section).join(", "),
      "error"
    );

  } else {

    setStatus(
      "Admin Activity data loaded successfully.",
      "success"
    );

  }

}


/* ============================================================
   LOAD QR AUDIT

   This optional adapter checks whether the existing QR audit
   integration exposes a history function. It does not invent
   records or assume a specific API response format.
   ============================================================ */

async function loadQRAudit() {

  state.qrActivity = [];

  const audit = window.AYNA_QR_AUDIT;

  if (
    !audit ||
    typeof audit.getMyHistory !== "function"
  ) {

    renderQR();

    return;

  }

  try {

    const result = await audit.getMyHistory();

    state.qrActivity = recordsFrom(result);

  } catch (error) {

    console.warn(
      "QR audit history unavailable:",
      error
    );

    state.qrActivity = [];

  }

  renderQR();

  updateSummary();

}


/* ============================================================
   REFRESH
   ============================================================ */

async function refresh() {

  if (
    !state.authorized ||
    state.loading
  ) {
    return;
  }

  state.loading = true;

  const button = getElement(
    "activityRefreshButton"
  );

  if (button) {

    button.disabled = true;

    button.textContent = "Refreshing...";

  }

  setStatus(
    "Refreshing all activity records...",
    "loading"
  );

  try {

    await Promise.all([

      loadServerData(),

      loadQRAudit()

    ]);

  } catch (error) {

    console.error(
      "AYNA Activity Refresh Error:",
      error
    );

    setStatus(
      error.message || "Refresh failed.",
      "error"
    );

  } finally {

    state.loading = false;

    if (button) {

      button.disabled = false;

      button.textContent = "Refresh Activity";

    }

  }

}


/* ============================================================
   CSV EXPORT
   ============================================================ */

function csvEscape(value) {

  return '"' +
    String(value ?? "")
      .replace(/"/g, '""') +
    '"';

}


function exportRecords(filename, headers, records, values) {

  if (!records.length) {

    setStatus(
      "No records available for export.",
      "error"
    );

    return;

  }

  const selected = records.slice(
    0,
    CONFIG.exportMaximum
  );

  const rows = [

    headers,

    ...selected.map(record =>
      values.map(getValue =>
        getValue(record)
      )
    )

  ];

  const csv = "\uFEFF" + rows
    .map(row =>
      row.map(csvEscape).join(",")
    )
    .join("\r\n");

  const blob = new Blob(
    [csv],
    {
      type: "text/csv;charset=utf-8"
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download = filename;

  document.body.appendChild(link);

  link.click();

  link.remove();

  URL.revokeObjectURL(url);

  setStatus(
    "Export completed.",
    "success"
  );

}


function exportAdminActivity() {

  exportRecords(

    "ayna-admin-activity.csv",

    [
      "Admin UID",
      "Event Type",
      "Timestamp"
    ],

    state.activity,

    [
      getActor,
      getType,
      getTime
    ]

  );

}


function exportSecurity() {

  exportRecords(

    "ayna-security-history.csv",

    [
      "Event Type",
      "Admin UID",
      "Description",
      "Timestamp"
    ],

    state.security,

    [

      getType,

      getActor,

      record =>
        record.details?.description || "",

      getTime

    ]

  );

}


function exportConfiguration() {

  exportRecords(

    "ayna-configuration-history.csv",

    [
      "Admin UID",
      "Event Type",
      "Configuration Key",
      "Timestamp"
    ],

    state.configuration,

    [

      getActor,

      getType,

      record =>
        record.details?.key || "",

      getTime

    ]

  );

}


/* ============================================================
   SEARCH AND FILTER EVENTS
   ============================================================ */

function clearFilters() {

  [

    "activityQRSearch",

    "activitySecuritySearch",

    "adminUserSearch"

  ].forEach(id => {

    const node = getElement(id);

    if (node) node.value = "";

  });

  const filter = getElement(
    "activityQRFilter"
  );

  if (filter) {
    filter.value = "all";
  }

  renderActivity();

  renderQR();

  renderSecurity();

  setStatus(
    "Search filters cleared.",
    "success"
  );

}


/* ============================================================
   LOGOUT
   ============================================================ */

async function logout() {

  const button = getElement(
    "activityLogoutButton"
  );

  if (button) {
    button.disabled = true;
  }

  try {

    await adminLogout();

    window.location.replace(
      "./login.html"
    );

  } catch (error) {

    console.error(
      "Admin logout failed:",
      error
    );

    setStatus(
      "Unable to logout. Please try again.",
      "error"
    );

    if (button) {
      button.disabled = false;
    }

  }

}


/* ============================================================
   EVENT BINDING
   ============================================================ */

function bindEvents() {

  getElement("activityRefreshButton")
    ?.addEventListener(
      "click",
      refresh
    );

  getElement("activityQRSearch")
    ?.addEventListener(
      "input",
      () => {
        renderActivity();
        renderQR();
      }
    );

  getElement("activityQRFilter")
    ?.addEventListener(
      "change",
      () => {
        renderActivity();
        renderQR();
      }
    );

  getElement("activitySecuritySearch")
    ?.addEventListener(
      "input",
      renderSecurity
    );

  getElement("activityClearSearchButton")
    ?.addEventListener(
      "click",
      clearFilters
    );

  getElement("activityExportQR")
    ?.addEventListener(
      "click",
      () => exportRecords(

        "ayna-qr-activity.csv",

        [
          "User UID",
          "Event Type",
          "Status",
          "Timestamp"
        ],

        state.qrActivity || [],

        [
          getActor,
          getType,
          record =>
            record.status ||
            record.details?.status ||
            "Recorded",
          getTime
        ]

      )
    );

  getElement("activityExportSecurity")
    ?.addEventListener(
      "click",
      exportSecurity
    );

  getElement("activityLogoutButton")
    ?.addEventListener(
      "click",
      logout
    );

  getElement("activityExportAdmin")
    ?.addEventListener(
      "click",
      exportAdminActivity
    );

  getElement("activityExportConfiguration")
    ?.addEventListener(
      "click",
      exportConfiguration
    );

}


/* ============================================================
   INITIALIZE
   ============================================================ */

async function initialize() {

  if (state.initialized) return;

  state.initialized = true;

  bindEvents();

  try {

    await authorize();

    await checkAPI();

    await refresh();

  } catch (error) {

    console.error(
      "AYNA Activity Initialization Error:",
      error
    );

    setStatus(
      error.message ||
      "Admin Activity initialization failed.",
      "error"
    );

    const warning = document.createElement("div");

    warning.className =
      "activity-notice activity-error";

    warning.textContent =
      "Admin verification or API connection failed. " +
      "Activity records are unavailable.";

    document
      .querySelector(".admin-container")
      ?.prepend(warning);

  }

}


/* ============================================================
   PUBLIC GLOBAL API
   ============================================================ */

window.AYNA_ADMIN_ACTIVITY_INTEGRATION =
  Object.freeze({

    initialize,

    refresh,

    logout,

    exportAdminActivity,

    exportSecurity,

    exportConfiguration,

    clearFilters,

    getState() {

      return {

        authorized: state.authorized,

        loading: state.loading,

        activityCount: state.activity.length,

        securityCount: state.security.length,

        configurationCount:
          state.configuration.length,

        qrCount: state.qrActivity?.length || 0,

        refreshCount: state.refreshCount,

        lastUpdated: state.lastUpdated,

        errors: [...state.errors]

      };

    }

  });


/* ============================================================
   START
   ============================================================ */

if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initialize,
    { once: true }
  );

} else {

  initialize();

}


/* ============================================================
   END OF AYNA BOOK ADMIN ACTIVITY INTEGRATION
   ============================================================ */
