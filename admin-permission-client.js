
/* ============================================================
   AYNA BOOK ★
   FILE: admin-permission-client.js

   ADMIN PERMISSION API CLIENT

   Connects:
   - admin-permission-api.js
   - Firebase Authentication
   - Admin Dashboard
   - admin-permission-manager.js

   Firebase SDK: 10.12.2
   ============================================================ */

import { auth } from "./firebase.js";

/* ------------------------------------------------------------
   1. CONFIGURATION
   ------------------------------------------------------------ */

const PERMISSION_API_CONFIG = Object.freeze({
  // Replace with your deployed HTTPS backend URL.
  // Example: https://your-backend-xxxxx.run.app
  baseURL: "",

  endpoint: "/api/admin/permissions",

  timeout: 20000
});

/* ------------------------------------------------------------
   2. CONFIGURATION VALIDATION
   ------------------------------------------------------------ */

function getApiBaseURL() {
  const baseURL = PERMISSION_API_CONFIG.baseURL.trim();

  if (!baseURL) {
    throw new Error(
      "Permission API URL is not configured. Set baseURL in admin-permission-client.js."
    );
  }

  if (!/^https:\/\/[^/]+/i.test(baseURL)) {
    throw new Error(
      "Permission API must use a valid HTTPS URL."
    );
  }

  return baseURL.replace(/\/+$/, "");
}

/* ------------------------------------------------------------
   3. CURRENT USER TOKEN
   ------------------------------------------------------------ */

async function getAccessToken(forceRefresh = false) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please log in first.");
  }

  if (!user.emailVerified) {
    throw new Error("Please verify your email first.");
  }

  return user.getIdToken(forceRefresh);
}

/* ------------------------------------------------------------
   4. API REQUEST HELPER
   ------------------------------------------------------------ */

async function permissionRequest(
  path,
  {
    method = "GET",
    body = null,
    forceRefresh = false
  } = {}
) {
  const baseURL = getApiBaseURL();
  const token = await getAccessToken(forceRefresh);

  const controller = new AbortController();

  const timeoutId = setTimeout(
    () => controller.abort(),
    PERMISSION_API_CONFIG.timeout
  );

  try {
    const response = await fetch(
      `${baseURL}${PERMISSION_API_CONFIG.endpoint}${path}`,
      {
        method,

        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ...(body ? {
            "Content-Type": "application/json"
          } : {})
        },

        body: body ? JSON.stringify(body) : undefined,

        signal: controller.signal
      }
    );

    const result = await response.json().catch(() => ({
      success: false,
      message: "Invalid server response."
    }));

    if (!response.ok || result.success !== true) {
      throw new Error(
        result.message ||
        `Permission API error: ${response.status}`
      );
    }

    return result;

  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("Permission API request timed out.");
    }

    throw error;

  } finally {
    clearTimeout(timeoutId);
  }
}

/* ------------------------------------------------------------
   5. GET MY PERMISSIONS
   GET /me
   ------------------------------------------------------------ */

export async function getMyAdminPermissions() {
  return permissionRequest("/me");
}

/* ------------------------------------------------------------
   6. GET AVAILABLE ROLES
   GET /roles
   ------------------------------------------------------------ */

export async function getAvailableAdminRoles() {
  return permissionRequest("/roles");
}

/* ------------------------------------------------------------
   7. UPDATE USER ROLE
   PATCH /users/:uid/role
   ------------------------------------------------------------ */

export async function updateAdminUserRole(uid, role) {
  if (!uid || typeof uid !== "string") {
    throw new Error("A valid user UID is required.");
  }

  const allowedRoles = [
    "viewer",
    "moderator",
    "admin"
  ];

  if (!allowedRoles.includes(role)) {
    throw new Error("Invalid admin role.");
  }

  return permissionRequest(
    `/users/${encodeURIComponent(uid)}/role`,
    {
      method: "PATCH",
      body: { role }
    }
  );
}

/* ------------------------------------------------------------
   8. UPDATE USER PERMISSIONS
   PATCH /users/:uid/permissions
   ------------------------------------------------------------ */

export async function updateAdminUserPermissions(
  uid,
  permissions
) {
  if (!uid || typeof uid !== "string") {
    throw new Error("A valid user UID is required.");
  }

  if (!Array.isArray(permissions)) {
    throw new Error("Permissions must be an array.");
  }

  const uniquePermissions = [...new Set(permissions)];

  return permissionRequest(
    `/users/${encodeURIComponent(uid)}/permissions`,
    {
      method: "PATCH",
      body: {
        permissions: uniquePermissions
      }
    }
  );
}

/* ------------------------------------------------------------
   9. REFRESH FIREBASE ID TOKEN
   ------------------------------------------------------------ */

export async function refreshAdminPermissionToken() {
  const token = await getAccessToken(true);

  return {
    success: true,
    tokenRefreshed: Boolean(token)
  };
}

/* ------------------------------------------------------------
   10. CHECK A SPECIFIC PERMISSION
   ------------------------------------------------------------ */

export async function hasAdminPermission(permission) {
  if (!permission || typeof permission !== "string") {
    return false;
  }

  try {
    const result = await getMyAdminPermissions();

    if (result.isSuperAdmin === true) {
      return true;
    }

    return Array.isArray(result.permissions) &&
      result.permissions.includes(permission);

  } catch (error) {
    console.error(
      "AYNA BOOK PERMISSION CHECK:",
      error.message
    );

    return false;
  }
}

/* ------------------------------------------------------------
   11. CHECK ADMIN ACCESS
   ------------------------------------------------------------ */

export async function hasAdminAccess() {
  try {
    const result = await getMyAdminPermissions();

    return (
      result.success === true &&
      result.isAdmin === true
    );

  } catch {
    return false;
  }
}

/* ------------------------------------------------------------
   12. CHECK SUPER ADMIN ACCESS
   ------------------------------------------------------------ */

export async function hasSuperAdminAccess() {
  try {
    const result = await getMyAdminPermissions();

    return (
      result.success === true &&
      result.isSuperAdmin === true
    );

  } catch {
    return false;
  }
}

/* ------------------------------------------------------------
   13. TEST PERMISSION API CONNECTION
   ------------------------------------------------------------ */

export async function testAdminPermissionAPI() {
  try {
    const result = await getMyAdminPermissions();

    return {
      success: true,
      connected: true,
      role: result.role,
      isAdmin: result.isAdmin,
      isSuperAdmin: result.isSuperAdmin,
      message: "Permission API connected successfully."
    };

  } catch (error) {
    return {
      success: false,
      connected: false,
      message: error.message
    };
  }
}

/* ------------------------------------------------------------
   14. EXPORT CONFIGURATION
   ------------------------------------------------------------ */

export const adminPermissionClientConfig = {
  get baseURL() {
    return PERMISSION_API_CONFIG.baseURL;
  },

  get endpoint() {
    return PERMISSION_API_CONFIG.endpoint;
  }
};

console.info(
  "AYNA BOOK ★ Admin Permission Client Loaded"
);
