
/* AYNA BOOK — QUEUE WORKER
   Server only: Firebase Functions v2
*/

const { onValueCreated } =
  require("firebase-functions/v2/database");

const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.database();

exports.processFeedChunk = onValueCreated(
  {
    ref: "/distributionQueue/{jobId}/chunks/{chunkId}",
    region: "asia-southeast1",
    retry: true
  },
  async (event) => {
    const { jobId, chunkId } = event.params;
    const task = event.data.val();

    if (!task || !task.postId || !Array.isArray(task.recipients)) {
      console.error("Invalid queue task", jobId, chunkId);
      return;
    }

    const postRef = db.ref(`posts/${task.postId}`);
    const postSnap = await postRef.get();

    if (!postSnap.exists()) {
      throw new Error("Post not found.");
    }

    const post = postSnap.val();

    if (post.status !== "published") {
      console.log("Post is not published:", task.postId);
      return;
    }

    const updates = {};
    const timestamp = Date.now();

    for (const recipientUid of task.recipients) {
      if (
        typeof recipientUid !== "string" ||
        !/^[A-Za-z0-9_-]{1,128}$/.test(recipientUid)
      ) continue;

      if (recipientUid === post.authorUid) continue;

      updates[`feeds/${recipientUid}/${task.postId}`] = {
        postId: task.postId,
        authorUid: post.authorUid,
        createdAt: post.createdAt || timestamp
      };
    }

    if (Object.keys(updates).length > 0) {
      await db.ref().update(updates);
    }

    await db.ref(
      `distributionQueue/${jobId}/chunks/${chunkId}/status`
    ).set("completed");

    await db.ref(`systemMetrics/queue/completed`).transaction(
      (count) => (count || 0) + 1
    );

    console.log("Feed chunk completed:", jobId, chunkId);
  }
);
