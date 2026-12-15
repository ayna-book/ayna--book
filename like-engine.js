
import {
  ref, get, runTransaction, onValue
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

export function createAynaLikeEngine({ auth, database }) {
  if (!auth || !database) {
    throw new Error("AYNA_LIKE_CONFIG_REQUIRED");
  }

  const currentUid = () => {
    if (!auth.currentUser) throw new Error("AUTH_REQUIRED");
    return auth.currentUser.uid;
  };

  const validId = id =>
    /^[A-Za-z0-9_-]{1,128}$/.test(String(id));

  async function toggle(postId, reaction = "like") {
    const uid = currentUid();

    if (!validId(postId)) throw new Error("INVALID_POST_ID");

    const allowed = [
      "like", "love", "care",
      "haha", "wow", "sad", "angry"
    ];

    if (!allowed.includes(reaction)) {
      throw new Error("INVALID_REACTION");
    }

    const likeRef = ref(
      database,
      `postReactions/${postId}/${uid}`
    );

    const result = await runTransaction(
      likeRef,
      current => {
        if (current && current.type === reaction) {
          return null;
        }

        return {
          uid,
          type: reaction,
          updatedAt: Date.now()
        };
      },
      { applyLocally: false }
    );

    return {
      active: result.committed && result.snapshot.exists(),
      reaction: result.snapshot.val()
    };
  }

  async function getSummary(postId) {
    if (!validId(postId)) throw new Error("INVALID_POST_ID");

    const snap = await get(
      ref(database, `postReactions/${postId}`)
    );

    const rows = snap.exists()
      ? Object.values(snap.val())
      : [];

    const counts = {};

    for (const row of rows) {
      counts[row.type] = (counts[row.type] || 0) + 1;
    }

    const uid = auth.currentUser?.uid;

    return {
      total: rows.length,
      counts,
      myReaction: uid
        ? snap.val()?.[uid]?.type || null
        : null
    };
  }

  function observe(postId, callback, onError = console.error) {
    if (!validId(postId) || typeof callback !== "function") {
      throw new Error("INVALID_ARGUMENT");
    }

    return onValue(
      ref(database, `postReactions/${postId}`),
      snap => {
        const rows = snap.exists() ? snap.val() : {};
        const counts = {};

        for (const row of Object.values(rows)) {
          counts[row.type] = (counts[row.type] || 0) + 1;
        }

        callback({
          total: Object.keys(rows).length,
          counts,
          myReaction: auth.currentUser
            ? rows[auth.currentUser.uid]?.type || null
            : null
        });
      },
      onError
    );
  }

  return Object.freeze({
    toggle,
    getSummary,
    observe
  });
}
