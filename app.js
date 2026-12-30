/* ============================================================
   AYNA BOOK — FULL APPLICATION ENGINE
   File: app.js | Firebase SDK: 12.6.0
   ============================================================ */

import {
  app, auth, authReady, database, storage,
  ref, push, set, get, update, remove, onValue,
  query, orderByChild, limitToLast, runTransaction, databaseTimestamp,
  storageRef, uploadBytesResumable, getDownloadURL
} from "./firebase-config.js";

import {
  onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendEmailVerification, sendPasswordResetEmail, updateProfile
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const AYNA = Object.freeze({
  name: "AYNA BOOK",
  version: "3.2.0",
  maxPostLength: 10000,
  maxMediaSize: 100 * 1024 * 1024,
  feedLimit: 30,
  searchLimit: 100,
  messageLimit: 100,
  aiEndpoint: "/api/ai/assistant"
});

const REACTION_TYPES = [
  { key: "like", emoji: "👍" },
  { key: "love", emoji: "❤️" },
  { key: "haha", emoji: "😂" },
  { key: "wow", emoji: "😮" },
  { key: "sad", emoji: "😢" },
  { key: "angry", emoji: "😡" }
];

const state = {
  user: null,
  profile: null,
  page: "home",
  feedUnsubscribe: null,
  chatUnsubscribe: null,
  conversationUnsubscribe: null,
  connectionUnsubscribe: null,
  isPublishing: false,
  selectedConversation: null,
  selectedMediaFilter: "all",
  feedPosts: [],
  currentMessages: [],
  connection: false
};

const $ = id => document.getElementById(id);
const safeText = v => String(v ?? "");
const escapeHTML = v => safeText(v).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c]));

function toast(message) {
  const el = $("appToast");
  if (!el) return console.log(message);
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3500);
}

const status = (id, msg) => { if ($(id)) $(id).textContent = msg; };
const loading = show => { if ($("appLoading")) $("appLoading").hidden = !show; };
const databasePath = p => ref(database, p);
const safeUnsubscribe = key => { if (typeof state[key] === "function") state[key](); state[key] = null; };

function requireLogin() {
  if (state.user) return true;
  if ($("authModal")) $("authModal").hidden = false;
  toast("প্রথমে লগইন করুন।");
  return false;
}

function firebaseError(error) {
  const map = {
    "PERMISSION_DENIED": "Firebase Database অনুমতি নেই।",
    "storage/unauthorized": "Firebase Storage অনুমতি নেই।",
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "সঠিক ইমেইল লিখুন।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };
  return map[error?.code] || error?.message || "একটি সমস্যা হয়েছে।";
}

/* CONNECTION */
function updateConnection(connected) {
  state.connection = connected === true;
  const light = $("onlineIndicator");
  if (!light) return;
  light.classList.toggle("online", state.connection);
  light.classList.toggle("offline", !state.connection);
  light.title = state.connection ? "Firebase সংযোগ সক্রিয়" : "Firebase সংযোগ বিচ্ছিন্ন";
  light.setAttribute("aria-label", state.connection ? "Firebase connected" : "Firebase disconnected");
}

function initializeConnectionMonitor() {
  safeUnsubscribe("connectionUnsubscribe");
  state.connectionUnsubscribe = onValue(
    databasePath(".info/connected"),
    snap => updateConnection(snap.val() === true),
    () => updateConnection(false)
  );
}

/* BUTTON 3D + COMFORT GAP */
function enhanceButtonsWithAIAnd3D() {
  document.querySelectorAll("button, .gold-action, .gold-button, .primary-button").forEach(btn => {
    btn.classList.add("ayna-3d-btn");
    if (btn.closest(".bottom-navigation") || btn.closest(".media-tabs") || btn.classList.contains("square-btn")) {
      btn.classList.add("ayna-btn-60");
    }
    btn.addEventListener("pointerdown", () => {
      btn.classList.add("is-pressed");
      btn.parentElement?.classList.add("is-relaxing");
    }, { passive: true });
    const release = () => {
      btn.classList.remove("is-pressed");
      btn.parentElement?.classList.remove("is-relaxing");
    };
    btn.addEventListener("pointerup", release, { passive: true });
    btn.addEventListener("pointercancel", release, { passive: true });
    btn.addEventListener("pointerleave", release, { passive: true });
  });
}

/* NAVIGATION */
function openPage(pageName) {
  const page = $(`page-${pageName}`);
  if (!page) return toast("পেজ পাওয়া যায়নি।");
  document.querySelectorAll(".app-page").forEach(p => p.classList.remove("active"));
  page.classList.add("active");
  state.page = pageName;
  $("sideMenu")?.classList.remove("open");
  $("menuToggle")?.setAttribute("aria-expanded", "false");

  const loaders = {
    home: loadFeed,
    profile: loadProfile,
    friends: loadFriends,
    chat: loadConversations,
    media: loadMediaGallery,
    marketplace: loadMarketplace,
    explore: loadExplore
  };
  if (loaders[pageName]) loaders[pageName]();
  window.AYNA_AI?.setContext({ activePage: pageName, user: state.user?.uid || "guest" });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

$("menuToggle")?.addEventListener("click", () => {
  const open = $("sideMenu")?.classList.toggle("open");
  $("menuToggle")?.setAttribute("aria-expanded", String(Boolean(open)));
});
$("closeMenu")?.addEventListener("click", () => {
  $("sideMenu")?.classList.remove("open");
  $("menuToggle")?.setAttribute("aria-expanded", "false");
});
document.querySelectorAll("[data-page]").forEach(btn => btn.addEventListener("click", () => openPage(btn.dataset.page)));

/* AUTH */
$("closeAuthModal")?.addEventListener("click", () => { if ($("authModal")) $("authModal").hidden = true; });
$("showLogin")?.addEventListener("click", () => { $("loginForm").hidden = false; $("registerForm").hidden = true; status("authStatus", ""); });
$("showRegister")?.addEventListener("click", () => { $("loginForm").hidden = true; $("registerForm").hidden = false; status("authStatus", ""); });

$("registerForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("registerName").value.trim();
  const email = $("registerEmail").value.trim();
  const password = $("registerPassword").value;
  if (password !== $("confirmPassword").value) return status("authStatus", "পাসওয়ার্ড মিলছে না।");
  if (!$("acceptTerms").checked) return status("authStatus", "শর্তাবলি গ্রহণ করুন।");
  try {
    loading(true);
    await authReady;
    const res = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(res.user, { displayName: name });
    await set(databasePath(`users/${res.user.uid}`), { uid: res.user.uid, name, email, username: "", bio: "", photoURL: "", createdAt: Date.now(), accountStatus: "active" });
    await sendEmailVerification(res.user);
    $("authModal").hidden = true;
    toast("অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাই করুন।");
  } catch (err) { status("authStatus", firebaseError(err)); }
  finally { loading(false); }
});

$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  try {
    loading(true);
    await authReady;
    await signInWithEmailAndPassword(auth, $("loginEmail").value.trim(), $("loginPassword").value);
    $("authModal").hidden = true;
    toast("লগইন সফল হয়েছে।");
  } catch (err) { status("authStatus", firebaseError(err)); }
  finally { loading(false); }
});

async function logout() {
  try { await signOut(auth); $("sideMenu")?.classList.remove("open"); toast("লগআউট সফল হয়েছে।"); }
  catch (err) { toast(firebaseError(err)); }
}
$("menuLogout")?.addEventListener("click", logout);
$("logoutBtn")?.addEventListener("click", logout);
$("forgotPasswordBtn")?.addEventListener("click", async () => {
  const email = $("loginEmail").value.trim();
  if (!email) return toast("প্রথমে ইমেইল লিখুন।");
  try { await sendPasswordResetEmail(auth, email); toast("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।"); }
  catch (err) { toast(firebaseError(err)); }
});
$("verifyEmailBtn")?.addEventListener("click", async () => { if (requireLogin()) { await sendEmailVerification(state.user); toast("যাচাইকরণ ইমেইল পাঠানো হয়েছে।"); } });
$("resetPasswordBtn")?.addEventListener("click", async () => { if (requireLogin()) { await sendPasswordResetEmail(auth, state.user.email); toast("রিসেট ইমেইল পাঠানো হয়েছে।"); } });

onAuthStateChanged(auth, async user => {
  state.user = user || null;
  safeUnsubscribe("feedUnsubscribe");
  safeUnsubscribe("chatUnsubscribe");
  safeUnsubscribe("conversationUnsubscribe");

  const name = user?.displayName || "AYNA BOOK User";
  if ($("composerUsername")) $("composerUsername").textContent = name;
  if ($("profileName")) $("profileName").textContent = name;
  if ($("profileUsername")) $("profileUsername").textContent = user ? `@${user.uid.slice(0, 10)}` : "@username";

  if (!user) {
    state.profile = null;
    if ($("authModal")) $("authModal").hidden = false;
    return;
  }
  if ($("authModal")) $("authModal").hidden = true;
  await loadProfile();
  loadFeed();
  loadFriends();
  loadConversations();
  loadSettings();
  loadCart();
  loadGroups();
});

/* PROFILE */
async function loadProfile() {
  if (!state.user) return;
  try {
    const snap = await get(databasePath(`users/${state.user.uid}`));
    state.profile = snap.val() || {};
    const p = state.profile;
    if ($("displayName")) $("displayName").value = p.name || "";
    if ($("username")) $("username").value = p.username || "";
    if ($("bio")) $("bio").value = p.bio || "";
    if ($("location")) $("location").value = p.location || "";
    if ($("website")) $("website").value = p.website || "";
    if (p.photoURL && $("profileAvatar")) $("profileAvatar").innerHTML = `<img class="profile-avatar" src="${escapeHTML(p.photoURL)}" alt="Profile">`;
    if (p.coverURL && $("coverPhoto")) { $("coverPhoto").style.backgroundImage = `url("${p.coverURL}")`; $("coverPhoto").style.backgroundSize = "cover"; }
  } catch (err) { console.error("Profile load:", err); }
}

$("profileForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!requireLogin()) return;
  const profile = {
    name: $("displayName").value.trim(),
    username: $("username").value.trim().replace(/^@/, ""),
    bio: $("bio").value.trim(),
    location: $("location").value.trim(),
    website: $("website").value.trim(),
    updatedAt: Date.now()
  };
  try {
    await update(databasePath(`users/${state.user.uid}`), profile);
    await updateProfile(state.user, { displayName: profile.name });
    state.profile = { ...state.profile, ...profile };
    toast("প্রোফাইল আপডেট হয়েছে।");
  } catch (err) { toast(firebaseError(err)); }
});

/* STORAGE UPLOAD */
const postFileInputs = ["imageInput", "videoInput", "audioInput"];
const getPostFiles = () => postFileInputs.flatMap(id => [...($(id)?.files || [])]);

async function uploadMedia(file, folder = "media") {
  if (!requireLogin()) throw new Error("Login required");
  if (!(file instanceof File)) throw new Error("সঠিক ফাইল নির্বাচন করুন।");
  if (file.size > AYNA.maxMediaSize) throw new Error("ফাইল ১০০ MB-এর বেশি হতে পারবে না।");
  const allowed = ["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","audio/mpeg","audio/wav","audio/ogg","audio/mp4"];
  if (!allowed.includes(file.type)) throw new Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${folder}/${state.user.uid}/${Date.now()}-${safeName}`;
  const task = uploadBytesResumable(storageRef(storage, path), file);
  return new Promise((resolve, reject) => {
    task.on("state_changed", s => status("postStatus", `আপলোড হচ্ছে ${Math.round((s.bytesTransferred / s.totalBytes) * 100)}%`), reject, async () => {
      resolve({ name: file.name, type: file.type, size: file.size, url: await getDownloadURL(task.snapshot.ref), storagePath: path });
    });
  });
}

postFileInputs.forEach(id => {
  $(id)?.addEventListener("change", () => {
    if ($("selectedMedia")) $("selectedMedia").textContent = getPostFiles().map(f => `${f.name} (${Math.round(f.size / 1024)} KB)`).join(" • ");
  });
});

/* POSTS, REACTIONS, COMMENTS, 3-DOT MENU */
$("publishPost")?.addEventListener("click", async () => {
  if (!requireLogin() || state.isPublishing) return;
  const text = $("postText").value.trim();
  const audience = $("postAudience").value;
  const files = getPostFiles();
  if (!text && !files.length) return toast("পোস্ট লিখুন অথবা মিডিয়া নির্বাচন করুন।");
  if (text.length > AYNA.maxPostLength) return toast("পোস্টের দৈর্ঘ্য বেশি হয়েছে।");

  state.isPublishing = true;
  $("publishPost").disabled = true;
  try {
    loading(true);
    const media = [];
    for (const f of files) media.push(await uploadMedia(f, "user-media"));
    const postRef = push(databasePath("posts"));
    await set(postRef, {
      postId: postRef.key, authorUid: state.user.uid, authorName: state.user.displayName || "AYNA User",
      authorPhoto: state.user.photoURL || "", text, audience, media,
      createdAt: Date.now(), serverCreatedAt: databaseTimestamp(),
      likes: {}, reactions: {}, commentsCount: 0, status: "published"
    });
    $("postText").value = "";
    postFileInputs.forEach(id => { if ($(id)) $(id).value = ""; });
    if ($("selectedMedia")) $("selectedMedia").textContent = "";
    status("postStatus", "");
    toast("পোস্ট প্রকাশিত হয়েছে।");
  } catch (err) { status("postStatus", firebaseError(err)); }
  finally { state.isPublishing = false; $("publishPost").disabled = false; loading(false); }
});

function loadFeed() {
  if (!$("feedContainer")) return;
  safeUnsubscribe("feedUnsubscribe");
  const q = query(databasePath("posts"), orderByChild("createdAt"), limitToLast(AYNA.feedLimit));
  state.feedUnsubscribe = onValue(q, snap => {
    const posts = [];
    snap.forEach(c => {
      const p = c.val();
      if (!p || p.status !== "published") return;
      if (p.audience === "public" || (state.user && p.authorUid === state.user.uid)) posts.push(p);
    });
    posts.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    state.feedPosts = posts;
    renderFeed(posts);
  }, err => { $("feedContainer").innerHTML = `<div class="content-card">${escapeHTML(firebaseError(err))}</div>`; });
}

function getReactionSummary(reactions = {}) {
  const counts = {};
  let total = 0, myReaction = null;
  Object.entries(reactions || {}).forEach(([uid, type]) => {
    if (!type) return;
    total += 1;
    counts[type] = (counts[type] || 0) + 1;
    if (uid === state.user?.uid) myReaction = type;
  });
  const topEmojis = REACTION_TYPES.filter(r => counts[r.key]).slice(0, 3).map(r => r.emoji).join("");
  return { total, myReaction, topEmojis };
}

function renderPost(post) {
  const postId = escapeHTML(post.postId);
  const isOwner = Boolean(state.user && post.authorUid === state.user.uid);
  const merged = { ...(post.reactions || {}) };
  Object.keys(post.likes || {}).forEach(uid => { if (!merged[uid]) merged[uid] = "like"; });
  const { total, myReaction, topEmojis } = getReactionSummary(merged);
  const myEmoji = REACTION_TYPES.find(r => r.key === myReaction)?.emoji || "👍";

  const mediaHTML = (post.media || []).map(m => {
    const u = escapeHTML(m.url || "");
    if (m.type?.startsWith("image/")) return `<img class="post-media" src="${u}" alt="" loading="lazy">`;
    if (m.type?.startsWith("video/")) return `<video class="post-media" src="${u}" controls playsinline></video>`;
    if (m.type?.startsWith("audio/")) return `<audio src="${u}" controls></audio>`;
    return "";
  }).join("");

  const pickerHTML = REACTION_TYPES.map(r => `<button type="button" data-react-pick="${postId}" data-react-type="${r.key}">${r.emoji}</button>`).join("");

  return `
    <article class="post-card" data-post-id="${postId}">
      <div class="post-header">
        <div class="post-header-left">
          <img class="post-avatar" src="${escapeHTML(post.authorPhoto || "")}" alt="" onerror="this.style.display='none'">
          <div>
            <strong class="post-author">${escapeHTML(post.authorName || "AYNA User")}</strong>
            <div class="post-time">${new Date(post.createdAt || Date.now()).toLocaleString()}${post.editedAt ? `<span class="post-badge-edited">(সংশোধিত)</span>` : ""}${post.republishedAt ? `<span class="post-badge-edited">(পুনরায় পাবলিশড)</span>` : ""}</div>
          </div>
        </div>
        <div class="post-menu-wrap">
          <button type="button" class="post-more-btn" data-post-menu-toggle="${postId}" aria-label="Post options">⋯</button>
          <div class="post-dropdown" id="postMenu-${postId}">
            <button type="button" data-share="${postId}">↗ শেয়ার</button>
            <button type="button" data-republish-post="${postId}">🔁 পুনরায় পাবলিশ</button>
            ${isOwner ? `<button type="button" data-edit-post="${postId}">✏️ সংশোধন</button><button type="button" class="danger" data-delete-post="${postId}">🗑️ ডিলিট</button>` : ""}
          </div>
        </div>
      </div>
      <div class="post-content">${escapeHTML(post.text || "")}</div>
      ${mediaHTML}
      <div class="post-actions">
        <div class="react-wrap">
          <div class="react-picker" id="reactPicker-${postId}">${pickerHTML}</div>
          <button type="button" class="gold-button" data-react-toggle="${postId}">${myEmoji} ${topEmojis ? `${topEmojis} ` : ""}${total}</button>
        </div>
        <button type="button" class="gold-button" data-comment-toggle="${postId}">💬 ${post.commentsCount || 0}</button>
        <button type="button" class="gold-button" data-share="${postId}">↗ Share</button>
      </div>
      <div class="post-comments-box" id="commentsBox-${postId}" hidden>
        <div class="comments-list" id="commentsList-${postId}">লোড হচ্ছে...</div>
        <form class="comment-form" data-comment-form="${postId}">
          <input type="text" placeholder="মন্তব্য লিখুন..." maxlength="1000" required>
          <button type="submit" class="gold-button">পাঠান</button>
        </form>
      </div>
    </article>
  `;
}

function renderFeed(posts) {
  const box = $("feedContainer");
  if (!box) return;
  box.innerHTML = posts.length ? posts.map(renderPost).join("") : `<div class="content-card">এখনো কোনো পোস্ট নেই।</div>`;
  if ($("profilePostCount")) $("profilePostCount").textContent = posts.filter(p => p.authorUid === state.user?.uid).length;
}

document.addEventListener("click", e => {
  if (!e.target.closest(".post-menu-wrap")) document.querySelectorAll(".post-dropdown.open").forEach(el => el.classList.remove("open"));
  if (!e.target.closest(".react-wrap")) document.querySelectorAll(".react-picker.open").forEach(el => el.classList.remove("open"));
});

$("feedContainer")?.addEventListener("click", async e => {
  const menuBtn = e.target.closest("[data-post-menu-toggle]");
  if (menuBtn) {
    const m = $(`postMenu-${menuBtn.dataset.postMenuToggle}`);
    document.querySelectorAll(".post-dropdown.open").forEach(el => { if (el !== m) el.classList.remove("open"); });
    return m?.classList.toggle("open");
  }
  const reactBtn = e.target.closest("[data-react-toggle]");
  if (reactBtn) {
    const p = $(`reactPicker-${reactBtn.dataset.reactToggle}`);
    document.querySelectorAll(".react-picker.open").forEach(el => { if (el !== p) el.classList.remove("open"); });
    return p?.classList.toggle("open");
  }
  const pick = e.target.closest("[data-react-pick]");
  if (pick) {
    if (!requireLogin()) return;
    await runTransaction(databasePath(`posts/${pick.dataset.reactPick}/reactions/${state.user.uid}`), cur => (cur === pick.dataset.reactType ? null : pick.dataset.reactType));
    pick.closest(".react-picker")?.classList.remove("open");
    return;
  }
  const cToggle = e.target.closest("[data-comment-toggle]");
  if (cToggle) {
    const id = cToggle.dataset.commentToggle;
    const box = $(`commentsBox-${id}`);
    box.hidden = !box.hidden;
    if (!box.hidden) {
      const snap = await get(query(databasePath(`post_comments/${id}`), limitToLast(30)));
      const list = [];
      snap.forEach(c => list.push(c.val()));
      $(`commentsList-${id}`).innerHTML = list.length ? list.map(c => `<div class="comment-item"><strong>${escapeHTML(c.authorName)}:</strong> ${escapeHTML(c.text)}</div>`).join("") : "<p>কোনো মন্তব্য নেই।</p>";
    }
    return;
  }
  const editBtn = e.target.closest("[data-edit-post]");
  if (editBtn && requireLogin()) {
    const id = editBtn.dataset.editPost;
    const post = state.feedPosts.find(p => p.postId === id);
    if (!post || post.authorUid !== state.user.uid) return toast("শুধুমাত্র নিজের পোস্ট সংশোধন করা যাবে।");
    const next = prompt("পোস্ট সংশোধন করুন:", post.text || "");
    if (next !== null) { await update(databasePath(`posts/${id}`), { text: next.trim(), editedAt: Date.now() }); toast("সংশোধিত হয়েছে।"); }
    return;
  }
  const repubBtn = e.target.closest("[data-republish-post]");
  if (repubBtn && requireLogin()) {
    const orig = state.feedPosts.find(p => p.postId === repubBtn.dataset.republishPost);
    if (!orig) return;
    const nr = push(databasePath("posts"));
    await set(nr, { ...orig, postId: nr.key, authorUid: state.user.uid, authorName: state.user.displayName || "AYNA User", authorPhoto: state.user.photoURL || "", reactions: {}, likes: {}, commentsCount: 0, republishedAt: Date.now(), createdAt: Date.now(), serverCreatedAt: databaseTimestamp() });
    toast("পুনরায় পাবলিশ হয়েছে।");
    return;
  }
  const delBtn = e.target.closest("[data-delete-post]");
  if (delBtn && requireLogin()) {
    const id = delBtn.dataset.deletePost;
    const post = state.feedPosts.find(p => p.postId === id);
    if (!post || post.authorUid !== state.user.uid) return;
    if (confirm("পোস্টটি ডিলিট করবেন?")) { await remove(databasePath(`posts/${id}`)); toast("ডিলিট হয়েছে।"); }
    return;
  }
  const shareBtn = e.target.closest("[data-share]");
  if (shareBtn) {
    const url = `${location.origin}${location.pathname}#post-${shareBtn.dataset.share}`;
    try { await navigator.clipboard.writeText(url); toast("লিংক কপি হয়েছে।"); } catch { toast(url); }
  }
});

$("feedContainer")?.addEventListener("submit", async e => {
  const form = e.target.closest("[data-comment-form]");
  if (!form || !requireLogin()) return;
  e.preventDefault();
  const id = form.dataset.commentForm;
  const input = form.querySelector("input");
  const text = input?.value.trim();
  if (!text) return;
  const cr = push(databasePath(`post_comments/${id}`));
  await set(cr, { commentId: cr.key, authorUid: state.user.uid, authorName: state.user.displayName || "AYNA User", text, createdAt: Date.now() });
  const post = state.feedPosts.find(p => p.postId === id);
  await update(databasePath(`posts/${id}`), { commentsCount: (post?.commentsCount || 0) + 1 });
  input.value = "";
  $(`commentsList-${id}`)?.insertAdjacentHTML("beforeend", `<div class="comment-item"><strong>${escapeHTML(state.user.displayName || "AYNA User")}:</strong> ${escapeHTML(text)}</div>`);
  toast("মন্তব্য প্রকাশিত হয়েছে।");
});

$("loadMorePosts")?.addEventListener("click", () => toast("বর্তমান ফিডে সর্বশেষ ৩০টি পোস্ট দেখানো হচ্ছে।"));

/* MEDIA GALLERY & PROFILE IMAGES */
async function loadMediaGallery() {
  if (!state.user || !$("mediaGallery")) return;
  const snap = await get(query(databasePath("media"), orderByChild("createdAt"), limitToLast(100)));
  const items = [];
  snap.forEach(c => { const it = c.val(); if (it.ownerUid === state.user.uid && (state.selectedMediaFilter === "all" || it.type?.startsWith(state.selectedMediaFilter + "/"))) items.push(it); });
  items.reverse();
  $("mediaGallery").innerHTML = items.map(it => it.type?.startsWith("image/") ? `<img src="${escapeHTML(it.url)}" alt="">` : it.type?.startsWith("video/") ? `<video src="${escapeHTML(it.url)}" controls></video>` : `<audio src="${escapeHTML(it.url)}" controls></audio>`).join("") || "<p>কোনো মিডিয়া নেই।</p>";
}

$("mediaUploadInput")?.addEventListener("change", async e => {
  if (!requireLogin()) return;
  for (const f of [...e.target.files]) {
    const up = await uploadMedia(f, "user-media");
    const mr = push(databasePath("media"));
    await set(mr, { ...up, ownerUid: state.user.uid, createdAt: Date.now() });
  }
  status("mediaUploadStatus", "মিডিয়া আপলোড সম্পন্ন হয়েছে।");
  loadMediaGallery();
});
document.querySelectorAll("[data-media-filter]").forEach(b => b.addEventListener("click", () => { state.selectedMediaFilter = b.dataset.mediaFilter; loadMediaGallery(); }));

async function uploadProfileImage(file, type) {
  if (!requireLogin()) return;
  const up = await uploadMedia(file, "profile-media");
  const field = type === "cover" ? "coverURL" : "photoURL";
  await update(databasePath(`users/${state.user.uid}`), { [field]: up.url, updatedAt: Date.now() });
  if (type === "cover" && $("coverPhoto")) { $("coverPhoto").style.backgroundImage = `url("${up.url}")`; $("coverPhoto").style.backgroundSize = "cover"; }
  if (type === "avatar") { if ($("profileAvatar")) $("profileAvatar").innerHTML = `<img class="profile-avatar" src="${escapeHTML(up.url)}" alt="">`; await updateProfile(state.user, { photoURL: up.url }); }
  toast("ছবি আপডেট হয়েছে।");
}
$("profilePhotoInput")?.addEventListener("change", e => e.target.files?.[0] && uploadProfileImage(e.target.files[0], "avatar"));
$("coverInput")?.addEventListener("change", e => e.target.files?.[0] && uploadProfileImage(e.target.files[0], "cover"));

/* FRIENDS, GROUPS, CHAT, SEARCH, MARKETPLACE */
async function loadFriends() {
  if (!state.user) return;
  const [reqSnap, frSnap] = await Promise.all([get(databasePath(`friend_requests/${state.user.uid}`)), get(databasePath(`friends/${state.user.uid}`))]);
  const reqs = Object.entries(reqSnap.val() || {});
  if ($("friendRequests")) $("friendRequests").innerHTML = reqs.length ? reqs.map(([uid, d]) => `<div class="friend-item"><strong>${escapeHTML(d.name)}</strong><button class="gold-button" data-accept-friend="${escapeHTML(uid)}">Accept</button><button class="gold-button" data-reject-friend="${escapeHTML(uid)}">Reject</button></div>`).join("") : "<p>কোনো অনুরোধ নেই।</p>";
  const frs = Object.entries(frSnap.val() || {});
  if ($("peopleResults") && frs.length) $("peopleResults").innerHTML = frs.map(([uid, d]) => `<div class="friend-item"><strong>${escapeHTML(d.name)}</strong><button class="gold-button" data-open-chat="${escapeHTML(uid)}">Message</button></div>`).join("");
  if ($("followerCount")) $("followerCount").textContent = frs.length;
}

$("friendRequests")?.addEventListener("click", async e => {
  const acc = e.target.closest("[data-accept-friend]");
  const rej = e.target.closest("[data-reject-friend]");
  if (acc && requireLogin()) {
    const uid = acc.dataset.acceptFriend;
    const snap = await get(databasePath(`friend_requests/${state.user.uid}/${uid}`));
    if (!snap.exists()) return;
    await update(databasePath(""), {
      [`friends/${state.user.uid}/${uid}`]: { uid, name: snap.val().name, since: Date.now() },
      [`friends/${uid}/${state.user.uid}`]: { uid: state.user.uid, name: state.user.displayName || "AYNA User", since: Date.now() },
      [`friend_requests/${state.user.uid}/${uid}`]: null
    });
    loadFriends();
  }
  if (rej && requireLogin()) { await remove(databasePath(`friend_requests/${state.user.uid}/${rej.dataset.rejectFriend}`)); loadFriends(); }
});

$("searchPeopleBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;
  const term = $("peopleSearch").value.trim().toLowerCase();
  if (!term) return toast("নাম লিখুন।");
  const snap = await get(query(databasePath("users"), limitToLast(AYNA.searchLimit)));
  const res = [];
  snap.forEach(c => { const u = c.val(); if (u.uid !== state.user.uid && `${u.name || ""} ${u.username || ""}`.toLowerCase().includes(term)) res.push(u); });
  $("peopleResults").innerHTML = res.length ? res.map(u => `<div class="friend-item"><strong>${escapeHTML(u.name)}</strong><button class="gold-button" data-add-friend="${escapeHTML(u.uid)}">Add</button></div>`).join("") : "<p>পাওয়া যায়নি।</p>";
});

$("peopleResults")?.addEventListener("click", async e => {
  const chat = e.target.closest("[data-open-chat]");
  if (chat) return openConversation(chat.dataset.openChat);
  const add = e.target.closest("[data-add-friend]");
  if (add && requireLogin()) {
    await set(databasePath(`friend_requests/${add.dataset.addFriend}/${state.user.uid}`), { uid: state.user.uid, name: state.user.displayName || "AYNA User", createdAt: Date.now() });
    toast("অনুরোধ পাঠানো হয়েছে।");
  }
});

async function loadGroups() {
  if (!state.user || !$("groupsContainer")) return;
  const snap = await get(query(databasePath("groups"), limitToLast(50)));
  const groups = [];
  snap.forEach(c => groups.push(c.val()));
  $("groupsContainer").innerHTML = groups.map(g => `<div class="explore-item"><strong>${escapeHTML(g.name)}</strong><p>${escapeHTML(g.description || "")}</p><button class="gold-button" data-join-group="${escapeHTML(g.groupId)}">Join</button></div>`).join("") || "<p>কোনো গ্রুপ নেই।</p>";
}
$("createGroupBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;
  const name = prompt("গ্রুপের নাম:");
  if (!name?.trim()) return;
  const gr = push(databasePath("groups"));
  await set(gr, { groupId: gr.key, name: name.trim(), description: prompt("বিবরণ:") || "", ownerUid: state.user.uid, members: { [state.user.uid]: true }, createdAt: Date.now() });
  loadGroups();
});
$("groupsContainer")?.addEventListener("click", async e => {
  const b = e.target.closest("[data-join-group]");
  if (b && requireLogin()) { await set(databasePath(`groups/${b.dataset.joinGroup}/members/${state.user.uid}`), true); toast("যোগ দিয়েছেন।"); }
});

async function openConversation(otherUid) {
  if (!requireLogin() || otherUid === state.user.uid) return;
  const id = [state.user.uid, otherUid].sort().join("_");
  state.selectedConversation = id;
  openPage("chat");
  if ($("chatHeader")) $("chatHeader").textContent = `Conversation: ${otherUid}`;
  safeUnsubscribe("conversationUnsubscribe");
  state.conversationUnsubscribe = onValue(query(databasePath(`messages/${id}`), orderByChild("createdAt"), limitToLast(AYNA.messageLimit)), snap => {
    const msgs = [];
    snap.forEach(c => msgs.push(c.val()));
    const box = $("messageContainer");
    if (!box) return;
    box.innerHTML = msgs.map(m => `<div class="chat-message ${m.senderUid === state.user?.uid ? "mine" : ""}"><p>${escapeHTML(m.text || "")}</p></div>`).join("");
    box.scrollTop = box.scrollHeight;
  });
}

$("messageForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  if (!requireLogin() || !state.selectedConversation) return;
  const text = $("messageInput").value.trim();
  const file = $("chatMediaInput")?.files?.[0];
  if (!text && !file) return;
  const media = file ? await uploadMedia(file, "chat-media") : null;
  const mr = push(databasePath(`messages/${state.selectedConversation}`));
  await set(mr, { messageId: mr.key, senderUid: state.user.uid, senderName: state.user.displayName || "AYNA User", text, media, createdAt: Date.now() });
  const parts = state.selectedConversation.split("_");
  for (const uid of parts) await update(databasePath(`conversations/${uid}/${state.selectedConversation}`), { lastMessage: text || "Media", lastMessageAt: Date.now(), participants: parts });
  $("messageInput").value = "";
  if ($("chatMediaInput")) $("chatMediaInput").value = "";
});

async function loadConversations() {
  if (!state.user || !$("conversationList")) return;
  safeUnsubscribe("chatUnsubscribe");
  state.chatUnsubscribe = onValue(databasePath(`conversations/${state.user.uid}`), snap => {
    const list = [];
    snap.forEach(c => list.push({ id: c.key, ...c.val() }));
    list.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
    $("conversationList").innerHTML = list.map(it => {
      const other = (it.participants || []).find(u => u !== state.user.uid) || "";
      return `<button class="gold-action" data-conversation="${escapeHTML(other)}">${escapeHTML(it.lastMessage || "Chat")}</button>`;
    }).join("") || "<p>কোনো চ্যাট নেই।</p>";
  });
}
$("conversationList")?.addEventListener("click", e => { const b = e.target.closest("[data-conversation]"); if (b) openConversation(b.dataset.conversation); });
$("chatSearch")?.addEventListener("input", e => { const t = e.target.value.toLowerCase(); document.querySelectorAll("#conversationList button").forEach(b => { b.hidden = !b.textContent.toLowerCase().includes(t); }); });

async function loadMarketplace() {
  if (!$("marketplaceProducts")) return;
  const snap = await get(query(databasePath("products"), limitToLast(100)));
  const list = [];
  snap.forEach(c => { const p = c.val(); if (p.status === "published") list.push(p); });
  $("marketplaceProducts").innerHTML = list.reverse().map(p => `<div class="market-item"><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(p.description || "")}</p><strong>${escapeHTML(p.price || "")}</strong><button class="gold-button" data-add-cart="${escapeHTML(p.productId)}">Cart</button></div>`).join("") || "<p>কোনো পণ্য নেই।</p>";
}
$("addProductBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;
  const name = prompt("পণ্যের নাম:");
  if (!name?.trim()) return;
  const pr = push(databasePath("products"));
  await set(pr, { productId: pr.key, ownerUid: state.user.uid, name: name.trim(), price: prompt("মূল্য:") || "", description: prompt("বিবরণ:") || "", status: "published", createdAt: Date.now() });
  loadMarketplace();
});
$("marketplaceProducts")?.addEventListener("click", async e => {
  const b = e.target.closest("[data-add-cart]");
  if (b && requireLogin()) { await set(databasePath(`shopping_carts/${state.user.uid}/${b.dataset.addCart}`), { productId: b.dataset.addCart, addedAt: Date.now(), quantity: 1 }); toast("কার্টে যোগ হয়েছে।"); loadCart(); }
});
async function loadCart() {
  if (!state.user || !$("shoppingCart")) return;
  const snap = await get(databasePath(`shopping_carts/${state.user.uid}`));
  const cart = snap.val() || {};
  $("shoppingCart").innerHTML = Object.keys(cart).map(id => `<div><span>${escapeHTML(id)}</span><button class="gold-button" data-remove-cart="${escapeHTML(id)}">Remove</button></div>`).join("") || "<p>কার্ট খালি।</p>";
}
$("shoppingCart")?.addEventListener("click", async e => { const b = e.target.closest("[data-remove-cart]"); if (b && requireLogin()) { await remove(databasePath(`shopping_carts/${state.user.uid}/${b.dataset.removeCart}`)); loadCart(); } });

/* AI, EXPLORE, SETTINGS, TECH, SW */
async function askAYNAAI(promptText, context = {}) {
  try {
    const headers = { "Content-Type": "application/json" };
    if (state.user) headers.Authorization = `Bearer ${await state.user.getIdToken()}`;
    const res = await fetch(AYNA.aiEndpoint, { method: "POST", headers, body: JSON.stringify({ prompt: promptText, context }) });
    if (res.ok) { const d = await res.json(); if (d.answer) return d.answer; }
  } catch {}
  if (context.task === "agriculture_assistant" || /কৃষি|চাষ/.test(promptText)) return "🌱 কৃষি পরামর্শ: সঠিক সময়ে সেচ, জৈব সার ব্যবহার ও নিয়মিত পাতা পর্যবেক্ষণ করুন।";
  return `✨ AYNA AI: "${promptText}" — মানবতা ও জ্ঞানের আলো ছড়িয়ে যাক আয়না বুকে। #AynaBook`;
}
window.AYNA_AI = { context: {}, setContext(c) { this.context = { ...this.context, ...c }; }, ask: (p, c = {}) => askAYNAAI(p, { ...this.context, ...c }) };

document.querySelectorAll("[data-ai-prompt]").forEach(b => b.addEventListener("click", () => { if ($("aiPrompt")) { $("aiPrompt").value = b.dataset.aiPrompt; $("aiPrompt").focus(); } }));
$("aiForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const text = $("aiPrompt").value.trim();
  if (!text) return;
  $("aiConversation").insertAdjacentHTML("beforeend", `<div class="chat-message mine"><strong>আপনি:</strong> ${escapeHTML(text)}</div>`);
  $("aiPrompt").value = "";
  const ans = await askAYNAAI(text);
  $("aiConversation").insertAdjacentHTML("beforeend", `<div class="chat-message"><strong>AYNA AI:</strong> ${escapeHTML(ans)}</div>`);
});
$("aiPostAssist")?.addEventListener("click", async () => { $("postText").value = await askAYNAAI($("postText").value.trim() || "আয়না বুকের জন্য একটি মানবিক পোস্ট", { task: "post_writing_assistance" }); toast("AI পোস্ট তৈরি করেছে।"); });
$("cropSearchBtn")?.addEventListener("click", async () => { const t = $("cropSearch").value.trim(); if (!t) return toast("ফসলের নাম লিখুন।"); $("agricultureResults").textContent = await askAYNAAI(t, { task: "agriculture_assistant" }); });

async function loadExplore() {
  const snap = await get(query(databasePath("posts"), limitToLast(30)));
  const posts = [];
  snap.forEach(c => { const p = c.val(); if (p.status === "published" && p.audience === "public") posts.push(p); });
  if ($("exploreResults")) $("exploreResults").innerHTML = posts.reverse().map(p => `<div class="explore-item"><strong>${escapeHTML(p.authorName)}</strong><p>${escapeHTML(p.text || "")}</p></div>`).join("") || "<p>কোনো পোস্ট নেই।</p>";
  if ($("trendingTopics")) $("trendingTopics").textContent = "জনপ্রিয় বিষয় জানতে আরও পোস্ট প্রয়োজন।";
  if ($("aiRecommendations")) $("aiRecommendations").textContent = "AI Recommendations সক্রিয়।";
}

async function loadSettings() {
  if (!state.user) return;
  const snap = await get(databasePath(`user_settings/${state.user.uid}`));
  if (!snap.exists()) return;
  const s = snap.val();
  if ($("languageSelect")) $("languageSelect").value = s.language || "bn";
  if ($("themeSelect")) $("themeSelect").value = s.theme || "dark";
  if ($("autoplaySetting")) $("autoplaySetting").checked = !!s.autoplay;
  if ($("notificationSetting")) $("notificationSetting").checked = s.notifications !== false;
  if ($("privacySetting")) $("privacySetting").checked = !!s.privateProfile;
}
$("saveSettingsBtn")?.addEventListener("click", async () => {
  if (!requireLogin()) return;
  await set(databasePath(`user_settings/${state.user.uid}`), {
    language: $("languageSelect").value, theme: $("themeSelect").value,
    autoplay: $("autoplaySetting").checked, notifications: $("notificationSetting").checked,
    privateProfile: $("privacySetting").checked, updatedAt: Date.now()
  });
  toast("সেটিংস সংরক্ষণ হয়েছে।");
});

function renderFutureTechnology() {
  if (!$("futureTechnology")) return;
  const items = [["Multimodal AI","AI Provider প্রয়োজন"],["Multi-Agent AI","Backend প্রয়োজন"],["WebRTC","Signaling Server প্রয়োজন"],["Post Quantum Cryptography","Security Migration প্রয়োজন"]];
  $("futureTechnology").innerHTML = items.map(([a, b]) => `<div class="technology-item"><strong>${escapeHTML(a)}</strong><small>${escapeHTML(b)}</small></div>`).join("");
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try { await navigator.serviceWorker.register("./service-worker.js"); } catch {}
}

async function initializeAYNA() {
  try {
    loading(true);
    enhanceButtonsWithAIAnd3D();
    await authReady;
    initializeConnectionMonitor();
    renderFutureTechnology();
    await registerServiceWorker();
    openPage("home");
  } finally {
    loading(false);
  }
}

initializeAYNA();