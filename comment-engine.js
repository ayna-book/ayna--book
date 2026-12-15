
import {
  ref, get, set, update, remove, push,
  query, orderByChild, limitToLast, onValue
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

export function createAynaCommentEngine({ auth, database }) {
  if (!auth || !database) {
    throw new Error("AYNA_COMMENT_CONFIG_REQUIRED");
  }

  const uid = () => {
    if (!auth.currentUser) throw new Error("AUTH_REQUIRED");
    return auth.currentUser.uid;
  };

  const validId = id =>
    /^[A-Za-z0-9_-]{1,128}$/.test(String(id));

  const cleanText = value => {
    const text = String(value ?? "").trim();

    if (!text || text.length > 2000) {
      throw new Error("COMMENT_LENGTH_INVALID");
    }

    return text;
  };

  async function add(postId, text, parentCommentId = null) {
    const ownerUid = uid();

    if (!validId(postId)) throw new Error("INVALID_POST_ID");

    if (parentCommentId && !validId(parentCommentId)) {
      throw new Error("INVALID_PARENT_COMMENT_ID");
    }

    const postSnap = await get(
      ref(database, `posts/${postId}`)
    );

    if (!postSnap.exists() || postSnap.val().status !== "published") {
      throw new Error("POST_NOT_AVAILABLE");
    }

    const commentRef = push(
      ref(database, `postComments/${postId}`)
    );

    const record = {
      id: commentRef.key,
      postId,
      authorUid: ownerUid,
      authorName: String(
        auth.currentUser.displayName || "AYNA User"
      ).slice(0, 80),
      text: cleanText(text),
      parentCommentId: parentCommentId || null,
      status: "published",
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    await set(commentRef, record);
    return record;
  }

  async function edit(postId, commentId, text) {
    const ownerUid = uid();

    if (!validId(postId) || !validId(commentId)) {
      throw new Error("INVALID_ID");
    }

    const itemRef = ref(
      database,
      `postComments/${postId}/${commentId}`
    );

    const snap = await get(itemRef);

    if (!snap.exists()) throw new Error("COMMENT_NOT_FOUND");

    if (snap.val().authorUid !== ownerUid) {
      throw new Error("NOT_COMMENT_OWNER");
    }

    await update(itemRef, {
      text: cleanText(text),
      updatedAt: Date.now(),
      edited: true
    });

    return true;
  }

  async function removeMine(postId, commentId) {
    const ownerUid = uid();

    if (!validId(postId) || !validId(commentId)) {
      throw new Error("INVALID_ID");
    }

    const itemRef = ref(
      database,
      `postComments/${postId}/${commentId}`
    );

    const snap = await get(itemRef);

    if (!snap.exists()) return false;

    if (snap.val().authorUid !== ownerUid) {
      throw new Error("NOT_COMMENT_OWNER");
    }

    await remove(itemRef);
    return true;
  }

  async function list(postId, { limit = 50 } = {}) {
    if (!validId(postId)) throw new Error("INVALID_POST_ID");

    const q = query(
      ref(database, `postComments/${postId}`),
      orderByChild("createdAt"),
      limitToLast(Math.max(1, Math.min(100, limit)))
    );

    const snap = await get(q);

    return snap.exists()
      ? Object.values(snap.val()).sort(
          (a, b) => a.createdAt - b.createdAt
        )
      : [];
  }

  function observe(
    postId,
    callback,
    onError = console.error,
    limit = 50
  ) {
    if (!validId(postId) || typeof callback !== "function") {
      throw new Error("INVALID_ARGUMENT");
    }

    const q = query(
      ref(database, `postComments/${postId}`),
      orderByChild("createdAt"),
      limitToLast(Math.max(1, Math.min(100, limit)))
    );

    return onValue(
      q,
      snap => callback(
        snap.exists()
          ? Object.values(snap.val()).sort(
              (a, b) => a.createdAt - b.createdAt
            )
          : []
      ),
      onError
    );
  }

  return Object.freeze({
    add,
    edit,
    removeMine,
    list,
    observe
  });
}
