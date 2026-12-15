
"use strict";

/* =========================================================
   AYNA BOOK — QUEUE WORKER
   Version: 1.0.0
   Runtime: Firebase Cloud Functions v2
   Database: Firebase Realtime Database
   Region: asia-southeast1

   PURPOSE:
   1. Process post distribution queue.
   2. Deliver post references to member feeds.
   3. Track completed and failed jobs.
   4. Support retry-safe processing.
========================================================= */

const { onValueCreated } =
  require("firebase-functions/v2/database");

const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.database();

/* CONFIGURATION */

const REGION = "asia-southeast1";
const MAX_RECIPIENTS = 200;
const MAX_ID_LENGTH = 128;

/* VALIDATION */

function validId(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_ID_LENGTH &&
    /^[A-Za-z0-9_-]+$/.test(value)
  );
}

function validRecipients(value) {
  if (!Array.isArray(value)) return false;

  if (value.length > MAX_RECIPIENTS) return false;

  return value.every(validId);
}

/* MONITORING */

async function incrementMetric(name, amount = 1) {
  const metricRef = db.ref(`systemMetrics/${name}`);

  await metricRef.transaction((current) => {
    return (Number(current) || 0) + amount;
  });
}

async function recordFailure(jobId, chunkId, error) {
  const message = String(
    error?.message || error || "Unknown error"
  ).slice(0, 500);

  const updates = {};

  updates[
    `systemMetrics/lastQueueFailure`
  ] = {
    jobId,
    chunkId,
    message,
    timestamp: Date.now()
  };

  updates[
    `distributionQueue/${jobId}/chunks/${chunkId}/lastError`
  ] = message;

  await db.ref().update(updates);

  await incrementMetric("queueFailed");
}

/* POST VALIDATION */

async function getPublishedPost(postId) {
  const snapshot = await db.ref(`posts/${postId}`).get();

  if (!snapshot.exists()) {
    throw new Error("Post does not exist.");
  }

  const post = snapshot.val();

  if (post.status !== "published") {
    throw new Error("Post is not published.");
  }

  if (!validId(post.authorUid)) {
    throw new Error("Invalid post author.");
  }

  return post;
}

/* RECIPIENT VALIDATION */

async function filterRecipients(recipients, authorUid) {
  const uniqueIds = [...new Set(recipients)];

  const result = [];

  for (const recipientUid of uniqueIds) {
    if (recipientUid === authorUid) continue;

    const userSnapshot = await db
      .ref(`users/${recipientUid}/status`)
      .get();

    if (!userSnapshot.exists()) continue;

    if (userSnapshot.val() !== "active") continue;

    result.push(recipientUid);
  }

  return result;
}

/* FEED DELIVERY */

async function deliverFeed(postId, post, recipients) {
  const updates = {};
  const timestamp = Date.now();

  for (const recipientUid of recipients) {
    updates[
      `feeds/${recipientUid}/${postId}`
    ] = {
      postId,
      authorUid: post.authorUid,
      createdAt: Number(post.createdAt) || timestamp,
      deliveredAt: timestamp
    };
  }

  if (Object.keys(updates).length === 0) {
    return 0;
  }

  await db.ref().update(updates);

  return recipients.length;
}

/* QUEUE PROCESSOR */

exports.processFeedChunk = onValueCreated(
  {
    ref: "/distributionQueue/{jobId}/chunks/{chunkId}",
    region: REGION,
    retry: true,
    maxInstances: 10,
    memory: "256MiB",
    timeoutSeconds: 120
  },

  async (event) => {
    const { jobId, chunkId } = event.params;

    let task = null;

    try {
      if (!validId(jobId) || !validId(chunkId)) {
        throw new Error("Invalid queue identifiers.");
      }

      task = event.data.val();

      if (!task || typeof task !== "object") {
        throw new Error("Queue task is empty.");
      }

      if (!validId(task.postId)) {
        throw new Error("Invalid post ID.");
      }

      if (!validRecipients(task.recipients)) {
        throw new Error("Invalid recipients list.");
      }

      const statusRef = db.ref(
        `distributionQueue/${jobId}/chunks/${chunkId}/status`
      );

      /* Avoid reprocessing completed chunks. */

      const statusSnapshot = await statusRef.get();

      if (
        statusSnapshot.exists() &&
        statusSnapshot.val() === "completed"
      ) {
        logger.info("Chunk already completed.", {
          jobId,
          chunkId
        });

        return;
      }

      /* Load and validate post. */

      const post = await getPublishedPost(task.postId);

      /* Check recipient accounts. */

      const recipients = await filterRecipients(
        task.recipients,
        post.authorUid
      );

      /* Deliver feed references. */

      const deliveredCount = await deliverFeed(
        task.postId,
        post,
        recipients
      );

      /* Mark chunk completed. */

      const completedAt = Date.now();

      await db.ref(
        `distributionQueue/${jobId}/chunks/${chunkId}`
      ).update({
        status: "completed",
        deliveredCount,
        completedAt,
        lastError: null
      });

      /* Update monitoring metrics. */

      await Promise.all([
        incrementMetric("queueCompleted"),
        incrementMetric("feedDeliveries", deliveredCount)
      ]);

      logger.info("AYNA distribution completed.", {
        jobId,
        chunkId,
        postId: task.postId,
        deliveredCount
      });

    } catch (error) {
      logger.error("AYNA distribution failed.", {
        jobId,
        chunkId,
        message: error.message
      });

      try {
        await recordFailure(
          jobId,
          chunkId,
          error
        );
      } catch (monitorError) {
        logger.error("Monitoring update failed.", {
          message: monitorError.message
        });
      }

      /* Throw so Firebase retry policy can work. */

      throw error;
    }
  }
);

/* EXPORT HELPERS FOR TESTING */

exports._test = {
  validId,
  validRecipients
};
