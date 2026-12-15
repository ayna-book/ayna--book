
import {
  ref, get, set, remove, push,
  query, orderByChild, onValue
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

const DAY = 24 * 60 * 60 * 1000;

export function createAynaStoryEngine({ auth, database }) {
  if (!auth || !database) {
    throw new Error("AYNA_STORY_CONFIG_REQUIRED");
  }

  const uid = () => {
    if (!auth.currentUser) throw new Error("AUTH_REQUIRED");
    return auth.currentUser.uid;
  };

  const validId = id =>
    /^[A-Za-z0-9_-]{1,128}$/.test(String(id));

  async function create({
    text = "",
    media = null,
    background = null
  } = {}) {
    const ownerUid = uid();
    const body = String(text).trim();

    if (body.length > 500) {
      throw new Error("STORY_TEXT_TOO_LONG");
    }

    if (!body && !media) {
      throw new Error("EMPTY_STORY");
    }

    if (
      media &&
      (!media.url ||
       !media.kind ||
       !["image", "video"].includes(media.kind))
    ) {
      throw new Error("INVALID_STORY_MEDIA");
    }

    const idRef = push(ref(database, `stories/${ownerUid}`));
    const now = Date.now();

    const record = {
      id: idRef.key,
      ownerUid,
      text: body,
      media: media
        ? {
            url: String(media.url),
            kind: media.kind,
            path: String(media.path || "")
          }
        : null,
      background: background
        ? String(background).slice(0, 40)
        : null,
      createdAt: now,
      expiresAt: now + DAY,
      status: "active"
    };

    await set(idRef, record);
    return record;
  }

  async function listUser(userUid = uid()) {
    if (!validId(userUid)) {
      throw new Error("INVALID_USER_ID");
    }

    const snap = await get(
      ref(database, `stories/${userUid}`)
    );

    const now = Date.now();

    return snap.exists()
      ? Object.values(snap.val())
          .filter(
            s => s.status === "active" &&
                 s.expiresAt > now
          )
          .sort((a, b) => a.createdAt - b.createdAt)
      : [];
  }

  async function listFriendsStories(friendUids = []) {
    const me = uid();

    const ids = [...new Set([me, ...friendUids])]
      .filter(validId)
      .slice(0, 100);

    const groups = await Promise.all(
      ids.map(async id => ({
        uid: id,
        stories: await listUser(id)
      }))
    );

    return groups.filter(g => g.stories.length);
  }

  async function deleteMine(storyId) {
    const ownerUid = uid();

    if (!validId(storyId)) {
      throw new Error("INVALID_STORY_ID");
    }

    const itemRef = ref(
      database,
      `stories/${ownerUid}/${storyId}`
    );

    const snap = await get(itemRef);

    if (!snap.exists()) return false;

    if (snap.val().ownerUid !== ownerUid) {
      throw new Error("NOT_STORY_OWNER");
    }

    await remove(itemRef);
    return true;
  }

  function observeMine(callback, onError = console.error) {
    const ownerUid = uid();

    return onValue(
      query(
        ref(database, `stories/${ownerUid}`),
        orderByChild("createdAt")
      ),
      snap => {
        const now = Date.now();

        const rows = snap.exists()
          ? Object.values(snap.val())
          : [];

        callback(
          rows.filter(
            s => s.status === "active" &&
                 s.expiresAt > now
          )
        );
      },
      onError
    );
  }

  return Object.freeze({
    create,
    listUser,
    listFriendsStories,
    deleteMine,
    observeMine
  });
}
