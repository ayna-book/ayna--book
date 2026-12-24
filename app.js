// AYNA BOOK — Firebase Spark-friendly accessible client
// Direct Firebase Storage uploads are intentionally not used.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, sendPasswordResetEmail, updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getDatabase, ref, push, set, get, update, onValue, query,
  limitToLast, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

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
const $ = id => document.getElementById(id);
const clean = v => String(v ?? "").trim();
const say = (id, msg) => { const el = $(id); if (el) el.textContent = msg; };
let currentUser = null;
let feedUnsub = null;
let chatUnsub = null;
let mediaUnsub = null;
let notificationUnsub = null;
let friendUnsub = null;
let groupUnsub = null;
let recognition = null;
let fontScale = 1;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}
function validHttps(value) {
  try { const u = new URL(value); return u.protocol === "https:"; }
  catch { return false; }
}
function requireUser() {
  if (currentUser) return true;
  say("postStatus", "এই কাজের জন্য আগে লগইন করুন।");
  showPage("settings");
  return false;
}
function showPage(name) {
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === `page-${name}`));
  closeDrawer();
  const heading = document.querySelector(`#page-${name} h2`);
  if (heading) heading.setAttribute("tabindex", "-1"), heading.focus({preventScroll:true});
}
function openDrawer() {
  $("drawer").classList.add("open");
  $("drawerBack").classList.add("open");
  $("drawer").setAttribute("aria-hidden","false");
  $("menuBtn").setAttribute("aria-expanded","true");
  $("closeMenu").focus();
}
function closeDrawer() {
  $("drawer").classList.remove("open");
  $("drawerBack").classList.remove("open");
  $("drawer").setAttribute("aria-hidden","true");
  $("menuBtn").setAttribute("aria-expanded","false");
}
document.querySelectorAll("[data-page]").forEach(btn => btn.addEventListener("click", () => showPage(btn.dataset.page)));
$("menuBtn").addEventListener("click", openDrawer);
$("closeMenu").addEventListener("click", () => { closeDrawer(); $("menuBtn").focus(); });
$("drawerBack").addEventListener("click", closeDrawer);
$("brandHome").addEventListener("click", () => showPage("feed"));
$("brandHome").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); showPage("feed"); } });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeDrawer(); });

function setConnection(online) {
  const led = $("firebaseLed");
  led.classList.toggle("online", online);
  led.classList.toggle("offline", !online);
  led.setAttribute("aria-label", online ? "Firebase সংযুক্ত" : "Firebase বিচ্ছিন্ন");
  say("connectionText", online ? "Firebase connected" : "Firebase offline");
  say("drawerConnection", online ? "Firebase: Connected ✓" : "Firebase: Disconnected");
  say("serviceStatus", online ? "Realtime Database সংযুক্ত।" : "Database সংযোগ পাওয়া যাচ্ছে না।");
}
onValue(ref(db, ".info/connected"), snap => setConnection(snap.val() === true), err => {
  setConnection(false); say("serviceStatus", err.message);
});

function stopListener(name) {
  if (name === "feed" && feedUnsub) feedUnsub();
  if (name === "chat" && chatUnsub) chatUnsub();
  if (name === "media" && mediaUnsub) mediaUnsub();
  if (name === "notifications" && notificationUnsub) notificationUnsub();
  if (name === "friends" && friendUnsub) friendUnsub();
  if (name === "groups" && groupUnsub) groupUnsub();
  if (name === "feed") feedUnsub = null;
  if (name === "chat") chatUnsub = null;
  if (name === "media") mediaUnsub = null;
  if (name === "notifications") notificationUnsub = null;
  if (name === "friends") friendUnsub = null;
  if (name === "groups") groupUnsub = null;
}
function stopAllListeners() {
  ["feed","chat","media","notifications","friends","groups"].forEach(stopListener);
}
onAuthStateChanged(auth, user => {
  currentUser = user;
  if (!user) {
    stopAllListeners();
    say("authStatus","আপনি লগইন করেননি।");
    say("feedList","পোস্ট দেখতে লগইন করুন।");
    say("authMessage","লগইন অথবা নিবন্ধন করুন।");
    return;
  }
  say("authStatus",`লগইন: ${user.email || user.uid}`);
  say("authMessage","সফলভাবে লগইন হয়েছে।");
  loadProfile();
  listenFeed();
  listenMedia();
  listenNotifications();
  listenFriendsGroups();
});

$("registerBtn").addEventListener("click", async () => {
  const name = clean($("authName").value);
  const email = clean($("authEmail").value).toLowerCase();
  const password = $("authPassword").value;
  if (name.length < 2 || !email || password.length < 6) return say("authMessage","নাম, সঠিক ইমেইল ও অন্তত ৬ অক্ষরের পাসওয়ার্ড দিন।");
  try {
    const cred = await createUserWithEmailAndPassword(auth,email,password);
    await updateProfile(cred.user,{displayName:name});
    const uid = cred.user.uid;
    await set(ref(db,`users/${uid}`),{
      uid, email, fullName:name, bio:"", photoURL:"",
      accountType:"personal", plan:"free", status:"active",
      emailVerified:false, profileLocked:false,
      createdAt:Date.now(), updatedAt:Date.now()
    });
    say("authMessage","নিবন্ধন সম্পন্ন হয়েছে।");
  } catch(e) { say("authMessage",friendlyError(e)); }
});
$("loginBtn").addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(auth,clean($("authEmail").value).toLowerCase(),$("authPassword").value);
  } catch(e) { say("authMessage",friendlyError(e)); }
});
$("logoutBtn").addEventListener("click", async () => {
  try { await signOut(auth); say("authMessage","লগআউট সম্পন্ন।"); }
  catch(e) { say("authMessage",friendlyError(e)); }
});
$("resetBtn").addEventListener("click", async () => {
  const email = clean($("authEmail").value).toLowerCase();
  if (!email) return say("authMessage","আগে ইমেইল লিখুন।");
  try { await sendPasswordResetEmail(auth,email); say("authMessage","পাসওয়ার্ড রিসেটের ইমেইল পাঠানো হয়েছে।"); }
  catch(e) { say("authMessage",friendlyError(e)); }
});
function friendlyError(e) {
  const map = {
    "auth/email-already-in-use":"এই ইমেইলে আগে অ্যাকাউন্ট তৈরি হয়েছে।",
    "auth/invalid-email":"ইমেইল ঠিকানা সঠিক নয়।",
    "auth/weak-password":"আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential":"ইমেইল অথবা পাসওয়ার্ড সঠিক নয়.",
    "PERMISSION_DENIED":"Firebase Database Rules অনুমতি দেয়নি।"
  };
  return map[e.code] || e.message || "একটি সমস্যা হয়েছে।";
}

function listenFeed() {
  stopListener("feed");
  feedUnsub = onValue(query(ref(db,"posts"),limitToLast(60)), snap => {
    const rows = [];
    snap.forEach(c => rows.push({id:c.key,...c.val()}));
    rows.reverse();
    $("feedList").innerHTML = rows.length ? rows.map(renderPost).join("") : "এখনো কোনো পোস্ট নেই।";
  }, e => say("postStatus",friendlyError(e)));
}
function renderPost(p) {
  const img = p.imageURL && validHttps(p.imageURL)
    ? `<img class="post-media" src="${escapeHTML(p.imageURL)}" alt="${escapeHTML(p.imageAlt || "পোস্টের ছবি")}" loading="lazy">` : "";
  const video = p.videoURL && validHttps(p.videoURL)
    ? `<video class="post-media" controls playsinline preload="metadata"><source src="${escapeHTML(p.videoURL)}">আপনার ব্রাউজার ভিডিও চালাতে পারছে না।</video>` : "";
  const owner = p.authorUid === currentUser?.uid;
  return `<article class="post" aria-label="পোস্ট">
    <strong>${escapeHTML(p.authorName || "AYNA BOOK ব্যবহারকারী")}</strong>
    <p>${escapeHTML(p.text || "")}</p>${img}${video}
    <p class="muted">লাইক: ${Object.keys(p.likes || {}).length}</p>
    <div class="actions">
      <button class="action" data-like="${escapeHTML(p.id)}" aria-label="লাইক দিন">♥<span>LIKE</span></button>
      <button class="action" data-comment="${escapeHTML(p.id)}" aria-label="মন্তব্য করুন">✎<span>COMMENT</span></button>
      <button class="action" data-share="${escapeHTML(p.id)}" aria-label="পোস্ট শেয়ার করুন">↗<span>SHARE</span></button>
      ${owner ? `<button class="action" data-delete="${escapeHTML(p.id)}" aria-label="নিজের পোস্ট মুছুন">⌫<span>DELETE</span></button>` : ""}
    </div></article>`;
}
$("feedList").addEventListener("click", async e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.like) await likePost(b.dataset.like);
  if (b.dataset.comment) await commentPost(b.dataset.comment);
  if (b.dataset.share) await sharePost(b.dataset.share);
  if (b.dataset.delete) await deletePost(b.dataset.delete);
});
$("publishPost").addEventListener("click", async () => {
  if (!requireUser()) return;
  const text = clean($("postText").value);
  const imageURL = clean($("postImage").value);
  const videoURL = clean($("postVideo").value);
  if (!text && !imageURL && !videoURL) return say("postStatus","পোস্টের লেখা অথবা মিডিয়া URL দিন।");
  if (imageURL && !validHttps(imageURL)) return say("postStatus","ছবির URL অবশ্যই HTTPS হতে হবে।");
  if (videoURL && !validHttps(videoURL)) return say("postStatus","ভিডিওর URL অবশ্যই HTTPS হতে হবে।");
  try {
    await set(push(ref(db,"posts")),{
      authorUid:currentUser.uid, authorName:currentUser.displayName || currentUser.email || "AYNA User",
      text, imageURL, videoURL, imageAlt:"পোস্টের ছবি", likeCount:0,
      status:"published", createdAt:Date.now(), updatedAt:Date.now()
    });
    $("postText").value = $("postImage").value = $("postVideo").value = "";
    say("postStatus","পোস্ট প্রকাশিত হয়েছে।");
  } catch(e) { say("postStatus",friendlyError(e)); }
});
$("clearPost").addEventListener("click", () => {
  ["postText","postImage","postVideo"].forEach(id => $(id).value = "");
  say("postStatus","লেখা মুছে ফেলা হয়েছে।");
});
async function likePost(id) {
  if (!requireUser()) return;
  try {
    const likeRef = ref(db,`posts/${id}/likes/${currentUser.uid}`);
    const snap = await get(likeRef);
    await set(likeRef,snap.exists() ? null : true);
  } catch(e) { say("postStatus",friendlyError(e)); }
}
async function commentPost(id) {
  if (!requireUser()) return;
  const text = clean(prompt("আপনার মন্তব্য লিখুন:"));