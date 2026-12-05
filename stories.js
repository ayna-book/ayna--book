
import {
  getDatabase,
  ref,
  push,
  set,
  get,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

import { auth } from "./firebase.js";

const database = getDatabase();
const storage = getStorage();

const STORY_DURATION = 24 * 60 * 60 * 1000;
const STORY_LIMIT = 100;

function getUser() {
  if (!auth.currentUser) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return auth.currentUser;
}

// CREATE STORY

export async function createStory(file, caption = "") {
  const user = getUser();

  if (!file) {
    throw new Error("Story-এর ছবি অথবা ভিডিও নির্বাচন করুন।");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");
  }

  const isVideo = file.type.startsWith("video/");

  const maxSize = isVideo
    ? 50 * 1024 * 1024
    : 10 * 1024 * 1024;

  if (file.size > maxSize) {
    throw new Error("ফাইলের আকার অনুমোদিত সীমা অতিক্রম করেছে।");
  }

  const storyReference = push(ref(database, "stories"));

  const path =
    `stories/${user.uid}/${storyReference.key}`;

  const fileReference = storageRef(storage, path);

  await uploadBytes(fileReference, file);

  const mediaURL = await getDownloadURL(fileReference);

  const now = Date.now();

  const storyData = {
    id: storyReference.key,
    uid: user.uid,
    name: user.displayName || "AYNA BOOK User",
    photoURL: user.photoURL || "",
    mediaURL,
    storagePath: path,
    mediaType: isVideo ? "video" : "image",
    caption: String(caption).trim().slice(0, 500),
    createdAt: now,
    expiresAt: now + STORY_DURATION,
    views: {},
    viewCount: 0
  };

  try {
    await set(storyReference, storyData);
  } catch (error) {
    await deleteObject(fileReference).catch(() => {});
    throw error;
  }

  return storyReference.key;
}

// GET ACTIVE STORIES

export async function getStories() {
  const snapshot = await get(
    query(
      ref(database, "stories"),
      orderByChild("createdAt"),
      limitToLast(STORY_LIMIT)
    )
  );

  if (!snapshot.exists()) {
    return [];
  }

  const now = Date.now();
  const stories = [];

  snapshot.forEach((child) => {
    const story = child.val();

    if (story.expiresAt > now) {
      stories.push(story);
    }
  });

  return stories.reverse();
}

// LISTEN TO ACTIVE STORIES

export function listenStories(callback) {
  const storiesQuery = query(
    ref(database, "stories"),
    orderByChild("createdAt"),
    limitToLast(STORY_LIMIT)
  );

  return onValue(storiesQuery, (snapshot) => {
    const now = Date.now();
    const stories = [];

    snapshot.forEach((child) => {
      const story = child.val();

      if (story.expiresAt > now) {
        stories.push(story);
      }
    });

    callback(stories.reverse());
  });
}

// VIEW STORY

export async function viewStory(storyId) {
  const user = getUser();

  const storyRef = ref(
    database,
    `stories/${storyId}`
  );

  const snapshot = await get(storyRef);

  if (!snapshot.exists()) {
    throw new Error("Story পাওয়া যায়নি।");
  }

  const story = snapshot.val();

  if (story.expiresAt <= Date.now()) {
    throw new Error("এই Story-এর মেয়াদ শেষ হয়েছে।");
  }

  if (story.uid === user.uid) {
    return false;
  }

  const updates = {};

  updates[`stories/${storyId}/views/${user.uid}`] = true;

  await import(
    "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js"
  ).then(async ({ runTransaction }) => {
    const countRef = ref(
      database,
      `stories/${storyId}/viewCount`
    );

    await runTransaction(countRef, (count) => {
      return (count || 0) + 1;
    });
  });

  const alreadyViewed = story.views?.[user.uid];

  if (!alreadyViewed) {
    const { update } = await import(
      "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js"
    );

    await update(ref(database), updates);
  }

  return true;
}

// DELETE OWN STORY

export async function deleteStory(storyId) {
  const user = getUser();

  const storyRef = ref(
    database,
    `stories/${storyId}`
  );

  const snapshot = await get(storyRef);

  if (!snapshot.exists()) {
    return false;
  }

  const story = snapshot.val();

  if (story.uid !== user.uid) {
    throw new Error("শুধু নিজের Story মুছতে পারবেন।");
  }

  await remove(storyRef);

  if (story.storagePath) {
    await deleteObject(
      storageRef(storage, story.storagePath)
    ).catch((error) => {
      console.error("Story media cleanup failed:", error);
    });
  }

  return true;
}

// DELETE EXPIRED STORY

export async function deleteExpiredStory(storyId) {
  const user = getUser();

  const storyRef = ref(
    database,
    `stories/${storyId}`
  );

  const snapshot = await get(storyRef);

  if (!snapshot.exists()) return false;

  const story = snapshot.val();

  if (story.expiresAt > Date.now()) {
    return false;
  }

  // Only the owner can delete their story.
  if (story.uid !== user.uid) {
    throw new Error("Expired Story পরিষ্কার করার অনুমতি নেই।");
  }

  await remove(storyRef);

  if (story.storagePath) {
    await deleteObject(
      storageRef(storage, story.storagePath)
    ).catch(() => {});
  }

  return true;
}

// DISPLAY STORIES

export function displayStories(
  containerId = "storiesContainer"
) {
  const container = document.getElementById(containerId);

  if (!container) {
    throw new Error("Story container পাওয়া যায়নি।");
  }

  return listenStories((stories) => {
    container.replaceChildren();

    if (stories.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "এখনো কোনো Story নেই।";
      container.appendChild(empty);
      return;
    }

    stories.forEach((story) => {
      const card = document.createElement("div");

      card.className = "ayna-story";

      const name = document.createElement("h4");
      name.textContent = story.name || "AYNA BOOK User";

      const caption = document.createElement("p");
      caption.textContent = story.caption || "";

      let media;

      if (story.mediaType === "video") {
        media = document.createElement("video");
        media.controls = true;
      } else {
        media = document.createElement("img");
        media.alt = "AYNA BOOK Story";
      }

      media.src = story.mediaURL;

      const views = document.createElement("small");
      views.textContent =
        `Views: ${story.viewCount || 0}`;

      card.append(name, media, caption, views);

      if (auth.currentUser?.uid !== story.uid) {
        const viewButton = document.createElement("button");

        viewButton.textContent = "View Story";

        viewButton.addEventListener("click", async () => {
          try {
            await viewStory(story.id);
          } catch (error) {
            alert(error.message);
          }
        });

        card.appendChild(viewButton);
      } else {
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete Story";

        deleteButton.addEventListener("click", async () => {
          if (confirm("Story মুছে ফেলতে চান?")) {
            try {
              await deleteStory(story.id);
            } catch (error) {
              alert(error.message);
            }
          }
        });

        card.appendChild(deleteButton);
      }

      container.appendChild(card);
    });
  });
}

// GLOBAL ACCESS

window.AYNA_STORIES = {
  createStory,
  getStories,
  listenStories,
  viewStory,
  deleteStory,
  deleteExpiredStory,
  displayStories
};

console.log("AYNA BOOK Stories System Ready");
