
/* ============================================================
   AYNA BOOK ★
   FILE #39: admin-api.js

   SECURE ADMIN REST API

   Endpoints:
   GET /api/admin/dashboard
   GET /api/admin/users
   GET /api/admin/audit
   GET /api/admin/security

   Security:
   - Firebase ID Token Verification
   - Token Revocation Check
   - Email Verification
   - Admin Custom Claims
   - Read-only Admin API
   - No Public Admin Access
   - No Cache
   - Request Validation

   Firebase Project: ayna-book
   Node.js: 20+
   ============================================================ */

import express from "express";

import {
  initializeApp,
  applicationDefault
} from "firebase-admin/app";

import {
  getAuth
} from "firebase-admin/auth";

import {
  getDatabase
} from "firebase-admin/database";

// ============================================================
// CONFIGURATION
// ============================================================

const CONFIG = {
  projectId: "ayna-book",

  databaseURL:
    process.env.FIREBASE_DATABASE_URL ||
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",

  port: Number(process.env.PORT || 8080),

  maxUsersPerPage: 100,

  maxAuditRecords: 1000,

  requireEmailVerification: true,

  allowedOrigin:
    process.env.ALLOWED_ORIGIN ||
    "https://ayna-book.github.io"
};

// ============================================================
// FIREBASE ADMIN INITIALIZATION
// ============================================================

initializeApp({
  credential: applicationDefault(),

  projectId: CONFIG.projectId,

  databaseURL: CONFIG.databaseURL
});

const firebaseAuth = getAuth();

const database = getDatabase();

// ============================================================
// EXPRESS APP
// ============================================================

const app = express();

app.disable("x-powered-by");

app.use(express.json({
  limit: "32kb"
}));

app.use((req, res, next) => {

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");

  const origin = req.headers.origin;

  if (origin) {

    if (origin !== CONFIG.allowedOrigin) {
      return res.status(403).json({
        success: false,
        message: "Origin not allowed."
      });
    }

    res.setHeader(
      "Access-Control-Allow-Origin",
      CONFIG.allowedOrigin
    );

    res.setHeader(
      "Vary",
      "Origin"
    );

    res.setHeader(
      "Access-Control-Allow-Headers",
      "Authorization, Content-Type"
    );

    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, OPTIONS"
    );
  }

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

// ============================================================
// GENERAL HELPERS
// ============================================================

function sendError(res, status, message) {

  return res.status(status).json({
    success: false,
    message
  });
}

function safeNumber(value) {

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : 0;
}

function getEventType(record) {

  return String(
    record.eventType ||
    record.type ||
    record.action ||
    ""
  ).toUpperCase();
}

function getTimestamp(record) {

  const value =
    record.timestamp ??
    record.createdAt ??
    null;

  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string") {

    const parsed = Date.parse(value);

    return Number.isFinite(parsed)
      ? parsed
      : 0;
  }

  return 0;
}

// ============================================================
// AUTHENTICATION MIDDLEWARE
// ============================================================

async function requireAdmin(req, res, next) {

  try {

    const authorization =
      req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {

      return sendError(
        res,
        401,
        "Firebase authentication required."
      );
    }

    const token = authorization.slice(7).trim();

    if (!token) {

      return sendError(
        res,
        401,
        "Missing Firebase ID token."
      );
    }

    // true = verify revoked tokens too
    const decoded = await firebaseAuth.verifyIdToken(
      token,
      true
    );

    if (
      CONFIG.requireEmailVerification &&
      decoded.email_verified !== true
    ) {

      return sendError(
        res,
        403,
        "Verified email required."
      );
    }

    if (decoded.admin !== true) {

      return sendError(
        res,
        403,
        "Admin permission denied."
      );
    }

    req.admin = {
      uid: decoded.uid,
      email: decoded.email || ""
    };

    next();

  } catch (error) {

    console.error(
      "Admin authentication failed:",
      error.code || error.message
    );

    return sendError(
      res,
      401,
      "Invalid or expired Admin session."
    );
  }
}

// All Admin API routes require authentication.
app.use(
  "/api/admin",
  requireAdmin
);

// ============================================================
// AUTH USER HELPERS
// ============================================================

async function getAllAuthUsers() {

  const users = [];

  let pageToken;

  do {

    const result = await firebaseAuth.listUsers(
      1000,
      pageToken
    );

    users.push(...result.users);

    pageToken = result.pageToken;

  } while (pageToken);

  return users;
}

// ============================================================
// AUDIT RECORD HELPERS
// ============================================================

async function getAllAuditRecords() {

  const snapshot = await database
    .ref("qrAuditLogs")
    .get();

  if (!snapshot.exists()) {
    return [];
  }

  const records = [];

  snapshot.forEach((userSnapshot) => {

    const uid = userSnapshot.key;

    userSnapshot.forEach((eventSnapshot) => {

      const record = eventSnapshot.val();

      if (!record || typeof record !== "object") {
        return;
      }

      records.push({
        ...record,
        uid: record.uid || uid,
        recordId: eventSnapshot.key,
        eventType: getEventType(record),
        timestamp: getTimestamp(record)
      });

    });

  });

  return records
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, CONFIG.maxAuditRecords);
}

// ============================================================
// 1. DASHBOARD OVERVIEW
// ============================================================

app.get(
  "/api/admin/dashboard",
  async (req, res) => {

    try {

      const [users, audit] = await Promise.all([
        getAllAuthUsers(),
        getAllAuditRecords()
      ]);

      const verifiedUsers = users.filter(
        user => user.emailVerified
      ).length;

      const totalAdmins = users.filter(
        user => user.customClaims?.admin === true
      ).length;

      const totalQRScans = audit.filter(
        record =>
          record.eventType.includes("QR_SCANNED")
      ).length;

      const totalQRGenerated = audit.filter(
        record =>
          record.eventType.includes("QR_GENERATED")
      ).length;

      const securityRecords = audit.filter(
        record =>
          record.eventType.includes("SECURITY") ||
          record.eventType.includes("DENIED")
      );

      return res.json({

        success: true,

        totalUsers: users.length,

        verifiedUsers,

        // Live activity requires a separately designed
        // and verified presence system.
        activeUsers: null,

        totalAdmins,

        totalQRScans,

        totalQRGenerated,

        securityEvents: securityRecords.length,

        blockedEvents: securityRecords.filter(
          record =>
            record.eventType.includes("DENIED") ||
            String(record.result || "").toUpperCase() === "BLOCKED"
        ).length,

        generatedAt: new Date().toISOString()

      });

    } catch (error) {

      console.error("Dashboard API:", error);

      return sendError(
        res,
        500,
        "Unable to load dashboard statistics."
      );
    }
  }
);

// ============================================================
// 2. USER MANAGEMENT
// ============================================================

app.get(
  "/api/admin/users",
  async (req, res) => {

    try {

      const limit = Math.min(
        Math.max(
          parseInt(req.query.limit || "25", 10) || 25,
          1
        ),
        CONFIG.maxUsersPerPage
      );

      const search = String(
        req.query.search || ""
      ).trim().toLowerCase();

      const pageToken = req.query.cursor
        ? String(req.query.cursor)
        : undefined;

      const result = await firebaseAuth.listUsers(
        limit,
        pageToken
      );

      let users = result.users;

      // Search is applied to the fetched page.
      if (search) {

        users = users.filter(user => {

          const email =
            (user.email || "").toLowerCase();

          const uid =
            user.uid.toLowerCase();

          return (
            email.includes(search) ||
            uid.includes(search)
          );

        });
      }

      const formattedUsers = users.map(user => ({

        uid: user.uid,

        email: user.email || "",

        emailVerified: user.emailVerified,

        accountStatus: user.disabled
          ? "Disabled"
          : "Active",

        createdAt:
          user.metadata.creationTime || null,

        lastSignInAt:
          user.metadata.lastSignInTime || null,

        isAdmin:
          user.customClaims?.admin === true

      }));

      return res.json({

        success: true,

        users: formattedUsers,

        nextCursor: result.pageToken || null

      });

    } catch (error) {

      console.error("Users API:", error);

      return sendError(
        res,
        500,
        "Unable to load users."
      );
    }
  }
);

// ============================================================
// 3. QR AUDIT MONITORING
// ============================================================

app.get(
  "/api/admin/audit",
  async (req, res) => {

    try {

      const requestedLimit = Math.max(
        parseInt(req.query.limit || "100", 10) || 100,
        1
      );

      const limit = Math.min(
        requestedLimit,
        500
      );

      const filter = String(
        req.query.eventType || "all"
      ).toUpperCase();

      let records = await getAllAuditRecords();

      if (filter !== "ALL") {

        records = records.filter(
          record => record.eventType === filter
        );
      }

      records = records.slice(0, limit);

      return res.json({

        success: true,

        records

      });

    } catch (error) {

      console.error("Audit API:", error);

      return sendError(
        res,
        500,
        "Unable to load QR audit records."
      );
    }
  }
);

// ============================================================
// 4. SECURITY MONITORING
// ============================================================

app.get(
  "/api/admin/security",
  async (req, res) => {

    try {

      const audit = await getAllAuditRecords();

      const events = audit
        .filter(record => {

          return (
            record.eventType.includes("SECURITY") ||
            record.eventType.includes("DENIED") ||
            record.eventType.includes("FAILED")
          );

        })
        .slice(0, 200)
        .map(record => ({

          type: record.eventType,

          uid: record.uid || "",

          status:
            record.result ||
            record.reason ||
            "Recorded",

          timestamp: record.timestamp

        }));

      return res.json({

        success: true,

        events

      });

    } catch (error) {

      console.error("Security API:", error);

      return sendError(
        res,
        500,
        "Unable to load security events."
      );
    }
  }
);

// ============================================================
// API NOT FOUND
// ============================================================

app.use(
  "/api/admin",
  (req, res) => {

    return sendError(
      res,
      404,
      "Admin API endpoint not found."
    );

  }
);

// ============================================================
// GLOBAL ERROR HANDLER
// ============================================================

app.use((error, req, res, next) => {

  console.error(
    "AYNA BOOK API Error:",
    error.message
  );

  if (res.headersSent) {
    return next(error);
  }

  return sendError(
    res,
    500,
    "Internal server error."
  );
});

// ============================================================
// START SERVER
// ============================================================

app.listen(
  CONFIG.port,
  "0.0.0.0",
  () => {

    console.log("----------------------------------");
    console.log("AYNA BOOK SECURE ADMIN API");
    console.log("----------------------------------");
    console.log("Project:", CONFIG.projectId);
    console.log("Port:", CONFIG.port);
    console.log("Admin API: /api/admin");
    console.log("Authentication: Firebase ID Token");
    console.log("Authorization: Custom Claim");
    console.log("----------------------------------");

  }
);
