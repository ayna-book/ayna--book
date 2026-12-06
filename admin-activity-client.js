
/* ============================================================
   AYNA BOOK ★
   FILE: admin-activity-client.js

   ADMIN ACTIVITY API CLIENT

   Connects:
   backend/admin-activity-api.js

   Features:
   1. Firebase Admin authentication token
   2. Admin activity history
   3. Security history
   4. Configuration audit history
   5. Activity summary
   6. Security event submission
   7. Configuration audit submission
   8. API error handling

   Firebase SDK: 10.12.2
   ============================================================ */

import {
  auth
} from "./firebase.js";


/* ============================================================
   CONFIGURATION

   IMPORTANT:
   Replace the empty baseURL with your deployed backend URL.

   Example:
   https://your-service-xxxxx.run.app

   Do not add a trailing slash.
   ============================================================ */

const API_CONFIG = Object.freeze({

  baseURL: "",

  prefix: "/api/admin",

  timeout: 15000,

  maximumLimit: 100

});


/* ============================================================
   ERROR CLASS
   ============================================================ */

class AdminActivityAPIError extends Error {

  constructor(message, status = 0, data = null) {

    super(message);

    this.name = "AdminActivityAPIError";

    this.status = status;

    this.data = data;

  }

}


/* ============================================================
   API URL
   ============================================================ */

function getAPIURL(endpoint) {

  if (!API_CONFIG.baseURL) {

    throw new AdminActivityAPIError(
      "Admin API URL is not configured."
    );

  }

  const base = API_CONFIG.baseURL.replace(/\/+$/, "");

  const path = endpoint.startsWith("/")
    ? endpoint
    : `/${endpoint}`;

  return `${base}${API_CONFIG.prefix}${path}`;

}


/* ============================================================
   GET FIREBASE ID TOKEN

   Token is obtained from the currently signed-in Firebase user.
   ============================================================ */

async function getAdminToken() {

  const user = auth.currentUser;

  if (!user) {

    throw new AdminActivityAPIError(
      "Please sign in to your Admin account.",
      401
    );

  }

  if (!user.emailVerified) {

    throw new AdminActivityAPIError(
      "Verified email is required.",
      403
    );

  }

  const token = await user.getIdToken();

  if (!token) {

    throw new AdminActivityAPIError(
      "Unable to obtain Firebase ID token.",
      401
    );

  }

  return token;

}


/* ============================================================
   REQUEST HELPER
   ============================================================ */

async function request(endpoint, options = {}) {

  const token = await getAdminToken();

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    API_CONFIG.timeout
  );

  try {

    const response = await fetch(
      getAPIURL(endpoint),
      {

        method: options.method || "GET",

        headers: {

          "Authorization": `Bearer ${token}`,

          "Content-Type": "application/json",

          "Accept": "application/json"

        },

        body: options.body
          ? JSON.stringify(options.body)
          : undefined,

        signal: controller.signal

      }
    );

    let data;

    try {

      data = await response.json();

    } catch {

      throw new AdminActivityAPIError(
        "Server returned an invalid JSON response.",
        response.status
      );

    }

    if (!response.ok || data?.success === false) {

      throw new AdminActivityAPIError(

        data?.message ||
          `API request failed (${response.status})`,

        response.status,

        data

      );

    }

    return data;

  } catch (error) {

    if (error.name === "AbortError") {

      throw new AdminActivityAPIError(
        "API request timed out."
      );

    }

    if (error instanceof AdminActivityAPIError) {
      throw error;
    }

    throw new AdminActivityAPIError(
      error.message || "Network connection failed."
    );

  } finally {

    clearTimeout(timeout);

  }

}


/* ============================================================
   VALIDATE LIMIT
   ============================================================ */

function validateLimit(limit) {

  const value = Number(limit);

  if (!Number.isFinite(value)) {
    return 25;
  }

  return Math.max(
    1,
    Math.min(
      Math.floor(value),
      API_CONFIG.maximumLimit
    )
  );

}


/* ============================================================
   1. ADMIN ACTIVITY HISTORY
   ============================================================ */

export async function getAdminActivity(options = {}) {

  const limit = validateLimit(
    options.limit ?? 25
  );

  return request(
    `/activity?limit=${limit}`
  );

}


/* ============================================================
   2. SECURITY HISTORY
   ============================================================ */

export async function getAdminSecurityHistory(options = {}) {

  const limit = validateLimit(
    options.limit ?? 25
  );

  return request(
    `/activity/security?limit=${limit}`
  );

}


/* ============================================================
   3. CONFIGURATION HISTORY
   ============================================================ */

export async function getConfigurationHistory(options = {}) {

  const limit = validateLimit(
    options.limit ?? 25
  );

  return request(
    `/activity/configuration?limit=${limit}`
  );

}


/* ============================================================
   4. ACTIVITY SUMMARY
   ============================================================ */

export async function getActivitySummary() {

  return request(
    "/activity/summary"
  );

}


/* ============================================================
   5. SUBMIT SECURITY EVENT

   This records an Admin-submitted event.
   It does not prove the incident independently.
   ============================================================ */

export async function recordSecurityEvent({
  eventType,
  description = ""
} = {}) {

  if (
    typeof eventType !== "string" ||
    !eventType.trim()
  ) {

    throw new AdminActivityAPIError(
      "Security event type is required.",
      400
    );

  }

  return request(
    "/activity/security",
    {

      method: "POST",

      body: {

        eventType: eventType.trim(),

        description:
          String(description).trim().slice(0, 300)

      }

    }
  );

}


/* ============================================================
   6. SUBMIT CONFIGURATION AUDIT

   This records a request only.
   It does not modify application settings.
   ============================================================ */

export async function recordConfigurationAudit({
  key,
  description = ""
} = {}) {

  if (
    typeof key !== "string" ||
    !key.trim()
  ) {

    throw new AdminActivityAPIError(
      "Configuration key is required.",
      400
    );

  }

  return request(
    "/activity/configuration",
    {

      method: "POST",

      body: {

        key: key.trim(),

        description:
          String(description).trim().slice(0, 300)

      }

    }
  );

}


/* ============================================================
   7. LOAD ALL ACTIVITY DATA
   ============================================================ */

export async function loadAllActivityData(options = {}) {

  const limit = validateLimit(
    options.limit ?? 25
  );

  const results = await Promise.allSettled([

    getAdminActivity({ limit }),

    getAdminSecurityHistory({ limit }),

    getConfigurationHistory({ limit }),

    getActivitySummary()

  ]);

  return {

    activity: results[0].status === "fulfilled"
      ? results[0].value
      : null,

    security: results[1].status === "fulfilled"
      ? results[1].value
      : null,

    configuration: results[2].status === "fulfilled"
      ? results[2].value
      : null,

    summary: results[3].status === "fulfilled"
      ? results[3].value
      : null,

    errors: results
      .map((result, index) => {

        if (result.status === "fulfilled") {
          return null;
        }

        return {

          section: [

            "activity",

            "security",

            "configuration",

            "summary"

          ][index],

          message:
            result.reason?.message ||
            "Request failed."

        };

      })
      .filter(Boolean)

  };

}


/* ============================================================
   8. TEST API CONNECTION
   ============================================================ */

export async function testActivityAPI() {

  try {

    const result = await getActivitySummary();

    return {

      success: true,

      message: "Admin Activity API connected.",

      result

    };

  } catch (error) {

    return {

      success: false,

      message: error.message,

      status: error.status || 0

    };

  }

}


/* ============================================================
   9. PUBLIC API STATUS
   ============================================================ */

export function getActivityAPIStatus() {

  return {

    configured: Boolean(API_CONFIG.baseURL),

    baseURL: API_CONFIG.baseURL || null,

    prefix: API_CONFIG.prefix,

    timeout: API_CONFIG.timeout

  };

}


/* ============================================================
   10. GLOBAL BRIDGE
   ============================================================ */

window.AYNA_ADMIN_ACTIVITY_API = Object.freeze({

  getAdminActivity,

  getAdminSecurityHistory,

  getConfigurationHistory,

  getActivitySummary,

  recordSecurityEvent,

  recordConfigurationAudit,

  loadAllActivityData,

  testActivityAPI,

  getActivityAPIStatus

});


/* ============================================================
   END OF FILE
   ============================================================ */
