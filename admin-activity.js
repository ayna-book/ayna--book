
/* ============================================================
   AYNA BOOK ★
   FILE: admin-activity.js

   ADMIN ACTIVITY & SECURITY AUDIT INTEGRATION

   Features:
   1. Admin authentication
   2. QR audit history
   3. Security event history
   4. Search and filtering
   5. CSV export
   6. Manual refresh
   7. Safe text rendering

   Dependencies:
   admin-auth.js
   admin-api-client.js
   admin-activity.html

   ============================================================ */

import {
  verifyAdminSession,
  adminLogout
} from "./admin-auth.js";

import {
  getQRAudit,
  getSecurityEvents,
  testAdminAPI
} from "./admin-api-client.js";


/* ============================================================
   CONFIGURATION
   ============================================================ */

const CONFIG = Object.freeze({

  pageSize: 100,

  maximumExportRecords: 1000,

  refreshInterval: 0,

  dateLocale: "en-GB"

});


/* ============================================================
   STATE
   ============================================================ */

const state = {

  qrRecords: [],

  securityRecords: [],

  loading: false,

  refreshCount: 0,

  lastUpdated: null,

  initialized: false

};


/* ============================================================
   DOM HELPERS
   ============================================================ */

function element(id) {

  return document.getElementById(id);

}


function setText(id, value) {

  const node = element(id);

  if (node) {
    node.textContent = String(value ?? "");
  }

}


function setMessage(message, type = "") {

  const node = element("activityMessage");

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


function safeArray(value) {

  return Array.isArray(value) ? value : [];

}


/* ============================================================
   DATE FORMATTER
   ============================================================ */

function formatDate(value) {

  if (!value) return "Unknown";

  let date;

  if (typeof value === "number") {

    date = new Date(
      value < 1000000000000
        ? value * 1000
        : value
    );

  } else {

    date = new Date(value);

  }

  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }

  return new Intl.DateTimeFormat(
    CONFIG.dateLocale,
    {
      dateStyle: "medium",
      timeStyle: "medium"
    }
  ).format(date);

}


/* ============================================================
   NORMALIZE API RESPONSE

   Supports common response shapes.
   ============================================================ */

function extractRecords(response) {

  if (Array.isArray(response)) {
    return response;
  }

  if (!response || typeof response !== "object") {
    return [];
  }

  if (Array.isArray(response.records)) {
    return response.records;
  }

  if (Array.isArray(response.items)) {
    return response.items;
  }

  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (Array.isArray(response.events)) {
    return response.events;
  }

  return [];

}


/* ============================================================
   API RESPONSE VALIDATION
   ============================================================ */

function ensureSuccessfulResponse(response, label) {

  if (response === null || response === undefined) {

    throw new Error(
      `${label}: Empty API response`
    );

  }

  if (
    typeof response === "object" &&
    response.success === false
  ) {

    throw new Error(
      response.message || `${label}: API request failed`
    );

  }

  return response;

}


/* ============================================================
   HTML ELEMENT CREATION

   Never insert API values using innerHTML.
   ============================================================ */

function createCell(value) {

  const td = document.createElement("td");

  td.textContent = String(
    value ?? "—"
  );

  return td;

}


function createRow(values) {

  const tr = document.createElement("tr");

  values.forEach(value => {

    tr.appendChild(
      createCell(value)
    );

  });

  return tr;

}


function showEmptyRow(tableId, columns, message) {

  const tbody = element(tableId);

  if (!tbody) return;

  const tr = document.createElement("tr");

  const td = document.createElement("td");

  td.colSpan = columns;

  td.className = "activity-empty";

  td.textContent = message;

  tr.appendChild(td);

  tbody.replaceChildren(tr);

}


/* ============================================================
   EVENT FIELD HELPERS
   ============================================================ */

function getEventType(record) {

  return (
    record.eventType ||
    record.type ||
    record.action ||
    record.event ||
    "UNKNOWN"
  );

}


function getUserUID(record) {

  return (
    record.uid ||
    record.userUID ||
    record.userId ||
    "—"
  );

}


function getTimestamp(record) {

  return (
    record.timestamp ||
    record.createdAt ||
    record.time ||
    record.date ||
    null
  );

}


function getEventStatus(record) {

  return (
    record.status ||
    record.result ||
    record.outcome ||
    "RECORDED"
  );

}


/* ============================================================
   QR SEARCH AND FILTER
   ============================================================ */

function getFilteredQRRecords() {

  const search = (
    element("activityQRSearch")?.value || ""
  ).trim().toLowerCase();

  const filter = (
    element("activityQRFilter")?.value || "all"
  );

  return state.qrRecords.filter(record => {

    const type = getEventType(record);

    const searchable = [

      type,

      getUserUID(record),

      getEventStatus(record),

      getTimestamp(record)

    ].join(" ").toLowerCase();

    const matchesSearch =
      !search || searchable.includes(search);

    const matchesFilter =
      filter === "all" || type === filter;

    return matchesSearch && matchesFilter;

  });

}


/* ============================================================
   RENDER QR TABLE
   ============================================================ */

function renderQRRecords() {

  const tbody = element("activityQRTable");

  if (!tbody) return;

  const records = getFilteredQRRecords();

  if (!records.length) {

    showEmptyRow(
      "activityQRTable",
      4,
      "No matching QR activity records found."
    );

    return;

  }

  const fragment = document.createDocumentFragment();

  records.forEach(record => {

    fragment.appendChild(

      createRow([

        getUserUID(record),

        getEventType(record),

        getEventStatus(record),

        formatDate(getTimestamp(record))

      ])

    );

  });

  tbody.replaceChildren(fragment);

}


/* ============================================================
   SECURITY SEARCH
   ============================================================ */

function getFilteredSecurityRecords() {

  const search = (

    element("activitySecuritySearch")?.value || ""

  ).trim().toLowerCase();

  return state.securityRecords.filter(record => {

    const searchable = [

      getEventType(record),

      getUserUID(record),

      getEventStatus(record),

      getTimestamp(record)

    ].join(" ").toLowerCase();

    return (
      !search || searchable.includes(search)
    );

  });

}


/* ============================================================
   RENDER SECURITY TABLE
   ============================================================ */

function renderSecurityRecords() {

  const tbody = element("activitySecurityTable");

  if (!tbody) return;

  const records = getFilteredSecurityRecords();

  if (!records.length) {

    showEmptyRow(
      "activitySecurityTable",
      4,
      "No matching security events found."
    );

    return;

  }

  const fragment = document.createDocumentFragment();

  records.forEach(record => {

    fragment.appendChild(

      createRow([

        getEventType(record),

        getUserUID(record),

        getEventStatus(record),

        formatDate(getTimestamp(record))

      ])

    );

  });

  tbody.replaceChildren(fragment);

}


/* ============================================================
   UPDATE SUMMARY
   ============================================================ */

function updateSummary() {

  setText(
    "activityQRCount",
    state.qrRecords.length
  );

  setText(
    "activitySecurityCount",
    state.securityRecords.length
  );

  setText(
    "activityRefreshCount",
    state.refreshCount
  );

  setText(
    "activityLastUpdated",
    state.lastUpdated
      ? formatDate(state.lastUpdated)
      : "Not refreshed"
  );

  setText(
    "activityDataStatus",
    state.lastUpdated
      ? "Loaded"
      : "Waiting"
  );

}


/* ============================================================
   FETCH QR AUDIT

   The existing API client is expected to return a response
   compatible with extractRecords().
   ============================================================ */

async function loadQRAudit() {

  const response = await getQRAudit({

    limit: CONFIG.pageSize

  });

  ensureSuccessfulResponse(
    response,
    "QR audit"
  );

  return extractRecords(response);

}


/* ============================================================
   FETCH SECURITY EVENTS
   ============================================================ */

async function loadSecurityEvents() {

  const response = await getSecurityEvents({

    limit: CONFIG.pageSize

  });

  ensureSuccessfulResponse(
    response,
    "Security events"
  );

  return extractRecords(response);

}


/* ============================================================
   REFRESH ALL DATA
   ============================================================ */

async function refreshActivity() {

  if (state.loading) return;

  state.loading = true;

  const refreshButton = element(
    "activityRefreshButton"
  );

  if (refreshButton) {

    refreshButton.disabled = true;

    refreshButton.textContent = "Refreshing...";

  }

  setMessage(
    "Loading activity records...",
    "loading"
  );

  try {

    const [
      qrResult,
      securityResult
    ] = await Promise.allSettled([

      loadQRAudit(),

      loadSecurityEvents()

    ]);

    const errors = [];

    if (qrResult.status === "fulfilled") {

      state.qrRecords = qrResult.value;

    } else {

      errors.push(
        "QR: " + qrResult.reason.message
      );

    }

    if (securityResult.status === "fulfilled") {

      state.securityRecords = securityResult.value;

    } else {

      errors.push(
        "Security: " + securityResult.reason.message
      );

    }

    state.refreshCount += 1;

    state.lastUpdated = new Date();

    renderQRRecords();

    renderSecurityRecords();

    updateSummary();

    if (errors.length === 2) {

      setMessage(
        "Both activity requests failed. " +
        errors.join(" | "),
        "error"
      );

    } else if (errors.length === 1) {

      setMessage(
        "Partial data loaded. " +
        errors.join(" | "),
        "error"
      );

    } else {

      setMessage(
        "Activity data loaded successfully.",
        "success"
      );

    }

  } catch (error) {

    console.error(
      "AYNA Activity Refresh Error:",
      error
    );

    setMessage(
      error.message || "Activity loading failed.",
      "error"
    );

  } finally {

    state.loading = false;

    if (refreshButton) {

      refreshButton.disabled = false;

      refreshButton.textContent = "Refresh Activity";

    }

  }

}


/* ============================================================
   CSV EXPORT HELPERS
   ============================================================ */

function escapeCSV(value) {

  const text = String(value ?? "");

  return '"' +
    text.replace(/"/g, '""') +
    '"';

}


function downloadCSV(filename, headers, rows) {

  if (!rows.length) {

    setMessage(
      "There are no records to export.",
      "error"
    );

    return;

  }

  const limitedRows = rows.slice(
    0,
    CONFIG.maximumExportRecords
  );

  const csvRows = [

    headers,

    ...limitedRows

  ];

  const csv = "\uFEFF" + csvRows
    .map(row => row.map(escapeCSV).join(","))
    .join("\r\n");

  const blob = new Blob(
    [csv],
    {
      type: "text/csv;charset=utf-8;"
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

  setMessage(
    `${limitedRows.length} records exported.`,
    "success"
  );

}


/* ============================================================
   EXPORT QR AUDIT
   ============================================================ */

function exportQRRecords() {

  const rows = state.qrRecords.map(record => [

    getUserUID(record),

    getEventType(record),

    getEventStatus(record),

    formatDate(getTimestamp(record))

  ]);

  downloadCSV(

    "ayna-book-qr-activity.csv",

    [
      "User UID",
      "Event Type",
      "Status",
      "Timestamp"
    ],

    rows

  );

}


/* ============================================================
   EXPORT SECURITY EVENTS
   ============================================================ */

function exportSecurityRecords() {

  const rows = state.securityRecords.map(record => [

    getEventType(record),

    getUserUID(record),

    getEventStatus(record),

    formatDate(getTimestamp(record))

  ]);

  downloadCSV(

    "ayna-book-security-events.csv",

    [
      "Event Type",
      "User UID",
      "Status",
      "Timestamp"
    ],

    rows

  );

}


/* ============================================================
   CLEAR SEARCH
   ============================================================ */

function clearSearch() {

  const qrSearch = element("activityQRSearch");

  const securitySearch = element(
    "activitySecuritySearch"
  );

  const qrFilter = element("activityQRFilter");

  if (qrSearch) qrSearch.value = "";

  if (securitySearch) securitySearch.value = "";

  if (qrFilter) qrFilter.value = "all";

  renderQRRecords();

  renderSecurityRecords();

  setMessage(
    "Search filters cleared.",
    "success"
  );

}


/* ============================================================
   AUTHENTICATION
   ============================================================ */

async function authorizeAdmin() {

  setText(
    "activityAuthStatus",
    "Verifying..."
  );

  let result;

  try {

    result = await verifyAdminSession();

  } catch (error) {

    console.error(
      "Admin verification failed:",
      error
    );

    throw new Error(
      "Admin session verification failed."
    );

  }

  /*
    Accept only explicit successful authorization.
    If admin-auth.js returns a different response format,
    align this check with its actual documented result.
  */

  const authorized =
    result === true ||
    (
      typeof result === "object" &&
      result !== null &&
      (
        result.success === true ||
        result.isAdmin === true
      )
    );

  if (!authorized) {

    setText(
      "activityAuthStatus",
      "Access Denied"
    );

    throw new Error(
      "You are not authorized to access this page."
    );

  }

  setText(
    "activityAuthStatus",
    "Verified Admin"
  );

}


/* ============================================================
   API HEALTH CHECK
   ============================================================ */

async function checkAPI() {

  try {

    const result = await testAdminAPI();

    if (
      result === true ||
      result?.success === true
    ) {

      setMessage(
        "Admin API connection successful.",
        "success"
      );

      return true;

    }

    setMessage(
      "Admin API health check did not confirm success.",
      "error"
    );

    return false;

  } catch (error) {

    console.error(
      "Admin API test failed:",
      error
    );

    setMessage(
      "Admin API is unavailable. Check API URL and deployment.",
      "error"
    );

    return false;

  }

}


/* ============================================================
   EVENT LISTENERS
   ============================================================ */

function bindEvents() {

  element("activityRefreshButton")
    ?.addEventListener(
      "click",
      refreshActivity
    );

  element("activityQRSearch")
    ?.addEventListener(
      "input",
      renderQRRecords
    );

  element("activityQRFilter")
    ?.addEventListener(
      "change",
      renderQRRecords
    );

  element("activitySecuritySearch")
    ?.addEventListener(
      "input",
      renderSecurityRecords
    );

  element("activityExportQR")
    ?.addEventListener(
      "click",
      exportQRRecords
    );

  element("activityExportSecurity")
    ?.addEventListener(
      "click",
      exportSecurityRecords
    );

  element("activityClearSearchButton")
    ?.addEventListener(
      "click",
      clearSearch
    );

  element("activityLogoutButton")
    ?.addEventListener(
      "click",
      async () => {

        try {

          await adminLogout();

          window.location.href = "./login.html";

        } catch (error) {

          console.error(
            "Admin logout failed:",
            error
          );

          setMessage(
            "Logout failed. Please try again.",
            "error"
          );

        }

      }
    );

}


/* ============================================================
   INITIALIZE
   ============================================================ */

async function initializeAdminActivity() {

  if (state.initialized) return;

  state.initialized = true;

  try {

    bindEvents();

    await authorizeAdmin();

    await checkAPI();

    await refreshActivity();

  } catch (error) {

    console.error(
      "AYNA Admin Activity Initialization:",
      error
    );

    setMessage(
      error.message || "Initialization failed.",
      "error"
    );

    const container = document.querySelector(
      ".admin-container"
    );

    if (container) {

      const warning = document.createElement("div");

      warning.className = "activity-notice activity-error";

      warning.textContent =
        "Admin access could not be verified. Activity data is unavailable.";

      container.prepend(warning);

    }

  }

}


/* ============================================================
   PUBLIC API
   ============================================================ */

window.AYNA_ADMIN_ACTIVITY = Object.freeze({

  initialize: initializeAdminActivity,

  refresh: refreshActivity,

  exportQR: exportQRRecords,

  exportSecurity: exportSecurityRecords,

  clearSearch,

  getState() {

    return {

      qrCount: state.qrRecords.length,

      securityCount: state.securityRecords.length,

      loading: state.loading,

      refreshCount: state.refreshCount,

      lastUpdated: state.lastUpdated

    };

  }

});


/* ============================================================
   START
   ============================================================ */

if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initializeAdminActivity,
    { once: true }
  );

} else {

  initializeAdminActivity();

}
