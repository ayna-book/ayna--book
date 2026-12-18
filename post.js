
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
  toggleLike
} from "./post-service.js";

import {
  addComment,
  getComments
} from "./post-comments.js";


// =====================================
// AYNA BOOK POST SYSTEM
// =====================================

const $ = id => document.getElementById(id);

let currentUser = null;
let unsubscribe = null;
let allPosts = [];


// =====================================
// CHECK HTML ELEMENTS
// =====================================

function requireElement(id) {
  const element = $(id);

  if (!element) {
    console.error("AYNA BOOK: HTML element missing:", id);
  }

  return element;
}


// =====================================
// SECURITY: HTML ESCAPE
// =====================================

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}


// =====================================
// MESSAGE
// =====================================

function showMessage(id, message) {
  const element = $(id);

  if (element) {
    element.textContent = message;
  }

  console.log("AYNA BOOK:", message);
}


function friendlyError(error) {
  console.error("AYNA BOOK ERROR:", error);

  const code = error?.code || "";

  const messages = {
    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড ভুল।",

    "auth/email-already-in-use":
      "এই ইমেইলে অ্যাকাউন্ট রয়েছে।",

    "auth/weak-password":
      "কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।",

    "auth/invalid-email":
      "সঠিক ইমেইল লিখুন।",

    "permission-denied":
      "Firestore অনুমতি দেয়নি। Rules পরীক্ষা করুন।",

    "firestore/permission-denied":
      "Firestore অনুমতি দেয়নি।",

    "unavailable":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "failed-precondition":
      "Firestore Index অথবা Database configuration পরীক্ষা করুন।"
  };

  return messages[code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে।";
}


// =====================================
// REGISTRATION
// =====================================

requireElement("registerBtn")?.addEventListener(
  "click",
  async () => {

    const email = $("email")?.value.trim();
    const password = $("password")?.value;

    if (!email || !password) {
      showMessage(
        "authMessage",
        "ইমেইল ও পাসওয়ার্ড লিখুন।"
      );
      return;
    }

    try {
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      showMessage(
        "authMessage",
        "অ্যাকাউন্ট তৈরি সফল হয়েছে।"
      );

    } catch (error) {
      showMessage(
        "authMessage",
        friendlyError(error)
      );
    }
  }
);


// =====================================
// LOGIN
// =====================================

requireElement("loginBtn")?.addEventListener(
  "click",
  async () => {

    const email = $("email")?.value.trim();
    const password = $("password")?.value;

    if (!email || !password) {
      showMessage(
        "authMessage",
        "ইমেইল ও পাসওয়ার্ড লিখুন।"
      );
      return;
    }

    try {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      showMessage(
        "authMessage",
        "লগইন সফল হয়েছে।"
      );

    } catch (error) {
      showMessage(
        "authMessage",
        friendlyError(error)
      );
    }
  }
);


// =====================================
// LOGOUT
// =====================================

requireElement("logoutBtn")?.addEventListener(
  "click",
  async () => {

    try {
      await signOut(auth);

    } catch (error) {
      showMessage(
        "authMessage",
        friendlyError(error)
      );
    }
  }
);


// =====================================
// CHARACTER COUNT
// =====================================

requireElement("postText")?.addEventListener(
  "input",
  () => {

    const text = $("postText");
    const count = $("charCount");

    if (text && count) {
      count.textContent =
        `${text.value.length} / 10000`;
    }
  }
);


// =====================================
// PUBLISH POST
// =====================================

requireElement("publishBtn")?.addEventListener(
  "click",
  async event => {

    event.preventDefault();

    const textElement = $("postText");
    const visibilityElement = $("visibility");
    const button = $("publishBtn");

    if (!textElement || !visibilityElement) {
      showMessage(
        "postMessage",
        "পোস্ট লেখার HTML উপাদান পাওয়া যায়নি।"
      );
      return;
    }

    const text = textElement.value.trim();
    const visibility = visibilityElement.value;

    if (!currentUser || !auth.currentUser) {
      showMessage(
        "postMessage",
        "প্রথমে লগইন করুন।"
      );
      return;
    }

    if (!text) {
      showMessage(
        "postMessage",
        "পোস্টের লেখা লিখুন।"
      );
      return;
    }

    if (text.length > 10000) {
      showMessage(
        "postMessage",
        "পোস্ট ১০,০০০ অক্ষরের বেশি হতে পারবে না।"
      );
      return;
    }

    button.disabled = true;

    showMessage(
      "postMessage",
      "পোস্ট প্রকাশ করা হচ্ছে..."
    );

    try {

      const result = await createPost(
        text,
        visibility
      );

      textElement.value = "";

      if ($("charCount")) {
        $("charCount").textContent = "0 / 10000";
      }

      showMessage(
        "postMessage",
        "সফল! আপনার পোস্ট প্রকাশ হয়েছে। ID: " +
        result.id
      );

    } catch (error) {

      showMessage(
        "postMessage",
        friendlyError(error)
      );

    } finally {

      button.disabled = false;
    }
  }
);


// =====================================
// RENDER POSTS
// =====================================

function renderPosts(posts) {

  allPosts = posts;

  const feed = $("postFeed");

  if (!feed) {
    console.error("postFeed HTML element missing.");
    return;
  }

  if (!posts.length) {

    feed.textContent =
      "এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!";

    return;
  }

  feed.innerHTML = posts.map(post => {

    const date = post.createdAt?.toDate
      ? post.createdAt.toDate().toLocaleString("bn-BD")
      : "এইমাত্র";

    const own =
      post.authorId === currentUser?.uid;

    return `
      <article
        class="post-card"
        data-id="${escapeHTML(post.id)}"
      >

        <div class="post-author">
          ${escapeHTML(
            post.authorEmail || "AYNA BOOK সদস্য"
          )}
        </div>

        <div class="post-date">
          ${escapeHTML(date)}
          ·
          ${post.visibility === "private"
            ? "শুধু আমি"
            : "সবার জন্য"}
        </div>

        <div class="post-content">
          ${escapeHTML(post.text)}
        </div>

        <div class="post-actions">

          <button type="button" data-action="like">
            ❤️ লাইক
          </button>

          <button type="button" data-action="comments">
            💬 মন্তব্য
          </button>

          <button type="button" data-action="share">
            ↗ শেয়ার
          </button>

          ${own ? `
            <button type="button" data-action="edit">
              ✏️ সম্পাদনা
            </button>

            <button type="button" data-action="delete">
              🗑 মুছুন
            </button>
          ` : ""}

        </div>

        <div
          class="comment-area"
          id="comments-${escapeHTML(post.id)}"
        ></div>

      </article>
    `;

  }).join("");
}


// =====================================
// POST ACTIONS
// =====================================

requireElement("postFeed")?.addEventListener(
  "click",
  async event => {

    const button = event.target.closest(
      "button[data-action]"
    );

    if (!button) return;

    const card = button.closest(".post-card");
    const postId = card?.dataset.id;
    const action = button.dataset.action;

    if (!postId) return;

    const post = allPosts.find(
      item => item.id === postId
    );

    if (!post) return;

    if (!currentUser) {
      alert("প্রথমে লগইন করুন।");
      return;
    }

    button.disabled = true;

    try {

      if (action === "like") {

        const liked = await toggleLike(postId);

        button.textContent = liked
          ? "❤️ লাইক দিয়েছেন"
          : "🤍 লাইক";
      }


      if (action === "comments") {

        const area = $(`comments-${postId}`);

        if (area.innerHTML.trim()) {
          area.innerHTML = "";
          return;
        }

        area.innerHTML = `
          <h4>💬 মন্তব্যসমূহ</h4>

          <div class="comment-list">
            মন্তব্য লোড হচ্ছে...
          </div>

          <div class="comment-input">

            <input
              class="new-comment"
              type="text"
              maxlength="3000"
              placeholder="আপনার মন্তব্য লিখুন..."
            >

            <button type="button" data-action="send-comment">
              পাঠান
            </button>

          </div>
        `;

        const comments = await getComments(postId);

        const list = area.querySelector(".comment-list");

        if (list) {
          list.innerHTML = comments.map(comment => `
            <div class="comment-item">
              <strong>
                ${escapeHTML(
                  comment.authorEmail || "সদস্য"
                )}
              </strong>
              <p>${escapeHTML(comment.text)}</p>
            </div>
          `).join("") || "এখনো কোনো মন্তব্য নেই।";
        }
      }


      if (action === "send-comment") {

        const area = $(`comments-${postId}`);
        const input = area?.querySelector(".new-comment");

        const commentText = input?.value.trim();

        if (!commentText) {
          alert("মন্তব্য লিখুন।");
          return;
        }

        await addComment(postId, commentText);

        input.value = "";

        const comments = await getComments(postId);

        const list = area.querySelector(".comment-list");

        if (list) {
          list.innerHTML = comments.map(comment => `
            <div class="comment-item">
              <strong>
                ${escapeHTML(
                  comment.authorEmail || "সদস্য"
                )}
              </strong>
              <p>${escapeHTML(comment.text)}</p>
            </div>
          `).join("") || "এখনো কোনো মন্তব্য নেই।";
        }
      }


      if (action === "share") {

        const shareData = {
          title: "AYNA BOOK",
          text: post.text,
          url: window.location.href.split("#")[0] +
            "#post-" + postId
        };

        if (navigator.share) {

          await navigator.share(shareData);

        } else if (navigator.clipboard?.writeText) {

          await navigator.clipboard.writeText(
            shareData.text + "\n" + shareData.url
          );

          alert("পোস্ট কপি হয়েছে।");

        } else {

          alert("শেয়ার সুবিধা পাওয়া যাচ্ছে না।");
        }
      }


      if (action === "edit") {

        const newText = prompt(
          "আপনার পোস্ট সম্পাদনা করুন:",
          post.text
        );

        if (newText === null) return;

        if (!newText.trim()) {
          alert("পোস্ট খালি রাখা যাবে না।");
          return;
        }

        const newVisibility = prompt(
          "public অথবা private লিখুন:",
          post.visibility
        );

        if (!["public", "private"].includes(newVisibility)) {
          alert("সঠিক Privacy নির্বাচন করুন।");
          return;
        }

        await editPost(
          postId,
          newText,
          newVisibility
        );

        alert("পোস্ট সম্পাদনা সফল হয়েছে।");
      }


      if (action === "delete") {

        if (confirm("আপনি কি এই পোস্টটি মুছতে চান?")) {

          await removePost(postId);

          alert("পোস্ট মুছে ফেলা হয়েছে।");
        }
      }

    } catch (error) {

      if (error.name !== "AbortError") {
        alert(friendlyError(error));
      }

    } finally {

      button.disabled = false;
    }

  }
);


// =====================================
// AUTHENTICATION STATE
// =====================================

onAuthStateChanged(
  auth,

  user => {

    currentUser = user;

    const authPanel = $("authPanel");
    const userPanel = $("userPanel");
    const editor = $("editor");

    authPanel?.classList.toggle("hidden", !!user);
    userPanel?.classList.toggle("hidden", !user);
    editor?.classList.toggle("hidden", !user);

    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }

    if (!user) {

      if ($("userEmail")) {
        $("userEmail").textContent = "";
      }

      if ($("postFeed")) {
        $("postFeed").textContent =
          "পোস্ট দেখতে লগইন করুন।";
      }

      allPosts = [];

      return;
    }

    if ($("userEmail")) {
      $("userEmail").textContent =
        user.email || "AYNA BOOK সদস্য";
    }

    unsubscribe = subscribePosts(
      user.uid,
      renderPosts,
      error => {

        showMessage(
          "postMessage",
          "পোস্ট লোড সমস্যা: " +
          friendlyError(error)
        );

        if ($("postFeed")) {
          $("postFeed").textContent =
            "পোস্ট লোড করা যায়নি। " +
            friendlyError(error);
        }
      }
    );

  },

  error => {

    console.error("AUTH STATE ERROR:", error);

    showMessage(
      "authMessage",
      friendlyError(error)
    );
  }
);


// =====================================
// READY
// =====================================

console.log("AYNA BOOK POST SYSTEM READY");
