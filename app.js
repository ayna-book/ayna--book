
// ==========================================
// AYNA BOOK - FIREBASE SOCIAL MEDIA APP
// ==========================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  push,
  set,
  get,
  update,
  onValue,
  query,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";

import {
  getAnalytics,
  isSupported
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-analytics.js";

// FIREBASE CONFIGURATION
const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// INITIALIZE FIREBASE
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const storage = getStorage(app);

isSupported().then(ok => {
  if (ok) getAnalytics(app);
}).catch(console.error);

let currentUser = null;
let feedUnsub = null;
let messageUnsub = null;

const $ = id => document.getElementById(id);

const say = (id, message) => {
  const el = $(id);
  if (el) el.textContent = message;
};

const clean = value => String(value ?? "").trim();

function requireUser() {
  if (!currentUser) {
    alert("আগে Login করুন।");
    showPage("settings");
    return false;
  }
  return true;
}

function showPage(name) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.toggle("active", page.id === `page-${name}`);
  });

  document.querySelectorAll("[data-page]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === name);
  });

  closeDrawer();
}

function openDrawer() {
  $("drawer").classList.add("open");
  $("drawerBack").classList.add("open");
}

function closeDrawer() {
  $("drawer").classList.remove("open");
  $("drawerBack").classList.remove("open");
}

// NAVIGATION
document.querySelectorAll("[data-page]").forEach(btn => {
  btn.addEventListener("click", () => showPage(btn.dataset.page));
});

$("menuBtn").addEventListener("click", openDrawer);
$("closeMenu").addEventListener("click", closeDrawer);
$("drawerBack").addEventListener("click", closeDrawer);
$("brandHome").addEventListener("click", () => showPage("feed"));

// FIREBASE CONNECTION STATUS
onValue(ref(db, ".info/connected"), snap => {
  const online = snap.val() === true;

  say(
    "connectionText",
    online ? "Firebase connected" : "Firebase offline"
  );

  say(
    "drawerConnection",
    online ? "Firebase: Connected ✓" : "Firebase: Disconnected"
  );

  say(
    "serviceStatus",
    online ? "Database connection: OK" : "Database unavailable"
  );
});

// AUTHENTICATION STATE
onAuthStateChanged(auth, user => {
  currentUser = user;

  if (user) {
    say("authStatus", "Logged in: " + user.email);
    say("authMessage", "Login successful!");

    loadProfile();
    listenFeed();
    listenNotifications();
    loadFriendsGroups();

  } else {
    say("authStatus", "আপনি Login করেননি।");
    say("authMessage", "Login অথবা Register করুন।");

    if (feedUnsub) {
      feedUnsub();
      feedUnsub = null;
    }

    if (messageUnsub) {
      messageUnsub();
      messageUnsub = null;
    }

    $("feedList").textContent = "Login করে পোস্ট দেখুন।";
  }
});

// REGISTER
$("registerBtn").addEventListener("click", async () => {
  const name = clean($("authName").value);
  const email = clean($("authEmail").value);
  const password = $("authPassword").value;

  if (!name || !email || password.length < 6) {
    return say("authMessage", "সঠিক তথ্য প্রদান করুন।");
  }

  try {
    const cred = await createUserWithEmailAndPassword(
      auth, email, password
    );

    await updateProfile(cred.user, {
      displayName: name
    });

    await set(ref(db, `users/${cred.user.uid}`), {
      name,
      email,
      bio: "",
      photoURL: "",
      createdAt: serverTimestamp()
    });

    say("authMessage", "Registration সফল হয়েছে!");

  } catch (error) {
    say("authMessage", error.message);
  }
});

// LOGIN
$("loginBtn").addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      clean($("authEmail").value),
      $("authPassword").value
    );
  } catch (error) {
    say("authMessage", error.message);
  }
});

// LOGOUT
$("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    alert(error.message);
  }
});

// PASSWORD RESET
$("resetBtn").addEventListener("click", async () => {
  const email = clean($("authEmail").value);

  if (!email) {
    return say("authMessage", "Email লিখুন।");
  }

  try {
    await sendPasswordResetEmail(auth, email);
    say("authMessage", "Reset email পাঠানো হয়েছে!");
  } catch (error) {
    say("authMessage", error.message);
  }
});

// FIREBASE STORAGE UPLOAD
$("uploadMedia").addEventListener("click", async () => {
  if (!requireUser()) return;

  const file = $("mediaFile").files?.[0];

  if (!file) {
    return say("postStatus", "ছবি অথবা ভিডিও নির্বাচন করুন।");
  }

  if (file.size > 100 * 1024 * 1024) {
    return say("postStatus", "সর্বোচ্চ ১০০ MB ফাইল আপলোড করুন।");
  }

  if (!file.type.startsWith("image/") &&
      !file.type.startsWith("video/")) {
    return say("postStatus", "শুধু ছবি ও ভিডিও আপলোড করা যাবে।");
  }

  try {
    say("postStatus", "Uploading...");

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    const path =
      `uploads/${currentUser.uid}/${Date.now()}_${safeName}`;

    const fileRef = storageRef(storage, path);

    await uploadBytes(fileRef, file, {
      contentType: file.type
    });

    const url = await getDownloadURL(fileRef);

    if (file.type.startsWith("image/")) {
      $("postImage").value = url;
    } else {
      $("postVideo").value = url;
    }

    say("postStatus", "Upload successful! এখন Publish করুন।");

  } catch (error) {
    say("postStatus", error.message);
  }
});

// SOCIAL FEED
function listenFeed() {
  if (feedUnsub) feedUnsub();

  const feedQuery = query(
    ref(db, "posts"),
    limitToLast(80)
  );

  feedUnsub = onValue(feedQuery, snap => {
    const posts = [];

    snap.forEach(child => {
      posts.push({
        id: child.key,
        ...child.val()
      });
    });

    posts.reverse();

    $("feedList").innerHTML = posts.length
      ? posts.map(renderPost).join("")
      : "এখনো কোনো পোস্ট নেই।";

    document.querySelectorAll("[data-like]").forEach(btn => {
      btn.addEventListener("click", () => likePost(btn.dataset.like));
    });

    document.querySelectorAll("[data-comment]").forEach(btn => {
      btn.addEventListener("click", () => commentPost(btn.dataset.comment));
    });

    document.querySelectorAll("[data-share]").forEach(btn => {
      btn.addEventListener("click", () => sharePost(btn.dataset.share));
    });

  }, error => say("postStatus", error.message));
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function renderPost(post) {
  let media = "";

  if (post.imageURL) {
    media = `<img class="post-media"
      src="${escapeHTML(post.imageURL)}"
      alt="Post image">`;
  }

  if (post.videoURL) {
    media = `<video class="post-media"
      controls src="${escapeHTML(post.videoURL)}"></video>`;
  }

  return `
    <article class="post">
      <strong>${escapeHTML(post.authorName || "AYNA BOOK User")}</strong>

      <p>${escapeHTML(post.text || "")}</p>

      ${media}

      <div class="muted">
        Likes: ${Number(post.likeCount || 0)}
      </div>

      <div class="actions">
        <button class="square" data-like="${escapeHTML(post.id)}">
          ♥<small>LIKE</small>
        </button>

        <button class="square" data-comment="${escapeHTML(post.id)}">
          ✎<small>COMMENT</small>
        </button>

        <button class="square" data-share="${escapeHTML(post.id)}">
          ↗<small>SHARE</small>
        </button>
      </div>
    </article>
  `;
}

// PUBLISH POST
$("publishPost").addEventListener("click", async () => {
  if (!requireUser()) return;

  const text = clean($("postText").value);
  const imageURL = clean($("postImage").value);
  const videoURL = clean($("postVideo").value);

  if (!text && !imageURL && !videoURL) {
    return say("postStatus", "পোস্ট লিখুন অথবা মিডিয়া দিন।");
  }

  try {
    await set(push(ref(db, "posts")), {
      text,
      imageURL,
      videoURL,
      authorUid: currentUser.uid,
      authorName: currentUser.displayName || currentUser.email,
      likeCount: 0,
      createdAt: serverTimestamp()
    });

    $("postText").value = "";
    $("postImage").value = "";
    $("postVideo").value = "";

    say("postStatus", "Post Published Successfully!");

  } catch (error) {
    say("postStatus", error.message);
  }
});

// CLEAR POST
$("clearPost").addEventListener("click", () => {
  ["postText", "postImage", "postVideo"].forEach(id => {
    $(id).value = "";
  });
});

// LIKE
async function likePost(id) {
  if (!requireUser()) return;

  try {
    const likeRef = ref(
      db,
      `posts/${id}/likes/${currentUser.uid}`
    );

    const snap = await get(likeRef);

    if (snap.exists()) {
      await set(likeRef, null);
    } else {
      await set(likeRef, true);
    }

    const likes = await get(ref(db, `posts/${id}/likes`));

    await update(ref(db, `posts/${id}`), {
      likeCount: likes.exists()
        ? Object.keys(likes.val()).length
        : 0
    });

  } catch (error) {
    alert(error.message);
  }
}

// COMMENT
async function commentPost(id) {
  if (!requireUser()) return;

  const text = clean(prompt("আপনার মন্তব্য লিখুন:"));

  if (!text) return;

  try {
    await set(push(ref(db, `comments/${id}`)), {
      text,
      uid: currentUser.uid,
      name: currentUser.displayName || currentUser.email,
      createdAt: serverTimestamp()
    });

    alert("Comment added!");

  } catch (error) {
    alert(error.message);
  }
}

// SHARE
async function sharePost(id) {
  const url = `${location.origin}${location.pathname}#post-${id}`;

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK",
        url
      });
    } else {
      await navigator.clipboard.writeText(url);
      alert("Link copied!");
    }
  } catch (error) {
    console.warn(error);
  }
}

// AI API CONNECTION
async function callAI(prompt, context = {}) {
  const endpoint = clean($("aiEndpoint").value);

  if (!endpoint) {
    throw new Error(
      "AI API Endpoint সেট করুন।"
    );
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      prompt,
      context,
      app: "AYNA BOOK"
    })
  });

  if (!response.ok) {
    throw new Error(`AI Server Error: ${response.status}`);
  }

  const data = await response.json();

  return data.text || data.reply || data.output ||
    JSON.stringify(data);
}

// AI POST WRITER
$("aiWrite").addEventListener("click", async () => {
  try {
    say("postStatus", "AI Writing...");

    $("postText").value = await callAI(
      "একটি সুন্দর বাংলা সামাজিক যোগাযোগমাধ্যমের পোস্ট লিখুন: " +
      clean($("postText").value)
    );

    say("postStatus", "AI Draft তৈরি হয়েছে।");

  } catch (error) {
    say("postStatus", error.message);
  }
});

// AI ASSISTANT
$("runAI").addEventListener("click", async () => {
  try {
    $("aiOutput").textContent = "AI Working...";

    $("aiOutput").textContent = await callAI(
      clean($("aiPrompt").value)
    );

  } catch (error) {
    $("aiOutput").textContent = error.message;
  }
});

// PROFILE
async function loadProfile() {
  if (!currentUser) return;

  try {
    const snap = await get(
      ref(db, `users/${currentUser.uid}`)
    );

    if (snap.exists()) {
      const p = snap.val();

      $("profileName").value = p.name || "";
      $("profileBio").value = p.bio || "";
      $("profilePhoto").value = p.photoURL || "";
    }

  } catch (error) {
    say("profileStatus", error.message);
  }
}

// SAVE PROFILE
$("saveProfile").addEventListener("click", async () => {
  if (!requireUser()) return;

  const name = clean($("profileName").value);
  const bio = clean($("profileBio").value);
  const photoURL = clean($("profilePhoto").value);

  try {
    await update(
      ref(db, `users/${currentUser.uid}`),
      {
        name,
        bio,
        photoURL,
        updatedAt: serverTimestamp()
      }
    );

    if (name) {
      await updateProfile(currentUser, {
        displayName: name
      });
    }

    say("profileStatus", "Profile Saved!");

  } catch (error) {
    say("profileStatus", error.message);
  }
});

// AI BIO
$("aiBio").addEventListener("click", async () => {
  try {
    $("profileBio").value = await callAI(
      "এই নামের জন্য সুন্দর বাংলা Profile Bio লিখুন: " +
      clean($("profileName").value)
    );

  } catch (error) {
    say("profileStatus", error.message);
  }
});

// FRIEND REQUEST
$("addFriend").addEventListener("click", async () => {
  if (!requireUser()) return;

  const email = clean($("friendEmail").value).toLowerCase();

  if (!email) return;

  try {
    await set(
      push(ref(db, `friendRequests/${currentUser.uid}`)),
      {
        email,
        status: "pending",
        createdAt: serverTimestamp()
      }
    );

    $("friendEmail").value = "";
    say("friendsList", "Friend Request Sent!");

  } catch (error) {
    say("friendsList", error.message);
  }
});

// CREATE GROUP
$("createGroup").addEventListener("click", async () => {
  if (!requireUser()) return;

  const name = clean($("groupName").value);

  if (!name) return;

  try {
    await set(push(ref(db, "groups")), {
      name,
      ownerUid: currentUser.uid,
      members: {
        [currentUser.uid]: true
      },
      createdAt: serverTimestamp()
    });

    $("groupName").value = "";
    say("groupsList", "Group Created!");

  } catch (error) {
    say("groupsList", error.message);
  }
});

// FRIENDS AND GROUPS LIST
function loadFriendsGroups() {
  if (!currentUser) return;

  onValue(
    ref(db, `friendRequests/${currentUser.uid}`),
    snap => {
      const values = [];

      snap.forEach(child => values.push(child.val()));

      $("friendsList").textContent = values.length
        ? values.map(v => `${v.email} (${v.status})`).join(" • ")
        : "No friend requests.";
    }
  );

  onValue(ref(db, "groups"), snap => {
    const values = [];

    snap.forEach(child => {
      const v = child.val();

      if (
        v.ownerUid === currentUser.uid ||
        v.members?.[currentUser.uid]
      ) {
        values.push(v.name);
      }
    });

    $("groupsList").textContent = values.length
      ? values.join(" • ")
      : "No groups.";
  });
}

// MESSENGER
function chatPath(a, b) {
  return `chats/${[a, b].sort().join("_")}`;
}

$("chatUid").addEventListener("change", () => {
  if (!requireUser()) return;

  const other = clean($("chatUid").value);

  if (!other) return;

  if (messageUnsub) messageUnsub();

  const chatRef = ref(
    db,
    chatPath(currentUser.uid, other)
  );

  messageUnsub = onValue(
    query(chatRef, limitToLast(100)),
    snap => {
      const rows = [];

      snap.forEach(child => rows.push(child.val()));

      $("messagesList").innerHTML = rows.map(m => `
        <div class="list-item">
          <b>${escapeHTML(m.senderName || m.senderUid)}</b>:
          ${escapeHTML(m.text)}
        </div>
      `).join("") || "No messages.";

    }
  );
});

// SEND MESSAGE
$("sendMessage").addEventListener("click", async () => {
  if (!requireUser()) return;

  const other = clean($("chatUid").value);
  const text = clean($("messageText").value);

  if (!other || !text) {
    return alert("UID ও Message লিখুন।");
  }

  try {
    await set(
      push(ref(db, chatPath(currentUser.uid, other))),
      {
        senderUid: currentUser.uid,
        senderName: currentUser.displayName || currentUser.email,
        text,
        createdAt: serverTimestamp()
      }
    );

    $("messageText").value = "";

  } catch (error) {
    alert(error.message);
  }
});

// AI MESSAGE REPLY
$("aiReply").addEventListener("click", async () => {
  try {
    $("messageText").value = await callAI(
      "এই বার্তার ভদ্র বাংলা উত্তর লিখুন: " +
      clean($("messageText").value)
    );
  } catch (error) {
    alert(error.message);
  }
});

// MEDIA PUBLISH
$("publishMedia").addEventListener("click", async () => {
  if (!requireUser()) return;

  const title = clean($("mediaTitle").value);
  const url = clean($("mediaUrl").value);

  if (!title || !/^https?:\/\//i.test(url)) {
    return alert("Title এবং সঠিক Media URL দিন।");
  }

  try {
    await set(push(ref(db, "media")), {
      title,
      url,
      ownerUid: currentUser.uid,
      createdAt: serverTimestamp()
    });

    $("mediaTitle").value = "";
    $("mediaUrl").value = "";

  } catch (error) {
    alert(error.message);
  }
});

// MEDIA PLAYER
function playUrl(url) {
  if (!/^https?:\/\//i.test(url)) {
    return alert("সঠিক Media URL দিন।");
  }

  const video = $("videoPlayer");
  const audio = $("audioPlayer");

  if (/\.(mp3|m4a|aac|ogg|wav)(\?|$)/i.test(url)) {
    video.classList.add("hide");
    audio.classList.remove("hide");
    audio.src = url;
    audio.play().catch(console.warn);

  } else {
    audio.classList.add("hide");
    video.classList.remove("hide");
    video.src = url;
    video.play().catch(console.warn);
  }
}

$("playMedia").addEventListener("click", () => {
  playUrl(clean($("mediaUrl").value));
});

// LOAD MEDIA
onValue(query(ref(db, "media"), limitToLast(50)), snap => {
  const rows = [];

  snap.forEach(child => {
    rows.push(child.val());
  });

  rows.reverse();

  $("mediaList").innerHTML = rows.map(m => `
    <div class="list-item">
      <b>${escapeHTML(m.title)}</b><br>
      <button class="square"
        data-play-url="${escapeHTML(m.url)}">
        ▶<small>PLAY</small>
      </button>
    </div>
  `).join("");

  document.querySelectorAll("[data-play-url]").forEach(btn => {
    btn.addEventListener("click", () => {
      playUrl(btn.dataset.playUrl);
    });
  });
});

// NOTIFICATIONS
function listenNotifications() {
  onValue(
    query(
      ref(db, `notifications/${currentUser.uid}`),
      limitToLast(50)
    ),
    snap => {
      const rows = [];

      snap.forEach(child => rows.push(child.val()));

      $("notificationList").innerHTML = rows.map(n => `
        <div class="list-item">
          ${escapeHTML(n.text || "Notification")}
        </div>
      `).join("") || "No notifications.";
    }
  );
}

// DARK / LIGHT MODE
$("themeToggle").addEventListener("click", () => {
  const next =
    document.body.dataset.theme === "dark"
      ? "light"
      : "dark";

  document.body.dataset.theme = next;

  localStorage.setItem("ayna-theme", next);
});

// FONT SIZE
$("fontToggle").addEventListener("click", () => {
  const current = Number(
    document.documentElement.dataset.fontScale || 1
  );

  const next = current >= 1.25 ? 1 : current + 0.1;

  document.documentElement.dataset.fontScale = next;

  document.documentElement.style.fontSize =
    `${next * 100}%`;
});

// RESTORE THEME
const savedTheme = localStorage.getItem("ayna-theme");

if (savedTheme) {
  document.body.dataset.theme = savedTheme;
}

console.log("AYNA BOOK Firebase App Initialized!");
