
import { initializeApp } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set,
  get,
  push,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

/* আপনার Firebase project configuration */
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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

let currentUser = null;
let feedUnsubscribe = null;
let chatUnsubscribe = null;
let activeChatId = null;
let activeChatPartner = null;

const $ = id => document.getElementById(id);

const announce = message => {
  $("appAnnouncement").textContent = message;
};

function status(id, message) {
  const el = $(id);
  if (el) el.textContent = message;
}

function safeText(value) {
  return String(value ?? "");
}

function validHttpsURL(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট রয়েছে।",
    "auth/invalid-email": "ইমেইল ঠিক নয়।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "PERMISSION_DENIED": "Firebase Database Rules অনুমতি দেয়নি।",
    "NETWORK_ERROR": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };
  return messages[error?.code] || error?.message || "কাজটি সম্পন্ন হয়নি।";
}

/* PAGE NAVIGATION */
const pages = [
  "feed", "profile", "friends", "chat",
  "media", "ai", "notifications", "settings"
];

function showPage(page) {
  if (!pages.includes(page)) return;

  document.querySelectorAll("[data-page]").forEach(section => {
    const active = section.dataset.page === page;
    section.hidden = !active;
    section.classList.toggle("active", active);
  });

  document.querySelectorAll("[data-nav]").forEach(button => {
    button.classList.toggle("active", button.dataset.nav === page);
  });

  closeDrawer();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-nav]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.nav));
});

document.querySelectorAll("[data-page]").forEach(() => {});

document.querySelectorAll(".drawer [data-page]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

/* DRAWER */
function openDrawer() {
  $("sideDrawer").classList.add("open");
  $("drawerOverlay").classList.add("open");
}

function closeDrawer() {
  $("sideDrawer").classList.remove("open");
  $("drawerOverlay").classList.remove("open");
}

$("menuToggle").addEventListener("click", openDrawer);
$("closeDrawer").addEventListener("click", closeDrawer);
$("drawerOverlay").addEventListener("click", closeDrawer);

/* FAST HORIZONTAL SWIPE */
let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;

const swipePages = ["feed", "profile", "friends", "chat", "media", "ai"];

document.addEventListener("touchstart", event => {
  if (event.touches.length !== 1) return;
  touchStartX = event.touches[0].clientX;
  touchStartY = event.touches[0].clientY;
  touchStartTime = Date.now();
}, { passive: true });

document.addEventListener("touchend", event => {
  if (!touchStartTime || !event.changedTouches.length) return;

  const dx = event.changedTouches[0].clientX - touchStartX;
  const dy = event.changedTouches[0].clientY - touchStartY;
  const duration = Date.now() - touchStartTime;
  touchStartTime = 0;

  const target = event.target;
  if (target.closest("input, textarea, button, video, audio, select, a")) return;
  if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
  if (duration > 650) return;

  const active = document.querySelector(".page.active");
  const current = active?.dataset.page;
  const index = swipePages.indexOf(current);
  if (index < 0) return;

  const next = dx < 0 ? index + 1 : index - 1;
  if (swipePages[next]) showPage(swipePages[next]);
}, { passive: true });

/* AUTH: REGISTER */
$("registerForm").addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;

  if (!name || !email || password.length < 6) {
    status("authMessage", "সঠিক তথ্য দিন। পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
    return;
  }

  try {
    const credential = await createUserWithEmailAndPassword(
      auth, email, password
    );

    await updateProfile(credential.user, { displayName: name });

    await set(ref(db, `users/${credential.user.uid}`), {
      uid: credential.user.uid,
      displayName: name,
      email,
      bio: "",
      photoURL: "",
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    status("authMessage", "অ্যাকাউন্ট তৈরি হয়েছে।");
  } catch (error) {
    status("authMessage", friendlyError(error));
  }
});

/* AUTH: LOGIN */
$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    await signInWithEmailAndPassword(
      auth,
      $("loginEmail").value.trim(),
      $("loginPassword").value
    );
    status("authMessage", "লগইন সফল হয়েছে।");
  } catch (error) {
    status("authMessage", friendlyError(error));
  }
});

/* AUTH: LOGOUT */
async function logout() {
  try {
    await signOut(auth);
  } catch (error) {
    alert(friendlyError(error));
  }
}

$("logoutBtn").addEventListener("click", logout);

/* USER SESSION */
onAuthStateChanged(auth, async user => {
  currentUser = user;

  $("authPanel").hidden = !!user;
  $("appPanel").hidden = !user;

  if (!user) {
    stopListeners();
    $("drawerUser").textContent = "অতিথি ব্যবহারকারী";
    $("connectionStatus").textContent = "Offline";
    return;
  }

  $("drawerUser").textContent = user.displayName || user.email;

  try {
    const snapshot = await get(ref(db, `users/${user.uid}`));
    const profile = snapshot.val() || {};

    $("editProfileName").value =
      profile.displayName || user.displayName || "";
    $("editProfileBio").value = profile.bio || "";
    $("profileEmail").textContent = user.email || "";
  } catch (error) {
    status("profileStatus", friendlyError(error));
  }

  startFeedListener();
});

/* FIREBASE CONNECTION STATUS */
onValue(ref(db, ".info/connected"), snapshot => {
  const connected = snapshot.val() === true;
  $("connectionStatus").textContent = connected ? "Online" : "Offline";
  $("connectionStatus").setAttribute(
    "aria-label",
    connected ? "Firebase সংযুক্ত" : "Firebase সংযোগ বিচ্ছিন্ন"
  );
});

/* POST CREATE */
$("createPost").addEventListener("click", async () => {
  if (!currentUser) {
    status("postStatus", "পোস্ট করতে লগইন করুন।");
    return;
  }

  const text = $("postText").value.trim();
  const imageURL = $("postImageURL").value.trim();
  const audioURL = $("postAudioURL").value.trim();
  const videoURL = $("postVideoURL").value.trim();

  if (!text && !imageURL && !audioURL && !videoURL) {
    status("postStatus", "লেখা অথবা মিডিয়া URL দিন।");
    return;
  }

  if (![imageURL, audioURL, videoURL].every(validHttpsURL)) {
    status("postStatus", "শুধু সঠিক HTTPS URL ব্যবহার করুন।");
    return;
  }

  const button = $("createPost");
  button.disabled = true;
  status("postStatus", "পোস্ট প্রকাশ হচ্ছে...");

  try {
    const postRef = push(ref(db, "posts"));

    await set(postRef, {
      postId: postRef.key,
      uid: currentUser.uid,
      authorName: currentUser.displayName || "AYNA BOOK ব্যবহারকারী",
      text,
      imageURL,
      audioURL,
      videoURL,
      createdAt: Date.now()
    });

    $("postText").value = "";
    $("postImageURL").value = "";
    $("postAudioURL").value = "";
    $("postVideoURL").value = "";

    status("postStatus", "পোস্ট সফলভাবে প্রকাশ হয়েছে।");
    announce("আপনার পোস্ট প্রকাশ হয়েছে।");
  } catch (error) {
    status("postStatus", friendlyError(error));
  } finally {
    button.disabled = false;
  }
});

/* FEED LISTENER */
function startFeedListener() {
  if (feedUnsubscribe) feedUnsubscribe();

  const postsQuery = query(
    ref(db, "posts"),
    orderByChild("createdAt"),
    limitToLast(100)
  );

  feedUnsubscribe = onValue(postsQuery, snapshot => {
    const feed = $("feedList");
    feed.replaceChildren();

    const posts = [];
    snapshot.forEach(child => posts.push(child.val()));
    posts.reverse();

    if (!posts.length) {
      feed.textContent = "এখনো কোনো পোস্ট নেই।";
      return;
    }

    posts.forEach(post => renderPost(feed, post));
  }, error => {
    status("postStatus", friendlyError(error));
  });
}

/* SAFE POST RENDERING */
function renderPost(container, post) {
  const card = document.createElement("article");
  card.className = "post-card";

  const header = document.createElement("div");
  header.className = "post-header";

  const author = document.createElement("strong");
  author.textContent = post.authorName || "AYNA BOOK ব্যবহারকারী";

  const date = document.createElement("span");
  date.className = "post-date";
  date.textContent = post.createdAt
    ? new Date(post.createdAt).toLocaleString("bn-BD")
    : "";

  header.append(author, date);
  card.append(header);

  if (post.text) {
    const content = document.createElement("p");
    content.className = "post-content";
    content.textContent = post.text;
    card.append(content);
  }

  if (validHttpsURL(post.imageURL) && post.imageURL) {
    const image = document.createElement("img");
    image.src = post.imageURL;
    image.alt = "পোস্টের ছবি";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    card.append(image);
  }

  if (validHttpsURL(post.audioURL) && post.audioURL) {
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = post.audioURL;
    card.append(audio);
  }

  if (validHttpsURL(post.videoURL) && post.videoURL) {
    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = post.videoURL;
    card.append(video);
  }

  if (currentUser && post.uid === currentUser.uid) {
    const deleteButton = document.createElement("button");
    deleteButton.textContent = "নিজের পোস্ট মুছুন";
    deleteButton.addEventListener("click", async () => {
      if (!confirm("আপনি কি পোস্টটি মুছতে চান?")) return;
      try {
        await remove(ref(db, `posts/${post.postId}`));
      } catch (error) {
        alert(friendlyError(error));
      }
    });
    card.append(deleteButton);
  }

  container.append(card);
}

/* PROFILE UPDATE */
$("saveProfile").addEventListener("click", async () => {
  if (!currentUser) return;

  const displayName = $("editProfileName").value.trim();
  const bio = $("editProfileBio").value.trim();

  if (!displayName) {
    status("profileStatus", "নাম লিখুন।");
    return;
  }

  try {
    await updateProfile(currentUser, { displayName });

    await update(ref(db, `users/${currentUser.uid}`), {
      displayName,
      bio,
      updatedAt: Date.now()
    });

    $("drawerUser").textContent = displayName;
    status("profileStatus", "প্রোফাইল আপডেট হয়েছে।");
  } catch (error) {
    status("profileStatus", friendlyError(error));
  }
});

/* MEDIA VIEWER */
$("loadMedia").addEventListener("click", () => {
  const url = $("mediaURL").value.trim();
  const preview = $("mediaPreview");
  preview.replaceChildren();

  if (!url || !validHttpsURL(url)) {
    status("mediaStatus", "সঠিক HTTPS URL দিন।");
    return;
  }

  const pathname = new URL(url).pathname.toLowerCase();

  if (/\.(mp4|webm|ogg|mov)$/.test(pathname)) {
    const video = document.createElement("video");
    video.src = url;
    video.controls = true;
    video.playsInline = true;
    video.style.width = "100%";
    preview.append(video);
  } else if (/\.(mp3|wav|m4a|aac|oga)$/.test(pathname)) {
    const audio = document.createElement("audio");
    audio.src = url;
    audio.controls = true;
    audio.style.width = "100%";
    preview.append(audio);
  } else if (/\.(jpg|jpeg|png|gif|webp|avif)$/.test(pathname)) {
    const image = document.createElement("img");
    image.src = url;
    image.alt = "মিডিয়া";
    image.style.width = "100%";
    preview.append(image);
  } else {
    status("mediaStatus", "এই URL-এর মিডিয়া ধরন শনাক্ত করা যায়নি।");
    return;
  }

  status("mediaStatus", "মিডিয়া লোডের অনুরোধ পাঠানো হয়েছে।");
});

/* CHAT: CURRENT DEMO REQUIRES TRUSTED MEMBERSHIP SETUP */
$("openChat").addEventListener("click", async () => {
  if (!currentUser) return;

  const otherUid = $("chatUid").value.trim();

  if (!otherUid || otherUid === currentUser.uid) {
    status("friendsStatus", "সঠিক বন্ধুর User ID দিন।");
    return;
  }

  try {
    const userSnapshot = await get(ref(db, `users/${otherUid}`));

    if (!userSnapshot.exists()) {
      status("friendsStatus", "এই ব্যবহারকারী পাওয়া যায়নি।");
      return;
    }

    const ids = [currentUser.uid, otherUid].sort();
    activeChatId = `${ids[0]}_${ids[1]}`;
    activeChatPartner = userSnapshot.val().displayName || otherUid;

    $("chatPartner").textContent = `চ্যাট: ${activeChatPartner}`;
    showPage("chat");
    startChatListener();

    status(
      "chatStatus",
      "চ্যাট সদস্যপদ trusted backend দিয়ে তৈরি না থাকলে Rules অনুমতি দেবে না।"
    );
  } catch (error) {
    status("friendsStatus", friendlyError(error));
  }
});

function startChatListener() {
  if (chatUnsubscribe) chatUnsubscribe();
  if (!activeChatId) return;

  const messagesRef = ref(db, `chats/${activeChatId}/messages`);

  chatUnsubscribe = onValue(messagesRef, snapshot => {
    const list = $("messagesList");
    list.replaceChildren();

    snapshot.forEach(child => {
      const message = child.val();
      const item = document.createElement("div");
      item.className = "message";

      const name = document.createElement("strong");
      name.textContent = message.senderName || "ব্যবহারকারী";

      const text = document.createElement("p");
      text.textContent = message.text || "";

      item.append(name, text);
      list.append(item);
    });

    list.scrollTop = list.scrollHeight;
  }, error => {
    status("chatStatus", friendlyError(error));
  });
}

$("messageForm").addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser || !activeChatId) return;

  const text = $("messageText").value.trim();
  if (!text) return;

  try {
    const messageRef = push(
      ref(db, `chats/${activeChatId}/messages`)
    );

    await set(messageRef, {
      messageId: messageRef.key,
      uid: currentUser.uid,
      senderName: currentUser.displayName || "ব্যবহারকারী",
      text,
      createdAt: Date.now()
    });

    $("messageText").value = "";
    status("chatStatus", "বার্তা পাঠানো হয়েছে।");
  } catch (error) {
    status("chatStatus", friendlyError(error));
  }
});

/* ACCESSIBILITY SETTINGS */
$("highContrast").addEventListener("change", event => {
  document.body.classList.toggle("high-contrast", event.target.checked);
});

$("reducedMotion").addEventListener("change", event => {
  document.documentElement.style.setProperty(
    "scroll-behavior",
    event.target.checked ? "auto" : "smooth"
  );
});

$("textSize").addEventListener("change", event => {
  document.documentElement.style.fontSize =
    `${Number(event.target.value) || 16}px`;
});

/* CLEANUP */
function stopListeners() {
  if (feedUnsubscribe) {
    feedUnsubscribe();
    feedUnsubscribe = null;
  }
  if (chatUnsubscribe) {
    chatUnsubscribe();
    chatUnsubscribe = null;
  }
}

window.addEventListener("pagehide", stopListeners);
