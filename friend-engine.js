
import {
  ref, get, set, update
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

export function createAynaFriendEngine({ auth, database }) {
  if (!auth || !database) {
    throw new Error("AYNA_FRIEND_CONFIG_REQUIRED");
  }

  const uid = () => {
    if (!auth.currentUser) throw new Error("AUTH_REQUIRED");
    return auth.currentUser.uid;
  };

  const validUid = id =>
    typeof id === "string" &&
    id.length >= 10 &&
    id.length <= 128;

  const other = (targetUid, me) => {
    if (!validUid(targetUid) || targetUid === me) {
      throw new Error("INVALID_TARGET_USER");
    }

    return targetUid;
  };

  async function sendRequest(targetUid) {
    const me = uid();
    other(targetUid, me);

    const profile = await get(
      ref(database, `users/${targetUid}`)
    );

    if (!profile.exists() || profile.val().status !== "active") {
      throw new Error("USER_NOT_AVAILABLE");
    }

    const existing = await get(
      ref(database, `friendships/${me}/${targetUid}`)
    );

    if (existing.exists()) {
      return { status: "already_friends" };
    }

    const requestRef = ref(
      database,
      `friendRequests/${targetUid}/${me}`
    );

    const snap = await get(requestRef);

    if (snap.exists() && snap.val().status === "pending") {
      return { status: "pending" };
    }

    const reverse = await get(
      ref(database, `friendRequests/${me}/${targetUid}`)
    );

    if (reverse.exists() && reverse.val().status === "pending") {
      await acceptRequest(targetUid);
      return { status: "accepted" };
    }

    await set(requestRef, {
      fromUid: me,
      toUid: targetUid,
      status: "pending",
      createdAt: Date.now()
    });

    return { status: "sent" };
  }

  async function acceptRequest(fromUid) {
    const me = uid();
    other(fromUid, me);

    const requestRef = ref(
      database,
      `friendRequests/${me}/${fromUid}`
    );

    const snap = await get(requestRef);

    if (
      !snap.exists() ||
      snap.val().status !== "pending" ||
      snap.val().toUid !== me
    ) {
      throw new Error("REQUEST_NOT_FOUND");
    }

    const now = Date.now();
    const updates = {};

    updates[`friendships/${me}/${fromUid}`] = {
      uid: fromUid,
      since: now
    };

    updates[`friendships/${fromUid}/${me}`] = {
      uid: me,
      since: now
    };

    updates[`friendRequests/${me}/${fromUid}/status`] = "accepted";
    updates[`friendRequests/${me}/${fromUid}/respondedAt`] = now;

    await update(ref(database), updates);
    return true;
  }

  async function declineRequest(fromUid) {
    const me = uid();
    other(fromUid, me);

    const requestRef = ref(
      database,
      `friendRequests/${me}/${fromUid}`
    );

    const snap = await get(requestRef);

    if (!snap.exists() || snap.val().toUid !== me) {
      return false;
    }

    await update(requestRef, {
      status: "declined",
      respondedAt: Date.now()
    });

    return true;
  }

  async function unfriend(targetUid) {
    const me = uid();
    other(targetUid, me);

    const updates = {};

    updates[`friendships/${me}/${targetUid}`] = null;
    updates[`friendships/${targetUid}/${me}`] = null;

    await update(ref(database), updates);
    return true;
  }

  async function listFriends() {
    const me = uid();

    const snap = await get(
      ref(database, `friendships/${me}`)
    );

    return snap.exists()
      ? Object.keys(snap.val())
      : [];
  }

  async function listRequests() {
    const me = uid();

    const snap = await get(
      ref(database, `friendRequests/${me}`)
    );

    return snap.exists()
      ? Object.values(snap.val()).filter(
          x => x.status === "pending"
        )
      : [];
  }

  return Object.freeze({
    sendRequest,
    acceptRequest,
    declineRequest,
    unfriend,
    listFriends,
    listRequests
  });
}
