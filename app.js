/* =========================================================
   AYNA BOOK — SMART DIGITAL SOCIAL PLATFORM
   File: app.js
   Version: 6.1.0
   Firebase SDK: 12.6.0
   ========================================================= */

import {
  auth,
  database,
  storage,
  ref,
  set,
  get,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  storageRef,
  uploadBytesResumable,
  getDownloadURL
} from "./firebase-config.js";

/* ===================== CONFIG ===================== */

const CONFIG = {
  APP_NAME: "AYNA BOOK",
  VERSION: "6.1.0",
  MAX_IMAGE_SIZE: 20 * 1024 * 1024,
  MAX_VIDEO_SIZE: 100 * 1024 * 1024,
  MAX_AUDIO_SIZE: 30 * 1024 * 1024,
  POST_LIMIT: 100
};

let currentUser = null;
let feedUnsubscribe = null;
let usersUnsubscribe = null;
let currentPage = "home";

/* ===================== HELPERS ===================== */

const $ = (id) => document.getElementById(id);

function value(id) {
  return $(id)?.value?.trim() || "";
}

function showToast(message, type = "info") {
  let toast = $("ayna-toast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "ayna-toast";
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.dataset.type = type;
  toast.className = "ayna-toast-visible";

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.className = "";
  }, 3500);
}

function setStatus(online) {
  const light = $("connectionLight");

  if (light) {
    light.style.background = online ? "#00ff66" : "#ffffff";
    light.title = online ? "Connected" : "Offline";
  }
}

function escapeHTML(text = "") {
  return String(text).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function requireLogin() {
  if (!currentUser) {
    showToast("প্রথমে লগইন করুন।", "error");
    showAuth();
    return false;
  }
  return true;
}

function showAuth() {
  const authArea = $("authArea");
  if (authArea) authArea.hidden = false;

  document.querySelectorAll("[data-auth-required]").forEach(el => {
    el.hidden = true;
  });
}

function hideAuth() {
  const authArea = $("authArea");
  if (authArea) authArea.hidden = true;

  document.querySelectorAll("[data-auth-required]").forEach(el => {
    el.hidden = false;
  });
}

/* ===================== AUTH VIEW ===================== */

function showLogin() {
  const login = $("loginForm");
  const register = $("registerForm");

  if (login) login.hidden = false;
  if (register) register.hidden = true;
}

function showRegister() {
  const login = $("loginForm");
  const register = $("registerForm");

  if (login) login.hidden = true;
  if (register) register.hidden = false;
}

/* ===================== REGISTER ===================== */

async function registerUser(event) {
  event?.preventDefault();

  const name = value("registerName");
  const email = value("registerEmail");
  const password = value("registerPassword");
  const confirm = value("registerConfirmPassword");

  if (!name || !email || !password) {
    showToast("সব প্রয়োজনীয় তথ্য পূরণ করুন।", "error");
    return;
  }

  if (password.length < 6) {
    showToast("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "error");
    return;
  }

  if (password !== confirm) {
    showToast("দুটি পাসওয়ার্ড মিলছে না।", "error");
    return;
  }

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    await updateProfile(user, {
      displayName: name
    });

    const profile = {
      uid: user.uid,
      name,
      email,
      photoURL: "",
      coverURL: "",
      bio: "",
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    await set(ref(database, `users/${user.uid}`), profile);

    showToast("রেজিস্ট্রেশন সফল হয়েছে।", "success");

  } catch (error) {
    console.error("Registration error:", error);
    showToast(error.message || "রেজিস্ট্রেশন করা যায়নি।", "error");
  }
}

/* ===================== LOGIN ===================== */

async function loginUser(event) {
  event?.preventDefault();

  const email = value("loginEmail");
  const password = value("loginPassword");

  if (!email || !password) {
    showToast("ইমেইল ও পাসওয়ার্ড লিখুন।", "error");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    showToast("লগইন সফল হয়েছে।", "success");

  } catch (error) {
    console.error("Login error:", error);
    showToast(error.message || "লগইন করা যায়নি।", "error");
  }
}

/* ===================== LOGOUT ===================== */

async function logoutUser() {
  try {
    await signOut(auth);
    showToast("আপনি লগআউট করেছেন।", "success");
  } catch (error) {
    console.error(error);
    showToast("লগআউট করা যায়নি।", "error");
  }
}

/* ===================== PASSWORD RESET ===================== */

async function resetPassword() {
  const email = value("loginEmail");

  if (!email) {
    showToast("প্রথমে আপনার ইমেইল লিখুন।", "error");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showToast("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।", "success");
  } catch (error) {
    console.error(error);
    showToast(error.message || "রিসেট ইমেইল পাঠানো যায়নি।", "error");
  }
}

/* ===================== PASSWORD SHOW/HIDE ===================== */

function togglePassword(id, button) {
  const field = $(id);
  if (!field) return;

  field.type = field.type === "password" ? "text" : "password";

  if (button) {
    button.textContent =
      field.type === "password" ? "দেখুন" : "লুকান";
  }
}

/* ===================== AUTH STATE ===================== */

function watchAuth() {
  onAuthStateChanged(auth, async (user) => {
    currentUser = user || null;

    if (user) {
      hideAuth();
      setStatus(true);

      const name = $("currentUserName");
      if (name) {
        name.textContent = user.displayName || user.email;
      }

      await loadProfile();
      subscribeFeed();

    } else {
      showAuth();
      setStatus(false);

      if (feedUnsubscribe) {
        feedUnsubscribe();
        feedUnsubscribe = null;
      }

      const feed = $("postFeed");
      if (feed) feed.innerHTML = "";
    }
  });
}

/* ===================== PROFILE ===================== */

async function loadProfile() {
  if (!currentUser) return;

  try {
    const snapshot = await get(
      ref(database, `users/${currentUser.uid}`)
    );

    if (!snapshot.exists()) return;

    const profile = snapshot.val();

    const name = $("profileName");
    const bio = $("profileBio");
    const photo = $("profilePhoto");

    if (name) name.value = profile.name || "";
    if (bio) bio.value = profile.bio || "";

    if (photo && profile.photoURL) {
      photo.src = profile.photoURL;
    }

  } catch (error) {
    console.error("Profile load error:", error);
  }
}

async function saveProfile(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const name = value("profileName");
  const bio = value("profileBio");

  try {
    await update(ref(database, `users/${currentUser.uid}`), {
      name,
      bio,
      updatedAt: Date.now()
    });

    await updateProfile(currentUser, {
      displayName: name
    });

    showToast("প্রোফাইল আপডেট হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast(error.message || "প্রোফাইল আপডেট হয়নি।", "error");
  }
}

/* ===================== CREATE POST ===================== */

async function createPost(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const text = value("postText");

  if (!text) {
    showToast("পোস্টের লেখা লিখুন।", "error");
    return;
  }

  const post = {
    uid: currentUser.uid,
    author: currentUser.displayName || currentUser.email,
    text,
    mediaURL: "",
    mediaType: "",
    likes: {},
    comments: {},
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  try {
    await push(ref(database, "posts"), post);

    const field = $("postText");
    if (field) field.value = "";

    showToast("পোস্ট প্রকাশিত হয়েছে।", "success");

  } catch (error) {
    console.error("Post error:", error);
    showToast(error.message || "পোস্ট প্রকাশ করা যায়নি।", "error");
  }
}

/* ===================== FEED ===================== */

function subscribeFeed() {
  if (feedUnsubscribe) {
    feedUnsubscribe();
  }

  const postsQuery = query(
    ref(database, "posts"),
    orderByChild("createdAt"),
    limitToLast(CONFIG.POST_LIMIT)
  );

  feedUnsubscribe = onValue(postsQuery, (snapshot) => {
    const posts = [];

    snapshot.forEach(child => {
      posts.push({
        id: child.key,
        ...child.val()
      });
    });

    posts.reverse();
    renderFeed(posts);

  }, (error) => {
    console.error("Feed error:", error);
    showToast("ফিড লোড করা যায়নি।", "error");
  });
}

function renderFeed(posts) {
  const feed = $("postFeed");
  if (!feed) return;

  if (!posts.length) {
    feed.innerHTML = "<p>এখনো কোনো পোস্ট নেই।</p>";
    return;
  }

  feed.innerHTML = posts.map(post => {
    const liked = currentUser &&
      post.likes &&
      post.likes[currentUser.uid];

    const comments = Object.values(post.comments || {});

    return `
      <article class="ayna-post" data-post-id="${escapeHTML(post.id)}">

        <header class="post-header">
          <strong>${escapeHTML(post.author || "AYNA BOOK User")}</strong>

          <button type="button"
            class="post-menu-button"
            data-action="menu"
            data-id="${escapeHTML(post.id)}">
            ⋮
          </button>
        </header>

        <div class="post-content">
          ${escapeHTML(post.text || "").replace(/\n/g, "<br>")}
        </div>

        ${post.mediaURL ? `
          <div class="post-media">
            ${post.mediaType === "image"
              ? `<img src="${escapeHTML(post.mediaURL)}" alt="Post image">`
              : post.mediaType === "video"
              ? `<video controls src="${escapeHTML(post.mediaURL)}"></video>`
              : `<audio controls src="${escapeHTML(post.mediaURL)}"></audio>`
            }
          </div>
        ` : ""}

        <div class="post-actions">
          <button data-action="like"
            data-id="${escapeHTML(post.id)}">
            ${liked ? "❤️ পছন্দ" : "🤍 লাইক"}
          </button>

          <button data-action="comment"
            data-id="${escapeHTML(post.id)}">
            💬 মন্তব্য (${comments.length})
          </button>

          <button data-action="share"
            data-id="${escapeHTML(post.id)}">
            ↗ শেয়ার
          </button>
        </div>

        <div class="post-comments">
          ${comments.map(comment => `
            <p>
              <strong>${escapeHTML(comment.author || "User")}:</strong>
              ${escapeHTML(comment.text || "")}
            </p>
          `).join("")}
        </div>

      </article>
    `;
  }).join("");
}

/* ===================== LIKE ===================== */

async function toggleLike(postId) {
  if (!requireLogin()) return;

  const likeRef = ref(
    database,
    `posts/${postId}/likes/${currentUser.uid}`
  );

  try {
    const snapshot = await get(likeRef);

    if (snapshot.exists()) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
    }

  } catch (error) {
    console.error(error);
    showToast("লাইক দেওয়া যায়নি।", "error");
  }
}

/* ===================== COMMENT ===================== */

async function addComment(postId) {
  if (!requireLogin()) return;

  const text = prompt("আপনার মন্তব্য লিখুন:");

  if (!text?.trim()) return;

  try {
    await push(
      ref(database, `posts/${postId}/comments`),
      {
        uid: currentUser.uid,
        author: currentUser.displayName || currentUser.email,
        text: text.trim(),
        createdAt: Date.now()
      }
    );

    showToast("মন্তব্য যোগ হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast("মন্তব্য যোগ করা যায়নি।", "error");
  }
}

/* ===================== POST MENU ===================== */

async function postMenu(postId) {
  if (!requireLogin()) return;

  const action = prompt(
    "পোস্ট মেনু:\n" +
    "1 = সম্পাদনা\n" +
    "2 = কপি\n" +
    "3 = সংরক্ষণ\n" +
    "4 = মুছে ফেলুন"
  );

  if (action === "1") {
    await editPost(postId);
  } else if (action === "2") {
    await copyPost(postId);
  } else if (action === "3") {
    await savePost(postId);
  } else if (action === "4") {
    await deletePost(postId);
  }
}

async function getPost(postId) {
  const snapshot = await get(ref(database, `posts/${postId}`));
  return snapshot.exists() ? snapshot.val() : null;
}

/* ===================== EDIT POST ===================== */

async function editPost(postId) {
  try {
    const post = await getPost(postId);

    if (!post || post.uid !== currentUser.uid) {
      showToast("শুধু নিজের পোস্ট সম্পাদনা করতে পারবেন।", "error");
      return;
    }

    const newText = prompt("পোস্ট সম্পাদনা করুন:", post.text || "");

    if (newText === null) return;

    await update(ref(database, `posts/${postId}`), {
      text: newText.trim(),
      updatedAt: Date.now()
    });

    showToast("পোস্ট সম্পাদিত হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast("পোস্ট সম্পাদনা করা যায়নি।", "error");
  }
}

/* ===================== COPY POST ===================== */

async function copyPost(postId) {
  try {
    const post = await getPost(postId);

    if (!post) {
      showToast("পোস্ট পাওয়া যায়নি।", "error");
      return;
    }

    // শুধু পোস্টের লেখা কপি হবে, পুরো অ্যাপ নয়।
    await navigator.clipboard.writeText(post.text || "");

    showToast("শুধু পোস্টের লেখা কপি হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast("কপি করা যায়নি।", "error");
  }
}

/* ===================== SAVE POST ===================== */

async function savePost(postId) {
  if (!requireLogin()) return;

  try {
    const post = await getPost(postId);

    if (!post) return;

    await set(
      ref(database, `savedPosts/${currentUser.uid}/${postId}`),
      {
        postId,
        savedAt: Date.now()
      }
    );

    showToast("পোস্ট সংরক্ষণ হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast("পোস্ট সংরক্ষণ করা যায়নি।", "error");
  }
}

/* ===================== DELETE POST ===================== */

async function deletePost(postId) {
  if (!requireLogin()) return;

  if (!confirm("আপনি কি পোস্টটি মুছে ফেলতে চান?")) return;

  try {
    const post = await getPost(postId);

    if (!post || post.uid !== currentUser.uid) {
      showToast("শুধু নিজের পোস্ট মুছতে পারবেন।", "error");
      return;
    }

    await remove(ref(database, `posts/${postId}`));

    showToast("পোস্ট মুছে ফেলা হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast("পোস্ট মুছতে পারেনি।", "error");
  }
}

/* ===================== SHARE POST ===================== */

async function sharePost(postId) {
  try {
    const post = await getPost(postId);
    if (!post) return;

    const shareData = {
      title: CONFIG.APP_NAME,
      text: post.text || "",
      url: location.href
    };

    if (navigator.share) {
      await navigator.share(shareData);
    } else {
      await navigator.clipboard.writeText(
        `${shareData.text}\n${shareData.url}`
      );
      showToast("শেয়ার লিংক কপি হয়েছে।", "success");
    }

  } catch (error) {
    if (error.name !== "AbortError") {
      showToast("শেয়ার করা যায়নি।", "error");
    }
  }
}

/* ===================== MEDIA UPLOAD ===================== */

async function uploadMedia(file) {
  if (!requireLogin()) return null;
  if (!file) return null;

  const image = file.type.startsWith("image/");
  const video = file.type.startsWith("video/");
  const audio = file.type.startsWith("audio/");

  if (!image && !video && !audio) {
    showToast("এই ফাইলের ধরন সমর্থিত নয়।", "error");
    return null;
  }

  if (image && file.size > CONFIG.MAX_IMAGE_SIZE) {
    showToast("ছবির ফাইল ২০ MB-এর মধ্যে রাখুন।", "error");
    return null;
  }

  if (video && file.size > CONFIG.MAX_VIDEO_SIZE) {
    showToast("ভিডিওর ফাইল ১০০ MB-এর মধ্যে রাখুন।", "error");
    return null;
  }

  if (audio && file.size > CONFIG.MAX_AUDIO_SIZE) {
    showToast("অডিওর ফাইল ৩০ MB-এর মধ্যে রাখুন।", "error");
    return null;
  }

  try {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    const filePath =
      `media/${currentUser.uid}/${Date.now()}_${safeName}`;

    const fileRef = storageRef(storage, filePath);

    const task = uploadBytesResumable(fileRef, file);

    return await new Promise((resolve, reject) => {
      task.on(
        "state_changed",

        (snapshot) => {
          const percent = Math.round(
            snapshot.bytesTransferred /
            snapshot.totalBytes * 100
          );

          const progress = $("uploadProgress");
          if (progress) progress.value = percent;
        },

        reject,

        async () => {
          const url = await getDownloadURL(task.snapshot.ref);

          resolve({
            url,
            type: image ? "image" : video ? "video" : "audio",
            path: filePath
          });
        }
      );
    });

  } catch (error) {
    console.error("Upload error:", error);

    showToast(
      "আপলোড ব্যর্থ হয়েছে। Firebase Storage Rules ও প্রকল্পের অনুমতি পরীক্ষা করুন।",
      "error"
    );

    return null;
  }
}

/* ===================== MEDIA POST ===================== */

async function createMediaPost() {
  if (!requireLogin()) return;

  const input = $("postMediaFile");
  const text = value("postText");

  if (!input?.files?.length) {
    showToast("একটি মিডিয়া ফাইল নির্বাচন করুন।", "error");
    return;
  }

  const media = await uploadMedia(input.files[0]);
  if (!media) return;

  try {
    await push(ref(database, "posts"), {
      uid: currentUser.uid,
      author: currentUser.displayName || currentUser.email,
      text,
      mediaURL: media.url,
      mediaType: media.type,
      likes: {},
      comments: {},
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    input.value = "";

    const field = $("postText");
    if (field) field.value = "";

    showToast("মিডিয়া পোস্ট প্রকাশিত হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast("মিডিয়া পোস্ট সংরক্ষণ হয়নি।", "error");
  }
}

/* ===================== FRIEND SEARCH ===================== */

async function searchFriends() {
  if (!requireLogin()) return;

  const term = value("friendSearch").toLowerCase();
  const result = $("friendResults");

  if (!result) return;

  if (!term) {
    result.innerHTML = "";
    return;
  }

  try {
    const snapshot = await get(ref(database, "users"));
    const matches = [];

    snapshot.forEach(child => {
      const user = child.val();

      if (
        child.key !== currentUser.uid &&
        `${user.name || ""} ${user.email || ""}`
          .toLowerCase()
          .includes(term)
      ) {
        matches.push({
          uid: child.key,
          ...user
        });
      }
    });

    result.innerHTML = matches.map(user => `
      <div class="friend-result">
        <span>${escapeHTML(user.name || user.email)}</span>

        <button
          data-action="add-friend"
          data-id="${escapeHTML(user.uid)}">
          বন্ধু অনুরোধ
        </button>
      </div>
    `).join("");

  } catch (error) {
    console.error(error);
    showToast("ব্যবহারকারী খোঁজা যায়নি।", "error");
  }
}

/* ===================== ADD FRIEND ===================== */

async function addFriend(friendId) {
  if (!requireLogin()) return;
  if (friendId === currentUser.uid) return;

  try {
    await set(
      ref(database, `friendRequests/${friendId}/${currentUser.uid}`),
      {
        uid: currentUser.uid,
        name: currentUser.displayName || currentUser.email,
        createdAt: Date.now()
      }
    );

    showToast("বন্ধু অনুরোধ পাঠানো হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast("অনুরোধ পাঠানো যায়নি।", "error");
  }
}

/* ===================== GLOBAL CHAT ===================== */

async function sendChatMessage(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const field = $("chatMessage");
  const text = field?.value?.trim();

  if (!text) return;

  try {
    await push(ref(database, "chats/global/messages"), {
      uid: currentUser.uid,
      author: currentUser.displayName || currentUser.email,
      text,
      createdAt: Date.now()
    });

    field.value = "";

  } catch (error) {
    console.error(error);
    showToast("মেসেজ পাঠানো যায়নি।", "error");
  }
}

function subscribeChat() {
  const chatRef = query(
    ref(database, "chats/global/messages"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  onValue(chatRef, snapshot => {
    const area = $("chatMessages");
    if (!area) return;

    const messages = [];

    snapshot.forEach(child => {
      messages.push(child.val());
    });

    area.innerHTML = messages.map(message => `
      <div class="chat-message">
        <strong>${escapeHTML(message.author || "User")}</strong>
        <p>${escapeHTML(message.text || "")}</p>
      </div>
    `).join("");

    area.scrollTop = area.scrollHeight;
  });
}

/* ===================== MARKETPLACE ===================== */

async function addProduct(event) {
  event?.preventDefault();

  if (!requireLogin()) return;

  const name = value("productName");
  const price = Number(value("productPrice"));
  const description = value("productDescription");

  if (!name || !Number.isFinite(price) || price < 0) {
    showToast("পণ্যের নাম ও সঠিক দাম লিখুন।", "error");
    return;
  }

  try {
    await push(ref(database, "marketplace/products"), {
      uid: currentUser.uid,
      name,
      price,
      description,
      createdAt: Date.now()
    });

    showToast("পণ্য বাজারে প্রকাশিত হয়েছে।", "success");

  } catch (error) {
    console.error(error);
    showToast("পণ্য প্রকাশ করা যায়নি।", "error");
  }
}

function subscribeProducts() {
  onValue(ref(database, "marketplace/products"), snapshot => {
    const area = $("productList");
    if (!area) return;

    const products = [];

    snapshot.forEach(child => {
      products.push({
        id: child.key,
        ...child.val()
      });
    });

    products.reverse();

    area.innerHTML = products.map(product => `
      <article class="market-product">
        <h3>${escapeHTML(product.name || "")}</h3>
        <p>${escapeHTML(product.description || "")}</p>
        <strong>৳ ${Number(product.price || 0).toLocaleString("bn-BD")}</strong>
      </article>
    `).join("");
  });
}

/* ===================== PAGE NAVIGATION ===================== */

function showPage(page) {
  currentPage = page;

  document.querySelectorAll("[data-page]").forEach(section => {
    section.hidden = section.dataset.page !== page;
  });

  document.querySelectorAll("[data-nav]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.nav === page
    );
  });

  if (page === "chat") subscribeChat();
  if (page === "marketplace") subscribeProducts();
}

/* ===================== SIDE MENU ===================== */

function toggleMenu() {
  const menu = $("sideMenu");
  if (!menu) return;

  menu.classList.toggle("open");
  menu.setAttribute(
    "aria-hidden",
    String(!menu.classList.contains("open"))
  );
}

/* ===================== CLICK EVENTS ===================== */

document.addEventListener("click", event => {
  const target = event.target.closest("[data-action], [data-nav]");

  if (!target) return;

  const action = target.dataset.action;
  const id = target.dataset.id;

  if (target.dataset.nav) {
    showPage(target.dataset.nav);
    return;
  }

  switch (action) {
    case "like":
      toggleLike(id);
      break;

    case "comment":
      addComment(id);
      break;

    case "menu":
      postMenu(id);
      break;

    case "share":
      sharePost(id);
      break;

    case "add-friend":
      addFriend(id);
      break;

    case "logout":
      logoutUser();
      break;

    case "toggle-menu":
      toggleMenu();
      break;

    case "login-view":
      showLogin();
      break;

    case "register-view":
      showRegister();
      break;
  }
});

/* ===================== FORM EVENTS ===================== */

function bindForm(id, handler) {
  const form = $(id);

  if (form) {
    form.addEventListener("submit", handler);
  }
}

bindForm("loginForm", loginUser);
bindForm("registerForm", registerUser);
bindForm("postForm", createPost);
bindForm("profileForm", saveProfile);
bindForm("chatForm", sendChatMessage);
bindForm("productForm", addProduct);

$("publishPost")?.addEventListener("click", createPost);
$("publishMedia")?.addEventListener("click", createMediaPost);
$("searchFriendsButton")?.addEventListener("click", searchFriends);
$("resetPassword")?.addEventListener("click", resetPassword);

/* ===================== SWIPE NAVIGATION ===================== */

const pages = [
  "home",
  "profile",
  "friends",
  "chat",
  "media",
  "explore",
  "notifications",
  "settings"
];

let touchStartX = 0;
let touchStartY = 0;

document.addEventListener("touchstart", event => {
  const touch = event.changedTouches[0];

  touchStartX = touch.clientX;
  touchStartY = touch.clientY;

}, { passive: true });

document.addEventListener("touchend", event => {
  const touch = event.changedTouches[0];

  const dx = touch.clientX - touchStartX;
  const dy = touch.clientY - touchStartY;

  if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy)) {
    return;
  }

  const index = pages.indexOf(currentPage);
  if (index < 0) return;

  const next = dx < 0
    ? Math.min(index + 1, pages.length - 1)
    : Math.max(index - 1, 0);

  showPage(pages[next]);

}, { passive: true });

/* ===================== GLOBAL API ===================== */

window.AYNA = {
  version: CONFIG.VERSION,
  showPage,
  showLogin,
  showRegister,
  loginUser,
  registerUser,
  logoutUser,
  resetPassword,
  togglePassword,
  createPost,
  createMediaPost,
  saveProfile,
  uploadMedia,
  searchFriends,
  addFriend,
  sendChatMessage,
  addProduct,
  showToast,
  refresh: subscribeFeed
};

/* ===================== START APPLICATION ===================== */

function initializeAYNA() {
  console.log(
    `${CONFIG.APP_NAME} v${CONFIG.VERSION} initialized`
  );

  watchAuth();

  showPage("home");

  setStatus(false);
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeAYNA,
    { once: true }
  );
} else {
  initializeAYNA();
}