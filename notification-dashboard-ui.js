
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * NOTIFICATION DASHBOARD UI
 *
 * File: notification-dashboard-ui.js
 *
 * Features:
 * - Admin analytics dashboard
 * - Notification statistics
 * - Daily performance chart
 * - Category analytics
 * - Date filters
 * - JSON export
 * - API authentication
 * - Responsive interface
 *
 * Browser module.
 * =========================================================
 */

import { auth } from "./firebase-config.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const DASHBOARD_CONFIG = Object.freeze({

  apiEndpoint: "/api/notification-dashboard",

  refreshInterval: 60000,

  defaultPeriod: "7days",

  containerId: "ayna-notification-dashboard",

  maxReportDays: 31

});

const state = {
  period: "7days",
  overview: null,
  report: null,
  categories: [],
  loading: false,
  error: null,
  timer: null,
  controller: null,
  initialized: false
};

/* =========================================================
   2. SAFE HELPERS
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

function formatNumber(value) {

  return new Intl.NumberFormat("en-US")
    .format(Number(value) || 0);

}

function formatPercent(value) {

  return `${(
    Number(value) || 0
  ).toFixed(2)}%`;

}

function dateKey(date) {

  return date.toISOString().slice(0, 10);

}

function getDateRange(period) {

  const end = new Date();

  const days = period === "30days"
    ? 30
    : period === "today"
      ? 1
      : 7;

  const start = new Date(
    end.getTime() - (days - 1) * 86400000
  );

  return {
    startDate: dateKey(start),
    endDate: dateKey(end)
  };

}

/* =========================================================
   3. AUTHENTICATION
========================================================= */

async function getToken() {

  const user = auth.currentUser;

  if (!user) {
    throw new Error("অ্যাডমিন লগইন প্রয়োজন।");
  }

  return user.getIdToken();

}

/* =========================================================
   4. API REQUEST
========================================================= */

async function dashboardRequest(action, params = {}) {

  const token = await getToken();

  const url = new URL(
    DASHBOARD_CONFIG.apiEndpoint,
    window.location.origin
  );

  url.searchParams.set("action", action);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {

    method: "GET",

    headers: {
      "Authorization": `Bearer ${token}`,
      "Accept": "application/json"
    },

    cache: "no-store",

    signal: state.controller?.signal

  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "Dashboard API error."
    );
  }

  return result.data;

}

/* =========================================================
   5. LOAD OVERVIEW
========================================================= */

async function loadOverview() {

  state.overview = await dashboardRequest(
    "overview",
    {
      date: dateKey(new Date())
    }
  );

}

/* =========================================================
   6. LOAD REPORT
========================================================= */

async function loadReport() {

  const range = getDateRange(state.period);

  state.report = await dashboardRequest(
    "report",
    range
  );

}

/* =========================================================
   7. LOAD CATEGORY REPORT
========================================================= */

async function loadCategories() {

  state.categories = await dashboardRequest(
    "categories",
    {
      date: dateKey(new Date())
    }
  );

}

/* =========================================================
   8. LOAD ALL DATA
========================================================= */

async function loadDashboard() {

  if (state.loading) return;

  state.loading = true;
  state.error = null;

  state.controller?.abort();

  state.controller = new AbortController();

  renderDashboard();

  try {

    await Promise.all([
      loadOverview(),
      loadReport(),
      loadCategories()
    ]);

  } catch (error) {

    if (error.name !== "AbortError") {
      state.error = error.message;
    }

  } finally {

    state.loading = false;
    renderDashboard();

  }

}

/* =========================================================
   9. CSS
========================================================= */

function injectDashboardStyles() {

  if (document.getElementById(
    "ayna-notification-dashboard-css"
  )) return;

  const style = document.createElement("style");

  style.id = "ayna-notification-dashboard-css";

  style.textContent = `

  #${DASHBOARD_CONFIG.containerId} {
    width: 100%;
    min-width: 0;
    color: #f7f2e7;
    font-family: Arial, sans-serif;
    box-sizing: border-box;
  }

  #${DASHBOARD_CONFIG.containerId} * {
    box-sizing: border-box;
  }

  .ayna-nd-wrap {
    background: #101010;
    border: 1px solid #4b3b17;
    border-radius: 18px;
    padding: 18px;
    width: 100%;
  }

  .ayna-nd-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding-bottom: 15px;
    border-bottom: 1px solid #806525;
  }

  .ayna-nd-title {
    font-size: 21px;
    font-weight: 800;
    color: #f5d47c;
    letter-spacing: .3px;
  }

  .ayna-nd-subtitle {
    color: #aaa;
    font-size: 12px;
    margin-top: 5px;
  }

  .ayna-nd-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .ayna-nd-btn {
    min-width: 60px;
    min-height: 60px;
    padding: 8px;
    border: 1px solid #b18a32;
    border-radius: 12px;
    background: linear-gradient(
      145deg,
      #f4d77e,
      #bd9135
    );
    color: #17120a;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 4px 0 #70511c;
    transition: transform .12s, box-shadow .12s;
  }

  .ayna-nd-btn:active {
    transform: translateY(4px);
    box-shadow: none;
  }

  .ayna-nd-btn:disabled {
    opacity: .5;
    cursor: not-allowed;
  }

  .ayna-nd-grid {
    display: grid;
    grid-template-columns: repeat(
      auto-fit,
      minmax(145px, 1fr)
    );
    gap: 12px;
    margin-top: 18px;
  }

  .ayna-nd-card {
    background: #1b1b1b;
    border: 1px solid #50401e;
    border-radius: 14px;
    padding: 15px;
    min-width: 0;
  }

  .ayna-nd-label {
    color: #bcbcbc;
    font-size: 12px;
  }

  .ayna-nd-value {
    color: #f6d77d;
    font-size: 25px;
    font-weight: 800;
    margin-top: 10px;
    overflow-wrap: anywhere;
  }

  .ayna-nd-section {
    margin-top: 22px;
  }

  .ayna-nd-section h3 {
    font-size: 16px;
    color: #f5d47c;
    margin: 0 0 12px;
  }

  .ayna-nd-filter {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 18px;
  }

  .ayna-nd-filter button {
    min-width: 60px;
    min-height: 60px;
    border-radius: 12px;
    border: 1px solid #78602d;
    background: #252525;
    color: #f6d77d;
    padding: 8px;
    font-weight: 700;
    cursor: pointer;
  }

  .ayna-nd-filter button.active {
    background: #e4c16c;
    color: #17120a;
  }

  .ayna-nd-chart {
    display: block;
    width: 100%;
    height: auto;
    background: #191919;
    border: 1px solid #40351e;
    border-radius: 14px;
  }

  .ayna-nd-table-wrap {
    overflow-x: auto;
    width: 100%;
  }

  .ayna-nd-table {
    width: 100%;
    min-width: 480px;
    border-collapse: collapse;
    font-size: 12px;
  }

  .ayna-nd-table th,
  .ayna-nd-table td {
    padding: 12px 9px;
    text-align: left;
    border-bottom: 1px solid #383838;
  }

  .ayna-nd-table th {
    color: #e6c36f;
  }

  .ayna-nd-muted {
    color: #aaa;
    font-size: 12px;
  }

  .ayna-nd-error {
    color: #ff9999;
    background: #381b1b;
    padding: 12px;
    border-radius: 10px;
    margin-top: 12px;
  }

  .ayna-nd-status {
    display: inline-block;
    padding: 6px 10px;
    border-radius: 20px;
    background: #263c2c;
    color: #9de3a8;
    font-size: 11px;
  }

  @media(max-width: 520px) {

    .ayna-nd-wrap {
      padding: 11px;
    }

    .ayna-nd-title {
      font-size: 18px;
    }

    .ayna-nd-value {
      font-size: 22px;
    }

  }

  `;

  document.head.appendChild(style);

}

/* =========================================================
   10. STATISTIC CARD
========================================================= */

function statisticCard(label, value) {

  return `

    <div class="ayna-nd-card">

      <div class="ayna-nd-label">
        ${escapeHTML(label)}
      </div>

      <div class="ayna-nd-value">
        ${escapeHTML(formatNumber(value))}
      </div>

    </div>

  `;

}

/* =========================================================
   11. DRAW CHART
========================================================= */

function renderChart() {

  const reports = state.report?.reports || [];

  if (!reports.length) {
    return `
      <p class="ayna-nd-muted">
        এখনো কোনো রিপোর্ট পাওয়া যায়নি।
      </p>
    `;
  }

  const width = 700;
  const height = 260;

  const padding = 35;

  const maximum = Math.max(
    1,
    ...reports.map(item => item.created || 0)
  );

  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const points = reports.map((item, index) => {

    const x = padding +
      (reports.length === 1
        ? chartWidth / 2
        : index * chartWidth / (reports.length - 1));

    const y = height - padding -
      ((item.created || 0) / maximum) * chartHeight;

    return {
      x,
      y,
      label: item.date,
      value: item.created || 0
    };

  });

  const line = points.map(
    point => `${point.x},${point.y}`
  ).join(" ");

  const circles = points.map(point => `

    <circle
      cx="${point.x}"
      cy="${point.y}"
      r="5"
      fill="#f2ce70"
    />

  `).join("");

  const labels = points.map(point => `

    <text
      x="${point.x}"
      y="${height - 9}"
      text-anchor="middle"
      fill="#aaa"
      font-size="10"
    >
      ${escapeHTML(point.label.slice(5))}
    </text>

  `).join("");

  const values = points.map(point => `

    <text
      x="${point.x}"
      y="${Math.max(15, point.y - 10)}"
      text-anchor="middle"
      fill="#f2ce70"
      font-size="10"
    >
      ${formatNumber(point.value)}
    </text>

  `).join("");

  return `

    <svg
      class="ayna-nd-chart"
      viewBox="0 0 ${width} ${height}"
      role="img"
      aria-label="Daily created notifications chart"
    >

      <polyline
        points="${line}"
        fill="none"
        stroke="#d6ad50"
        stroke-width="3"
        stroke-linejoin="round"
      />

      ${circles}
      ${labels}
      ${values}

    </svg>

  `;

}

/* =========================================================
   12. CATEGORY TABLE
========================================================= */

function renderCategoryTable() {

  const categories = state.categories || [];

  if (!categories.length) {
    return `
      <p class="ayna-nd-muted">
        কোনো ক্যাটাগরি ডেটা পাওয়া যায়নি।
      </p>
    `;
  }

  const rows = categories.map(item => `

    <tr>

      <td>
        ${escapeHTML(item.category)}
      </td>

      <td>
        ${formatNumber(item.created)}
      </td>

      <td>
        ${formatNumber(item.pushSent)}
      </td>

      <td>
        ${formatNumber(item.pushFailed)}
      </td>

      <td>
        ${formatNumber(item.read)}
      </td>

    </tr>

  `).join("");

  return `

    <div class="ayna-nd-table-wrap">

      <table class="ayna-nd-table">

        <thead>
          <tr>
            <th>Category</th>
            <th>Created</th>
            <th>Sent</th>
            <th>Failed</th>
            <th>Read</th>
          </tr>
        </thead>

        <tbody>
          ${rows}
        </tbody>

      </table>

    </div>

  `;

}

/* =========================================================
   13. RENDER DASHBOARD
========================================================= */

function renderDashboard() {

  const root = document.getElementById(
    DASHBOARD_CONFIG.containerId
  );

  if (!root) return;

  const totals =
    state.report?.totals ||
    state.overview?.summary ||
    {};

  const errorHTML = state.error
    ? `
      <div class="ayna-nd-error" role="alert">
        ${escapeHTML(state.error)}
      </div>
    `
    : "";

  root.innerHTML = `

    <div class="ayna-nd-wrap">

      <header class="ayna-nd-header">

        <div>

          <div class="ayna-nd-title">
            AYNA BOOK
            Notification Analytics
          </div>

          <div class="ayna-nd-subtitle">
            Smart Notification Control Center
          </div>

        </div>

        <div class="ayna-nd-actions">

          <button
            type="button"
            class="ayna-nd-btn"
            data-action="refresh"
            ${state.loading ? "disabled" : ""}
          >
            ↻<br>Refresh
          </button>

          <button
            type="button"
            class="ayna-nd-btn"
            data-action="export"
          >
            ↓<br>Export
          </button>

        </div>

      </header>

      <div class="ayna-nd-filter">

        <button
          type="button"
          data-period="today"
          class="${state.period === "today" ? "active" : ""}"
        >
          Today
        </button>

        <button
          type="button"
          data-period="7days"
          class="${state.period === "7days" ? "active" : ""}"
        >
          7 Days
        </button>

        <button
          type="button"
          data-period="30days"
          class="${state.period === "30days" ? "active" : ""}"
        >
          30 Days
        </button>

      </div>

      ${errorHTML}

      ${state.loading ? `
        <p class="ayna-nd-muted">
          Dashboard data loading...
        </p>
      ` : ""}

      <div class="ayna-nd-grid">

        ${statisticCard(
          "Created Notifications",
          totals.created
        )}

        ${statisticCard(
          "Push Sent",
          totals.pushSent
        )}

        ${statisticCard(
          "Push Failed",
          totals.pushFailed
        )}

        ${statisticCard(
          "Notifications Read",
          totals.read
        )}

        ${statisticCard(
          "Notifications Clicked",
          totals.clicked
        )}

        <div class="ayna-nd-card">

          <div class="ayna-nd-label">
            Push Success Rate
          </div>

          <div class="ayna-nd-value">
            ${formatPercent(totals.pushSuccessRate)}
          </div>

        </div>

      </div>

      <section class="ayna-nd-section">

        <h3>Daily Notification Performance</h3>

        ${renderChart()}

      </section>

      <section class="ayna-nd-section">

        <h3>Category-wise Analytics</h3>

        ${renderCategoryTable()}

      </section>

      <section class="ayna-nd-section">

        <span class="ayna-nd-status">
          ${state.error ? "Connection Error" : "Dashboard Available"}
        </span>

        <p class="ayna-nd-muted">
          Last updated:
          ${new Date().toLocaleString()}
        </p>

      </section>

    </div>

  `;

}

/* =========================================================
   14. EXPORT REPORT
========================================================= */

function exportReport() {

  if (!state.report) {
    throw new Error("No report available.");
  }

  const content = JSON.stringify({

    app: "AYNA BOOK",

    reportGeneratedAt: new Date().toISOString(),

    period: state.period,

    report: state.report,

    categories: state.categories

  }, null, 2);

  const blob = new Blob(
    [content],
    {
      type: "application/json"
    }
  );

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;

  anchor.download =
    `ayna-notification-report-${Date.now()}.json`;

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  URL.revokeObjectURL(url);

}

/* =========================================================
   15. EVENT HANDLERS
========================================================= */

function handleDashboardClick(event) {

  const button = event.target.closest("button");

  if (!button) return;

  if (button.dataset.action === "refresh") {

    loadDashboard();

    return;

  }

  if (button.dataset.action === "export") {

    try {

      exportReport();

    } catch (error) {

      state.error = error.message;

      renderDashboard();

    }

    return;

  }

  if (button.dataset.period) {

    state.period = button.dataset.period;

    loadDashboard();

  }

}

/* =========================================================
   16. INITIALIZE DASHBOARD
========================================================= */

export async function initializeNotificationDashboard(
  options = {}
) {

  const containerId =
    options.containerId ||
    DASHBOARD_CONFIG.containerId;

  if (containerId !== DASHBOARD_CONFIG.containerId) {
    throw new Error(
      "Custom container IDs are not supported by this version."
    );
  }

  let root = document.getElementById(containerId);

  if (!root) {

    root = document.createElement("section");

    root.id = containerId;

    const target = options.target
      ? document.querySelector(options.target)
      : document.querySelector("main");

    if (!target) {
      throw new Error(
        "Dashboard target element not found."
      );
    }

    target.appendChild(root);

  }

  injectDashboardStyles();

  if (!state.initialized) {

    root.addEventListener(
      "click",
      handleDashboardClick
    );

    state.initialized = true;

  }

  await loadDashboard();

  if (state.timer) {
    clearInterval(state.timer);
  }

  state.timer = setInterval(() => {

    if (
      document.visibilityState === "visible" &&
      !state.loading
    ) {
      loadDashboard();
    }

  }, DASHBOARD_CONFIG.refreshInterval);

  return {
    success: !state.error,
    containerId
  };

}

/* =========================================================
   17. REFRESH
========================================================= */

export async function refreshNotificationDashboard() {

  await loadDashboard();

  return {
    success: !state.error,
    error: state.error
  };

}

/* =========================================================
   18. CHANGE PERIOD
========================================================= */

export async function setNotificationDashboardPeriod(
  period
) {

  if (
    !["today", "7days", "30days"].includes(period)
  ) {
    throw new Error("Invalid dashboard period.");
  }

  state.period = period;

  await loadDashboard();

  return state.period;

}

/* =========================================================
   19. DESTROY DASHBOARD
========================================================= */

export function destroyNotificationDashboard() {

  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }

  state.controller?.abort();

  const root = document.getElementById(
    DASHBOARD_CONFIG.containerId
  );

  if (root) {
    root.removeEventListener(
      "click",
      handleDashboardClick
    );
  }

  state.initialized = false;

  return true;

}

/* =========================================================
   20. DASHBOARD STATUS
========================================================= */

export function getNotificationDashboardStatus() {

  return {

    initialized: state.initialized,

    loading: state.loading,

    period: state.period,

    hasData: Boolean(state.report),

    error: state.error

  };

}
