
import { auth } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  createPost, subscribePosts, editPost,
  removePost, toggleLike
} from "./post-service.js";

import {
  addComment, getComments
} from "./post-comments.js";

const $ = id => document.getElementById(id);

const authPanel = $("authPanel");
const userPanel = $("userPanel");
const editor = $("editor");
const feed = $("postFeed");

let currentUser = null;
let unsubscribe = null;
let allPosts = [];

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showMessage(id, message) {
  $(id).textContent = message;
}

function friendlyError(error) {
  const messages = {
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আছে।",
    "auth/weak-password": "কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।",
    "auth/invalid-email": "সঠিক ইমেইল লিখুন।",
    "permission-denied": "অনুমতি নেই। Firestore Rules পরীক্ষা করুন।"
  };

  return messages[error.code] || error.message || "সমস্যা হয়েছে।";
}

// Registration
$("registerBtn").addEventListener("click", async () => {
  try {
    await createUserWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );

    showMessage("authMessage", "অ্যাকাউন্ট তৈরি হয়েছে।");
  } catch (error) {
    showMessage("authMessage", friendlyError(error));
  }
});

// Login
$("loginBtn").addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );

    showMessage("authMessage", "লগইন সফল হয়েছে।");
  } catch (error) {
    showMessage("authMessage", friendlyError(error));
  }
});

// Logout
$("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    showMessage("authMessage", friendlyError(error));
  }
});

// Character count
$("postText").addEventListener("input", () => {
  $("charCount").textContent =
    `${$("postText").value.length} / 10000`;
});

// Publish
$("publishBtn").addEventListener("click", async () => {
  const text = $("postText").value;
  const visibility = $("visibility").value;

  if (!text.trim()) {
    showMessage("postMessage", "আগে পোস্ট লিখুন।");
    return;
  }

  const button = $("publishBtn");
  button.disabled = true;

  try {
    await createPost(text, visibility);
    $("postText").value = "";
    $("charCount").textContent = "0 / 10000";
    showMessage("postMessage", "আপনার পোস্ট প্রকাশ হয়েছে!");
  } catch (error) {
    showMessage("postMessage", friendlyError(error));
  } finally {
    button.disabled = false;
  }
});

// Post feed
function renderPosts(posts) {
  allPosts = posts;

  if (!posts.length) {
    feed.textContent = "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!";
    return;
  }

  feed.innerHTML = posts.map(post => {
    const date = post.createdAt?.toDate
      ? post.createdAt.toDate().toLocaleString("bn-BD")
      : "এইমাত্র";

    const own = post.authorId === currentUser?.uid;

    return `
      <article class="post-card" data-id="${escapeHTML(post.id)}">

        <div class="post-author">
          ${escapeHTML(post.authorEmail || "AYNA BOOK সদস্য")}
        </div>

        <div class="post-date">
          ${escapeHTML(date)}
          · ${post.visibility === "private" ? "শুধু আমি" : "সবার জন্য"}
        </div>

        <div class="post-content">${escapeHTML(post.text)}</div>

        <div class="post-actions">
          <button data-action="like">❤️ লাইক</button>
          <button data-action="comments">💬 মন্তব্য</button>
          <button data-action="share">↗ শেয়ার</button>
          ${own ? `
            <button data-action="edit">✏️ সম্পাদনা</button>
            <button data-action="delete">🗑 মুছুন</button>
          ` : ""}
        </div>

        <div class="comment-area" id="comments-${escapeHTML(post.id)}"></div>
      </article>
    `;
  }).join("");
}

// Post actions
feed.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest(".post-card");
  const postId = card?.dataset.id;
  const action = button.dataset.action;

  const post = allPosts.find(p => p.id === postId);
  if (!post) return;

  button.disabled = true;

  try {
    if (action === "like") {
      const liked = await toggleLike(postId);
      button.textContent = liked ? "❤️ লাইক দিয়েছেন" : "🤍 লাইক";
    }

    if (action === "comments") {
      const area = $(`comments-${postId}`);

      if (area.innerHTML.trim()) {
        area.innerHTML = "";
        return;
      }

      area.innerHTML = `
        <h4>মন্তব্য</h4>
        <div class="comment-list">লোড হচ্ছে...</div>
        <div class="comment-input">
          <input class="new-comment" placeholder="মন্তব্য লিখুন...">
          <button data-action="send-comment">পাঠান</button>
        </div>
      `;

      const comments = await getComments(postId);

      area.querySelector(".comment-list").innerHTML =
        comments.map(c => `
          <div class="comment-item">
            <strong>${escapeHTML(c.authorEmail || "সদস্য")}</strong>
            <p>${escapeHTML(c.text)}</p>
          </div>
        `).join("") || "এখনো কোনো মন্তব্য নেই।";
    }

    if (action === "send-comment") {
      const area = $(`comments-${postId}`);
      const input = area.querySelector(".new-comment");

      await addComment(postId, input.value);

      input.value = "";

      const comments = await getComments(postId);

      area.querySelector(".comment-list").innerHTML =
        comments.map(c => `
          <div class="comment-item">
            <strong>${escapeHTML(c.authorEmail || "সদস্য")}</strong>
            <p>${escapeHTML(c.text)}</p>
          </div>
        `).join("");
    }

    if (action === "share") {
      const shareData = {
        title: "AYNA BOOK",
        text: post.text,
        url: window.location.origin +
          window.location.pathname + "#post-" + postId
      };

      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(
          shareData.text + "\n" + shareData.url
        );
        alert("পোস্টের লিংক কপি হয়েছে।");
      } else {
        alert("এই ব্রাউজারে শেয়ার সুবিধা পাওয়া যাচ্ছে না।");
      }
    }

    if (action === "edit") {
      const newText = prompt("পোস্ট সম্পাদনা করুন:", post.text);
      if (newText === null) return;

      const newVisibility = prompt(
        "public অথবা private লিখুন:",
        post.visibility
      );

      if (!newText.trim()) {
        alert("পোস্ট খালি রাখা যাবে না।");
        return;
      }

      if (!["public", "private"].includes(newVisibility)) {
        alert("সঠিক গোপনীয়তা নির্বাচন করুন।");
        return;
      }

      await editPost(postId, newText, newVisibility);
    }

    if (action === "delete") {
      if (confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) {
        await removePost(postId);
        alert("পোস্ট মুছে ফেলা হয়েছে।");
      }
    }

  } catch (error) {
    alert(friendlyError(error));
  } finally {
    button.disabled = false;
  }
});

// Authentication state
onAuthStateChanged(auth, user => {
  currentUser = user;

  authPanel.classList.toggle("hidden", !!user);
  userPanel.classList.toggle("hidden", !user);
  editor.classList.toggle("hidden", !user);

  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }

  if (!user) {
    $("userEmail").textContent = "";
    feed.textContent = "পোস্ট দেখতে লগইন করুন।";
    allPosts = [];
    return;
  }

  $("userEmail").textContent = user.email || "AYNA BOOK সদস্য";

  unsubscribe = subscribePosts(
    user.uid,
    renderPosts,
    error => {
      feed.textContent = "পোস্ট লোড করা যায়নি: " + friendlyError(error);
    }
  );
});
