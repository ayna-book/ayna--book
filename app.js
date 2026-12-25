/* AYNA BOOK — Main application controller
 * Firebase Spark-compatible: Firebase Auth + Realtime Database only.
 * Media files are referenced by HTTPS URLs; no Firebase Storage upload.
 * Load with: <script type="module" src="./app.js"></script>
 */

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged, sendPasswordResetEmail, updateProfile
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getDatabase, ref, push, set, get, update, remove, onValue, query,
  limitToLast, orderByChild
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

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const $ = id => document.getElementById(id);
const clean = value => String(value ?? "").trim();
const now = () => Date.now();

const state = {
  user: null,
  listeners: new Map(),
  currentChatUid: "",
  currentMediaUrl: "",
  speech: null,
  recognition: null,
  fontScale: 1,
  aiEndpoint: ""
};

// Runtime styles: 60×60 controls and 5-second LED pulse.
// Screenshot-matched layout also requires matching index.html and style.css.
const ayStyle = document.createElement("style");
ayStyle.id = "ayna-app-runtime-styles";
ayStyle.textContent = `
  .action,.actions .action,.menu-trigger {
    width:60px;height:60px;min-width:60px;min-height:60px;
  }
  .bottom .action { flex:0 0 60px; }

  .firebase-led {
    width:1px;height:1px;background:#00e676;
    box-shadow:0 0 2px #00e676;position:relative;
  }
  .firebase-led.online {
    background:#00e676;box-shadow:0 0 2px #00e676;
  }
  .firebase-led.offline {
    background:#ff5252;box-shadow:0 0 3px #ff5252;
  }
  .firebase-led::after {
    content:"";position:absolute;inset:-8px;
    background:radial-gradient(circle,#00e676 0%,#00e67666 28%,transparent 74%);
    animation:aynaFiveSecondPulse 5s infinite;
  }
  @keyframes aynaFiveSecondPulse {
    0%,78%,100% {opacity:.08;transform:scale(.55)}
    85%,94% {opacity:1;transform:scale(1.25)}
  }
  .post-head {
    display:flex;align-items:center;gap:8px;
    position:relative;min-height:60px;
  }
  .post-head strong {flex:1}
  .post-more {
    width:60px;height:60px;min-width:60px;
    border:0;border-radius:50%;
    background:var(--panel2,#252525);
    color:inherit;font-size:30px;
  }
  .post-menu {
    position:absolute;right:4px;top:56px;z-index:20;
    min-width:190px;padding:8px;border-radius:12px;
    background:var(--panel,#181818);
    border:1px solid #777;box-shadow:0 8px 24px #0009;
  }
  .post-menu button {
    display:block;width:100%;min-height:48px;
    text-align:left;padding:8px 12px;border:0;
    border-radius:8px;background:transparent;color:inherit;
  }
  .post-menu button:focus-visible,.post-more:focus-visible {
    outline:3px solid #8ab4ff;outline-offset:2px;
  }
`;
document.head.appendChild(ayStyle);

function status(id, message) {
  const el = $(id);
  if (el) el.textContent = String(message ?? "");
}

function html(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

function safeHttps(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

function requireLogin(message = "এই কাজের জন্য আগে লগইন করুন।") {
  if (state.user) return true;
  status("authMessage", message);
  showPage("settings");
  return false;
}

function friendlyError(error) {
  const code = error?.code || "";
  const messages = {
    "auth/email-already-in-use":"এই ইমেইলে আগে অ্যাকাউন্ট তৈরি হয়েছে।",
    "auth/invalid-email":"ইমেইল ঠিকানা সঠিক নয়।",
    "auth/weak-password":"আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential":"ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed":"ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "PERMISSION_DENIED":"Firebase Database Rules অনুমতি দেয়নি।"
  };
  return messages[code] || error?.message || "একটি অপ্রত্যাশিত সমস্যা হয়েছে।";
}

function listen(key, path, callback, errorId) {
  stopListener(key);
  const unsubscribe = onValue(ref(db,path), callback, error => {
    if (errorId) status(errorId,friendlyError(error));
    console.error(`[AYNA:${key}]`,error);
  });
  state.listeners.set(key,unsubscribe);
}

function stopListener(key) {
  const unsubscribe = state.listeners.get(key);
  if (unsubscribe) unsubscribe();
  state.listeners.delete(key);
}

function stopAllListeners() {
  for (const key of [...state.listeners.keys()]) stopListener(key);
}

// Eight primary pages.
const PAGE_NAMES = new Set([
  "feed","profile","friends","chat",
  "media","ai","notifications","settings"
]);

function showPage(name) {
  if (!PAGE_NAMES.has(name)) return;

  document.querySelectorAll(".page").forEach(page => {
    page.classList.toggle("active",page.id === `page-${name}`);
  });

  closeDrawer();

  const heading = document.querySelector(`#page-${name} h2`);
  if (heading) {
    heading.setAttribute("tabindex","-1");
    heading.focus({preventScroll:true});
  }

  document.querySelectorAll("[data-page]").forEach(button => {
    const active = button.dataset.page === name;
    button.setAttribute("aria-current",active ? "page" : "false");
  });
}

function openDrawer() {
  $("drawer")?.classList.add("open");
  $("drawerBack")?.classList.add("open");
  $("drawer")?.setAttribute("aria-hidden","false");
  $("menuBtn")?.setAttribute("aria-expanded","true");
  $("closeMenu")?.focus();
}

function closeDrawer() {
  $("drawer")?.classList.remove("open");
  $("drawerBack")?.classList.remove("open");
  $("drawer")?.setAttribute("aria-hidden","true");
  $("menuBtn")?.setAttribute("aria-expanded","false");
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click",() => showPage(button.dataset.page));
});

$("menuBtn")?.addEventListener("click",openDrawer);
$("closeMenu")?.addEventListener("click",() => {
  closeDrawer();
  $("menuBtn")?.focus();
});
$("drawerBack")?.addEventListener("click",closeDrawer);
$("brandHome")?.addEventListener("click",() => showPage("feed"));

$("brandHome")?.addEventListener("keydown",event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    showPage("feed");
  }
});

document.addEventListener("keydown",event => {
  if (event.key === "Escape") closeDrawer();
});

// Real Firebase connection state controls LED colour.
function setConnection(online) {
  const led = $("firebaseLed");
  led?.classList.toggle("online",online);
  led?.classList.toggle("offline",!online);
  led?.setAttribute("aria-label",online ? "Firebase সংযুক্ত" : "Firebase বিচ্ছিন্ন");

  status("connectionText",online ? "Firebase connected" : "Firebase offline");
  status("drawerConnection",online ? "Firebase: Connected ✓" : "Firebase: Disconnected");
  status("serviceStatus",online
    ? "Realtime Database সংযুক্ত।"
    : "Database সংযোগ পাওয়া যাচ্ছে না।");
}

onValue(ref(db,".info/connected"),
  snap => setConnection(snap.val() === true),
  () => setConnection(false)
);

// Authentication: registration, login, logout and password reset.
$("registerBtn")?.addEventListener("click",async () => {
  const name = clean($("authName")?.value);
  const email = clean($("authEmail")?.value).toLowerCase();
  const password = $("authPassword")?.value || "";

  if (name.length < 2 || !email || password.length < 8) {
    status("authMessage","নাম, সঠিক ইমেইল ও অন্তত ৮ অক্ষরের পাসওয়ার্ড দিন।");
    return;
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth,email,password);
    await updateProfile(credential.user,{displayName:name});

    await set(ref(db,`users/${credential.user.uid}`),{
      uid:credential.user.uid,
      email,
      fullName:name,
      bio:"",
      photoURL:"",
      accountType:"personal",
      plan:"free",
      status:"active",
      emailVerified:false,
      profileLocked:false,
      createdAt:now(),
      updatedAt:now()
    });

    status("authMessage","নিবন্ধন সম্পন্ন হয়েছে।");
  } catch(error) {
    status("authMessage",friendlyError(error));
  }
});

$("loginBtn")?.addEventListener("click",async () => {
  try {
    await signInWithEmailAndPassword(
      auth,
      clean($("authEmail")?.value).toLowerCase(),
      $("authPassword")?.value || ""
    );
  } catch(error) {
    status("authMessage",friendlyError(error));
  }
});

$("logoutBtn")?.addEventListener("click",async () => {
  try {
    await signOut(auth);
    status("authMessage","লগআউট সম্পন্ন হয়েছে।");
  } catch(error) {
    status("authMessage",friendlyError(error));
  }
});

$("resetBtn")?.addEventListener("click",async () => {
  const email = clean($("authEmail")?.value).toLowerCase();
  if (!email) {
    status("authMessage","আগে ইমেইল লিখুন।");
    return;
  }

  try {
    await sendPasswordResetEmail(auth,email);
    status("authMessage","পাসওয়ার্ড রিসেটের ইমেইল পাঠানো হয়েছে।");
  } catch(error) {
    status("authMessage",friendlyError(error));
  }
});

onAuthStateChanged(auth,user => {
  state.user = user;

  if (!user) {
    stopAllListeners();
    status("authStatus","আপনি লগইন করেননি।");
    status("feedList","পোস্ট দেখতে লগইন করুন।");
    status("authMessage","লগইন অথবা নিবন্ধন করুন।");
    status("friendsList","বন্ধু দেখতে লগইন করুন।");
    status("groupsList","গ্রুপ দেখতে লগইন করুন।");
    return;
  }

  status("authStatus",`লগইন: ${user.email || user.uid}`);
  status("authMessage","সফলভাবে লগইন হয়েছে।");

  loadProfile();
  listenFeed();
  listenMedia();
  listenNotifications();
  listenFriendsAndGroups();
});