
import {
  ref, get, set, update, push,
  query, orderByChild, limitToLast, onValue
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

export function createAynaNotificationEngine({ auth, database }) {
  if (!auth || !database) {
    throw new Error("AYNA_NOTIFICATION_CONFIG_REQUIRED");
  }

  const uid = () => {
    if (!auth.currentUser) throw new Error("AUTH_REQUIRED");
    return auth.currentUser.uid;
  };

  const validUid = id =>
    typeof id === "string" &&
    id.length >= 10 &&
    id.length <= 128;

  const allowedTypes = [
    "like",
    "comment",
    "friend_request",
    "friend_accepted",
    "share",
    "system"
  ];

  async function create({
    recipientUid,
    type,
    title,
    body = "",
    targetId = null
  }) {
    const actorUid = uid();

    if (!validUid(recipientUid) || recipientUid === actorUid) {
      throw new Error("INVALID_RECIPIENT");
    }

    if (!allowedTypes.includes(type)) {
      throw new Error("INVALID_NOTIFICATION_TYPE");
    }

    const cleanTitle = String(title || "").trim().slice(0, 100);
    const cleanBody = String(body || "").trim().slice(0, 300);

    if (!cleanTitle) {
      throw new Error("NOTIFICATION_TITLE_REQUIRED");
    }

    const itemRef = push(
      ref(database, `notifications/${recipientUid}`)
    );

    const record = {
      id: itemRef.key,
      recipientUid,
      actorUid,
      type,
      title: cleanTitle,
      body: cleanBody,
      targetId: targetId
        ? String(targetId).slice(0, 128)
        : null,
      read: false,
      createdAt: Date.now()
    };

    await set(itemRef, record);
    return record;
  }

  async function listMine(limit = 40) {
    const me = uid();

    const q = query(
      ref(database, `notifications/${me}`),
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

  async function markRead(notificationId) {
    const me = uid();

    if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(notificationId))) {
      throw new Error("INVALID_NOTIFICATION_ID");
    }

    const itemRef = ref(
      database,
      `notifications/${me}/${notificationId}`
    );

    const snap = await get(itemRef);

    if (!snap.exists()) return false;

    await update(itemRef, {
      read: true,
      readAt: Date.now()
    });

    return true;
  }

  async function markAllRead() {
    const me = uid();

    const snap = await get(
      ref(database, `notifications/${me}`)
    );

    if (!snap.exists()) return 0;

    const updates = {};
    let count = 0;

    for (const [id, item] of Object.entries(snap.val())) {
      if (!item.read) {
        updates[`${id}/read`] = true;
        updates[`${id}/readAt`] = Date.now();
        count++;
      }
    }

    if (count) {
      await update(
        ref(database, `notifications/${me}`),
        updates
      );
    }

    return count;
  }

  function observeMine(
    callback,
    onError = console.error,
    limit = 40
  ) {
    const me = uid();

    const q = query(
      ref(database, `notifications/${me}`),
      orderByChild("createdAt"),
      limitToLast(Math.max(1, Math.min(100, limit)))
    );

    return onValue(
      q,
      snap => callback(
        snap.exists()
          ? Object.values(snap.val()).sort(
              (a, b) => b.createdAt - a.createdAt
            )
          : []
      ),
      onError
    );
  }

  return Object.freeze({
    create,
    listMine,
    markRead,
    markAllRead,
    observeMine
  });
}
