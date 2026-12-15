
import {
  ref, get, set, remove, push,
  query, orderByChild, limitToLast
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

export function createAynaShareEngine({ auth, database }) {
  if (!auth || !database) {
    throw new Error("AYNA_SHARE_CONFIG_REQUIRED");
  }

  const uid = () => {
    if (!auth.currentUser) throw new Error("AUTH_REQUIRED");
    return auth.currentUser.uid;
  };

  const validId = id =>
    /^[A-Za-z0-9_-]{1,128}$/.test(String(id));

  async function share(postId, caption = "") {
    const ownerUid = uid();

    if (!validId(postId)) {
      throw new Error("INVALID_POST_ID");
    }

    const postSnap = await get(
      ref(database, `posts/${postId}`)
    );

    if (
      !postSnap.exists() ||
      postSnap.val().status !== "published"
    ) {
      throw new Error("POST_NOT_AVAILABLE");
    }

    const captionText = String(caption).trim();

    if (captionText.length > 500) {
      throw new Error("CAPTION_TOO_LONG");
    }

    const shareRef = push(
      ref(database, `postShares/${postId}`)
    );

    const record = {
      id: shareRef.key,
      postId,
      authorUid: ownerUid,
      authorName: String(
        auth.currentUser.displayName || "AYNA User"
      ).slice(0, 80),
      caption: captionText,
      createdAt: Date.now(),
      status: "active"
    };

    await set(shareRef, record);
    return record;
  }

  async function removeMine(postId, shareId) {
    const ownerUid = uid();

    if (!validId(postId) || !validId(shareId)) {
      throw new Error("INVALID_ID");
    }

    const itemRef = ref(
      database,
      `postShares/${postId}/${shareId}`
    );

    const snap = await get(itemRef);

    if (!snap.exists()) return false;

    if (snap.val().authorUid !== ownerUid) {
      throw new Error("NOT_SHARE_OWNER");
    }

    await remove(itemRef);
    return true;
  }

  async function list(postId, limit = 50) {
    if (!validId(postId)) {
      throw new Error("INVALID_POST_ID");
    }

    const q = query(
      ref(database, `postShares/${postId}`),
      orderByChild("createdAt"),
      limitToLast(Math.max(1, Math.min(100, limit)))
    );

    const snap = await get(q);

    return snap.exists()
      ? Object.values(snap.val()).sort(
          (a, b) => b.createdAt - a.createdAt
        )
      : [];
  }

  return Object.freeze({
    share,
    removeMine,
    list
  });
}
