
const { initializeApp } = require("firebase-admin/app");

const {
  getFirestore,
  FieldValue
} = require("firebase-admin/firestore");

const {
  onDocumentCreated
} = require("firebase-functions/v2/firestore");

const logger = require("firebase-functions/logger");

initializeApp();

const db = getFirestore();

// Notification তৈরি করার সাধারণ ফাংশন
async function createNotification({
  recipientId,
  senderId,
  postId,
  type,
  message,
  title
}) {
  // নিজের পোস্টে নিজে Like বা Comment করলে Notification নয়
  if (!recipientId || !senderId || recipientId === senderId) {
    return;
  }

  const notificationId = `${type}_${postId}_${senderId}`;

  const notificationRef = db
    .collection("notifications")
    .doc(notificationId);

  await notificationRef.set({
    recipientId,
    senderId,
    postId,
    type,
    title,
    message,
    read: false,
    createdAt: FieldValue.serverTimestamp()
  });

  logger.info("Notification created", {
    notificationId,
    type,
    recipientId
  });
}

// নতুন Like হলে Notification
exports.notifyOnPostLike = onDocumentCreated(
  "posts/{postId}/likes/{likeId}",
  async (event) => {
    try {
      const like = event.data?.data();

      if (!like) return;

      const postId = event.params.postId;
      const senderId = like.userId || event.params.likeId;

      const postSnapshot = await db
        .collection("posts")
        .doc(postId)
        .get();

      if (!postSnapshot.exists) {
        logger.warn("Post not found", { postId });
        return;
      }

      const post = postSnapshot.data();

      await createNotification({
        recipientId: post.userId,
        senderId,
        postId,
        type: "like",
        title: "নতুন Like ❤️",
        message: "কেউ আপনার পোস্টে Like দিয়েছেন।"
      });

    } catch (error) {
      logger.error("Like notification error", error);
      throw error;
    }
  }
);

// নতুন Comment হলে Notification
exports.notifyOnPostComment = onDocumentCreated(
  "posts/{postId}/comments/{commentId}",
  async (event) => {
    try {
      const comment = event.data?.data();

      if (!comment) return;

      const postId = event.params.postId;
      const senderId = comment.userId;

      const postSnapshot = await db
        .collection("posts")
        .doc(postId)
        .get();

      if (!postSnapshot.exists) {
        logger.warn("Post not found", { postId });
        return;
      }

      const post = postSnapshot.data();

      const commentText = String(comment.text || "")
        .trim()
        .slice(0, 120);

      await createNotification({
        recipientId: post.userId,
        senderId,
        postId,
        type: "comment",
        title: "নতুন Comment 💬",
        message: commentText
          ? `আপনার পোস্টে মন্তব্য: ${commentText}`
          : "কেউ আপনার পোস্টে মন্তব্য করেছেন।"
      });

    } catch (error) {
      logger.error("Comment notification error", error);
      throw error;
    }
  }
);
