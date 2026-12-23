
import { initializeApp } from
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  deleteDoc,
  doc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

/* ======================================
   1. FIREBASE CONFIGURATION
   Firebase Console > Project settings
   > Your apps > Web app configuration
====================================== */

const firebaseConfig = {
  apiKey: "আপনার_WEB_API_KEY",
  authDomain: "আপনার_PROJECT_ID.firebaseapp.com",
  projectId: "আপনার_PROJECT_ID",
  storageBucket: "আপনার_STORAGE_BUCKET",
  messagingSenderId: "আপনার_MESSAGING_SENDER_ID",
  appId: "আপনার_WEB_APP_ID"
};

/* ======================================
   2. FIREBASE INITIALIZATION
====================================== */

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ======================================
   3. HTML ELEMENTS
====================================== */

const $ = id => document.getElementById(id);

const authPanel = $("authPanel");
const userPanel = $("userPanel");
const createPostPanel = $("createPostPanel");

const authForm = $("authForm");
const postForm = $("postForm");

const nameInput = $("nameInput");
const emailInput = $("emailInput");
const passwordInput = $("passwordInput");

const loginBtn = $("loginBtn");
const registerBtn = $("registerBtn");
const logoutBtn = $("logoutBtn");
const publishBtn = $("publishBtn");

const userName = $("userName");
const userEmail = $("userEmail");

const postText = $("postText");
const feed = $("feed");
const feedMessage = $("feedMessage");
const statusBox = $("status");

$("year").textContent = new Date().getFullYear();

/* ======================================
   4. APP STATE
====================================== */

let currentUser = null;
let unsubscribeFeed = null;
let busy = false;

function showStatus(message, isError = false) {
  statusBox.textContent = message;
  statusBox.style.color = isError ? "#ff7777" : "#ffd700";
}

function setBusy(value) {
  busy = value;
  loginBtn.disabled = value;
  registerBtn.disabled = value;
  logoutBtn.disabled = value;
  publishBtn.disabled = value;
}

/* ======================================
   5. ERROR HANDLING
====================================== */

function readableError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট খোলা হয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "পাসওয়ার্ড আরও শক্তিশালী করুন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",

    "auth/api-key-not-valid":
      "Firebase API Key সঠিক নয়। Firebase Console থেকে Web App Config পরীক্ষা করুন।",

    "permission-denied":
      "Firebase Security Rules অনুমতি দেয়নি।",

    "unavailable":
      "Firebase সার্ভার পাওয়া যাচ্ছে না। ইন্টারনেট পরীক্ষা করুন।"
  };

  return messages[code] ||
    `সমস্যা হয়েছে: ${error?.message || "অজানা ত্রুটি"}`;
}

/* ======================================
   6. LOGIN
====================================== */

authForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showStatus("ইমেইল ও পাসওয়ার্ড লিখুন।", true);
    return;
  }

  try {
    setBusy(true);
    showStatus("লগইন হচ্ছে...");

    await signInWithEmailAndPassword(auth, email, password);

    authForm.reset();
    showStatus("সফলভাবে লগইন হয়েছে।");

  } catch (error) {
    showStatus(readableError(error), true);

  } finally {
    setBusy(false);
  }
});

/* ======================================
   7. REGISTRATION
====================================== */

registerBtn.addEventListener("click", async () => {
  if (busy) return;

  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (name.length < 2) {
    showStatus("আপনার নাম কমপক্ষে ২ অক্ষরের হতে হবে।", true);
    return;
  }

  if (!email || password.length < 6) {
    showStatus("সঠিক ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।", true);
    return;
  }

  try {
    setBusy(true);
    showStatus("অ্যাকাউন্ট তৈরি হচ্ছে...");

    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    await updateProfile(result.user, {
      displayName: name
    });

    authForm.reset();
    showStatus("অভিনন্দন! আপনার অ্যাকাউন্ট তৈরি হয়েছে।");

  } catch (error) {
    showStatus(readableError(error), true);

  } finally {
    setBusy(false);
  }
});

/* ======================================
   8. LOGOUT
====================================== */

logoutBtn.addEventListener("click", async () => {
  try {
    await signOut(auth);
    showStatus("আপনি লগআউট করেছেন।");

  } catch (error) {
    showStatus(readableError(error), true);
  }
});

/* ======================================
   9. AUTH STATE
====================================== */

onAuthStateChanged(auth, user => {
  currentUser = user;

  if (user) {
    authPanel.classList.add("hidden");
    userPanel.classList.remove("hidden");
    createPostPanel.classList.remove("hidden");

    userName.textContent =
      user.displayName || "AYNA BOOK সদস্য";

    userEmail.textContent = user.email || "";

  } else {
    authPanel.classList.remove("hidden");
    userPanel.classList.add("hidden");
    createPostPanel.classList.add("hidden");
  }
});

/* ======================================
   10. CREATE POST
====================================== */

postForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) {
    showStatus("পোস্ট করতে প্রথমে লগইন করুন।", true);
    return;
  }

  const text = postText.value.trim();

  if (!text) {
    showStatus("পোস্টের লেখা লিখুন।", true);
    return;
  }

  if (busy) return;

  try {
    setBusy(true);
    showStatus("পোস্ট প্রকাশ হচ্ছে...");

    await addDoc(collection(db, "posts"), {
      uid: currentUser.uid,
      authorName:
        currentUser.displayName || "AYNA BOOK সদস্য",
      authorEmail: currentUser.email || "",
      text,
      likes: [],
      createdAt: serverTimestamp()
    });

    postForm.reset();
    showStatus("আপনার পোস্ট প্রকাশিত হয়েছে।");

  } catch (error) {
    showStatus(readableError(error), true);

  } finally {
    setBusy(false);
  }
});

/* ======================================
   11. LOAD LIVE FEED
====================================== */

function loadFeed() {
  if (unsubscribeFeed) {
    unsubscribeFeed();
    unsubscribeFeed = null;
  }

  const postsQuery = query(
    collection(db, "posts"),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  unsubscribeFeed = onSnapshot(
    postsQuery,
    snapshot => {
      feed.replaceChildren();

      if (snapshot.empty) {
        feedMessage.textContent = "এখনো কোনো পোস্ট নেই।";
        return;
      }

      feedMessage.textContent = "";

      snapshot.forEach(postDoc => {
        const post = postDoc.data();
        const postElement = document.createElement("article");
        postElement.className = "post";

        const author = document.createElement("strong");
        author.textContent = post.authorName || "AYNA BOOK সদস্য";

        const content = document.createElement("p");
        content.textContent = post.text || "";

        const date = document.createElement("small");
        const timestamp = post.createdAt?.toDate?.();

        date.textContent = timestamp
          ? timestamp.toLocaleString("bn-BD")
          : "এইমাত্র";

        postElement.append(author, content, date);

        if (currentUser && currentUser.uid === post.uid) {
          const deleteButton = document.createElement("button");
          deleteButton.className = "secondary";
          deleteButton.type = "button";
          deleteButton.textContent = "পোস্ট মুছুন";

          deleteButton.addEventListener("click", async () => {
            const confirmed = confirm(
              "আপনি কি নিজের এই পোস্টটি মুছে ফেলতে চান?"
            );

            if (!confirmed) return;

            try {
              await deleteDoc(doc(db, "posts", postDoc.id));
              showStatus("পোস্ট মুছে ফেলা হয়েছে।");

            } catch (error) {
              showStatus(readableError(error), true);
            }
          });

          postElement.appendChild(deleteButton);
        }

        feed.appendChild(postElement);
      });
    },

    error => {
      feedMessage.textContent = readableError(error);
    }
  );
}

loadFeed();

/* ======================================
   12. NETWORK STATUS
====================================== */

window.addEventListener("online", () => {
  showStatus("ইন্টারনেট সংযোগ ফিরে এসেছে।");
});

window.addEventListener("offline", () => {
  showStatus("ইন্টারনেট সংযোগ বিচ্ছিন্ন।", true);
});

/* ======================================
   AYNA BOOK CORE STARTER
====================================== */

console.log("AYNA BOOK Firebase app initialized.");
