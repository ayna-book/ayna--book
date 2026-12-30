
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * NOTIFICATION ADMIN DASHBOARD API
 *
 * File: functions/notification-dashboard.js
 *
 * Runtime: Node.js 20+
 * Module: CommonJS
 *
 * Requires:
 * - firebase-admin
 * - firebase-functions
 * - notification-analytics.js
 *
 * SECURITY:
 * Admin-only backend module.
 * Never import into browser frontend.
 * =========================================================
 */

const {
  getDailyAnalytics,
  summarizeAnalytics,
  getNotificationReport,
  getCategoryAnalytics
} = require("./notification-analytics");

/* =========================================================
   1. CONFIGURATION
========================================================= */

const DASHBOARD_CONFIG = Object.freeze({

  region: "asia-southeast1",

  maxReportDays: 31,

  defaultReportDays: 7,

  analyticsPath: "notification_analytics",

  allowedPeriods: [
    "today",
    "7days",
    "30days"
  ]

});

/* =========================================================
   2. HELPERS
========================================================= */

function sendJson(res, status, data) {

  return res
    .status(status)
    .set("Cache-Control", "no-store")
    .json(data);

}

function parseDate(value) {

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date;

}

function dateKey(date) {

  return date.toISOString().slice(0, 10);

}

function getDateRange(period) {

  const now = new Date();

  const end = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  ));

  let days = DASHBOARD_CONFIG.defaultReportDays;

  if (period === "today") days = 1;
  if (period === "7days") days = 7;
  if (period === "30days") days = 30;

  const start = new Date(
    end.getTime() - (days - 1) * 86400000
  );

  return {
    startDate: dateKey(start),
    endDate: dateKey(end)
  };

}

function validateDateRange(startDate, endDate) {

  const start = parseDate(startDate);
  const end = parseDate(endDate);

  if (!start || !end) {
    throw new Error("INVALID_DATE_RANGE");
  }

  if (end < start) {
    throw new Error("END_DATE_BEFORE_START");
  }

  const days = Math.floor(
    (end - start) / 86400000
  ) + 1;

  if (days > DASHBOARD_CONFIG.maxReportDays) {
    throw new Error("DATE_RANGE_TOO_LARGE");
  }

  return {
    startDate: dateKey(start),
    endDate: dateKey(end)
  };

}

/* =========================================================
   3. ADMIN AUTHENTICATION
========================================================= */

async function verifyDashboardAdmin(admin, req) {

  const authorization =
    req.headers.authorization || "";

  if (!authorization.startsWith("Bearer ")) {
    throw new Error("AUTH_REQUIRED");
  }

  const idToken = authorization.slice(7).trim();

  if (!idToken) {
    throw new Error("AUTH_REQUIRED");
  }

  const decoded = await admin
    .auth()
    .verifyIdToken(idToken, true);

  /*
   * Admin permission must be assigned by a trusted
   * backend using Firebase Admin custom claims.
   *
   * Example claim:
   * { admin: true }
   */

  if (decoded.admin !== true) {
    throw new Error("ADMIN_ACCESS_REQUIRED");
  }

  return decoded;

}

/* =========================================================
   4. DAILY DASHBOARD
========================================================= */

async function getDashboardOverview({
  db,
  date
}) {

  const data = await getDailyAnalytics({
    db,
    date
  });

  const summary = summarizeAnalytics(data);

  return {
    date,
    summary,
    categories: data
  };

}

/* =========================================================
   5. DATE RANGE DASHBOARD
========================================================= */

async function getDashboardReport({
  db,
  startDate,
  endDate
}) {

  const range = validateDateRange(
    startDate,
    endDate
  );

  const report = await getNotificationReport({
    db,
    startDate: range.startDate,
    endDate: range.endDate
  });

  const totals = report.reports.reduce(
    (total, day) => {

      total.created += day.created;
      total.pushAttempted += day.pushAttempted;
      total.pushSent += day.pushSent;
      total.pushFailed += day.pushFailed;
      total.read += day.read;
      total.clicked += day.clicked;

      return total;

    },
    {
      created: 0,
      pushAttempted: 0,
      pushSent: 0,
      pushFailed: 0,
      read: 0,
      clicked: 0
    }
  );

  totals.pushSuccessRate =
    totals.pushAttempted > 0
      ? Number(
          (
            totals.pushSent /
            totals.pushAttempted *
            100
          ).toFixed(2)
        )
      : 0;

  totals.readToCreatedRate =
    totals.created > 0
      ? Number(
          (
            totals.read /
            totals.created *
            100
          ).toFixed(2)
        )
      : 0;

  return {
    ...report,
    totals
  };

}

/* =========================================================
   6. CATEGORY ANALYTICS
========================================================= */

async function getDashboardCategories({
  db,
  date
}) {

  const categories = await getCategoryAnalytics({
    db,
    date
  });

  return categories.map(category => ({

    category: category.category,

    created: Number(category.created || 0),

    pushAttempted:
      Number(category.push_attempted || 0),

    pushSent:
      Number(category.push_sent || 0),

    pushFailed:
      Number(category.push_failed || 0),

    read:
      Number(category.read || 0),

    clicked:
      Number(category.clicked || 0)

  }));

}

/* =========================================================
   7. CREATE DASHBOARD API
========================================================= */

function createNotificationDashboardApi({
  admin,
  db
}) {

  if (!admin || !db) {
    throw new Error(
      "Firebase Admin and Database are required."
    );
  }

  return async function dashboardApi(req, res) {

    try {

      /* METHOD */

      if (req.method !== "GET") {

        res.set("Allow", "GET");

        return sendJson(res, 405, {
          success: false,
          error: "METHOD_NOT_ALLOWED"
        });

      }

      /* AUTHENTICATION */

      let adminUser;

      try {

        adminUser = await verifyDashboardAdmin(
          admin,
          req
        );

      } catch (error) {

        const status =
          error.message === "ADMIN_ACCESS_REQUIRED"
            ? 403
            : 401;

        return sendJson(res, status, {
          success: false,
          error: error.message
        });

      }

      /* ACTION */

      const action =
        typeof req.query.action === "string"
          ? req.query.action
          : "overview";

      /* DATE */

      const requestedDate =
        typeof req.query.date === "string"
          ? req.query.date
          : dateKey(new Date());

      if (!parseDate(requestedDate)) {
        return sendJson(res, 400, {
          success: false,
          error: "INVALID_DATE"
        });
      }

      /* OVERVIEW */

      if (action === "overview") {

        const result = await getDashboardOverview({
          db,
          date: requestedDate
        });

        return sendJson(res, 200, {
          success: true,
          adminUid: adminUser.uid,
          data: result
        });

      }

      /* CATEGORIES */

      if (action === "categories") {

        const result = await getDashboardCategories({
          db,
          date: requestedDate
        });

        return sendJson(res, 200, {
          success: true,
          adminUid: adminUser.uid,
          data: result
        });

      }

      /* DATE RANGE */

      if (action === "report") {

        const period =
          typeof req.query.period === "string"
            ? req.query.period
            : "";

        let range;

        if (
          DASHBOARD_CONFIG.allowedPeriods.includes(
            period
          )
        ) {

          range = getDateRange(period);

        } else {

          range = validateDateRange(
            req.query.startDate,
            req.query.endDate
          );

        }

        const result = await getDashboardReport({
          db,
          ...range
        });

        return sendJson(res, 200, {
          success: true,
          adminUid: adminUser.uid,
          data: result
        });

      }

      /* UNKNOWN ACTION */

      return sendJson(res, 400, {
        success: false,
        error: "UNKNOWN_DASHBOARD_ACTION"
      });

    } catch (error) {

      console.error(
        "AYNA BOOK Dashboard Error:",
        error
      );

      const status =
        error.message === "DATE_RANGE_TOO_LARGE" ||
        error.message === "INVALID_DATE_RANGE" ||
        error.message === "END_DATE_BEFORE_START"
          ? 400
          : 500;

      return sendJson(res, status, {
        success: false,
        error: "DASHBOARD_REQUEST_FAILED"
      });

    }

  };

}

/* =========================================================
   8. EXPORTS
========================================================= */

module.exports = {

  DASHBOARD_CONFIG,

  verifyDashboardAdmin,

  getDashboardOverview,

  getDashboardReport,

  getDashboardCategories,

  createNotificationDashboardApi

};
