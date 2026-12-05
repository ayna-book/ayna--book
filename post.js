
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
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

import { auth } from "./firebase.js";

const database = getDatabase();
const storage = getStorage();

const POST_LIMIT = 100;

function getUser() {
  if (!auth.currentUser) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return auth.currentUser;
}

// CREATE POST

export async function createPost(text, file = null) {
  const user = getUser();

  text = String(text || "").trim();

  if (!text && !file) {
    throw new Error("পোস্টে লেখা অথবা ছবি/ভিডিও দিন।");
  }

  if (text.length > 10000) {
    throw new Error("পোস্ট সর্বোচ্চ ১০০০০ অক্ষরের হতে পারবে।");
  }

  let mediaURL = "";
  let mediaType = "";

  if (file) {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "video/mp4",
      "video/webm"
    ];

    if (!allowedTypes.includes(file.type)) {
      throw new Error("এই ছবি বা ভিডিও ফরম্যাট সমর্থিত নয়।");
    }

    const maxSize = file.type.startsWith("video/")
      ? 50 * 1024 * 1024
      : 10 * 1024 * 1024;

    if (file.size > maxSize) {
      throw new Error("ফাইলের আকার অনুমোদিত সীমা অতিক্রম করেছে।");
    }

    const filePath =
      `posts/${user.uid}/${Date.now()}_${file.name}`;

    const fileReference = storageRef(storage, filePath);

    await uploadBytes(fileReference, file);

    mediaURL = await getDownloadURL(fileReference);

    mediaType = file.type.startsWith("video/")
      ? "video"
      : "image";
  }

  const postReference = push(ref(database, "posts"));

  const postData = {
    id: postReference.key,
    uid: user.uid,
    name: user.displayName || "AYNA BOOK User",
    photoURL: user.photoURL || "",
    text,
    mediaURL,
    mediaType,
    likes: {},
    likesCount: 0,
    commentsCount: 0,
    createdAt: Date.now()
  };

  await set(postReference, postData);

  return postReference.key;
}

// GET ALL POSTS

export async function getPosts() {
  const snapshot = await get(
    query(
      ref(database, "posts"),
      orderByChild("createdAt"),
      limitToLast(POST_LIMIT)
    )
  );

  if (!snapshot.exists()) {
    return [];
  }

  const posts = [];

  snapshot.forEach((child) => {
    posts.push(child.val());
  });

  return posts.reverse();
}

// LISTEN TO POSTS

export function listenPosts(callback) {
  const postsQuery = query(
    ref(database, "posts"),
    orderByChild("createdAt"),
    limitToLast(POST_LIMIT)
  );

  return onValue(postsQuery, (snapshot) => {
    const posts = [];

    snapshot.forEach((child) => {
      posts.push(child.val());
    });

    callback(posts.reverse());
  });
}

// LIKE POST

export async function likePost(postId) {
  const user = getUser();

  if (!postId) {
    throw new Error("Post ID পাওয়া যায়নি।");
  }

  const postRef = ref(database, `posts/${postId}`);

  const snapshot = await get(postRef);

  if (!snapshot.exists()) {
    throw new Error("পোস্ট পাওয়া যায়নি।");
  }

  const likes = snapshot.val().likes || {};

  if (likes[user.uid]) {
    return unlikePost(postId);
  }

  const updates = {};

  updates[`posts/${postId}/likes/${user.uid}`] = true;
  updates[`posts/${postId}/likesCount`] =
    Object.keys(likes).length + 1;

  await update(ref(database), updates);

  return true;
}

// UNLIKE POST

export async function unlikePost(postId) {
  const user = getUser();

  const postRef = ref(database, `posts/${postId}`);

  const snapshot = await get(postRef);

  if (!snapshot.exists()) return false;

  const likes = snapshot.val().likes || {};

  if (!likes[user.uid]) return false;

  const updates = {};

  updates[`posts/${postId}/likes/${user.uid}`] = null;
  updates[`posts/${postId}/likesCount`] =
    Math.max(0, Object.keys(likes).length - 1);

  await update(ref(database), updates);

  return true;
}

// ADD COMMENT

export async function addComment(postId, commentText) {
  const user = getUser();

  const text = String(commentText || "").trim();

  if (!text) {
    throw new Error("কমেন্ট লিখুন।");
  }

  if (text.length > 2000) {
    throw new Error("কমেন্ট সর্বোচ্চ ২০০০ অক্ষরের হতে পারবে।");
  }

  const postSnapshot = await get(
    ref(database, `posts/${postId}`)
  );

  if (!postSnapshot.exists()) {
    throw new Error("পোস্ট পাওয়া যায়নি।");
  }

  const commentsReference = push(
    ref(database, `comments/${postId}`)
  );

  const commentData = {
    id: commentsReference.key,
    uid: user.uid,
    name: user.displayName || "AYNA BOOK User",
    text,
    createdAt: Date.now()
  };

  await set(commentsReference, commentData);

  const count = postSnapshot.val().commentsCount || 0;

  await update(
    ref(database, `posts/${postId}`),
    {
      commentsCount: count + 1
    }
  );

  return commentsReference.key;
}

// GET COMMENTS

export async function getComments(postId) {
  const snapshot = await get(
    ref(database, `comments/${postId}`)
  );

  if (!snapshot.exists()) return [];

  return Object.values(snapshot.val()).sort(
    (a, b) => a.createdAt - b.createdAt
  );
}

// DELETE COMMENT

export async function deleteComment(postId, commentId) {
  const user = getUser();

  const commentRef = ref(
    database,
    `comments/${postId}/${commentId}`
  );

  const snapshot = await get(commentRef);

  if (!snapshot.exists()) return false;

  if (snapshot.val().uid !== user.uid) {
    throw new Error("শুধু নিজের কমেন্ট মুছতে পারবেন।");
  }

  await remove(commentRef);

  const postRef = ref(database, `posts/${postId}`);
  const postSnapshot = await get(postRef);

  if (postSnapshot.exists()) {
    const count = postSnapshot.val().commentsCount || 0;

    await update(postRef, {
      commentsCount: Math.max(0, count - 1)
    });
  }

  return true;
}

// DELETE POST

export async function deletePost(postId) {
  const user = getUser();

  const postRef = ref(database, `posts/${postId}`);

  const snapshot = await get(postRef);

  if (!snapshot.exists()) return false;

  if (snapshot.val().uid !== user.uid) {
    throw new Error("শুধু নিজের পোস্ট মুছতে পারবেন।");
  }

  await remove(postRef);

  await remove(
    ref(database, `comments/${postId}`)
  );

  return true;
}

// DISPLAY POSTS

export function displayPosts(
  containerId = "postsContainer"
) {
  const container = document.getElementById(containerId);

  if (!container) {
    throw new Error("Post container পাওয়া যায়নি।");
  }

  return listenPosts((posts) => {
    container.replaceChildren();

    posts.forEach((post) => {
      const article = document.createElement("article");

      article.className = "ayna-post";

      const author = document.createElement("h3");
      author.textContent = post.name || "AYNA BOOK User";

      const content = document.createElement("p");
      content.textContent = post.text || "";

      article.append(author, content);

      if (post.mediaURL) {
        let media;

        if (post.mediaType === "video") {
          media = document.createElement("video");
          media.controls = true;
        } else {
          media = document.createElement("img");
          media.alt = "Post image";
        }

        media.src = post.mediaURL;
        media.className = "post-media";

        article.appendChild(media);
      }

      const likeButton = document.createElement("button");

      likeButton.textContent =
        `❤️ Like (${post.likesCount || 0})`;

      likeButton.addEventListener("click", async () => {
        try {
          await likePost(post.id);
        } catch (error) {
          alert(error.message);
        }
      });

      const commentButton = document.createElement("button");

      commentButton.textContent =
        `💬 Comments (${post.commentsCount || 0})`;

      commentButton.addEventListener("click", async () => {
        const comment = prompt("আপনার কমেন্ট লিখুন:");

        if (comment) {
          try {
            await addComment(post.id, comment);
          } catch (error) {
            alert(error.message);
          }
        }
      });

      article.append(likeButton, commentButton);

      if (auth.currentUser?.uid === post.uid) {
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete Post";

        deleteButton.addEventListener("click", async () => {
          if (confirm("আপনি কি পোস্টটি মুছতে চান?")) {
            try {
              await deletePost(post.id);
            } catch (error) {
              alert(error.message);
            }
          }
        });

        article.appendChild(deleteButton);
      }

      container.appendChild(article);
    });
  });
}

// GLOBAL ACCESS

window.AYNA_POSTS = {
  createPost,
  getPosts,
  listenPosts,
  likePost,
  unlikePost,
  addComment,
  getComments,
  deleteComment,
  deletePost,
  displayPosts
};

console.log("AYNA BOOK Posts System Ready");
