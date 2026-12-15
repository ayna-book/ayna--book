
/* AYNA BOOK — FEED ENGINE */

import {
  ref,
  query,
  orderByChild,
  limitToLast,
  onValue,
  get
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

export function createAynaFeedEngine({ auth, database }) {
  function uid() {
    const user = auth.currentUser;
    if (!user) throw new Error("Login required.");
    return user.uid;
  }

  async function getFeed(limit = 30) {
    const userId = uid();
    const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);

    const feedQuery = query(
      ref(database, `feeds/${userId}`),
      orderByChild("createdAt"),
      limitToLast(safeLimit)
    );

    const snapshot = await get(feedQuery);
    if (!snapshot.exists()) return [];

    const entries = Object.entries(snapshot.val());

    const posts = await Promise.all(
      entries.map(async ([postId, feedItem]) => {
        const postSnapshot = await get(
          ref(database, `posts/${postId}`)
        );

        if (!postSnapshot.exists()) return null;

        const post = postSnapshot.val();

        if (post.status !== "published") return null;

        return {
          postId,
          ...post,
          feedCreatedAt: feedItem.createdAt || 0
        };
      })
    );

    return posts
      .filter(Boolean)
      .sort((a, b) => b.feedCreatedAt - a.feedCreatedAt);
  }

  function observeFeed(callback, onError = console.error, limit = 30) {
    const userId = uid();

    const feedQuery = query(
      ref(database, `feeds/${userId}`),
      orderByChild("createdAt"),
      limitToLast(Math.min(Math.max(Number(limit) || 30, 1), 100))
    );

    return onValue(feedQuery, async (snapshot) => {
      try {
        if (!snapshot.exists()) {
          callback([]);
          return;
        }

        const entries = Object.entries(snapshot.val());

        const posts = await Promise.all(
          entries.map(async ([postId, item]) => {
            const postSnap = await get(
              ref(database, `posts/${postId}`)
            );

            if (!postSnap.exists()) return null;

            const post = postSnap.val();
            if (post.status !== "published") return null;

            return {
              postId,
              ...post,
              feedCreatedAt: item.createdAt || 0
            };
          })
        );

        callback(
          posts.filter(Boolean)
            .sort((a, b) => b.feedCreatedAt - a.feedCreatedAt)
        );
      } catch (error) {
        onError(error);
      }
    }, onError);
  }

  return Object.freeze({ getFeed, observeFeed });
}
