
/* =====================================================
   AYNA BOOK — COMPLETE APPLICATION
   Version: 2.0
   Firebase SDK: 10.12.2 Modular
   Compatible with current index.html
===================================================== */

import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  doc,
  deleteDoc,
  updateDoc,
  arrayUnion,
  arrayRemove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


/* =====================================================
   1. FIREBASE CONFIGURATION
===================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};


/* =====================================================
   2. INITIALIZE FIREBASE
===================================================== */

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);


/* =====================================================
   3. ELEMENT SELECTOR
===================================================== */

const $ = (id) => document.getElementById(id);

let stopFeedListener = null;


/* =====================================================
   4. MESSAGE SYSTEM
===================================================== */

function showMessage(element, message, error = false) {

  if (!element) return;

  element.textContent = message;

  element.classList.toggle("error", error);
}

function notify(message) {

  const toast = $("toast");

  if (toast) {
    toast.textContent = message;
    toast.style.display = "block";

    window.setTimeout(() => {
      toast.style.display = "none";
    }, 3500);

  } else {
    alert(message);
  }
}


/* =====================================================
   5. ERROR HANDLING
===================================================== */

function friendlyError(error) {

  const errors = {

    "auth/email-already-in-use":
      "এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।",

    "auth/invalid-email":
      "ইমেইল ঠিক নয়।",

    "auth/weak-password":
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "permission-denied":
      "Firebase Rules অনুমতি দেয়নি।",

    "storage/unauthorized":
      "Firebase Storage অনুমতি দেয়নি।",

    "storage/object-not-found":
      "ছবিটি পাওয়া যায়নি।"

  };

  return errors[error.code] ||
    error.message ||
    "কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}


/* =====================================================
   6. BUTTON LOADING
===================================================== */

function setBusy(form, busy) {

  if (!form) return;

  const button = form.querySelector(
    'button[type="submit"]'
  );

  if (!button) return;

  if (!button.dataset.originalText) {
    button.dataset.originalText =
      button.textContent;
  }

  button.disabled = busy;

  button.textContent = busy
    ? "অপেক্ষা করুন..."
    : button.dataset.originalText;
}


/* =====================================================
   7. LOGIN / REGISTER SWITCH
===================================================== */

function switchAuth(mode) {

  const login = mode === "login";

  const loginForm = $("loginForm");
  const registerForm = $("registerForm");

  if (!loginForm || !registerForm) return;

  loginForm.classList.toggle("hidden", !login);
  registerForm.classList.toggle("hidden", login);

  $("showLogin")?.classList.toggle("active", login);
  $("showRegister")?.classList.toggle("active", !login);

  showMessage($("authMessage"), "");
}

$("showLogin")?.addEventListener("click", () => {
  switchAuth("login");
});

$("showRegister")?.addEventListener("click", () => {
  switchAuth("register");
});


/* =====================================================
   8. REGISTRATION
===================================================== */

$("registerForm")?.addEventListener(
  "submit",
  async (event) => {

    event.preventDefault();

    const form = event.currentTarget;

    const name = $("registerName").value.trim();
    const email = $("registerEmail").value.trim();
    const password = $("registerPassword").value;

    if (!name) {
      showMessage(
        $("authMessage"),
        "আপনার পূর্ণ নাম লিখুন।",
        true
      );
      return;
    }

    if (password.length < 6) {
      showMessage(
        $("authMessage"),
        "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        true
      );
      return;
    }

    setBusy(form, true);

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

      await sendEmailVerification(
        credential.user
      );

      await signOut(auth);

      form.reset();

      switchAuth("login");

      showMessage(
        $("authMessage"),
        "অ্যাকাউন্ট তৈরি হয়েছে। আপনার ইমেইলে পাঠানো Verification Link খুলে অ্যাকাউন্ট যাচাই করুন।"
      );

    } catch (error) {

      showMessage(
        $("authMessage"),
        friendlyError(error),
        true
      );

    } finally {

      setBusy(form, false);

    }

  }
);


/* =====================================================
   9. LOGIN
===================================================== */

$("loginForm")?.addEventListener(
  "submit",
  async (event) => {

    event.preventDefault();

    const form = event.currentTarget;

    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;

    setBusy(form, true);

    try {

      const credential =
        await signInWithEmailAndPassword(
          auth,
          email,
          password
        );

      await credential.user.reload();

      if (!auth.currentUser.emailVerified) {

        await signOut(auth);

        showMessage(
          $("authMessage"),
          "আপনার ইমেইল যাচাই করা হয়নি। ইমেইলের Verification Link খুলুন।",
          true
        );

        return;
      }

      form.reset();

      showMessage($("authMessage"), "");

    } catch (error) {

      showMessage(
        $("authMessage"),
        friendlyError(error),
        true
      );

    } finally {

      setBusy(form, false);

    }

  }
);


/* =====================================================
   10. FORGOT PASSWORD
===================================================== */

$("forgotPasswordBtn")?.addEventListener(
  "click",
  async () => {

    const email = $("loginEmail").value.trim();

    if (!email) {

      showMessage(
        $("authMessage"),
        "প্রথমে আপনার ইমেইল লিখুন।",
        true
      );

      return;
    }

    try {

      await sendPasswordResetEmail(auth, email);

      showMessage(
        $("authMessage"),
        "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।"
      );

    } catch (error) {

      showMessage(
        $("authMessage"),
        friendlyError(error),
        true
      );

    }

  }
);


/* =====================================================
   11. LOGOUT
===================================================== */

$("logoutBtn")?.addEventListener(
  "click",
  async () => {

    try {

      await signOut(auth);

      notify("আপনি সফলভাবে Logout করেছেন।");

    } catch (error) {

      notify(friendlyError(error));

    }

  }
);


/* =====================================================
   12. AUTHENTICATION STATE
===================================================== */

onAuthStateChanged(auth, async (user) => {

  const authSection = $("authSection");
  const appSection = $("appSection");
  const logoutButton = $("logoutBtn");

  const status = $("connectionStatus");

  if (status) {
    status.textContent = "Firebase সংযুক্ত";
    status.classList.add("connected");
  }

  if (user) {

    try {

      await user.reload();

      const currentUser = auth.currentUser;

      if (!currentUser || !currentUser.emailVerified) {

        await signOut(auth);
        return;
      }

      authSection?.classList.add("hidden");
      appSection?.classList.remove("hidden");
      logoutButton?.classList.remove("hidden");

      $("userName").textContent =
        currentUser.displayName ||
        "AYNA BOOK ব্যবহারকারী";

      $("userEmail").textContent =
        currentUser.email || "";

      $("avatarInitial").textContent =
        (
          currentUser.displayName ||
          currentUser.email ||
          "A"
        ).charAt(0).toUpperCase();

      startFeed();

    } catch (error) {

      console.error("Authentication error:", error);

      notify(friendlyError(error));

    }

  } else {

    appSection?.classList.add("hidden");
    authSection?.classList.remove("hidden");
    logoutButton?.classList.add("hidden");

    if (stopFeedListener) {

      stopFeedListener();
      stopFeedListener = null;

    }

  }

});


/* =====================================================
   13. MENU BUTTON
===================================================== */

$("menuBtn")?.addEventListener("click", () => {

  const sidebar = document.querySelector(".sidebar");

  if (!sidebar) {
    notify("Menu এখনো প্রস্তুত নয়।");
    return;
  }

  sidebar.classList.toggle("hidden");

});


/* =====================================================
   14. CREATE POST SHORTCUT
===================================================== */

$("focusComposerBtn")?.addEventListener(
  "click",
  () => {

    const textBox = $("postText");

    if (!textBox) return;

    textBox.focus();

    textBox.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

  }
);


/* =====================================================
   15. IMAGE SELECTION
===================================================== */

$("postImage")?.addEventListener(
  "change",
  () => {

    const file = $("postImage").files[0];

    $("imageName").textContent = file
      ? file.name
      : "সর্বোচ্চ ৫ MB";

  }
);


/* =====================================================
   16. PUBLISH POST
===================================================== */

$("postForm")?.addEventListener(
  "submit",
  async (event) => {

    event.preventDefault();

    const user = auth.currentUser;

    if (!user || !user.emailVerified) {

      showMessage(
        $("postMessage"),
        "পোস্ট করতে আগে যাচাইকৃত অ্যাকাউন্ট দিয়ে Login করুন।",
        true
      );

      return;
    }

    const form = event.currentTarget;

    const text = $("postText").value.trim();

    const file = $("postImage").files[0];

    if (!text && !file) {

      showMessage(
        $("postMessage"),
        "লেখা অথবা ছবি যোগ করুন।",
        true
      );

      return;
    }

    if (file && !file.type.startsWith("image/")) {

      showMessage(
        $("postMessage"),
        "শুধু ছবি নির্বাচন করুন।",
        true
      );

      return;
    }

    if (file && file.size > 5 * 1024 * 1024) {

      showMessage(
        $("postMessage"),
        "ছবির আকার ৫ MB-এর বেশি হতে পারবে না।",
        true
      );

      return;
    }

    setBusy(form, true);

    try {

      let imageUrl = "";

      if (file) {

        const safeName = file.name.replace(
          /[^a-zA-Z0-9._-]/g,
          "_"
        );

        const imageRef = ref(
          storage,
          `posts/${user.uid}/${Date.now()}_${safeName}`
        );

        const uploaded = await uploadBytes(
          imageRef,
          file,
          {
            contentType: file.type
          }
        );

        imageUrl = await getDownloadURL(
          uploaded.ref
        );

      }

      await addDoc(collection(db, "posts"), {

        uid: user.uid,

        authorName:
          user.displayName || "AYNA BOOK User",

        authorEmail: user.email || "",

        text: text,

        imageUrl: imageUrl,

        likes: [],

        createdAt: serverTimestamp()

      });

      form.reset();

      $("imageName").textContent = "সর্বোচ্চ ৫ MB";

      showMessage(
        $("postMessage"),
        "আপনার পোস্ট প্রকাশ হয়েছে।"
      );

    } catch (error) {

      showMessage(
        $("postMessage"),
        friendlyError(error),
        true
      );

    } finally {

      setBusy(form, false);

    }

  }
);


/* =====================================================
   17. LIVE FEED
===================================================== */

function startFeed() {

  if (stopFeedListener) {
    stopFeedListener();
  }

  const feed = $("feed");

  if (!feed) return;

  const postsQuery = query(
    collection(db, "posts"),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  stopFeedListener = onSnapshot(

    postsQuery,

    (snapshot) => {

      feed.replaceChildren();

      if (snapshot.empty) {

        const empty = document.createElement("div");

        empty.className = "card empty-state";

        empty.textContent =
          "এখনো কোনো পোস্ট নেই। আপনার প্রথম পোস্টটি লিখুন!";

        feed.append(empty);

        return;
      }

      snapshot.forEach((postDoc) => {

        feed.append(renderPost(postDoc));

      });

    },

    (error) => {

      console.error("Feed error:", error);

      feed.textContent = friendlyError(error);

    }

  );

}


/* =====================================================
   18. RENDER POST
===================================================== */

function renderPost(postDoc) {

  const post = postDoc.data();

  const user = auth.currentUser;

  const article = document.createElement("article");

  article.className = "card post";

  /* Post header */

  const header = document.createElement("div");

  header.className = "post-header";

  const avatar = document.createElement("div");

  avatar.className = "avatar small-avatar";

  avatar.textContent =
    (post.authorName || "A").charAt(0).toUpperCase();

  const author = document.createElement("div");

  const authorName = document.createElement("strong");

  authorName.textContent =
    post.authorName || "AYNA BOOK User";

  const date = document.createElement("small");

  date.textContent = post.createdAt?.toDate
    ? post.createdAt.toDate().toLocaleString("bn-BD")
    : "এইমাত্র";

  author.append(authorName, date);

  header.append(avatar, author);

  article.append(header);


  /* Post text */

  if (post.text) {

    const body = document.createElement("p");

    body.className = "post-text";

    body.textContent = post.text;

    article.append(body);

  }


  /* Post image */

  if (post.imageUrl) {

    const image = document.createElement("img");

    image.className = "post-image";

    image.src = post.imageUrl;

    image.alt = "AYNA BOOK Post Image";

    image.loading = "lazy";

    article.append(image);

  }


  /* Post actions */

  const actions = document.createElement("div");

  actions.className = "post-actions";

  const likes = Array.isArray(post.likes)
    ? post.likes
    : [];


  /* Like button */

  const likeButton = document.createElement("button");

  likeButton.className = "text-button";

  const liked = user && likes.includes(user.uid);

  likeButton.textContent =
    `${liked ? "♥" : "♡"} পছন্দ (${likes.length})`;

  likeButton.addEventListener("click", async () => {

    if (!user) return;

    try {

      const postRef = doc(db, "posts", postDoc.id);

      if (likes.includes(user.uid)) {

        await updateDoc(postRef, {
          likes: arrayRemove(user.uid)
        });

      } else {

        await updateDoc(postRef, {
          likes: arrayUnion(user.uid)
        });

      }

    } catch (error) {

      notify(friendlyError(error));

    }

  });

  actions.append(likeButton);


  /* Delete own post */

  if (user && user.uid === post.uid) {

    const deleteButton = document.createElement("button");

    deleteButton.className = "text-button danger";

    deleteButton.textContent = "পোস্ট মুছুন";

    deleteButton.addEventListener("click", async () => {

      const confirmed = confirm(
        "আপনি কি পোস্টটি মুছতে চান?"
      );

      if (!confirmed) return;

      try {

        await deleteDoc(doc(db, "posts", postDoc.id));

        notify("পোস্ট মুছে ফেলা হয়েছে।");

      } catch (error) {

        notify(friendlyError(error));

      }

    });

    actions.append(deleteButton);

  }

  article.append(actions);

  return article;

}


/* =====================================================
   19. INTERNET STATUS
===================================================== */

window.addEventListener("online", () => {

  const status = $("connectionStatus");

  if (status) {
    status.textContent = "ইন্টারনেট সংযুক্ত";
  }

});

window.addEventListener("offline", () => {

  const status = $("connectionStatus");

  if (status) {
    status.textContent = "ইন্টারনেট সংযোগ নেই";
  }

});


/* =====================================================
   20. APPLICATION READY
===================================================== */

console.log("AYNA BOOK Application Loaded.");

console.log(
  "Firebase Project:",
  firebaseConfig.projectId
);

window.AYNA_BOOK = {
  app,
  auth,
  db,
  storage
};
