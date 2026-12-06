
/* ============================================================
   AYNA BOOK ★
   FILE #40: admin-api-client.js

   SECURE ADMIN API CLIENT

   Features:
   - Firebase ID Token
   - Admin Claim Verification
   - Secure API Requests
   - Dashboard Data
   - User Management
   - QR Audit Monitoring
   - Security Monitoring
   - Request Timeout
   - Error Handling
   - API Status

   Firebase SDK: 10.12.2
   ============================================================ */

import { auth } from "./firebase.js";

import {
  getIdTokenResult
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ============================================================
// CONFIGURATION
// ============================================================

const API_CONFIG = {

  // Replace with your deployed Cloud Run API URL.
  // Example: https://your-service-xxxxx.run.app
  baseURL: "",

  apiPrefix: "/api/admin",

  timeout: 15000,

  maxRetries: 1,

  requireAdminClaim: true,

  requireVerifiedEmail: true

};

// ============================================================
// API STATE
// ============================================================

const apiState = {

  connected: false,

  loading: false,

  lastSuccess: null,

  lastError: null,

  requestCount: 0

};

// ============================================================
// HELPERS
// ============================================================

function emit(name, detail = {}) {

  window.dispatchEvent(
    new CustomEvent(name, { detail })
  );

}

function normalizeBaseURL() {

  const base = API_CONFIG.baseURL.trim();

  if (!base) {

    throw new Error(
      "Admin API URL has not been configured."
    );

  }

  const url = new URL(base);

  if (
    url.protocol !== "https:" &&
    url.hostname !== "localhost"
  ) {

    throw new Error(
      "Admin API must use HTTPS."
    );

  }

  return url.origin;
}

function getAPIUrl(path) {

  const base = normalizeBaseURL();

  const cleanPath = path.startsWith("/")
    ? path
    : `/${path}`;

  return (
    base +
    API_CONFIG.apiPrefix +
    cleanPath
  );

}

// ============================================================
// ADMIN TOKEN
// ============================================================

async function getAdminToken() {

  const user = auth.currentUser;

  if (!user) {

    throw new Error(
      "Please log in first."
    );

  }

  await user.reload();

  if (
    API_CONFIG.requireVerifiedEmail &&
    !user.emailVerified
  ) {

    throw new Error(
      "Email verification required."
    );

  }

  const tokenResult = await getIdTokenResult(
    user,
    true
  );

  if (
    API_CONFIG.requireAdminClaim &&
    tokenResult.claims.admin !== true
  ) {

    throw new Error(
      "Admin permission denied."
    );

  }

  return tokenResult.token;

}

// ============================================================
// ERROR HANDLER
// ============================================================

function createAPIError(message, status, code) {

  const error = new Error(message);

  error.status = status || 0;

  error.code = code || "API_ERROR";

  return error;

}

// ============================================================
// SECURE REQUEST
// ============================================================

async function request(path, options = {}) {

  const method = options.method || "GET";

  if (method !== "GET") {

    throw new Error(
      "This API client currently supports read-only GET requests."
    );

  }

  const token = await getAdminToken();

  const url = getAPIUrl(path);

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    API_CONFIG.timeout
  );

  apiState.loading = true;

  apiState.requestCount++;

  emit("ayna:admin-api-loading", {
    path
  });

  try {

    const response = await fetch(url, {

      method,

      headers: {

        "Authorization": `Bearer ${token}`,

        "Accept": "application/json"

      },

      credentials: "omit",

      cache: "no-store",

      redirect: "error",

      signal: controller.signal

    });

    const contentType =
      response.headers.get("content-type") || "";

    let data = null;

    if (contentType.includes("application/json")) {

      data = await response.json();

    }

    if (!response.ok) {

      throw createAPIError(
        data?.message || "Admin API request failed.",
        response.status,
        "HTTP_ERROR"
      );

    }

    if (
      !data ||
      data.success !== true
    ) {

      throw createAPIError(
        "Invalid Admin API response.",
        response.status,
        "INVALID_RESPONSE"
      );

    }

    apiState.connected = true;

    apiState.lastSuccess = new Date().toISOString();

    apiState.lastError = null;

    emit("ayna:admin-api-success", {
      path,
      timestamp: apiState.lastSuccess
    });

    return data;

  } catch (error) {

    apiState.connected = false;

    apiState.lastError = error.message;

    let message = error.message;

    if (error.name === "AbortError") {

      message = "Admin API request timed out.";

    }

    emit("ayna:admin-api-error", {
      path,
      message,
      status: error.status || 0
    });

    throw new Error(message);

  } finally {

    clearTimeout(timeout);

    apiState.loading = false;

    emit("ayna:admin-api-finished", {
      path
    });

  }

}

// ============================================================
// 1. DASHBOARD OVERVIEW
// ============================================================

export async function getDashboardOverview() {

  return request("/dashboard");

}

// ============================================================
// 2. USER MANAGEMENT
// ============================================================

export async function getUsers(options = {}) {

  const params = new URLSearchParams();

  params.set(
    "limit",
    String(options.limit || 25)
  );

  if (options.search) {

    params.set(
      "search",
      String(options.search).trim()
    );

  }

  if (options.cursor) {

    params.set(
      "cursor",
      String(options.cursor)
    );

  }

  return request(
    `/users?${params.toString()}`
  );

}

// ============================================================
// 3. QR AUDIT MONITORING
// ============================================================

export async function getQRAudit(options = {}) {

  const params = new URLSearchParams();

  params.set(
    "limit",
    String(options.limit || 100)
  );

  if (
    options.eventType &&
    options.eventType !== "all"
  ) {

    params.set(
      "eventType",
      String(options.eventType)
    );

  }

  return request(
    `/audit?${params.toString()}`
  );

}

// ============================================================
// 4. SECURITY MONITORING
// ============================================================

export async function getSecurityEvents() {

  return request("/security");

}

// ============================================================
// REFRESH ALL DASHBOARD DATA
// ============================================================

export async function refreshAllAdminData() {

  const results = await Promise.allSettled([

    getDashboardOverview(),

    getUsers(),

    getQRAudit(),

    getSecurityEvents()

  ]);

  const output = {

    overview: null,

    users: null,

    audit: null,

    security: null,

    errors: []

  };

  const keys = [
    "overview",
    "users",
    "audit",
    "security"
  ];

  results.forEach((result, index) => {

    if (result.status === "fulfilled") {

      output[keys[index]] = result.value;

    } else {

      output.errors.push({

        section: keys[index],

        message: result.reason.message

      });

    }

  });

  return output;

}

// ============================================================
// CONNECTION TEST
// ============================================================

export async function testAdminAPI() {

  try {

    const result = await getDashboardOverview();

    return {

      success: true,

      connected: true,

      project: "ayna-book",

      totalUsers: result.totalUsers

    };

  } catch (error) {

    return {

      success: false,

      connected: false,

      error: error.message

    };

  }

}

// ============================================================
// API STATUS
// ============================================================

export function getAdminAPIStatus() {

  return {

    ...apiState,

    configured: Boolean(
      API_CONFIG.baseURL.trim()
    )

  };

}

// ============================================================
// GLOBAL API
// ============================================================

window.AYNA_ADMIN_API = {

  getDashboardOverview,

  getUsers,

  getQRAudit,

  getSecurityEvents,

  refreshAllAdminData,

  testAdminAPI,

  getStatus: getAdminAPIStatus

};

console.log(
  "AYNA BOOK ★ Admin API Client Loaded"
);
