
import {
  doc,
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  getDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  auth,
  firestore
} from "./firebase-init.js";

const feed = document.getElementById("feed");
const detailContainer = document.getElementById("postDetails");

const activeDetailListeners = new Map();

function createElement(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;

  if (className) {
    element.className = className;
  }

  return element;
}

function formatDate(timestamp) {
  if (!timestamp?.toDate) return "সময় পাওয়া যায়নি";

  return timestamp.toDate().toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

// পোস্টের Like সংখ্যা
function watchPostLikes(postId, container) {
  const likesRef = collection(
    firestore,
    "posts",
    postId,
    "likes"
  );

  return onSnapshot(likesRef, (snapshot) => {
    const countElement = container.querySelector(
      '[data-detail="likes"]'
    );

    if (countElement) {
      countElement.textContent = `❤️ ${snapshot.size} জন লাইক দিয়েছেন`;
    }
  });
}

// পোস্টের Comment সংখ্যা
function watchPostComments(postId, container) {
  const commentsRef = collection(
    firestore,
    "posts",
    postId,
    "comments"
  );

  const commentsQuery = query(
    commentsRef,
    orderBy("createdAt", "desc"),
    limit(50)
  );

  return onSnapshot(commentsQuery, (snapshot) => {
    const countElement = container.querySelector(
      '[data-detail="comments-count"]'
    );

    const list = container.querySelector(
      '[data-detail="comments-list"]'
    );

    if (countElement) {
      countElement.textContent =
        `💬 ${snapshot.size}টি মন্তব্য`;
    }

    if (!list) return;

    list.replaceChildren();

    if (snapshot.empty) {
      list.appendChild(
        createElement("p", "এখনো কোনো মন্তব্য নেই।")
      );
      return;
    }

    snapshot.forEach((commentDoc) => {
      const data = commentDoc.data();

      const comment = document.createElement("article");
      comment.className = "detail-comment";

      const author = createElement(
        "strong",
        data.displayName || "AYNA BOOK User"
      );

      const text = createElement(
        "p",
        data.text || ""
      );

      const date = createElement(
        "small",
        formatDate(data.createdAt)
      );

      comment.append(author, text, date);
      list.appendChild(comment);
    });
  });
}

// পোস্টের বিস্তারিত তৈরি
async function openPostDetails(postId) {
  if (!detailContainer) return;

  if (!auth.currentUser) {
    detailContainer.textContent = "বিস্তারিত দেখতে লগইন করুন।";
    return;
  }

  // আগের পোস্টের listeners বন্ধ
  const oldListeners = activeDetailListeners.get(postId);

  if (oldListeners) {
    oldListeners.forEach((unsubscribe) => unsubscribe());
    activeDetailListeners.delete(postId);
  }

  detailContainer.replaceChildren();
  detailContainer.textContent = "পোস্ট লোড হচ্ছে...";

  try {
    const postRef = doc(firestore, "posts", postId);
    const postSnapshot = await getDoc(postRef);

    if (!postSnapshot.exists()) {
      detailContainer.textContent = "পোস্টটি পাওয়া যায়নি।";
      return;
    }

    const data = postSnapshot.data();

    detailContainer.replaceChildren();

    const card = document.createElement("article");
    card.className = "post-detail-card";

    const title = createElement(
      "h2",
      data.displayName || "AYNA BOOK User"
    );

    const date = createElement(
      "small",
      formatDate(data.createdAt)
    );

    const content = createElement(
      "p",
      data.text || "কোনো লেখা নেই।"
    );

    const likeCount = createElement(
      "p",
      "❤️ 0 জন লাইক দিয়েছেন"
    );
    likeCount.dataset.detail = "likes";

    const commentCount = createElement(
      "p",
      "💬 0টি মন্তব্য"
    );
    commentCount.dataset.detail = "comments-count";

    const commentsHeading = createElement(
      "h3",
      "মন্তব্যসমূহ"
    );

    const commentsList = document.createElement("div");
    commentsList.dataset.detail = "comments-list";

    card.append(
      title,
      date,
      content,
      likeCount,
      commentCount,
      commentsHeading,
      commentsList
    );

    // মিডিয়া দেখানো
    if (Array.isArray(data.media)) {
      data.media.forEach((media) => {
        if (!media.url) return;

        let element;

        if (media.type === "image") {
          element = document.createElement("img");
          element.alt = "Post image";
        } else if (media.type === "video") {
          element = document.createElement("video");
          element.controls = true;
        } else if (media.type === "audio") {
          element = document.createElement("audio");
          element.controls = true;
        }

        if (element) {
          element.src = media.url;
          element.style.maxWidth = "100%";
          card.insertBefore(element, likeCount);
        }
      });
    }

    detailContainer.appendChild(card);

    const stopLikes = watchPostLikes(postId, card);
    const stopComments = watchPostComments(postId, card);

    activeDetailListeners.set(postId, [
      stopLikes,
      stopComments
    ]);

  } catch (error) {
    console.error("Post detail error:", error);
    detailContainer.textContent =
      "পোস্টের বিস্তারিত লোড করা যায়নি।";
  }
}

// ফিড থেকে নির্দিষ্ট পোস্ট খুলতে
feed?.addEventListener("click", (event) => {
  const card = event.target.closest(".post-card");

  if (!card || event.target.closest(".post-actions")) return;

  const postId = card.dataset.postId;

  if (postId) {
    openPostDetails(postId);
  }
});

// URL-এ ?post=POST_ID থাকলে সরাসরি সেই পোস্ট খোলা
async function initializePostDetails() {
  const params = new URLSearchParams(window.location.search);
  const postId = params.get("post");

  if (postId) {
    await openPostDetails(postId);
  }
}

initializePostDetails();
