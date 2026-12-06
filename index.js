
/* =========================================================
   AYNA BOOK ★
   GLOBAL SOCIAL MEDIA
   File: index.js

   Features:
   - Create text/image/audio/video posts
   - Edit and delete posts
   - Like, comment, share, copy and save
   - Camera preview
   - Local post storage
   ========================================================= */

const $ = id => document.getElementById(id);

const STORAGE_KEY = "ayna_book_posts_v1";
const SAVED_KEY = "ayna_book_saved_v1";

let posts = loadPosts();
let savedPosts = loadSaved();
let editingPostId = null;
let cameraStream = null;

/* -----------------------------
   STORAGE
----------------------------- */

function loadPosts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY)) || [];
  } catch {
    return [];
  }
}

function savePosts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
  } catch {
    alert("স্টোরেজ পূর্ণ হয়েছে। ছোট ফাইল ব্যবহার করুন।");
  }
}

function saveSaved() {
  localStorage.setItem(SAVED_KEY, JSON.stringify(savedPosts));
}

/* -----------------------------
   CREATE / UPDATE POST
----------------------------- */

async function publishPost() {
  const text = $("postText")?.value.trim() || "";
  const file = $("postFile")?.files?.[0] || null;
  const privacy = $("privacy")?.value || "Public";

  if (!text && !file && editingPostId === null) {
    alert("লেখা অথবা মিডিয়া নির্বাচন করুন।");
    return;
  }

  let media = null;

  if (file) {
    if (file.size > 1024 * 1024) {
      alert("এই ডেমো সংস্করণে ১ MB-এর ছোট ফাইল ব্যবহার করুন।");
      return;
    }

    media = await readFile(file);
  }

  if (editingPostId !== null) {
    const post = posts.find(p => p.id === editingPostId);

    if (post) {
      post.text = text;
      post.privacy = privacy;
      post.updatedAt = Date.now();

      if (media) {
        post.media = media;
      }
    }

    editingPostId = null;
  } else {
    posts.unshift({
      id: createId(),
      text,
      media,
      privacy,
      likes: [],
      comments: [],
      reactions: [],
      createdAt: Date.now(),
      updatedAt: null
    });
  }

  savePosts();

  $("postText").value = "";
  $("postFile").value = "";

  renderFeed();
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve({
        name: file.name,
        type: file.type,
        data: reader.result
      });
    };

    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function createId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 9);
}

/* -----------------------------
   RENDER FEED
----------------------------- */

function renderFeed() {
  const feed = $("feed");
  if (!feed) return;

  feed.innerHTML = "";

  if (posts.length === 0) {
    feed.innerHTML =
      '<div class="card">এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি করুন!</div>';
    return;
  }

  posts.forEach(post => {
    const article = document.createElement("article");
    article.className = "post";

    const header = document.createElement("div");
    header.innerHTML = `
      <strong>AYNA BOOK Member</strong>
      <span class="small"> · ${formatDate(post.createdAt)}</span>
      <span class="small"> · ${escapeHTML(post.privacy)}</span>
    `;

    const menu = document.createElement("div");
    menu.className = "actions";

    const edit = makeButton("✏️ Edit", () => editPost(post.id));
    const correction = makeButton("📝 Correction", () => editPost(post.id));
    const remove = makeButton("🗑 Delete", () => deletePost(post.id));

    menu.append(edit, correction, remove);

    const content = document.createElement("p");
    content.textContent = post.text || "";

    article.append(header, menu, content);

    if (post.media?.data) {
      const mediaElement = createMedia(post.media);
      if (mediaElement) article.appendChild(mediaElement);
    }

    const actions = document.createElement("div");
    actions.className = "actions";

    actions.append(
      makeButton("👍 Like " + (post.likes?.length || 0),
        () => likePost(post.id)),
      makeButton("💬 Comment", () => commentPost(post.id)),
      makeButton("🔗 Share", () => sharePost(post.id)),
      makeButton("📋 Copy", () => copyPost(post.id)),
      makeButton("🔖 Save", () => savePost(post.id)),
      makeButton("❤️ React", () => reactPost(post.id))
    );

    article.appendChild(actions);

    if (post.comments?.length) {
      const comments = document.createElement("div");
      comments.className = "small";

      post.comments.forEach(comment => {
        const line = document.createElement("p");
        line.textContent = "💬 " + comment;
        comments.appendChild(line);
      });

      article.appendChild(comments);
    }

    if (post.reactions?.length) {
      const reactions = document.createElement("p");
      reactions.textContent =
        "Reactions: " + post.reactions.join(" ");
      article.appendChild(reactions);
    }

    feed.appendChild(article);
  });
}

function createMedia(media) {
  let element;

  if (media.type.startsWith("image/")) {
    element = document.createElement("img");
    element.alt = "AYNA BOOK post image";
  } else if (media.type.startsWith("video/")) {
    element = document.createElement("video");
    element.controls = true;
    element.playsInline = true;
  } else if (media.type.startsWith("audio/")) {
    element = document.createElement("audio");
    element.controls = true;
  } else {
    return null;
  }

  element.src = media.data;
  element.style.maxWidth = "100%";
  return element;
}

function makeButton(label, action) {
  const button = document.createElement("button");
  button.className = "btn";
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", action);
  return button;
}

/* -----------------------------
   EDIT / DELETE
----------------------------- */

function editPost(id) {
  const post = posts.find(p => p.id === id);
  if (!post) return;

  $("postText").value = post.text || "";
  $("privacy").value = post.privacy || "Public";

  editingPostId = id;

  $("postText").focus();
  alert("পোস্ট সম্পাদনা করুন, তারপর Publish Post চাপুন।");
}

function deletePost(id) {
  if (!confirm("আপনি কি এই পোস্টটি মুছে ফেলতে চান?")) {
    return;
  }

  posts = posts.filter(p => p.id !== id);
  savePosts();
  renderFeed();
}

/* -----------------------------
   LIKE / COMMENT / REACTION
----------------------------- */

function likePost(id) {
  const post = posts.find(p => p.id === id);
  if (!post) return;

  post.likes ||= [];

  const myLike = "local-user";

  if (post.likes.includes(myLike)) {
    post.likes = post.likes.filter(x => x !== myLike);
  } else {
    post.likes.push(myLike);
  }

  savePosts();
  renderFeed();
}

function commentPost(id) {
  const post = posts.find(p => p.id === id);
  if (!post) return;

  const comment = prompt("আপনার মন্তব্য লিখুন:");

  if (!comment?.trim()) return;

  post.comments ||= [];
  post.comments.push(comment.trim());

  savePosts();
  renderFeed();
}

function reactPost(id) {
  const post = posts.find(p => p.id === id);
  if (!post) return;

  const reaction = prompt("Reaction দিন: ❤️ 😂 😮 😢 👍");

  if (!reaction?.trim()) return;

  post.reactions ||= [];
  post.reactions.push(reaction.trim());

  savePosts();
  renderFeed();
}

/* -----------------------------
   SHARE / COPY / SAVE
----------------------------- */

async function sharePost(id) {
  const post = posts.find(p => p.id === id);
  if (!post) return;

  const text = post.text || "AYNA BOOK Post";

  if (navigator.share) {
    try {
      await navigator.share({
        title: "AYNA BOOK",
        text
      });
    } catch (error) {
      console.log("Share cancelled", error);
    }
  } else {
    await copyText(text);
    alert("পোস্টের লেখা কপি হয়েছে।");
  }
}

async function copyPost(id) {
  const post = posts.find(p => p.id === id);
  if (!post) return;

  await copyText(post.text || "AYNA BOOK");
  alert("পোস্টের লেখা কপি হয়েছে।");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement("textarea");
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  }
}

function savePost(id) {
  const post = posts.find(p => p.id === id);
  if (!post) return;

  if (!savedPosts.includes(id)) {
    savedPosts.push(id);
  }

  saveSaved();
  alert("পোস্ট Saved হয়েছে।");
}

/* -----------------------------
   CAMERA PREVIEW
----------------------------- */

async function startCamera() {
  const preview = $("cameraPreview");

  if (!navigator.mediaDevices?.getUserMedia) {
    alert("এই ব্রাউজারে ক্যামেরা সুবিধা পাওয়া যাচ্ছে না।");
    return;
  }

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });

    preview.srcObject = cameraStream;
    preview.hidden = false;
    await preview.play();
  } catch (error) {
    alert("ক্যামেরা চালু করা যায়নি: " + error.message);
  }
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  const preview = $("cameraPreview");

  if (preview) {
    preview.pause();
    preview.srcObject = null;
    preview.hidden = true;
  }
}

/* -----------------------------
   STREAM PLAYER
----------------------------- */

function playStream() {
  const url = $("streamUrl")?.value.trim();
  const player = $("streamPlayer");

  if (!url) {
    alert("একটি অনুমোদিত Stream URL দিন।");
    return;
  }

  try {
    const parsed = new URL(url);

    if (!["https:", "http:"].includes(parsed.protocol)) {
      throw new Error("Invalid protocol");
    }

    player.src = parsed.href;
    player.play().catch(() => {
      alert("এই স্ট্রিমটি ব্রাউজারে চালানো যাচ্ছে না।");
    });
  } catch {
    alert("সঠিক Stream URL দিন।");
  }
}

/* -----------------------------
   NAVIGATION
----------------------------- */

function goPage(index) {
  const container = $("pages");
  if (!container) return;

  container.scrollTo({
    left: index * container.clientWidth,
    behavior: "smooth"
  });

  document.querySelectorAll("nav button").forEach((button, i) => {
    button.classList.toggle("active", i === index);
  });
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString();
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* -----------------------------
   INITIALIZE
----------------------------- */

document.addEventListener("DOMContentLoaded", () => {
  renderFeed();

  document.querySelectorAll("nav button").forEach((button, index) => {
    button.addEventListener("click", () => goPage(index));
  });

  const container = $("pages");

  if (container) {
    container.addEventListener("scroll", () => {
      const index = Math.round(
        container.scrollLeft / container.clientWidth
      );

      document.querySelectorAll("nav button").forEach((button, i) => {
        button.classList.toggle("active", i === index);
      });
    });
  }
});

window.addEventListener("beforeunload", stopCamera);
