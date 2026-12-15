
/* AYNA BOOK — MONITORING ENGINE
   Server only. Do not import into browser code.
*/

const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.database();

async function incrementMetric(name, amount = 1) {
  const safeName = String(name).replace(/[^a-zA-Z0-9_-]/g, "_");

  await db.ref(`systemMetrics/${safeName}`).transaction(
    (current) => (Number(current) || 0) + amount
  );
}

async function recordQueueSuccess() {
  await incrementMetric("queueCompleted");
}

async function recordQueueFailure(error, jobId = "unknown") {
  await incrementMetric("queueFailed");

  await db.ref("systemMetrics/lastQueueFailure").set({
    jobId: String(jobId),
    message: String(error?.message || error).slice(0, 500),
    timestamp: Date.now()
  });
}

async function recordDistribution(count) {
  const safeCount = Math.max(0, Number(count) || 0);
  await incrementMetric("feedDeliveries", safeCount);
}

async function getMonitoringSnapshot() {
  const snap = await db.ref("systemMetrics").get();
  return snap.exists() ? snap.val() : {};
}

module.exports = {
  recordQueueSuccess,
  recordQueueFailure,
  recordDistribution,
  getMonitoringSnapshot
};
