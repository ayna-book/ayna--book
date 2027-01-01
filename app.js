/* =========================================================
   AYNA BOOK — SMART APP CORE
   File: app.js | Version: 7.0.0
   Requires ./firebase-config.js to export the names below.
   ========================================================= */

import {
  auth, database, storage,
  ref, set, get, update, push, remove, onValue,
  query, orderByChild, limitToLast,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, updateProfile, sendPasswordResetEmail,
  storageRef, uploadBytesResumable, getDownloadURL
} from "./firebase-config.js";

const $ = id => document.getElementById(id);

const state = {
  user: null,
  feedStop: null,
  chatStop: null,
  posts: [],
  page: "home",
  touchX: 0,
  touchY: 0
};

const PAGES = [
  "home",
  "profile",
  "friends",
  "chat",
  "media",
  "explore",
  "notifications",
  "settings"
];

/* -------------------- COMMON FUNCTIONS -------------------- */

function toast(message) {
  const el = $("toast");
  if (!el) return;

  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.classList.remove("show");
  }, 3200);
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function val(id) {
  return $(id)?.value?.trim() || "";
}

function setConnection(online) {
  const el = $("connectionLight");
  if (!el) return;

  el.style.background = online ? "#00f56a" : "#fff";
  el.setAttribute(
    "aria-label",
    online ? "অনলাইন" : "সংযোগ নেই"
  );
}

function authMessage(id, text) {
  if ($(id)) $(id).textContent = text;
}

function showAuthMode(mode) {
  $("loginForm").hidden = mode !== "login";
  $("registerForm").hidden = mode !== "register";

  authMessage("authMessage", "");
  authMessage("registerMessage", "");
}

function setAuthenticatedUI(user) {
  $("authArea").hidden = !!user;
  $("appShell").hidden = !user;
  $("bottomNav").hidden = !user;

  if (user) {
    $("currentUserName").textContent =
      user.displayName || user.email || "ব্যবহারকারী";

    showPage("home");
  }
}

function requireUser() {
  if (!state.user) {
    toast("প্রথমে লগইন করুন।");
    return false;
  }

  return true;
}

/* -------------------- AUTHENTICATION -------------------- */

async function register(event) {
  event.preventDefault();

  const name = val("registerName");
  const email = val("registerEmail");
  const password = $("registerPassword").value;
  const confirm = $("registerConfirmPassword").value;

  if (!name || !email || !password) {
    return authMessage(
      "registerMessage",
      "সব তথ্য পূরণ করুন।"
    );
  }

  if (password.length < 6) {
    return authMessage(
      "registerMessage",
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।"
    );
  }

  if (password !== confirm) {
    return authMessage(
      "registerMessage",
      "দুটি পাসওয়ার্ড এক নয়।"
    );
  }

  try {
    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    await updateProfile(credential.user, {
      displayName: name
    });

    await set(
      ref(database, `users/${credential.user.uid}`),
      {
        uid: credential.user.uid,
        name,
        email,
        bio: "",
        photoURL: "",
        createdAt: Date.now()
      }
    );

    toast("রেজিস্ট্রেশন সফল হয়েছে।");

  } catch (error) {
    console.error(error);

    authMessage(
      "registerMessage",
      error.message || "রেজিস্ট্রেশন ব্যর্থ হয়েছে।"
    );
  }
}

async function login(event) {
  event.preventDefault();

  const email = val("loginEmail");
  const password = $("loginPassword").value;

  try {
    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    toast("লগইন সফল হয়েছে।");

  } catch (error) {
    console.error(error);

    authMessage(
      "authMessage",
      error.message || "লগইন ব্যর্থ হয়েছে।"
    );
  }
}

async function logout() {
  try {
    await signOut(auth);
    toast("লগআউট হয়েছে।");

  } catch (error) {
    console.error(error);
    toast("লগআউট ব্যর্থ হয়েছে।");
  }
}

async function resetPassword() {
  const email =
    val("resetEmail") || val("loginEmail");

  if (!email) {
    return toast("রিসেটের জন্য ইমেইল লিখুন।");
  }

  try {
    await sendPasswordResetEmail(auth, email);
    toast("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");

  } catch (error) {
    console.error(error);
    toast(error.message || "রিসেট ইমেইল পাঠানো যায়নি।");
  }
}

function togglePassword(id, button) {
  const input = $(id);
  if (!input) return;

  input.type =
    input.type === "password" ? "text" : "password";

  button.textContent =
    input.type === "password" ? "দেখুন" : "লুকান";
}

/* -------------------- EIGHT PAGE NAVIGATION -------------------- */

function showPage(page) {
  if (!PAGES.includes(page) || !state.user) return;

  state.page = page;

  document.querySelectorAll(".page[data-page]")
    .forEach(el => {
      const active = el.dataset.page === page;

      el.hidden = !active;
      el.classList.toggle("active-page", active);
    });

  document.querySelectorAll("[data-go]")
    .forEach(el => {
      el.classList.toggle(
        "active",
        el.dataset.go === page
      );
    });

  if (page === "chat") {
    subscribeChat();
  }

  if (page === "explore") {
    renderExplore();
  }

  closeMenu();
}

function navigateBy(delta) {
  const index = PAGES.indexOf(state.page);

  const next = Math.max(
    0,
    Math.min(PAGES.length - 1, index + delta)
  );

  if (next !== index) {
    showPage(PAGES[next]);
  }
}

function openMenu() {
  $("sideMenu").classList.add("open");

  $("sideMenu").setAttribute(
    "aria-hidden",
    "false"
  );

  $("menuScrim").hidden = false;

  $("menuToggle").setAttribute(
    "aria-expanded",
    "true"
  );
}

function closeMenu() {
  $("sideMenu").classList.remove("open");

  $("sideMenu").setAttribute(
    "aria-hidden",
    "true"
  );

  $("menuScrim").hidden = true;

  $("menuToggle").setAttribute(
    "aria-expanded",
    "false"
  );
}

/* -------------------- PROFILE -------------------- */

async function loadProfile() {
  if (!state.user) return;

  try {
    const snap = await get(
      ref(database, `users/${state.user.uid}`)
    );

    if (!snap.exists()) return;

    const profile = snap.val();

    $("profileName").value =
      profile.name || state.user.displayName || "";

    $("profileBio").value =
      profile.bio || "";

  } catch (error) {
    console.error(error);
  }
}

async function saveProfile(event) {
  event.preventDefault();

  if (!requireUser()) return;

  const name = val("profileName");
  const bio = val("profileBio");

  try {
    await update(
      ref(database, `users/${state.user.uid}`),
      {
        name,
        bio,
        updatedAt: Date.now()
      }
    );

    await updateProfile(state.user, {
      displayName: name
    });

    $("currentUserName").textContent =
      name || state.user.email;

    toast("প্রোফাইল সংরক্ষণ হয়েছে।");

  } catch (error) {
    console.error(error);
    toast(error.message || "প্রোফাইল সংরক্ষণ হয়নি।");
  }
}

/* -------------------- POSTS AND FEED -------------------- */

function subscribeFeed() {
  if (state.feedStop) {
    state.feedStop();
  }

  const q = query(
    ref(database, "posts"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  state.feedStop = onValue(
    q,
    snap => {
      state.posts = [];

      snap.forEach(child => {
        state.posts.push({
          id: child.key,
          ...child.val()
        });
      });

      state.posts.reverse();

      renderFeed();
    },
    error => {
      console.error(error);
      toast("ফিড পড়া যায়নি; Database Rules পরীক্ষা করুন।");
    }
  );
}

function renderFeed() {
  const feed = $("postFeed");
  if (!feed) return;

  if (!state.posts.length) {
    feed.innerHTML =
      '<p class="muted">এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি করুন।</p>';

    return;
  }

  feed.innerHTML = state.posts.map(post => {
    const liked = !!post.likes?.[state.user?.uid];

    const comments =
      Object.values(post.comments || {});

    let media = "";

    if (post.mediaURL) {
      if (post.mediaType === "image") {
        media = `
          <div class="post-media">
            <img
              src="${safe(post.mediaURL)}"
              alt="পোস্টের ছবি"
              loading="lazy"
            >
          </div>`;
      }

      else if (post.mediaType === "video") {
        media = `
          <div class="post-media">
            <video
              controls
              playsinline
              src="${safe(post.mediaURL)}"
            ></video>
          </div>`;
      }

      else if (post.mediaType === "audio") {
        media = `
          <div class="post-media">
            <audio
              controls
              src="${safe(post.mediaURL)}"
            ></audio>
          </div>`;
      }
    }

    return `
      <article
        class="post-card"
        data-post="${safe(post.id)}"
      >
        <div class="post-head">
          <strong>
            ${safe(post.author || "AYNA BOOK ব্যবহারকারী")}
          </strong>

          <button
            type="button"
            data-post-action="menu"
            data-id="${safe(post.id)}"
            aria-label="পোস্ট মেনু"
          >⋮</button>
        </div>

        <div class="post-text">
          ${safe(post.text || "")}
        </div>

        ${media}

        <div class="post-actions">
          <button
            type="button"
            data-post-action="like"
            data-id="${safe(post.id)}"
          >
            ${liked ? "❤️ পছন্দ" : "♡ লাইক"}
          </button>

          <button
            type="button"
            data-post-action="comment"
            data-id="${safe(post.id)}"
          >
            💬 মন্তব্য (${comments.length})
          </button>

          <button
            type="button"
            data-post-action="share"
            data-id="${safe(post.id)}"
          >
            ↗ শেয়ার
          </button>
        </div>

        ${comments.map(c => `
          <p>
            <strong>${safe(c.author || "ব্যবহারকারী")}:</strong>
            ${safe(c.text || "")}
          </p>
        `).join("")}

      </article>
    `;
  }).join("");
}

async function createPost(event) {
  event.preventDefault();

  if (!requireUser()) return;

  const text = val("postText");
  const file = $("postMediaFile").files[0];

  if (!text && !file) {
    return toast("লেখা বা একটি মিডিয়া ফাইল যোগ করুন।");
  }

  let media = null;

  if (file) {
    media = await uploadMedia(file);

    if (!media) return;
  }

  try {
    await push(
      ref(database, "posts"),
      {
        uid: state.user.uid,

        author:
          state.user.displayName || state.user.email,

        text,

        mediaURL: media?.url || "",
        mediaType: media?.type || "",

        likes: {},
        comments: {},

        createdAt: Date.now()
      }
    );

    $("postText").value = "";
    $("postMediaFile").value = "";

    $("uploadProgress").hidden = true;

    toast("পোস্ট প্রকাশ হয়েছে।");

  } catch (error) {
    console.error(error);
    toast(error.message || "পোস্ট প্রকাশ হয়নি।");
  }
}

async function findPost(id) {
  const local = state.posts.find(p => p.id === id);

  if (local) return local;

  const snap = await get(
    ref(database, `posts/${id}`)
  );

  return snap.exists()
    ? { id, ...snap.val() }
    : null;
}

async function likePost(id) {
  if (!requireUser()) return;

  const likeRef = ref(
    database,
    `posts/${id}/likes/${state.user.uid}`
  );

  try {
    const snap = await get(likeRef);

    if (snap.exists()) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
    }

  } catch (error) {
    console.error(error);
    toast("লাইক দেওয়া যায়নি।");
  }
}

async function commentPost(id) {
  if (!requireUser()) return;

  const text = prompt("মন্তব্য লিখুন:");

  if (!text?.trim()) return;

  try {
    await push(
      ref(database, `posts/${id}/comments`),
      {
        uid: state.user.uid,

        author:
          state.user.displayName || state.user.email,

        text: text.trim(),

        createdAt: Date.now()
      }
    );

  } catch (error) {
    console.error(error);
    toast("মন্তব্য যোগ হয়নি।");
  }
}

async function postMenu(id) {
  const post = await findPost(id);

  if (!post) {
    return toast("পোস্ট পাওয়া যায়নি।");
  }

  const own = post.uid === state.user.uid;

  const choice = prompt(
    own
      ? "পোস্ট অপশন লিখুন:\n1 = সম্পাদনা\n2 = শুধু লেখা কপি\n3 = সংরক্ষণ\n4 = মুছে ফেলুন"
      : "পোস্ট অপশন লিখুন:\n2 = শুধু লেখা কপি\n3 = সংরক্ষণ"
  );

  if (choice === "1" && own) {
    const text = prompt(
      "পোস্ট সম্পাদনা করুন:",
      post.text || ""
    );

    if (text !== null) {
      try {
        await update(
          ref(database, `posts/${id}`),
          {
            text,
            updatedAt: Date.now()
          }
        );

        toast("পোস্ট সম্পাদিত হয়েছে।");

      } catch (error) {
        console.error(error);
        toast("সম্পাদনা ব্যর্থ।");
      }
    }
  }

  else if (choice === "2") {
    try {
      await navigator.clipboard.writeText(
        post.text || ""
      );

      toast("শুধু পোস্টের লেখা কপি হয়েছে।");

    } catch (error) {
      console.error(error);
      toast("কপি করতে ব্রাউজারের অনুমতি প্রয়োজন।");
    }
  }

  else if (choice === "3") {
    try {
      await set(
        ref(database, `savedPosts/${state.user.uid}/${id}`),
        {
          postId: id,
          savedAt: Date.now()
        }
      );

      toast("পোস্ট সংরক্ষিত হয়েছে।");

    } catch (error) {
      console.error(error);
      toast("সংরক্ষণ ব্যর্থ।");
    }
  }

  else if (
    choice === "4" &&
    own &&
    confirm("নিজের পোস্টটি মুছে ফেলবেন?")
  ) {
    try {
      await remove(
        ref(database, `posts/${id}`)
      );

      toast("পোস্ট মুছে ফেলা হয়েছে।");

    } catch (error) {
      console.error(error);
      toast("মুছে ফেলা ব্যর্থ।");
    }
  }
}

async function sharePost(id) {
  const post = await findPost(id);

  if (!post) return;

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK",
        text: post.text || "",
        url: location.href
      });

    } else {
      await navigator.clipboard.writeText(
        `${post.text || ""}\n${location.href}`
      );

      toast("শেয়ার তথ্য কপি হয়েছে।");
    }

  } catch (error) {
    if (error.name !== "AbortError") {
      toast("শেয়ার করা যায়নি।");
    }
  }
}

function renderExplore() {
  $("exploreFeed").innerHTML =
    state.posts.slice(0, 20).map(p => `
      <p>
        ${safe(p.author)}:
        ${safe(p.text || "[মিডিয়া পোস্ট]")}
      </p>
    `).join("") || "এখনো কোনো পোস্ট নেই।";
}

/* -------------------- MEDIA UPLOAD -------------------- */

async function uploadMedia(file) {
  if (!requireUser() || !file) return null;

  const kind =
    file.type.startsWith("image/") ? "image" :
    file.type.startsWith("video/") ? "video" :
    file.type.startsWith("audio/") ? "audio" : "";

  const max =
    kind === "image" ? 20 :
    kind === "video" ? 100 :
    30;

  if (!kind) {
    toast("শুধু ছবি, অডিও বা ভিডিও ফাইল দিন।");
    return null;
  }

  if (file.size > max * 1024 * 1024) {
    toast(`ফাইল ${max} MB-এর মধ্যে রাখুন।`);
    return null;
  }

  const progress = $("uploadProgress");

  progress.hidden = false;
  progress.value = 0;

  try {
    const path =
      `media/${state.user.uid}/${Date.now()}_${file.name.replace(/[^a-z0-9._-]/gi, "_")}`;

    const task = uploadBytesResumable(
      storageRef(storage, path),
      file
    );

    return await new Promise((resolve, reject) => {
      task.on(
        "state_changed",

        snap => {
          progress.value = Math.round(
            100 * snap.bytesTransferred / snap.totalBytes
          );
        },

        reject,

        async () => {
          resolve({
            url: await getDownloadURL(task.snapshot.ref),
            type: kind
          });
        }
      );
    });

  } catch (error) {
    console.error("Storage upload failed", error);

    toast(
      "মিডিয়া আপলোড ব্যর্থ। Storage চালু আছে কি না এবং Storage Rules পরীক্ষা করুন।"
    );

    progress.hidden = true;

    return null;
  }
}

/* -------------------- FRIENDS -------------------- */

async function searchFriends() {
  if (!requireUser()) return;

  const term = val("friendSearch").toLowerCase();

  if (!term) {
    return toast("খোঁজার জন্য নাম বা ইমেইল লিখুন।");
  }

  try {
    const snap = await get(
      ref(database, "users")
    );

    const found = [];

    snap.forEach(child => {
      const user = child.val();

      const searchText =
        `${user.name || ""} ${user.email || ""}`
          .toLowerCase();

      if (
        child.key !== state.user.uid &&
        searchText.includes(term)
      ) {
        found.push({
          uid: child.key,
          ...user
        });
      }
    });

    $("friendResults").innerHTML =
      found.length
        ? found.map(user => `
            <div class="friend-result">
              <span>
                ${safe(user.name || user.email)}
              </span>

              <button
                type="button"
                data-friend-id="${safe(user.uid)}"
              >
                অনুরোধ পাঠান
              </button>
            </div>
          `).join("")
        : "<p>কাউকে পাওয়া যায়নি।</p>";

  } catch (error) {
    console.error(error);
    toast("ব্যবহারকারী খোঁজা যায়নি; Database Rules পরীক্ষা করুন।");
  }
}

async function addFriend(uid) {
  if (!requireUser() || uid === state.user.uid) return;

  try {
    await set(
      ref(
        database,
        `friendRequests/${uid}/${state.user.uid}`
      ),
      {
        uid: state.user.uid,

        name:
          state.user.displayName || state.user.email,

        createdAt: Date.now()
      }
    );

    toast("বন্ধু অনুরোধ পাঠানো হয়েছে।");

  } catch (error) {
    console.error(error);
    toast("অনুরোধ পাঠানো যায়নি।");
  }
}

/* -------------------- GLOBAL CHAT -------------------- */

function subscribeChat() {
  if (state.chatStop) {
    state.chatStop();
  }

  const q = query(
    ref(database, "chats/global/messages"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  state.chatStop = onValue(
    q,
    snap => {
      const messages = [];

      snap.forEach(child => {
        messages.push(child.val());
      });

      $("chatMessages").innerHTML =
        messages.map(message => `
          <div class="chat-message">
            <strong>
              ${safe(message.author || "ব্যবহারকারী")}
            </strong>

            <p>${safe(message.text || "")}</p>
          </div>
        `).join("");

      $("chatMessages").scrollTop =
        $("chatMessages").scrollHeight;
    },

    error => {
      console.error(error);
      toast("চ্যাট লোড হয়নি; Database Rules পরীক্ষা করুন।");
    }
  );
}

async function sendChat(event) {
  event.preventDefault();

  if (!requireUser()) return;

  const text = val("chatMessage");

  if (!text) return;

  try {
    await push(
      ref(database, "chats/global/messages"),
      {
        uid: state.user.uid,

        author:
          state.user.displayName || state.user.email,

        text,

        createdAt: Date.now()
      }
    );

    $("chatMessage").value = "";

  } catch (error) {
    console.error(error);
    toast("মেসেজ পাঠানো যায়নি।");
  }
}

/* -------------------- EVENT CONNECTIONS -------------------- */

$("showLoginButton").addEventListener(
  "click",
  () => showAuthMode("login")
);

$("showRegisterButton").addEventListener(
  "click",
  () => showAuthMode("register")
);

$("loginForm").addEventListener(
  "submit",
  login
);

$("registerForm").addEventListener(
  "submit",
  register
);

$("resetPasswordButton").addEventListener(
  "click",
  resetPassword
);

$("postForm").addEventListener(
  "submit",
  createPost
);

$("profileForm").addEventListener(
  "submit",
  saveProfile
);

$("chatForm").addEventListener(
  "submit",
  sendChat
);

$("searchFriendsButton").addEventListener(
  "click",
  searchFriends
);

$("menuToggle").addEventListener(
  "click",
  openMenu
);

$("closeMenu").addEventListener(
  "click",
  closeMenu
);

$("menuScrim").addEventListener(
  "click",
  closeMenu
);

$("logoutButton").addEventListener(
  "click",
  logout
);

$("logoutMainButton").addEventListener(
  "click",
  logout
);

$("logoutSettingsButton").addEventListener(
  "click",
  logout
);

$("pickMediaButton").addEventListener(
  "click",
  () => $("postMediaFile").click()
);

$("mediaPickFromPage").addEventListener(
  "click",
  () => {
    showPage("home");
    $("postMediaFile").click();
  }
);

$("postMediaFile").addEventListener(
  "change",
  event => {
    if (event.target.files[0]) {
      toast(`নির্বাচিত: ${event.target.files[0].name}`);
    }
  }
);

$("themeSelect").addEventListener(
  "change",
  event => {
    document.body.classList.toggle(
      "high-contrast",
      event.target.value === "contrast"
    );
  }
);

document.addEventListener("click", event => {
  const nav = event.target.closest("[data-go]");

  if (nav) {
    event.preventDefault();
    showPage(nav.dataset.go);
    return;
  }

  const passwordButton =
    event.target.closest("[data-password-toggle]");

  if (passwordButton) {
    togglePassword(
      passwordButton.dataset.passwordToggle,
      passwordButton
    );
    return;
  }

  const post =
    event.target.closest("[data-post-action]");

  if (post) {
    const id = post.dataset.id;

    const actions = {
      like: likePost,
      comment: commentPost,
      menu: postMenu,
      share: sharePost
    };

    (actions[post.dataset.postAction] || (() => {}))(id);

    return;
  }

  const friend =
    event.target.closest("[data-friend-id]");

  if (friend) {
    addFriend(friend.dataset.friendId);
  }
});

/* -------------------- FOUR-DIRECTION SWIPE -------------------- */

const gestureArea = $("appShell");

gestureArea.addEventListener(
  "touchstart",
  event => {
    if (
      event.target.closest(
        "input,textarea,select,button,video,audio"
      )
    ) return;

    const touch = event.changedTouches[0];

    state.touchX = touch.clientX;
    state.touchY = touch.clientY;
  },
  { passive: true }
);

gestureArea.addEventListener(
  "touchend",
  event => {
    if (
      event.target.closest(
        "input,textarea,select,button,video,audio"
      )
    ) return;

    const touch = event.changedTouches[0];

    const dx = touch.clientX - state.touchX;
    const dy = touch.clientY - state.touchY;

    if (
      Math.max(Math.abs(dx), Math.abs(dy)) < 95
    ) return;

    // Left/up = next page.
    // Right/down = previous page.

    if (Math.abs(dx) >= Math.abs(dy)) {
      navigateBy(dx < 0 ? 1 : -1);
    } else {
      navigateBy(dy < 0 ? 1 : -1);
    }
  },
  { passive: true }
);

/* -------------------- FIREBASE AUTH LIFECYCLE -------------------- */

onAuthStateChanged(auth, async user => {
  state.user = user || null;

  setConnection(!!user);

  setAuthenticatedUI(user);

  if (user) {
    if (state.feedStop) {
      state.feedStop();
    }

    subscribeFeed();

    await loadProfile();

  } else {
    if (state.feedStop) {
      state.feedStop();
      state.feedStop = null;
    }

    if (state.chatStop) {
      state.chatStop();
      state.chatStop = null;
    }

    $("postFeed").innerHTML = "";
  }
});

setConnection(false);

showAuthMode("login");