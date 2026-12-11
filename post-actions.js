
import {
  doc,
  collection,
  addDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  ref,
  deleteObject
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  auth,
  firestore,
  storage,
  authPersistenceReady
} from "./firebase-init.js";

const feed = document.getElementById("feed");

let currentUser = null;
const activeListeners = new Map();

function showStatus(message) {
  const status = document.getElementById("postActionStatus");
  if (status) status.textContent = message;
}

function getPostRef(postId) {
  return doc(firestore, "posts", postId);
}

// Like ও Comment-এর UI তৈরি
function createPostActions(postId) {
  const section = document.createElement("section");
  section.className = "post-actions";
  section.dataset.postId = postId;

  const likeButton = document.createElement("button");
  likeButton.type = "button";
  likeButton.dataset.action = "like";
  likeButton.textContent = "♡ Like";

  const likeCount = document.createElement("span");
  likeCount.dataset.role = "like-count";
  likeCount.textContent = "0 Likes";

  const shareButton = document.createElement("button");
  shareButton.type = "button";
  shareButton.dataset.action = "share";
  shareButton.textContent = "↗ Share";

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";
  deleteButton.textContent = "Delete";

  const commentForm = document.createElement("form");
  commentForm.dataset.action = "comment-form";

  const commentInput = document.createElement("input");
  commentInput.type = "text";
  commentInput.placeholder = "মন্তব্য লিখুন...";
  commentInput.maxLength = 1000;
  commentInput.required = true;
  commentInput.dataset.role = "comment-input";

  const commentButton = document.createElement("button");
  commentButton.type = "submit";
  commentButton.textContent = "মন্তব্য করুন";

  const commentList = document.createElement("div");
  commentList.dataset.role = "comments";

  commentForm.append(commentInput, commentButton);

  section.append(
    likeButton,
    likeCount,
    shareButton,
    deleteButton,
    commentForm,
    commentList
  );

  return section;
}

// পোস্টের Like অবস্থা ও সংখ্যা দেখানো
function watchLikes(postId, section) {
  const likesRef = collection(
    firestore,
    "posts",
    postId,
    "likes"
  );

  const unsubscribe = onSnapshot(
    likesRef,
    (snapshot) => {
      const count = snapshot.size;
      const liked = snapshot.docs.some(
        (item) => item.id === currentUser?.uid
      );

      const button = section.querySelector('[data-action="like"]');
      const countElement = section.querySelector(
        '[data-role="like-count"]'
      );

      if (button) {
        button.textContent = liked ? "♥ Liked" : "♡ Like";
      }

      if (countElement) {
        countElement.textContent = `${count} Likes`;
      }
    },
    (error) => {
      console.error("Like listener error:", error);
    }
  );

  return unsubscribe;
}

// পোস্টের মন্তব্য দেখানো
function watchComments(postId, section) {
  const commentsRef = collection(
    firestore,
    "posts",
    postId,
    "comments"
  );

  const commentsQuery = query(
    commentsRef,
    orderBy("createdAt", "desc"),
    limit(20)
  );

  const unsubscribe = onSnapshot(
    commentsQuery,
    (snapshot) => {
      const list = section.querySelector('[data-role="comments"]');
      if (!list) return;

      list.replaceChildren();

      snapshot.forEach((commentDoc) => {
        const data = commentDoc.data();

        const item = document.createElement("p");
        const author = document.createElement("strong");
        const content = document.createElement("span");

        author.textContent = `${data.displayName || "User"}: `;
        content.textContent = data.text || "";

        item.append(author, content);

        if (data.userId === currentUser?.uid) {
          const deleteCommentButton = document.createElement("button");
          deleteCommentButton.type = "button";
          deleteCommentButton.textContent = "মুছুন";
          deleteCommentButton.dataset.action = "delete-comment";
          deleteCommentButton.dataset.commentId = commentDoc.id;

          item.appendChild(deleteCommentButton);
        }

        list.appendChild(item);
      });
    },
    (error) => {
      console.error("Comment listener error:", error);
    }
  );

  return unsubscribe;
}

// Like দেওয়া বা তুলে নেওয়া
async function toggleLike(postId) {
  const postRef = getPostRef(postId);
  const postSnapshot = await getDoc(postRef);

  if (!postSnapshot.exists()) {
    throw new Error("পোস্টটি আর পাওয়া যাচ্ছে না।");
  }

  const likeRef = doc(
    firestore,
    "posts",
    postId,
    "likes",
    currentUser.uid
  );

  const likeSnapshot = await getDoc(likeRef);

  if (likeSnapshot.exists()) {
    await deleteDoc(likeRef);
  } else {
    await addDoc(
      collection(firestore, "posts", postId, "likes"),
      {
        userId: currentUser.uid,
        createdAt: serverTimestamp()
      }
    );
  }
}

// মন্তব্য প্রকাশ
async function addComment(postId, text) {
  const postSnapshot = await getDoc(getPostRef(postId));

  if (!postSnapshot.exists()) {
    throw new Error("পোস্টটি পাওয়া যাচ্ছে না।");
  }

  await addDoc(
    collection(firestore, "posts", postId, "comments"),
    {
      userId: currentUser.uid,
      displayName: currentUser.displayName || "AYNA BOOK User",
      text,
      createdAt: serverTimestamp()
    }
  );
}

// পোস্ট শেয়ার
async function sharePost(postId) {
  const shareURL = new URL(window.location.href);
  shareURL.search = "";
  shareURL.hash = "";
  shareURL.searchParams.set("post", postId);

  const shareData = {
    title: "AYNA BOOK",
    text: "এই পোস্টটি দেখুন",
    url: shareURL.toString()
  };

  if (navigator.share) {
    await navigator.share(shareData);
  } else if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(shareData.url);
    showStatus("পোস্টের লিংক কপি হয়েছে।");
  } else {
    window.prompt("পোস্টের লিংক কপি করুন:", shareData.url);
  }
}

// নিজের পোস্ট ও তার মিডিয়া মুছে ফেলা
async function deletePost(postId) {
  const postRef = getPostRef(postId);
  const snapshot = await getDoc(postRef);

  if (!snapshot.exists()) {
    throw new Error("পোস্টটি পাওয়া যাচ্ছে না।");
  }

  const post = snapshot.data();

  if (post.userId !== currentUser.uid) {
    throw new Error("শুধু নিজের পোস্ট মুছতে পারবেন।");
  }

  const confirmed = window.confirm(
    "আপনি কি নিশ্চিতভাবে এই পোস্টটি মুছতে চান?"
  );

  if (!confirmed) return;

  // পোস্টের মিডিয়া ফাইল মুছতে চেষ্টা
  if (Array.isArray(post.media)) {
    for (const media of post.media) {
      if (!media.path) continue;

      try {
        await deleteObject(ref(storage, media.path));
      } catch (error) {
        console.warn("Media cleanup failed:", error);
      }
    }
  }

  await deleteDoc(postRef);
  showStatus("পোস্ট মুছে ফেলা হয়েছে।");
}

// নিজের মন্তব্য মুছে ফেলা
async function deleteComment(postId, commentId) {
  const commentRef = doc(
    firestore,
    "posts",
    postId,
    "comments",
    commentId
  );

  const snapshot = await getDoc(commentRef);

  if (!snapshot.exists()) return;

  if (snapshot.data().userId !== currentUser.uid) {
    throw new Error("শুধু নিজের মন্তব্য মুছতে পারবেন।");
  }

  await deleteDoc(commentRef);
}

// পোস্টে action UI যোগ করা
function attachActions() {
  if (!feed) return;

  // আগের listener বন্ধ
  for (const unsubscribe of activeListeners.values()) {
    unsubscribe();
  }
  activeListeners.clear();

  const posts = feed.querySelectorAll(".post-card");

  posts.forEach((postCard) => {
    const postId = postCard.dataset.postId;

    if (!postId) return;

    if (postCard.querySelector(".post-actions")) return;

    const section = createPostActions(postId);
    postCard.appendChild(section);

    const stopLikes = watchLikes(postId, section);
    const stopComments = watchComments(postId, section);

    activeListeners.set(postId, () => {
      stopLikes();
      stopComments();
    });
  });
}

// Button ও comment form-এর event
feed?.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const section = button.closest(".post-actions");
  const postId = section?.dataset.postId;

  if (!postId || !currentUser) return;

  const action = button.dataset.action;

  try {
    button.disabled = true;

    if (action === "like") {
      await toggleLike(postId);
    }

    if (action === "share") {
      await sharePost(postId);
    }

    if (action === "delete") {
      await deletePost(postId);
    }

    if (action === "delete-comment") {
      const commentId = button.dataset.commentId;
      await deleteComment(postId, commentId);
    }

  } catch (error) {
    console.error("Post action error:", error);
    showStatus(error.message || "কাজটি সম্পন্ন করা যায়নি।");

  } finally {
    button.disabled = false;
  }
});

feed?.addEventListener("submit", async (event) => {
  const form = event.target.closest(
    'form[data-action="comment-form"]'
  );

  if (!form) return;

  event.preventDefault();

  if (!currentUser) {
    showStatus("মন্তব্য করতে লগইন করুন।");
    return;
  }

  const section = form.closest(".post-actions");
  const postId = section?.dataset.postId;
  const input = form.querySelector('[data-role="comment-input"]');
  const button = form.querySelector('button[type="submit"]');

  const text = input?.value.trim();

  if (!postId || !text) return;

  try {
    button.disabled = true;

    await addComment(postId, text);

    input.value = "";
    showStatus("মন্তব্য প্রকাশ হয়েছে।");

  } catch (error) {
    console.error("Comment error:", error);
    showStatus(error.message || "মন্তব্য করা যায়নি।");

  } finally {
    button.disabled = false;
  }
});

// Authentication
async function initializePostActions() {
  await authPersistenceReady;

  onAuthStateChanged(auth, (user) => {
    currentUser = user;

    if (!user) {
      for (const unsubscribe of activeListeners.values()) {
        unsubscribe();
      }
      activeListeners.clear();
      return;
    }

    attachActions();

    // post-upload.js নতুন পোস্ট যোগ করলে action UI যুক্ত করা
    if (feed) {
      const observer = new MutationObserver(() => {
        attachActions();
      });

      observer.observe(feed, {
        childList: true,
        subtree: true
      });
    }
  });
}

initializePostActions().catch((error) => {
  console.error("Post actions initialization error:", error);
  showStatus("পোস্টের সুবিধাগুলো চালু করা যায়নি।");
});
