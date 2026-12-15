
"use strict";

/* =====================================================
   AYNA BOOK — QUEUE PRODUCER ENGINE
   Version: 2.0.0

   Runtime: Firebase Cloud Functions / Node.js 20
   Database: Firebase Realtime Database
   SDK: Firebase Admin

   SERVER ONLY — NEVER IMPORT IN FRONTEND

   Responsibilities:
   1. Validate published posts.
   2. Resolve recipients on the server.
   3. Exclude inactive users and post author.
   4. Create idempotent distribution jobs.
   5. Split recipients into manageable chunks.
===================================================== */

const CHUNK_SIZE = 200;
const MAX_RECIPIENTS = 100000;

function validId(value) {
  return (
    typeof value === "string" &&
    /^[A-Za-z0-9_-]{1,128}$/.test(value)
  );
}

function validatePostId(postId) {
  if (!validId(postId)) {
    throw new Error("Invalid post ID.");
  }
}

function validateRequestId(requestId) {
  if (!validId(requestId)) {
    throw new Error("A valid request ID is required.");
  }
}

function normalizeRecipients(value, authorUid) {
  if (!Array.isArray(value)) {
    throw new Error(
      "Server recipient resolver must return an array."
    );
  }

  if (value.length > MAX_RECIPIENTS) {
    throw new Error("Recipient limit exceeded.");
  }

  const unique = new Set();

  for (const uid of value) {
    if (!validId(uid)) {
      throw new Error("Invalid recipient UID.");
    }

    if (uid !== authorUid) {
      unique.add(uid);
    }
  }

  return [...unique];
}

function createChunks(postId, recipients) {
  const chunks = {};

  for (
    let start = 0, number = 0;
    start < recipients.length;
    start += CHUNK_SIZE, number++
  ) {
    const chunkId =
      `chunk_${String(number).padStart(6, "0")}`;

    chunks[chunkId] = {
      postId,
      recipients: recipients.slice(
        start,
        start + CHUNK_SIZE
      ),
      status: "pending",
      attempts: 0,
      deliveredCount: 0,
      createdAt: Date.now()
    };
  }

  return chunks;
}

/*
 * db:
 * Firebase Admin Realtime Database instance.
 *
 * resolveRecipients:
 * Trusted server function that determines the audience.
 *
 * It must NOT accept a client-provided recipient list.
 */

function createQueueProducer({
  db,
  resolveRecipients
} = {}) {
  if (!db || typeof db.ref !== "function") {
    throw new Error(
      "Firebase Admin Realtime Database is required."
    );
  }

  if (typeof resolveRecipients !== "function") {
    throw new Error(
      "A trusted server-side recipient resolver is required."
    );
  }

  async function getPublishedPost(postId) {
    const snapshot = await db
      .ref(`posts/${postId}`)
      .get();

    if (!snapshot.exists()) {
      throw new Error("Post not found.");
    }

    const post = snapshot.val();

    if (post.status !== "published") {
      throw new Error(
        "Only published posts can be distributed."
      );
    }

    if (!validId(post.authorUid)) {
      throw new Error("Invalid post author.");
    }

    return post;
  }

  async function filterActiveRecipients(
    recipientUids,
    authorUid
  ) {
    const active = [];

    for (
      let start = 0;
      start < recipientUids.length;
      start += CHUNK_SIZE
    ) {
      const batch = recipientUids.slice(
        start,
        start + CHUNK_SIZE
      );

      const results = await Promise.all(
        batch.map(async (uid) => {
          const snapshot = await db
            .ref(`users/${uid}/status`)
            .get();

          return (
            snapshot.exists() &&
            snapshot.val() === "active"
          ) ? uid : null;
        })
      );

      active.push(
        ...results.filter(Boolean)
      );
    }

    return active.filter(
      uid => uid !== authorUid
    );
  }

  async function enqueuePostDistribution({
    postId,
    requestId
  } = {}) {
    validatePostId(postId);
    validateRequestId(requestId);

    // 1. Verify the post on the server.
    const post = await getPublishedPost(postId);

    // 2. Resolve the audience using trusted server logic.
    // The client cannot submit recipientUids.
    const resolved = await resolveRecipients({
      db,
      postId,
      post,
      authorUid: post.authorUid
    });

    const recipients = normalizeRecipients(
      resolved,
      post.authorUid
    );

    // 3. Check account status.
    const activeRecipients =
      await filterActiveRecipients(
        recipients,
        post.authorUid
      );

    const jobId = `${postId}_${requestId}`;

    const jobRef = db.ref(
      `distributionQueue/${jobId}`
    );

    if (activeRecipients.length === 0) {
      return {
        success: true,
        duplicate: false,
        jobId,
        postId,
        recipients: 0,
        chunksCreated: 0,
        message: "No eligible recipients."
      };
    }

    // 4. Split into chunks.
    const chunks = createChunks(
      postId,
      activeRecipients
    );

    const job = {
      postId,
      authorUid: post.authorUid,
      requestId,
      status: "queued",
      totalRecipients: activeRecipients.length,
      totalChunks: Object.keys(chunks).length,
      completedChunks: 0,
      failedChunks: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      chunks
    };

    // 5. Atomically create the job only once.
    const result = await jobRef.transaction(
      current => {
        if (current !== null) {
          return;
        }

        return job;
      }
    );

    if (!result.committed) {
      return {
        success: true,
        duplicate: true,
        jobId,
        postId,
        message: "This distribution job already exists."
      };
    }

    return {
      success: true,
      duplicate: false,
      jobId,
      postId,
      recipients: activeRecipients.length,
      chunksCreated: Object.keys(chunks).length,
      chunkSize: CHUNK_SIZE
    };
  }

  return Object.freeze({
    enqueuePostDistribution
  });
}

module.exports = {
  createQueueProducer
};
