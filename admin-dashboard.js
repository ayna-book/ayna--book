
/* ============================================================
   AYNA BOOK ★
   FILE #38: admin-dashboard.js

   ADVANCED ADMIN DASHBOARD

   Features:
   - Admin Authentication
   - Dashboard Statistics
   - User Management
   - QR Activity Monitoring
   - Security Event Monitoring
   - User Search
   - Audit Filtering
   - Secure API Requests
   - Refresh Dashboard

   Firebase Project: ayna-book
   Firebase SDK: 10.12.2

   IMPORTANT:
   This is the FRONTEND dashboard controller.
   A secure backend API is required.
   ============================================================ */

import { auth } from "./firebase.js";

import {
  verifyAdminSession,
  adminLogout
} from "./admin-auth.js";

// ============================================================
// CONFIGURATION
// ============================================================

const DASHBOARD_CONFIG = {
  appName: "AYNA BOOK",

  apiBase: "/api/admin",

  endpoints: {
    overview: "/dashboard",
    users: "/users",
    audit: "/audit",
    security: "/security"
  },

  pageSize: 25,

  requestTimeout: 15000
};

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

  userSearch: "",
  auditFilter: "all",

  userCursor: null
};

// ============================================================
// DOM HELPERS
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
    `[AYNA ADMIN ${type.toUpperCase()}]`,
    message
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

function createCell(value) {
  const cell = document.createElement("td");

  cell.textContent =
    value === null || value === undefined
      ? "—"
      : String(value);

  return cell;
}

function createRow(values) {
  const row = document.createElement("tr");

  values.forEach((value) => {
    row.appendChild(createCell(value));
  });

  return row;
}

// ============================================================
// SECURE API REQUEST
// ============================================================

async function adminRequest(path, options = {}) {

  const user = auth.currentUser;

  if (!user) {
    throw new Error("Admin login required.");
  }

  const token = await user.getIdToken();

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    DASHBOARD_CONFIG.requestTimeout
  );

  try {

    const response = await fetch(
      DASHBOARD_CONFIG.apiBase + path,
      {
        method: options.method || "GET",

        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",

          ...(options.headers || {})
        },

        body: options.body
          ? JSON.stringify(options.body)
          : undefined,

        credentials: "same-origin",

        cache: "no-store",

        signal: controller.signal
      }
    );

    const contentType =
      response.headers.get("content-type") || "";

    const data = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {

      const message =
        data?.message ||
        `Admin API error: ${response.status}`;

      throw new Error(message);
    }

    if (!data) {
      throw new Error("Invalid API response.");
    }

    return data;

  } finally {

    clearTimeout(timeout);
  }
}

// ============================================================
// OVERVIEW STATISTICS
// ============================================================

async function loadOverview() {

  const data = await adminRequest(
    DASHBOARD_CONFIG.endpoints.overview
  );

  state.overview = data;

  setText("totalUsers", data.totalUsers);
  setText("verifiedUsers", data.verifiedUsers);
  setText("activeUsers", data.activeUsers);
  setText("totalAdmins", data.totalAdmins);

  setText("totalQRScans", data.totalQRScans);
  setText("totalQRGenerated", data.totalQRGenerated);

  setText("securityEvents", data.securityEvents);
  setText("blockedEvents", data.blockedEvents);

  return data;
}

// ============================================================
// USER MANAGEMENT
// ============================================================

async function loadUsers() {

  const query = new URLSearchParams();

  query.set(
    "limit",
    String(DASHBOARD_CONFIG.pageSize)
  );

  if (state.userSearch) {
    query.set("search", state.userSearch);
  }

  if (state.userCursor) {
    query.set("cursor", state.userCursor);
  }

  const data = await adminRequest(
    `${DASHBOARD_CONFIG.endpoints.users}?${query}`
  );

  state.users = Array.isArray(data.users)
    ? data.users
    : [];

  state.userCursor = data.nextCursor || null;

  renderUsers();

  return data;
}

function renderUsers() {

  const tableBody = $("adminUsersTable");

  if (!tableBody) return;

  tableBody.replaceChildren();

  if (state.users.length === 0) {

    tableBody.appendChild(
      createRow(["No users found.", "", "", "", ""])
    );

    return;
  }

  state.users.forEach((user) => {

    const row = createRow([
      user.uid,
      user.email,
      user.emailVerified ? "Verified" : "Unverified",
      user.accountStatus || "Active",
      formatDate(user.createdAt)
    ]);

    tableBody.appendChild(row);
  });
}

// ============================================================
// QR AUDIT MONITORING
// ============================================================

async function loadAudit() {

  const query = new URLSearchParams();

  query.set("limit", "100");

  if (state.auditFilter !== "all") {
    query.set("eventType", state.auditFilter);
  }

  const data = await adminRequest(
    `${DASHBOARD_CONFIG.endpoints.audit}?${query}`
  );

  state.audit = Array.isArray(data.records)
    ? data.records
    : [];

  renderAudit();

  return data;
}

function renderAudit() {

  const tableBody = $("adminAuditTable");

  if (!tableBody) return;

  tableBody.replaceChildren();

  if (state.audit.length === 0) {

    tableBody.appendChild(
      createRow([
        "No activity found.",
        "",
        "",
        ""
      ])
    );

    return;
  }

  state.audit.forEach((record) => {

    const row = createRow([
      record.uid,
      record.eventType,
      record.result || "—",
      formatDate(record.timestamp)
    ]);

    tableBody.appendChild(row);
  });
}

// ============================================================
// SECURITY MONITORING
// ============================================================

async function loadSecurityEvents() {

  const data = await adminRequest(
    DASHBOARD_CONFIG.endpoints.security
  );

  state.security = Array.isArray(data.events)
    ? data.events
    : [];

  renderSecurityEvents();

  return data;
}

function renderSecurityEvents() {

  const tableBody = $("adminSecurityTable");

  if (!tableBody) return;

  tableBody.replaceChildren();

  if (state.security.length === 0) {

    tableBody.appendChild(
      createRow([
        "No security events.",
        "",
        "",
        ""
      ])
    );

    return;
  }

  state.security.forEach((event) => {

    const row = createRow([
      event.type,
      event.uid,
      event.status || "—",
      formatDate(event.timestamp)
    ]);

    tableBody.appendChild(row);
  });
}

// ============================================================
// SEARCH USERS
// ============================================================

function setupUserSearch() {

  const input = $("adminUserSearch");

  if (!input) return;

  let searchDelay;

  input.addEventListener("input", () => {

    clearTimeout(searchDelay);

    searchDelay = setTimeout(async () => {

      state.userSearch = input.value.trim();
      state.userCursor = null;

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
// LOAD ALL DASHBOARD DATA
// ============================================================

export async function refreshAdminDashboard() {

  if (state.loading) return;

  state.loading = true;

  setStatus(
    "Loading AYNA BOOK Admin Dashboard...",
    "loading"
  );

  try {

    const checks = await Promise.allSettled([
      loadOverview(),
      loadUsers(),
      loadAudit(),
      loadSecurityEvents()
    ]);

    const failed = checks.filter(
      (result) => result.status === "rejected"
    );

    if (failed.length > 0) {

      console.error(
        "Dashboard loading errors:",
        failed.map((item) => item.reason)
      );

      setStatus(
        `${failed.length} dashboard section(s) could not load.`,
        "warning"
      );

    } else {

      setStatus(
        "AYNA BOOK Admin Dashboard loaded successfully.",
        "success"
      );
    }

    return checks;

  } finally {

    state.loading = false;
  }
}

// ============================================================
// EXPORT AUDIT DATA
// ============================================================

export function exportAuditJSON() {

  const data = JSON.stringify(
    state.audit,
    null,
    2
  );

  const blob = new Blob(
    [data],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    `ayna-book-admin-audit-${Date.now()}.json`;

  document.body.appendChild(link);

  link.click();

  link.remove();

  URL.revokeObjectURL(url);
}

// ============================================================
// EVENT LISTENERS
// ============================================================

function setupDashboardEvents() {

  $("adminRefreshButton")
    ?.addEventListener(
      "click",
      refreshAdminDashboard
    );

  $("adminExportAuditButton")
    ?.addEventListener(
      "click",
      exportAuditJSON
    );

  $("adminLogoutButton")
    ?.addEventListener(
      "click",
      adminLogout
    );

  $("adminLoadMoreUsers")
    ?.addEventListener("click", async () => {

      if (!state.userCursor) return;

      try {
        await loadUsers();
      } catch (error) {
        setStatus(error.message, "error");
      }

    });

  setupUserSearch();
  setupAuditFilter();
}

// ============================================================
// INITIALIZATION
// ============================================================

export async function initializeAdminDashboard() {

  if (state.initialized) return;

  try {

    const verified = await verifyAdminSession({
      redirect: true
    });

    if (!verified.success) {
      return;
    }

    setupDashboardEvents();

    state.initialized = true;

    await refreshAdminDashboard();

  } catch (error) {

    console.error(
      "AYNA BOOK Dashboard Error:",
      error
    );

    setStatus(
      "Unable to initialize Admin Dashboard.",
      "error"
    );
  }
}

// ============================================================
// GLOBAL API
// ============================================================

window.AYNA_ADMIN_DASHBOARD = {
  initialize: initializeAdminDashboard,
  refresh: refreshAdminDashboard,
  exportAudit: exportAuditJSON,
  getState: () => ({
    initialized: state.initialized,
    loading: state.loading,
    userCount: state.users.length,
    auditCount: state.audit.length
  })
};

// ============================================================
// AUTO START
// ============================================================

initializeAdminDashboard();

console.log(
  "AYNA BOOK ★ Admin Dashboard Module Loaded"
);
