
import {
  getDatabase,
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  runTransaction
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

const REELS_LIMIT = 100;
const MAX_VIDEO_SIZE = 100 * 1024 * 1024;

function getUser() {
  if (!auth.currentUser) {
    throw new Error("প্রথমে AYNA BOOK-এ লগইন করুন।");
  }

  return auth.currentUser;
}

// CREATE REEL

export async function createReel(file, caption = "") {
  const user = getUser();

  if (!file) {
    throw new Error("একটি ভিডিও নির্বাচন করুন।");
  }

  if (!["video/mp4", "video/webm"].includes(file.type)) {
    throw new Error("শুধু MP4 অথবা WebM ভিডিও আপলোড করুন।");
  }

  if (file.size > MAX_VIDEO_SIZE) {
    throw new Error("ভিডিও সর্বোচ্চ ১০০ MB হতে পারবে।");
  }

  const reelRef = push(ref(database, "reels"));

  const path = `reels/${user.uid}/${reelRef.key}`;

  const fileRef = storageRef(storage, path);

  await uploadBytes(fileRef, file, {
    contentType: file.type
  });

  const videoURL = await getDownloadURL(fileRef);

  const reelData = {
    id: reelRef.key,
    uid: user.uid,
    name: user.displayName || "AYNA BOOK User",
    photoURL: user.photoURL || "",
    videoURL,
    storagePath: path,
    caption: String(caption).trim().slice(0, 2000),
    likes: {},
    likesCount: 0,
    commentsCount: 0,
    viewsCount: 0,
    createdAt: Date.now()
  };

  try {
    await set(reelRef, reelData);
  } catch (error) {
    await deleteObject(fileRef).catch(() => {});
    throw error;
  }

  return reelRef.key;
}

// GET REELS

export async function getReels() {
  const snapshot = await get(
    query(
      ref(database, "reels"),
      orderByChild("createdAt"),
      limitToLast(REELS_LIMIT)
    )
  );

  if (!snapshot.exists()) return [];

  const reels = [];

  snapshot.forEach((child) => {
    reels.push(child.val());
  });

  return reels.reverse();
}

// LISTEN TO REELS

export function listenReels(callback) {
  return onValue(
    query(
      ref(database, "reels"),
      orderByChild("createdAt"),
      limitToLast(REELS_LIMIT)
    ),
    (snapshot) => {
      const reels = [];

      snapshot.forEach((child) => {
        reels.push(child.val());
      });

      callback(reels.reverse());
    }
  );
}

// LIKE REEL

export async function likeReel(reelId) {
  const user = getUser();

  const likesRef = ref(
    database,
    `reels/${reelId}/likes`
  );

  const transaction = await runTransaction(
    likesRef,
    (likes) => {
      likes = likes || {};

      if (likes[user.uid]) {
        delete likes[user.uid];
      } else {
        likes[user.uid] = true;
      }

      return likes;
    }
  );

  const likes = transaction.snapshot.val() || {};

  await update(
    ref(database, `reels/${reelId}`),
    {
      likesCount: Object.keys(likes).length
    }
  );

  return likes[user.uid] === true;
}

// ADD COMMENT

export async function addReelComment(reelId, text) {
  const user = getUser();

  text = String(text || "").trim();

  if (!text || text.length > 2000) {
    throw new Error("সঠিক কমেন্ট লিখুন।");
  }

  const reelSnapshot = await get(
    ref(database, `reels/${reelId}`)
  );

  if (!reelSnapshot.exists()) {
    throw new Error("Reel পাওয়া যায়নি।");
  }

  const commentRef = push(
    ref(database, `reelComments/${reelId}`)
  );

  await set(commentRef, {
    id: commentRef.key,
    uid: user.uid,
    name: user.displayName || "AYNA BOOK User",
    text,
    createdAt: Date.now()
  });

  await runTransaction(
    ref(database, `reels/${reelId}/commentsCount`),
    count => (count || 0) + 1
  );

  return commentRef.key;
}

// GET COMMENTS

export async function getReelComments(reelId) {
  const snapshot = await get(
    ref(database, `reelComments/${reelId}`)
  );

  if (!snapshot.exists()) return [];

  return Object.values(snapshot.val()).sort(
    (a, b) => a.createdAt - b.createdAt
  );
}

// RECORD REEL VIEW ONCE PER USER

export async function viewReel(reelId) {
  const user = getUser();

  const viewRef = ref(
    database,
    `reelViews/${reelId}/${user.uid}`
  );

  const result = await runTransaction(
    viewRef,
    (viewed) => viewed ? undefined : true
  );

  if (result.committed) {
    await runTransaction(
      ref(database, `reels/${reelId}/viewsCount`),
      count => (count || 0) + 1
    );
  }

  return result.committed;
}

// DELETE REEL

export async function deleteReel(reelId) {
  const user = getUser();

  const reelRef = ref(database, `reels/${reelId}`);

  const snapshot = await get(reelRef);

  if (!snapshot.exists()) return false;

  const reel = snapshot.val();

  if (reel.uid !== user.uid) {
    throw new Error("শুধু নিজের Reel মুছতে পারবেন।");
  }

  await remove(reelRef);

  await Promise.all([
    remove(ref(database, `reelComments/${reelId}`)),
    remove(ref(database, `reelViews/${reelId}`))
  ]);

  if (reel.storagePath) {
    await deleteObject(
      storageRef(storage, reel.storagePath)
    ).catch(console.error);
  }

  return true;
}

// DISPLAY REELS

export function displayReels(
  containerId = "reelsContainer"
) {
  const container = document.getElementById(containerId);

  if (!container) {
    throw new Error("Reels container পাওয়া যায়নি।");
  }

  return listenReels((reels) => {
    container.replaceChildren();

    reels.forEach((reel) => {
      const card = document.createElement("article");

      card.className = "ayna-reel";

      const video = document.createElement("video");

      video.src = reel.videoURL;
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      video.className = "reel-video";

      const name = document.createElement("h3");
      name.textContent = reel.name || "AYNA BOOK User";

      const caption = document.createElement("p");
      caption.textContent = reel.caption || "";

      const likeButton = document.createElement("button");

      likeButton.textContent =
        `❤️ Like (${reel.likesCount || 0})`;

      likeButton.addEventListener("click", async () => {
        try {
          await likeReel(reel.id);
        } catch (error) {
          alert(error.message);
        }
      });

      const commentButton = document.createElement("button");

      commentButton.textContent =
        `💬 Comments (${reel.commentsCount || 0})`;

      commentButton.addEventListener("click", async () => {
        const comment = prompt("আপনার কমেন্ট লিখুন:");

        if (comment) {
          try {
            await addReelComment(reel.id, comment);
          } catch (error) {
            alert(error.message);
          }
        }
      });

      const views = document.createElement("small");

      views.textContent =
        `Views: ${reel.viewsCount || 0}`;

      card.append(
        name,
        video,
        caption,
        likeButton,
        commentButton,
        views
      );

      if (auth.currentUser?.uid === reel.uid) {
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete Reel";

        deleteButton.addEventListener("click", async () => {
          if (confirm("এই Reel মুছে ফেলতে চান?")) {
            try {
              await deleteReel(reel.id);
            } catch (error) {
              alert(error.message);
            }
          }
        });

        card.appendChild(deleteButton);
      }

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && entry.intersectionRatio >= 0.75) {
              video.play().catch(() => {});
              viewReel(reel.id).catch(console.error);
            } else {
              video.pause();
            }
          });
        },
        { threshold: [0, 0.75, 1] }
      );

      observer.observe(video);

      card.appendChild(video.parentNode === card ? document.createElement("span") : document.createElement("span"));
      container.appendChild(card);
    });
  });
}

// GLOBAL ACCESS

window.AYNA_REELS = {
  createReel,
  getReels,
  listenReels,
  likeReel,
  addReelComment,
  getReelComments,
  viewReel,
  deleteReel,
  displayReels
};

console.log("AYNA BOOK Reels System Ready");
