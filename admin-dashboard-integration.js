
/* ============================================================
   AYNA BOOK ★
   FILE #41: admin-dashboard-integration.js

   COMPLETE ADMIN DASHBOARD INTEGRATION

   Integrates:
   #35 admin-auth.js
   #38 admin-dashboard.js
   #39 admin-api.js (Backend)
   #40 admin-api-client.js

   Features:
   - Admin Authentication
   - Dashboard Statistics
   - User Management
   - User Search
   - QR Activity
   - Security Monitoring
   - API Connection Status
   - Audit Export
   - Refresh Controls

   Firebase Project: ayna-book
   Firebase SDK: 10.12.2
   ============================================================ */

import {
  verifyAdminSession,
  adminLogout
} from "./admin-auth.js";

import {
  getDashboardOverview,
  getUsers,
  getQRAudit,
  getSecurityEvents,
  getAdminAPIStatus,
  testAdminAPI
} from "./admin-api-client.js";

// ============================================================
// STATE
// ============================================================

const state = {
  initialized: false,
  loading: false,

  overview: null,
  users: [],
  audit: [],
  security: [],

  search: "",
  auditFilter: "all",

  nextCursor: null
};

// ============================================================
// HELPERS
// ============================================================

const $ = (id) =>
  document.getElementById(id);

function setText(id, value) {

  const element = $(id);

  if (element) {

    element.textContent =
      value === null || value === undefined
        ? "—"
        : String(value);

  }

}

function setStatus(message, type = "info") {

  const element = $("adminDashboardStatus");

  if (element) {

    element.textContent = message;

    element.dataset.status = type;

  }

  console.log(
    `[AYNA ADMIN] ${message}`
  );

}

function formatDate(value) {

  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString();

}

function makeCell(value) {

  const cell = document.createElement("td");

  cell.textContent =
    value === null || value === undefined
      ? "—"
      : String(value);

  return cell;

}

function makeRow(values) {

  const row = document.createElement("tr");

  values.forEach(value => {

    row.appendChild(makeCell(value));

  });

  return row;

}

// ============================================================
// API STATUS
// ============================================================

async function updateAPIStatus() {

  const result = await testAdminAPI();

  const element = $("adminAPIStatus");

  if (!element) return result;

  element.textContent = result.success
    ? "Connected"
    : "Disconnected";

  element.dataset.status = result.success
    ? "connected"
    : "disconnected";

  return result;

}

// ============================================================
// DASHBOARD STATISTICS
// ============================================================

async function loadStatistics() {

  const data = await getDashboardOverview();

  state.overview = data;

  setText("totalUsers", data.totalUsers);

  setText("verifiedUsers", data.verifiedUsers);

  setText("activeUsers", data.activeUsers);

  setText("totalAdmins", data.totalAdmins);

  setText("totalQRScans", data.totalQRScans);

  setText(
    "totalQRGenerated",
    data.totalQRGenerated
  );

  setText(
    "securityEvents",
    data.securityEvents
  );

  setText(
    "blockedEvents",
    data.blockedEvents
  );

  setText(
    "adminLastUpdated",
    formatDate(data.generatedAt)
  );

  return data;

}

// ============================================================
// USER MANAGEMENT
// ============================================================

async function loadUsers() {

  const data = await getUsers({

    limit: 25,

    search: state.search,

    cursor: state.nextCursor

  });

  state.users = Array.isArray(data.users)
    ? data.users
    : [];

  state.nextCursor = data.nextCursor || null;

  renderUsers();

  return data;

}

function renderUsers() {

  const body = $("adminUsersTable");

  if (!body) return;

  body.replaceChildren();

  if (!state.users.length) {

    body.appendChild(
      makeRow([
        "No users found.",
        "",
        "",
        "",
        ""
      ])
    );

    return;

  }

  state.users.forEach(user => {

    const row = makeRow([

      user.uid,

      user.email,

      user.emailVerified
        ? "Verified"
        : "Unverified",

      user.accountStatus || "Unknown",

      formatDate(user.createdAt)

    ]);

    body.appendChild(row);

  });

}

// ============================================================
// QR AUDIT MONITORING
// ============================================================

async function loadAudit() {

  const data = await getQRAudit({

    limit: 100,

    eventType: state.auditFilter

  });

  state.audit = Array.isArray(data.records)
    ? data.records
    : [];

  renderAudit();

  return data;

}

function renderAudit() {

  const body = $("adminAuditTable");

  if (!body) return;

  body.replaceChildren();

  if (!state.audit.length) {

    body.appendChild(
      makeRow([
        "No QR activity found.",
        "",
        "",
        ""
      ])
    );

    return;

  }

  state.audit.forEach(record => {

    body.appendChild(
      makeRow([

        record.uid,

        record.eventType,

        record.result || record.reason || "—",

        formatDate(record.timestamp)

      ])
    );

  });

}

// ============================================================
// SECURITY MONITORING
// ============================================================

async function loadSecurity() {

  const data = await getSecurityEvents();

  state.security = Array.isArray(data.events)
    ? data.events
    : [];

  renderSecurity();

  return data;

}

function renderSecurity() {

  const body = $("adminSecurityTable");

  if (!body) return;

  body.replaceChildren();

  if (!state.security.length) {

    body.appendChild(
      makeRow([
        "No security events found.",
        "",
        "",
        ""
      ])
    );

    return;

  }

  state.security.forEach(event => {

    body.appendChild(
      makeRow([

        event.type,

        event.uid,

        event.status,

        formatDate(event.timestamp)

      ])
    );

  });

}

// ============================================================
// REFRESH ALL SECTIONS
// ============================================================

export async function refreshDashboard() {

  if (state.loading) return;

  state.loading = true;

  setStatus(
    "Refreshing AYNA BOOK Admin Dashboard...",
    "loading"
  );

  try {

    const results = await Promise.allSettled([

      loadStatistics(),

      loadUsers(),

      loadAudit(),

      loadSecurity(),

      updateAPIStatus()

    ]);

    const failed = results.filter(
      result => result.status === "rejected"
    );

    if (failed.length) {

      console.error(
        "Dashboard section errors:",
        failed.map(item => item.reason)
      );

      setStatus(
        `${failed.length} section(s) could not load.`,
        "warning"
      );

    } else {

      setStatus(
        "All Admin Dashboard sections loaded.",
        "success"
      );

    }

    return results;

  } finally {

    state.loading = false;

  }

}

// ============================================================
// USER SEARCH
// ============================================================

function setupUserSearch() {

  const input = $("adminUserSearch");

  if (!input) return;

  let timer;

  input.addEventListener("input", () => {

    clearTimeout(timer);

    timer = setTimeout(async () => {

      state.search = input.value.trim();

      state.nextCursor = null;

      try {

        await loadUsers();

      } catch (error) {

        setStatus(error.message, "error");

      }

    }, 400);

  });

}

// ============================================================
// AUDIT FILTER
// ============================================================

function setupAuditFilter() {

  const select = $("adminAuditFilter");

  if (!select) return;

  select.addEventListener("change", async () => {

    state.auditFilter = select.value;

    try {

      await loadAudit();

    } catch (error) {

      setStatus(error.message, "error");

    }

  });

}

// ============================================================
// LOAD MORE USERS
// ============================================================

async function loadMoreUsers() {

  if (!state.nextCursor) return;

  try {

    const data = await getUsers({

      limit: 25,

      search: state.search,

      cursor: state.nextCursor

    });

    const newUsers = Array.isArray(data.users)
      ? data.users
      : [];

    state.users.push(...newUsers);

    state.nextCursor = data.nextCursor || null;

    renderUsers();

  } catch (error) {

    setStatus(error.message, "error");

  }

}

// ============================================================
// EXPORT QR AUDIT
// ============================================================

export function exportAudit() {

  const blob = new Blob(
    [
      JSON.stringify(state.audit, null, 2)
    ],
    {
      type: "application/json"
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    `ayna-book-qr-audit-${Date.now()}.json`;

  document.body.appendChild(link);

  link.click();

  link.remove();

  URL.revokeObjectURL(url);

}

// ============================================================
// EVENT LISTENERS
// ============================================================

function setupEvents() {

  $("adminRefreshButton")
    ?.addEventListener(
      "click",
      refreshDashboard
    );

  $("adminLogoutButton")
    ?.addEventListener(
      "click",
      adminLogout
    );

  $("adminExportAuditButton")
    ?.addEventListener(
      "click",
      exportAudit
    );

  $("adminLoadMoreUsers")
    ?.addEventListener(
      "click",
      loadMoreUsers
    );

  setupUserSearch();

  setupAuditFilter();

}

// ============================================================
// INITIALIZATION
// ============================================================

export async function initializeDashboardIntegration() {

  if (state.initialized) return;

  try {

    setStatus(
      "Verifying Admin account...",
      "loading"
    );

    const result = await verifyAdminSession({

      redirect: true

    });

    if (!result.success) {

      setStatus(
        "Admin access denied.",
        "error"
      );

      return false;

    }

    setupEvents();

    state.initialized = true;

    await refreshDashboard();

    return true;

  } catch (error) {

    console.error(
      "AYNA BOOK Integration Error:",
      error
    );

    setStatus(
      "Admin Dashboard initialization failed.",
      "error"
    );

    return false;

  }

}

// ============================================================
// GLOBAL API
// ============================================================

window.AYNA_ADMIN_INTEGRATION = {

  initialize: initializeDashboardIntegration,

  refresh: refreshDashboard,

  exportAudit,

  getState: () => ({

    initialized: state.initialized,

    loading: state.loading,

    users: state.users.length,

    auditRecords: state.audit.length,

    securityEvents: state.security.length,

    apiStatus: getAdminAPIStatus()

  })

};

// ============================================================
// AUTO START
// ============================================================

initializeDashboardIntegration();

console.log(
  "AYNA BOOK ★ Admin Dashboard Integration Loaded"
);
