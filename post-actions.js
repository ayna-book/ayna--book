
import { auth, firestore } from "./firebase-init.js";

import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const feed = document.getElementById("feed");

if (!feed) {
  console.error("AYNA BOOK: #feed element পাওয়া যায়নি।");
}

let currentUser = null;
const activePosts = new Map();


// =====================================
// BASIC STYLES
// =====================================

const style = document.createElement("style");

style.textContent = `
.post-action-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #9b7415;
}

.post-action-button {
  min-height: 42px;
  padding: 8px 14px;
  border: 1px solid #b58b24;
  border-radius: 9px;
  background: linear-gradient(145deg, #ffe98a, #c99519, #8b6410);
  color: white;
  font-weight: 700;
  cursor: pointer;
}

.post-action-button:disabled {
  opacity: .55;
  cursor: not-allowed;
}

.post-action-button.active {
  background: linear-gradient(145deg, #fff1a6, #e0a900);
  color: #171717;
}

.post-comment-area {
  margin-top: 12px;
  display: none;
}

.post-comment-area.open {
  display: block;
}

.post-comment-input {
  width: 100%;
  min-height: 42px;
  padding: 10px;
  border-radius: 8px;
  border: 1px solid #b58b24;
  background: #101827;
  color: white;
  box-sizing: border-box;
}

.post-comment-item {
  margin-top: 8px;
  padding: 10px;
  border-radius: 8px;
  background: #101827;
  color: white;
  overflow-wrap: anywhere;
}

.post-comment-meta {
  font-size: 12px;
  color: #ffd700;
  margin-bottom: 5px;
}

.post-comment-delete {
  margin-left: 8px;
  color: #ffd700;
  background: transparent;
  border: 0;
  cursor: pointer;
}
`;

document.head.appendChild(style);


// =====================================
// HELPERS
// =====================================

function showMessage(message) {
  alert(message);
}

function getPostId(card) {
  return card?.dataset?.postId || null;
}

function getPostElements(card) {
  let actionBar = card.querySelector(".post-action-bar");

  if (!actionBar) {
    actionBar = document.createElement("div");
    actionBar.className = "post-action-bar";

    const likeButton = document.createElement("button");
    likeButton.className = "post-action-button like-button";
    likeButton.type = "button";
    likeButton.textContent = "♡ Like";

    const commentButton = document.createElement("button");
    commentButton.className = "post-action-button comment-button";
    commentButton.type = "button";
    commentButton.textContent = "💬 Comment";

    const shareButton = document.createElement("button");
    shareButton.className = "post-action-button share-button";
    shareButton.type = "button";
    shareButton.textContent = "↗ Share";

    actionBar.append(likeButton, commentButton, shareButton);

    const commentArea = document.createElement("div");
    commentArea.className = "post-comment-area";

    const commentForm = document.createElement("form");
    commentForm.className = "post-comment-form";

    const commentInput = document.createElement("input");
    commentInput.className = "post-comment-input";
    commentInput.type = "text";
    commentInput.maxLength = 1000;
    commentInput.placeholder = "আপনার মন্তব্য লিখুন...";

    const submitButton = document.createElement("button");
    submitButton.className = "post-action-button";
    submitButton.type = "submit";
    submitButton.textContent = "মন্তব্য পাঠান";

    const commentList = document.createElement("div");
    commentList.className = "post-comment-list";

    commentForm.append(commentInput, submitButton);
    commentArea.append(commentForm, commentList);

    card.append(actionBar, commentArea);
  }

  return {
    actionBar,
    likeButton: card.querySelector(".like-button"),
    commentButton: card.querySelector(".comment-button"),
    shareButton: card.querySelector(".share-button"),
    commentArea: card.querySelector(".post-comment-area"),
    commentForm: card.querySelector(".post-comment-form"),
    commentInput: card.querySelector(".post-comment-input"),
    commentList: card.querySelector(".post-comment-list")
  };
}


// =====================================
// REALTIME LIKES
// =====================================

function listenToLikes(postId, card, elements) {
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

      const liked = currentUser
        ? snapshot.docs.some(
            (item) => item.id === currentUser.uid
          )
        : false;

      elements.likeButton.textContent =
        `${liked ? "♥" : "♡"} Like (${count})`;

      elements.likeButton.classList.toggle(
        "active",
        liked
      );

      elements.likeButton.disabled = !currentUser;
    },
    (error) => {
      console.error("Like load error:", error);
    }
  );

  return unsubscribe;
}


// =====================================
// LIKE / UNLIKE
// =====================================

async function toggleLike(postId) {
  if (!currentUser) {
    showMessage("Like করতে প্রথমে লগইন করুন।");
    return;
  }

  const likeRef = doc(
    firestore,
    "posts",
    postId,
    "likes",
    currentUser.uid
  );

  try {
    const card = feed.querySelector(
      `[data-post-id="${CSS.escape(postId)}"]`
    );

    const button = card?.querySelector(".like-button");

    if (button) button.disabled = true;

    // The user's UID is the document ID.
    // This prevents duplicate likes.
    const existing = activePosts.get(postId)?.likedByMe;

    if (existing) {
      await deleteDoc(likeRef);
    } else {
      await setDoc(likeRef, {
        userId: currentUser.uid,
        createdAt: serverTimestamp()
      });
    }
  } catch (error) {
    console.error("Like error:", error);
    showMessage("Like করা যায়নি। আবার চেষ্টা করুন।");
  } finally {
    const card = feed.querySelector(
      `[data-post-id="${CSS.escape(postId)}"]`
    );

    const button = card?.querySelector(".like-button");

    if (button) button.disabled = !currentUser;
  }
}


// =====================================
// REALTIME COMMENTS
// =====================================

function listenToComments(postId, elements) {
  const commentsRef = collection(
    firestore,
    "posts",
    postId,
    "comments"
  );

  const commentsQuery = query(
    commentsRef,
    orderBy("createdAt", "asc")
  );

  const unsubscribe = onSnapshot(
    commentsQuery,
    (snapshot) => {
      elements.commentList.replaceChildren();

      snapshot.forEach((commentDoc) => {
        const data = commentDoc.data();

        const item = document.createElement("div");
        item.className = "post-comment-item";

        const meta = document.createElement("div");
        meta.className = "post-comment-meta";

        meta.textContent =
          data.displayName || "AYNA BOOK User";

        const content = document.createElement("div");
        content.textContent = data.text || "";

        item.append(meta, content);

        if (
          currentUser &&
          data.userId === currentUser.uid
        ) {
          const deleteButton =
            document.createElement("button");

          deleteButton.type = "button";
          deleteButton.className = "post-comment-delete";
          deleteButton.textContent = "Delete";

          deleteButton.addEventListener("click", async () => {
            const confirmed = confirm(
              "আপনি কি মন্তব্যটি মুছে ফেলতে চান?"
            );

            if (!confirmed) return;

            try {
              await deleteDoc(
                doc(
                  firestore,
                  "posts",
                  postId,
                  "comments",
                  commentDoc.id
                )
              );
            } catch (error) {
              console.error("Comment delete error:", error);
              showMessage("মন্তব্য মুছতে সমস্যা হয়েছে।");
            }
          });

          item.appendChild(deleteButton);
        }

        elements.commentList.appendChild(item);
      });
    },
    (error) => {
      console.error("Comment load error:", error);
    }
  );

  return unsubscribe;
}


// =====================================
// ADD COMMENT
// =====================================

async function addComment(postId, input, submitButton) {
  if (!currentUser) {
    showMessage("মন্তব্য করতে প্রথমে লগইন করুন।");
    return;
  }

  const text = input.value.trim();

  if (!text) {
    showMessage("মন্তব্য লিখুন।");
    return;
  }

  if (text.length > 1000) {
    showMessage("মন্তব্য ১০০০ অক্ষরের মধ্যে রাখুন।");
    return;
  }

  submitButton.disabled = true;

  try {
    await addDoc(
      collection(
        firestore,
        "posts",
        postId,
        "comments"
      ),
      {
        userId: currentUser.uid,
        displayName:
          currentUser.displayName || "AYNA BOOK User",
        text,
        createdAt: serverTimestamp()
      }
    );

    input.value = "";
  } catch (error) {
    console.error("Comment submit error:", error);
    showMessage("মন্তব্য পাঠানো যায়নি। আবার চেষ্টা করুন।");
  } finally {
    submitButton.disabled = false;
  }
}


// =====================================
// SHARE POST
// =====================================

async function sharePost(postId) {
  const url = new URL(window.location.href);
  url.hash = `post-${postId}`;

  const shareData = {
    title: "AYNA BOOK",
    text: "এই পোস্টটি AYNA BOOK-এ দেখুন।",
    url: url.toString()
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareData.url);
      showMessage("পোস্টের লিংক কপি হয়েছে।");
    } else {
      showMessage("এই ব্রাউজারে Share সুবিধা পাওয়া যাচ্ছে না।");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      console.error("Share error:", error);
      showMessage("Share করা যায়নি।");
    }
  }
}


// =====================================
// INITIALIZE A POST
// =====================================

function initializePost(card) {
  const postId = getPostId(card);

  if (!postId || card.dataset.actionsReady === "true") {
    return;
  }

  card.dataset.actionsReady = "true";

  const elements = getPostElements(card);

  const state = {
    unsubscribeLikes: null,
    unsubscribeComments: null,
    likedByMe: false
  };

  activePosts.set(postId, state);

  elements.likeButton.addEventListener("click", async () => {
    await toggleLike(postId);
  });

  elements.commentButton.addEventListener("click", () => {
    const isOpen =
      elements.commentArea.classList.toggle("open");

    if (isOpen && !state.unsubscribeComments) {
      state.unsubscribeComments =
        listenToComments(postId, elements);
    }
  });

  elements.shareButton.addEventListener("click", async () => {
    await sharePost(postId);
  });

  elements.commentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const submitButton =
      elements.commentForm.querySelector(
        'button[type="submit"]'
      );

    await addComment(
      postId,
      elements.commentInput,
      submitButton
    );
  });

  state.unsubscribeLikes =
    listenToLikes(postId, card, elements);
}


// =====================================
// INITIALIZE ALL POSTS
// =====================================

function initializeAllPosts() {
  if (!feed) return;

  feed.querySelectorAll("[data-post-id]").forEach(
    initializePost
  );
}


// =====================================
// AUTHENTICATION
// =====================================

onAuthStateChanged(auth, (user) => {
  currentUser = user;

  if (!feed) return;

  initializeAllPosts();

  feed.querySelectorAll(".like-button").forEach((button) => {
    button.disabled = !user;
  });
});


// =====================================
// WATCH NEW POSTS
// =====================================

if (feed) {
  const observer = new MutationObserver(() => {
    initializeAllPosts();
  });

  observer.observe(feed, {
    childList: true,
    subtree: true
  });
}

console.log("AYNA BOOK Post Actions loaded.");
