
import { auth } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  createPost,
  subscribePosts,
  editPost,
  removePost,
  toggleLike,
  hasLiked,
  getPost
} from "./post-service.js";

import {
  addComment,
  getComments
} from "./post-comments.js";

// =================================
// AYNA BOOK POST SYSTEM
// =================================

const $ = id => document.getElementById(id);

let currentUser = null;
let unsubscribePosts = null;

function showMessage(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

function friendlyError(error) {
  console.error("AYNA BOOK:", error);

  if (error.code === "permission-denied") {
    return "অনুমতি পাওয়া যায়নি। Firebase Firestore Rules পরীক্ষা করুন।";
  }

  if (error.code === "auth/invalid-credential") {
    return "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।";
  }

  if (error.code === "auth/email-already-in-use") {
    return "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট তৈরি হয়েছে।";
  }

  if (error.code === "auth/weak-password") {
    return "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।";
  }

  if (error.code === "auth/network-request-failed") {
    return "ইন্টারনেট সংযোগ পরীক্ষা করুন।";
  }

  return error.message || "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

// =================================
// REGISTRATION
// =================================

$("registerBtn")?.addEventListener("click", async () => {
  const email = $("email")?.value.trim();
  const password = $("password")?.value;

  if (!email || !password) {
    showMessage("authMessage", "ইমেইল ও পাসওয়ার্ড লিখুন।");
    return;
  }

  try {
    showMessage("authMessage", "অ্যাকাউন্ট তৈরি হচ্ছে...");

    await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    showMessage("authMessage", "অ্যাকাউন্ট তৈরি হয়েছে!");

  } catch (error) {
    showMessage("authMessage", friendlyError(error));
  }
});

// =================================
// LOGIN
// =================================

$("loginBtn")?.addEventListener("click", async () => {
  const email = $("email")?.value.trim();
  const password = $("password")?.value;

  if (!email || !password) {
    showMessage("authMessage", "ইমেইল ও পাসওয়ার্ড লিখুন।");
    return;
  }

  try {
    showMessage("authMessage", "লগইন হচ্ছে...");

    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    showMessage("authMessage", "লগইন সফল হয়েছে!");

  } catch (error) {
    showMessage("authMessage", friendlyError(error));
  }
});

// =================================
// LOGOUT
// =================================

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    showMessage("authMessage", "আপনি লগআউট করেছেন।");
  } catch (error) {
    showMessage("authMessage", friendlyError(error));
  }
});

// =================================
// CHARACTER COUNTER
// =================================

$("postText")?.addEventListener("input", () => {
  const length = $("postText").value.length;

  showMessage(
    "charCount",
    `${length} / 10000`
  );
});

// =================================
// CREATE / PUBLISH POST
// =================================

$("publishBtn")?.addEventListener("click", async () => {
  const text = $("postText")?.value.trim();
  const visibility = $("visibility")?.value || "public";

  if (!currentUser) {
    showMessage("postMessage", "প্রথমে লগইন করুন।");
    return;
  }

  if (!text) {
    showMessage("postMessage", "পোস্টের লেখা লিখুন।");
    return;
  }

  const button = $("publishBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "প্রকাশ হচ্ছে...";
  }

  try {
    await createPost(text, visibility);

    $("postText").value = "";

    showMessage("charCount", "0 / 10000");
    showMessage("postMessage", "আপনার পোস্ট প্রকাশ হয়েছে!");

  } catch (error) {
    showMessage("postMessage", friendlyError(error));

  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "প্রকাশ করুন";
    }
  }
});

// =================================
// DATE FORMAT
// =================================

function formatDate(timestamp) {
  if (!timestamp) return "এইমাত্র";

  const date = timestamp.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  return date.toLocaleString("bn-BD");
}

// =================================
// RENDER POSTS
// =================================

function renderPosts(posts) {
  const feed = $("postFeed");

  if (!feed) return;

  feed.replaceChildren();

  if (!posts.length) {
    feed.textContent = "এখনো কোনো পোস্ট নেই।";
    return;
  }

  posts.forEach(post => {
    const card = document.createElement("article");
    card.className = "post-card";
    card.dataset.id = post.id;

    const author = document.createElement("strong");
    author.textContent = post.authorEmail || "AYNA BOOK সদস্য";

    const date = document.createElement("small");
    date.textContent = formatDate(post.createdAt);

    const privacy = document.createElement("small");
    privacy.textContent =
      post.visibility === "private" ? " 🔒 ব্যক্তিগত" : " 🌍 সবার জন্য";

    const content = document.createElement("p");
    content.className = "post-content";
    content.textContent = post.text || "";

    const actions = document.createElement("div");
    actions.className = "post-actions";

    const likeButton = document.createElement("button");
    likeButton.type = "button";
    likeButton.dataset.action = "like";
    likeButton.textContent = "❤️ লাইক";

    const commentButton = document.createElement("button");
    commentButton.type = "button";
    commentButton.dataset.action = "comments";
    commentButton.textContent = "💬 মন্তব্য";

    actions.append(likeButton, commentButton);

    if (currentUser?.uid === post.authorId) {
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.dataset.action = "edit";
      editButton.textContent = "✏️ সম্পাদনা";

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.dataset.action = "delete";
      deleteButton.textContent = "🗑️ মুছুন";

      actions.append(editButton, deleteButton);
    }

    const commentArea = document.createElement("div");
    commentArea.className = "comment-area";
    commentArea.hidden = true;

    const commentList = document.createElement("div");
    commentList.className = "comment-list";

    const commentInput = document.createElement("textarea");
    commentInput.placeholder = "আপনার মন্তব্য লিখুন...";

    const sendComment = document.createElement("button");
    sendComment.type = "button";
    sendComment.dataset.action = "send-comment";
    sendComment.textContent = "মন্তব্য পাঠান";

    commentArea.append(
      commentList,
      commentInput,
      sendComment
    );

    card.append(
      author,
      date,
      privacy,
      content,
      actions,
      commentArea
    );

    feed.appendChild(card);

    loadLikeState(post.id, likeButton);
  });
}

// =================================
// LIKE STATE
// =================================

async function loadLikeState(postId, button) {
  try {
    const liked = await hasLiked(postId);

    button.textContent = liked
      ? "❤️ লাইক দেওয়া হয়েছে"
      : "🤍 লাইক";

  } catch (error) {
    console.error("Like state:", error);
  }
}

// =================================
// POST ACTIONS
// =================================

$("postFeed")?.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");

  if (!button) return;

  const card = button.closest(".post-card");

  if (!card) return;

  const postId = card.dataset.id;
  const action = button.dataset.action;

  try {
    button.disabled = true;

    // LIKE
    if (action === "like") {
      const liked = await toggleLike(postId);

      button.textContent = liked
        ? "❤️ লাইক দেওয়া হয়েছে"
        : "🤍 লাইক";
    }

    // EDIT
    else if (action === "edit") {
      const post = await getPost(postId);

      if (!post) {
        throw new Error("পোস্ট পাওয়া যায়নি।");
      }

      const newText = prompt("পোস্ট সম্পাদনা করুন:", post.text);

      if (newText === null) return;

      await editPost(
        postId,
        newText,
        post.visibility
      );

      alert("পোস্ট সম্পাদনা হয়েছে।");
    }

    // DELETE
    else if (action === "delete") {
      const confirmed = confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?");

      if (!confirmed) return;

      await removePost(postId);

      alert("পোস্ট মুছে ফেলা হয়েছে।");
    }

    // COMMENTS
    else if (action === "comments") {
      const area = card.querySelector(".comment-area");

      area.hidden = !area.hidden;

      if (!area.hidden) {
        await loadComments(postId, area);
      }
    }

    // SEND COMMENT
    else if (action === "send-comment") {
      const area = card.querySelector(".comment-area");
      const input = area.querySelector("textarea");

      const text = input.value.trim();

      if (!text) {
        alert("মন্তব্য লিখুন।");
        return;
      }

      await addComment(postId, text);

      input.value = "";

      await loadComments(postId, area);

      alert("মন্তব্য পাঠানো হয়েছে।");
    }

  } catch (error) {
    alert(friendlyError(error));

  } finally {
    button.disabled = false;
  }
});

// =================================
// LOAD COMMENTS
// =================================

async function loadComments(postId, area) {
  const list = area.querySelector(".comment-list");

  list.replaceChildren();

  try {
    const comments = await getComments(postId);

    if (!comments.length) {
      list.textContent = "এখনো কোনো মন্তব্য নেই।";
      return;
    }

    comments.forEach(comment => {
      const item = document.createElement("p");

      const author = document.createElement("strong");
      author.textContent =
        comment.authorEmail || "সদস্য";

      const message = document.createElement("span");
      message.textContent = `: ${comment.text}`;

      item.append(author, message);
      list.appendChild(item);
    });

  } catch (error) {
    list.textContent = friendlyError(error);
  }
}

// =================================
// AUTH STATE
// =================================

onAuthStateChanged(auth, user => {
  currentUser = user;

  if ($("authPanel")) {
    $("authPanel").classList.toggle("hidden", !!user);
  }

  if ($("userPanel")) {
    $("userPanel").classList.toggle("hidden", !user);
  }

  if ($("editor")) {
    $("editor").classList.toggle("hidden", !user);
  }

  if ($("userEmail")) {
    $("userEmail").textContent = user?.email || "";
  }

  if (unsubscribePosts) {
    unsubscribePosts();
    unsubscribePosts = null;
  }

  if (!user) {
    if ($("postFeed")) {
      $("postFeed").textContent = "পোস্ট দেখতে লগইন করুন।";
    }
    return;
  }

  unsubscribePosts = subscribePosts(
    user.uid,
    renderPosts,
    error => {
      console.error("Post feed error:", error);
      showMessage("postMessage", friendlyError(error));

      if ($("postFeed")) {
        $("postFeed").textContent =
          "পোস্ট লোড করা যায়নি: " + friendlyError(error);
      }
    }
  );
});
