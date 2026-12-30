
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * SECURITY ALERT ADMIN DASHBOARD
 *
 * File: functions/security-alert-dashboard.js
 *
 * Frontend ES Module
 *
 * Uses:
 * - Firebase Authentication
 * - Firebase ID Token
 * - Secure Cloud Functions API
 *
 * IMPORTANT:
 * Never access Firebase Admin SDK from this file.
 * =========================================================
 */

import { auth } from "../firebase-config.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const CONFIG = Object.freeze({

  apiEndpoint: "/api/security-alerts",

  containerId: "ayna-security-alert-dashboard",

  refreshInterval: 60000,

  maxAlerts: 200

});

const state = {

  alerts: [],

  filteredAlerts: [],

  loading: false,

  error: null,

  search: "",

  severity: "all",

  status: "open",

  selectedAlert: null,

  controller: null,

  timer: null,

  initialized: false

};

/* =========================================================
   2. HELPERS
========================================================= */

function escapeHTML(value) {

  return String(value ?? "").replace(
    /[&<>"']/g,
    character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]
  );

}

function formatDate(timestamp) {

  if (!Number.isFinite(Number(timestamp))) {
    return "Unknown";
  }

  return new Date(Number(timestamp))
    .toLocaleString();

}

function formatNumber(value) {

  return new Intl.NumberFormat("en-US")
    .format(Number(value) || 0);

}

function getSeverityClass(severity) {

  const allowed = [
    "critical",
    "high",
    "medium",
    "low"
  ];

  return allowed.includes(severity)
    ? severity
    : "low";

}

/* =========================================================
   3. AUTHENTICATION
========================================================= */

async function getAdminToken() {

  const user = auth.currentUser;

  if (!user) {
    throw new Error("অ্যাডমিন লগইন প্রয়োজন।");
  }

  const tokenResult = await user.getIdTokenResult();

  if (tokenResult.claims.admin !== true) {
    throw new Error("Admin permission denied.");
  }

  return user.getIdToken();

}

/* =========================================================
   4. SECURE API
========================================================= */

async function apiRequest(action, options = {}) {

  const token = await getAdminToken();

  const url = new URL(
    CONFIG.apiEndpoint,
    window.location.origin
  );

  url.searchParams.set("action", action);

  const response = await fetch(url, {

    method: options.method || "GET",

    headers: {

      "Authorization": `Bearer ${token}`,

      "Content-Type": "application/json",

      "Accept": "application/json"

    },

    body: options.body
      ? JSON.stringify(options.body)
      : undefined,

    cache: "no-store",

    signal: state.controller?.signal

  });

  const result = await response.json();

  if (!response.ok || result.success !== true) {

    throw new Error(
      result.error || "Security API request failed."
    );

  }

  return result.data;

}

/* =========================================================
   5. LOAD ALERTS
========================================================= */

async function loadAlerts() {

  if (state.loading) return;

  state.loading = true;

  state.error = null;

  state.controller?.abort();

  state.controller = new AbortController();

  render();

  try {

    const data = await apiRequest(
      "list",
      {
        method: "GET"
      }
    );

    state.alerts = Array.isArray(data.alerts)
      ? data.alerts.slice(0, CONFIG.maxAlerts)
      : Array.isArray(data)
        ? data.slice(0, CONFIG.maxAlerts)
        : [];

    applyFilters();

  } catch (error) {

    if (error.name !== "AbortError") {
      state.error = error.message;
    }

  } finally {

    state.loading = false;

    render();

  }

}

/* =========================================================
   6. FILTER ALERTS
========================================================= */

function applyFilters() {

  const search = state.search.toLowerCase();

  state.filteredAlerts = state.alerts.filter(alert => {

    const severity = getSeverityClass(
      alert.severity
    );

    const matchesSeverity =
      state.severity === "all" ||
      severity === state.severity;

    const matchesStatus =
      state.status === "all" ||
      alert.status === state.status;

    const searchable = [

      alert.id,

      alert.type,

      alert.status,

      alert.severity,

      alert.metadata?.reason,

      alert.metadata?.description

    ].join(" ").toLowerCase();

    const matchesSearch =
      !search || searchable.includes(search);

    return (
      matchesSeverity &&
      matchesStatus &&
      matchesSearch
    );

  });

}

/* =========================================================
   7. STATISTICS
========================================================= */

function calculateStatistics() {

  const alerts = state.alerts;

  return {

    total: alerts.length,

    critical: alerts.filter(
      item => item.severity === "critical"
    ).length,

    high: alerts.filter(
      item => item.severity === "high"
    ).length,

    medium: alerts.filter(
      item => item.severity === "medium"
    ).length,

    low: alerts.filter(
      item => item.severity === "low"
    ).length,

    open: alerts.filter(
      item => item.status === "open"
    ).length,

    resolved: alerts.filter(
      item => item.status === "resolved"
    ).length

  };

}

/* =========================================================
   8. CSS
========================================================= */

function injectStyles() {

  if (document.getElementById(
    "ayna-security-dashboard-css"
  )) return;

  const style = document.createElement("style");

  style.id = "ayna-security-dashboard-css";

  style.textContent = `

  #${CONFIG.containerId} {
    width: 100%;
    min-width: 0;
    color: #f7f1e5;
    font-family: Arial, sans-serif;
  }

  #${CONFIG.containerId} * {
    box-sizing: border-box;
  }

  .ayna-sec-wrapper {
    background: #101010;
    border: 1px solid #725622;
    border-radius: 18px;
    padding: 16px;
  }

  .ayna-sec-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    border-bottom: 1px solid #705521;
    padding-bottom: 15px;
  }

  .ayna-sec-title {
    color: #f5d47c;
    font-size: 21px;
    font-weight: 800;
  }

  .ayna-sec-subtitle {
    color: #aaa;
    font-size: 12px;
    margin-top: 5px;
  }

  .ayna-sec-grid {
    display: grid;
    grid-template-columns: repeat(
      auto-fit,
      minmax(130px, 1fr)
    );
    gap: 10px;
    margin-top: 18px;
  }

  .ayna-sec-card {
    padding: 15px;
    border: 1px solid #4a3a1c;
    border-radius: 13px;
    background: #1b1b1b;
  }

  .ayna-sec-card-label {
    font-size: 12px;
    color: #bbb;
  }

  .ayna-sec-card-value {
    font-size: 25px;
    font-weight: 800;
    color: #f5d47c;
    margin-top: 8px;
  }

  .ayna-sec-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
    margin-top: 18px;
  }

  .ayna-sec-controls input,
  .ayna-sec-controls select,
  .ayna-sec-modal textarea {
    background: #202020;
    border: 1px solid #69552d;
    border-radius: 9px;
    color: #fff;
    padding: 12px;
    min-width: 0;
    flex: 1;
  }

  .ayna-sec-btn {
    min-width: 60px;
    min-height: 60px;
    padding: 8px;
    border: 1px solid #b38b36;
    border-radius: 12px;
    background: linear-gradient(
      145deg,
      #f4d77e,
      #b88c32
    );
    color: #17120a;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 4px 0 #6c501e;
  }

  .ayna-sec-btn:active {
    transform: translateY(4px);
    box-shadow: none;
  }

  .ayna-sec-list {
    display: grid;
    gap: 10px;
    margin-top: 16px;
  }

  .ayna-sec-alert {
    background: #1c1c1c;
    border: 1px solid #393939;
    border-left: 4px solid #8c8c8c;
    border-radius: 12px;
    padding: 14px;
  }

  .ayna-sec-alert.critical {
    border-left-color: #f04444;
  }

  .ayna-sec-alert.high {
    border-left-color: #e58c36;
  }

  .ayna-sec-alert.medium {
    border-left-color: #d5bd45;
  }

  .ayna-sec-alert.low {
    border-left-color: #4aaf79;
  }

  .ayna-sec-alert-title {
    font-size: 14px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }

  .ayna-sec-meta {
    color: #aaa;
    font-size: 11px;
    margin-top: 7px;
    overflow-wrap: anywhere;
  }

  .ayna-sec-tag {
    display: inline-block;
    font-size: 10px;
    padding: 5px 8px;
    border-radius: 20px;
    background: #343434;
    color: #f1d58d;
    margin-top: 8px;
  }

  .ayna-sec-error {
    padding: 12px;
    border-radius: 10px;
    background: #451d1d;
    color: #ffb5b5;
    margin-top: 12px;
  }

  .ayna-sec-empty {
    padding: 25px 10px;
    text-align: center;
    color: #aaa;
  }

  .ayna-sec-modal {
    position: fixed;
    inset: 0;
    z-index: 99999;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0,0,0,.82);
    padding: 15px;
  }

  .ayna-sec-modal-content {
    width: 100%;
    max-width: 500px;
    max-height: 85vh;
    overflow-y: auto;
    padding: 20px;
    background: #191919;
    border: 1px solid #9b7835;
    border-radius: 16px;
  }

  .ayna-sec-modal-content h3 {
    color: #f5d47c;
  }

  .ayna-sec-modal textarea {
    display: block;
    width: 100%;
    min-height: 100px;
    margin: 12px 0;
  }

  @media(max-width: 480px) {

    .ayna-sec-wrapper {
      padding: 10px;
    }

    .ayna-sec-title {
      font-size: 18px;
    }

  }

  `;

  document.head.appendChild(style);

}

/* =========================================================
   9. STAT CARD
========================================================= */

function statCard(label, value) {

  return `

    <div class="ayna-sec-card">

      <div class="ayna-sec-card-label">
        ${escapeHTML(label)}
      </div>

      <div class="ayna-sec-card-value">
        ${formatNumber(value)}
      </div>

    </div>

  `;

}

/* =========================================================
   10. ALERT ITEM
========================================================= */

function renderAlert(alert) {

  const severity = getSeverityClass(
    alert.severity
  );

  return `

    <article
      class="ayna-sec-alert ${severity}"
      data-alert-id="${escapeHTML(alert.id)}"
    >

      <div class="ayna-sec-alert-title">

        ${escapeHTML(
          String(alert.type || "Security event")
            .replaceAll("_", " ")
        )}

      </div>

      <span class="ayna-sec-tag">
        ${escapeHTML(severity.toUpperCase())}
      </span>

      <span class="ayna-sec-tag">
        ${escapeHTML(alert.status || "unknown")}
      </span>

      <div class="ayna-sec-meta">

        Alert ID:
        ${escapeHTML(alert.id)}

      </div>

      <div class="ayna-sec-meta">

        Created:
        ${escapeHTML(formatDate(alert.createdAt))}

      </div>

      <div class="ayna-sec-meta">

        Events:
        ${formatNumber(alert.count)}

      </div>

      <button
        type="button"
        class="ayna-sec-btn"
        data-action="details"
        data-id="${escapeHTML(alert.id)}"
      >
        View Details
      </button>

    </article>

  `;

}

/* =========================================================
   11. MAIN RENDER
========================================================= */

function render() {

  const root = document.getElementById(
    CONFIG.containerId
  );

  if (!root) return;

  const stats = calculateStatistics();

  root.innerHTML = `

    <div class="ayna-sec-wrapper">

      <header class="ayna-sec-header">

        <div>

          <div class="ayna-sec-title">
            AYNA BOOK Security Center
          </div>

          <div class="ayna-sec-subtitle">
            Security Alerts & Incident Management
          </div>

        </div>

        <button
          type="button"
          class="ayna-sec-btn"
          data-action="refresh"
          ${state.loading ? "disabled" : ""}
        >
          ↻<br>Refresh
        </button>

      </header>

      ${state.error ? `

        <div class="ayna-sec-error" role="alert">
          ${escapeHTML(state.error)}
        </div>

      ` : ""}

      <div class="ayna-sec-grid">

        ${statCard("Total Alerts", stats.total)}

        ${statCard("Critical", stats.critical)}

        ${statCard("High", stats.high)}

        ${statCard("Medium", stats.medium)}

        ${statCard("Low", stats.low)}

        ${statCard("Open", stats.open)}

        ${statCard("Resolved", stats.resolved)}

      </div>

      <div class="ayna-sec-controls">

        <input
          type="search"
          placeholder="Search security alerts..."
          data-control="search"
          value="${escapeHTML(state.search)}"
        />

        <select data-control="severity">

          <option value="all">All Severity</option>

          <option value="critical">Critical</option>

          <option value="high">High</option>

          <option value="medium">Medium</option>

          <option value="low">Low</option>

        </select>

        <select data-control="status">

          <option value="open">Open</option>

          <option value="resolved">Resolved</option>

          <option value="all">All Status</option>

        </select>

        <button
          type="button"
          class="ayna-sec-btn"
          data-action="export"
        >
          ↓<br>Export
        </button>

      </div>

      <section class="ayna-sec-list">

        <h3>Security Incidents</h3>

        ${state.loading ? `

          <div class="ayna-sec-empty">
            Loading security alerts...
          </div>

        ` : state.filteredAlerts.length

          ? state.filteredAlerts.map(
              renderAlert
            ).join("")

          : `

            <div class="ayna-sec-empty">
              No security alerts found.
            </div>

          `}

      </section>

      <p class="ayna-sec-meta">
        Last updated:
        ${escapeHTML(new Date().toLocaleString())}
      </p>

    </div>

    ${state.selectedAlert
      ? renderDetailsModal(state.selectedAlert)
      : ""}

  `;

  const severity = root.querySelector(
    '[data-control="severity"]'
  );

  const status = root.querySelector(
    '[data-control="status"]'
  );

  if (severity) severity.value = state.severity;

  if (status) status.value = state.status;

}

/* =========================================================
   12. ALERT DETAILS
========================================================= */

function renderDetailsModal(alert) {

  return `

    <div
      class="ayna-sec-modal"
      data-action="close-modal"
    >

      <div class="ayna-sec-modal-content">

        <h3>Security Incident Details</h3>

        <p>
          <strong>Type:</strong>
          ${escapeHTML(alert.type)}
        </p>

        <p>
          <strong>Severity:</strong>
          ${escapeHTML(alert.severity)}
        </p>

        <p>
          <strong>Status:</strong>
          ${escapeHTML(alert.status)}
        </p>

        <p>
          <strong>Alert ID:</strong>
          ${escapeHTML(alert.id)}
        </p>

        <p>
          <strong>User Hash:</strong>
          ${escapeHTML(alert.userHash || "Unavailable")}
        </p>

        <p>
          <strong>Created:</strong>
          ${escapeHTML(formatDate(alert.createdAt))}
        </p>

        <p>
          <strong>Event Count:</strong>
          ${formatNumber(alert.count)}
        </p>

        <p>
          <strong>Metadata:</strong>
        </p>

        <pre style="
          white-space:pre-wrap;
          overflow-wrap:anywhere;
          color:#ddd;
          font-size:12px;
        ">${escapeHTML(
          JSON.stringify(alert.metadata || {}, null, 2)
        )}</pre>

        ${alert.status === "open" ? `

          <textarea
            data-control="resolution"
            placeholder="Write investigation result..."
          ></textarea>

          <button
            type="button"
            class="ayna-sec-btn"
            data-action="resolve"
            data-id="${escapeHTML(alert.id)}"
          >
            Resolve Alert
          </button>

        ` : ""}

        <button
          type="button"
          class="ayna-sec-btn"
          data-action="close"
        >
          Close
        </button>

      </div>

    </div>

  `;

}

/* =========================================================
   13. RESOLVE ALERT
========================================================= */

async function resolveAlert(alertId) {

  const root = document.getElementById(
    CONFIG.containerId
  );

  const textarea = root?.querySelector(
    '[data-control="resolution"]'
  );

  const resolution = textarea?.value.trim();

  if (!resolution || resolution.length < 5) {

    throw new Error(
      "Please enter a meaningful resolution."
    );

  }

  await apiRequest(
    "resolve",
    {
      method: "POST",

      body: {

        alertId,

        resolution

      }

    }
  );

  state.selectedAlert = null;

  await loadAlerts();

}

/* =========================================================
   14. EXPORT
========================================================= */

function exportAlerts() {

  const data = {

    application: "AYNA BOOK",

    exportedAt: new Date().toISOString(),

    filters: {

      severity: state.severity,

      status: state.status,

      search: state.search

    },

    alerts: state.filteredAlerts

  };

  const blob = new Blob(

    [JSON.stringify(data, null, 2)],

    {
      type: "application/json"
    }

  );

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;

  anchor.download =
    `ayna-security-alerts-${Date.now()}.json`;

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  URL.revokeObjectURL(url);

}

/* =========================================================
   15. EVENT DELEGATION
========================================================= */

function handleClick(event) {

  const button = event.target.closest(
    "button[data-action]"
  );

  if (button) {

    const action = button.dataset.action;

    const id = button.dataset.id;

    if (action === "refresh") {

      loadAlerts();

    }

    if (action === "export") {

      exportAlerts();

    }

    if (action === "details") {

      state.selectedAlert =
        state.alerts.find(
          alert => alert.id === id
        ) || null;

      render();

    }

    if (action === "resolve") {

      resolveAlert(id).catch(error => {

        state.error = error.message;

        render();

      });

    }

    if (action === "close") {

      state.selectedAlert = null;

      render();

    }

    return;

  }

  if (
    event.target.matches(
      '[data-action="close-modal"]'
    )
  ) {

    if (event.target === event.currentTarget) {
      state.selectedAlert = null;
      render();
    }

  }

}

/* =========================================================
   16. FILTER EVENT
========================================================= */

function handleChange(event) {

  const control = event.target.dataset.control;

  if (control === "severity") {

    state.severity = event.target.value;

    applyFilters();

    render();

  }

  if (control === "status") {

    state.status = event.target.value;

    applyFilters();

    render();

  }

}

function handleInput(event) {

  if (
    event.target.dataset.control !== "search"
  ) {
    return;
  }

  state.search = event.target.value;

  applyFilters();

  const root = document.getElementById(
    CONFIG.containerId
  );

  const list = root?.querySelector(
    ".ayna-sec-list"
  );

  if (list) {

    list.innerHTML = `

      <h3>Security Incidents</h3>

      ${state.filteredAlerts.length

        ? state.filteredAlerts.map(
            renderAlert
          ).join("")

        : `
          <div class="ayna-sec-empty">
            No security alerts found.
          </div>
        `}

    `;

  }

}

/* =========================================================
   17. INITIALIZE
========================================================= */

export async function initializeSecurityAlertDashboard(
  options = {}
) {

  const rootId = CONFIG.containerId;

  let root = document.getElementById(rootId);

  if (!root) {

    root = document.createElement("section");

    root.id = rootId;

    const target = options.target
      ? document.querySelector(options.target)
      : document.querySelector("main");

    if (!target) {

      throw new Error(
        "Security dashboard target not found."
      );

    }

    target.appendChild(root);

  }

  injectStyles();

  if (!state.initialized) {

    root.addEventListener(
      "click",
      handleClick
    );

    root.addEventListener(
      "change",
      handleChange
    );

    root.addEventListener(
      "input",
      handleInput
    );

    state.initialized = true;

  }

  await loadAlerts();

  if (state.timer) {
    clearInterval(state.timer);
  }

  state.timer = setInterval(() => {

    if (
      document.visibilityState === "visible" &&
      !state.loading &&
      !state.selectedAlert
    ) {

      loadAlerts();

    }

  }, CONFIG.refreshInterval);

  return {

    success: !state.error,

    alerts: state.alerts.length

  };

}

/* =========================================================
   18. DESTROY
========================================================= */

export function destroySecurityAlertDashboard() {

  if (state.timer) {

    clearInterval(state.timer);

    state.timer = null;

  }

  state.controller?.abort();

  const root = document.getElementById(
    CONFIG.containerId
  );

  if (root) {

    root.removeEventListener(
      "click",
      handleClick
    );

    root.removeEventListener(
      "change",
      handleChange
    );

    root.removeEventListener(
      "input",
      handleInput
    );

  }

  state.initialized = false;

  return true;

}

/* =========================================================
   19. DASHBOARD STATUS
========================================================= */

export function getSecurityDashboardStatus() {

  return {

    initialized: state.initialized,

    loading: state.loading,

    alertCount: state.alerts.length,

    filteredCount: state.filteredAlerts.length,

    error: state.error

  };

}
