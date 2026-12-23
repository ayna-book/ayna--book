import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getDatabase,
  ref,
  push,
  set,
  onValue,
  update,
  remove
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";


/* =================================
   FIREBASE CONFIGURATION
================================= */

const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.firebaseio.com",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_FIREBASE_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);


/* =================================
   GLOBAL SETTINGS
================================= */

const $ = id => document.getElementById(id);

const STORAGE_KEY = "ayna-book-settings-v1";

const defaults = {
  name: "Member",
  bio: "",
  dark: true,
  eye: false,
  fontScale: "1.08",
  posts: [],
  dm: [],
  channels: []
};

let state = loadLocal();

let unsubPosts = null;
let unsubRooms = null;


/* =================================
   LOCAL STORAGE
================================= */

function loadLocal() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "{}"
    );

    return {
      ...structuredClone(defaults),
      ...saved
    };

  } catch {
    return structuredClone(defaults);
  }
}

function saveLocal() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(state)
  );
}


/* =================================
   SECURITY / HTML ESCAPE
================================= */

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]
  );
}

function validRoom(room) {
  return /^[a-zA-Z0-9_-]{1,60}$/.test(room);
}


/* =================================
   PROFILE AND THEME
================================= */

function renderSettings() {

  document.body.classList.toggle(
    "light-theme",
    !state.dark
  );

  document.body.classList.toggle(
    "eye-protect",
    state.eye
  );

  document.documentElement.style.setProperty(
    "--font-scale",
    state.fontScale
  );

  $("profileName").value = state.name;
  $("profileBio").value = state.bio;

  $("drawerName").textContent = state.name;

  $("darkBtn").textContent =
    `ডার্ক মোড: ${state.dark ? "ON" : "OFF"}`;

  $("eyeBtn").textContent =
    `আই প্রটেক্ট: ${state.eye ? "ON" : "OFF"}`;

  $("fontScale").value = state.fontScale;
}


/* =================================
   FEED RENDER
================================= */

function renderFeed() {

  const list = $("feedList");

  const posts = state.posts.filter(
    post => !post.hidden
  );

  if (!posts.length) {
    list.innerHTML =
      '<div class="card">এখনো কোনো পোস্ট নেই।</div>';
    return;
  }

  list.innerHTML = posts.map(post => {

    const marks = post.marks || {};

    return `
      <article class="card" data-id="${escapeHTML(post.id)}">

        <div class="post-head">

          <div>
            <strong>
              ${escapeHTML(post.author || "Member")}
            </strong>

            <div class="muted">
              ${new Date(
                post.createdAt || Date.now()
              ).toLocaleString()}
            </div>
          </div>

          <div class="menu-wrap">

            <button class="dot-btn" type="button">
              ⋮
            </button>

            <div class="menu-popover">

              <button class="action edit-btn" type="button">
                Edit
              </button>

              <button class="action hide-btn" type="button">
                Hide
              </button>

              <button class="action del-btn" type="button">
                Delete
              </button>

            </div>
          </div>

        </div>

        <p style="white-space:pre-wrap;overflow-wrap:anywhere">
          ${escapeHTML(post.text)}
        </p>

        <div class="sym-bar">

          ${["👍","❤️","😂","😮","😢","👏"].map(sym => `
            <button
              class="sym-btn"
              data-sym="${sym}"
              type="button"
            >
              ${sym} ${Number(marks[sym] || 0)}
            </button>
          `).join("")}

        </div>

      </article>
    `;

  }).join("");
}


/* =================================
   DM RENDER
================================= */

function renderDM() {

  const list = $("dmList");

  if (!state.dm.length) {
    list.innerHTML =
      '<div class="muted">এখনো কোনো মেসেজ নেই।</div>';
    return;
  }

  list.innerHTML = state.dm.map(message => `
    <div class="card">

      <strong>
        ${escapeHTML(message.from || "Member")}
      </strong>

      <div class="muted">
        ${new Date(
          message.ts || Date.now()
        ).toLocaleString()}
      </div>

      <p style="white-space:pre-wrap;overflow-wrap:anywhere">
        ${escapeHTML(message.text)}
      </p>

    </div>
  `).join("");
}


/* =================================
   PLAYLIST RENDER
================================= */

function renderChannels() {

  $("channelList").innerHTML =
    state.channels.map((channel, index) => `

      <div class="channel-item">

        <div>
          <strong>
            ${escapeHTML(channel.name)}
          </strong>

          <div class="muted">
            ${escapeHTML(channel.region || "Stream")}
          </div>
        </div>

        <button
          class="action play-ch-btn"
          data-index="${index}"
          type="button"
        >
          Play
        </button>

      </div>

    `).join("");
}


function renderAll() {
  renderSettings();
  renderFeed();
  renderDM();
  renderChannels();
}


/* =================================
   FIREBASE LISTENERS
================================= */

function detachListeners() {

  if (unsubPosts) {
    unsubPosts();
    unsubPosts = null;
  }

  if (unsubRooms) {
    unsubRooms();
    unsubRooms = null;
  }
}


function attachPostListener() {

  if (unsubPosts) {
    unsubPosts();
  }

  unsubPosts = onValue(
    ref(db, "posts"),

    snapshot => {

      const value = snapshot.val() || {};

      state.posts = Object.entries(value)
        .map(([id, post]) => ({
          ...post,
          id
        }))
        .sort(
          (a, b) =>
            (b.createdAt || 0) -
            (a.createdAt || 0)
        );

      saveLocal();
      renderFeed();

      $("postStatus").textContent =
        "Firebase RTDB synced";

    },

    error => {
      $("postStatus").textContent =
        `RTDB ত্রুটি: ${error.message}`;
    }
  );
}


function attachRoomListener() {

  if (unsubRooms) {
    unsubRooms();
    unsubRooms = null;
  }

  if (!auth.currentUser) return;

  const room =
    $("dmRoom").value.trim() || "global-room";

  if (!validRoom(room)) {

    $("dmStatus").textContent =
      "Room নাম বৈধ নয়।";

    return;
  }

  unsubRooms = onValue(
    ref(db, `rooms/${room}`),

    snapshot => {

      const value = snapshot.val() || {};

      state.dm = Object.entries(value)
        .map(([id, message]) => ({
          ...message,
          id
        }))
        .sort(
          (a, b) =>
            (a.ts || 0) - (b.ts || 0)
        );

      saveLocal();
      renderDM();

      $("dmStatus").textContent =
        `${room} • DM synced`;

    },

    error => {

      $("dmStatus").textContent =
        `DM ত্রুটি: ${error.message}`;

    }
  );
}


/* =================================
   POST PUBLISH
================================= */

$("publishBtn").addEventListener(
  "click",
  async () => {

    const text = $("postInput").value.trim();

    if (!text) return;

    const user = auth.currentUser;

    if (!user) {

      $("postStatus").textContent =
        "পোস্ট করতে লগইন করুন।";

      return;
    }

    const item = {

      author: state.name,
      text,
      hidden: false,
      marks: {},
      createdAt: Date.now(),
      uid: user.uid

    };

    $("publishBtn").disabled = true;

    try {

      const node = push(ref(db, "posts"));

      await set(node, item);

      $("postInput").value = "";

      $("postStatus").textContent =
        "পোস্ট প্রকাশিত হয়েছে।";

    } catch (error) {

      $("postStatus").textContent =
        `পোস্ট ব্যর্থ: ${error.message}`;

    } finally {

      $("publishBtn").disabled = false;

    }

  }
);


/* =================================
   POST ACTIONS
================================= */

$("feedList").addEventListener(
  "click",
  async event => {

    const card = event.target.closest(
      "article[data-id]"
    );

    if (!card) return;

    const post = state.posts.find(
      item => item.id === card.dataset.id
    );

    if (!post) return;

    const user = auth.currentUser;

    if (event.target.closest(".dot-btn")) {

      document.querySelectorAll(
        ".menu-popover.open"
      ).forEach(menu => {
        menu.classList.remove("open");
      });

      card.querySelector(
        ".menu-popover"
      ).classList.toggle("open");

      return;
    }


    if (event.target.closest(".edit-btn")) {

      if (!user || post.uid !== user.uid) {
        alert("শুধু নিজের পোস্ট সম্পাদনা করতে পারবেন।");
        return;
      }

      const next = prompt(
        "পোস্ট সংশোধন করুন:",
        post.text
      );

      if (next === null || !next.trim()) return;

      try {

        await update(
          ref(db, `posts/${post.id}`),
          {
            text: next.trim(),
            updatedAt: Date.now()
          }
        );

      } catch (error) {
        alert(error.message);
      }

      return;
    }


    if (event.target.closest(".hide-btn")) {

      if (!user || post.uid !== user.uid) {
        alert("শুধু নিজের পোস্ট লুকাতে পারবেন।");
        return;
      }

      try {

        await update(
          ref(db, `posts/${post.id}`),
          { hidden: true }
        );

      } catch (error) {
        alert(error.message);
      }

      return;
    }


    if (event.target.closest(".del-btn")) {

      if (!user || post.uid !== user.uid) {
        alert("শুধু নিজের পোস্ট ডিলিট করতে পারবেন।");
        return;
      }

      if (!confirm("পোস্টটি ডিলিট করবেন?")) {
        return;
      }

      try {

        await remove(
          ref(db, `posts/${post.id}`)
        );

      } catch (error) {
        alert(error.message);
      }

      return;
    }


    const reaction = event.target.closest(
      ".sym-btn"
    );

    if (reaction) {

      if (!user) {
        alert("রিঅ্যাকশন দিতে লগইন করুন।");
        return;
      }

      const symbol = reaction.dataset.sym;

      const marks = {
        ...(post.marks || {}),
        [symbol]:
          ((post.marks || {})[symbol] || 0) + 1
      };

      try {

        await update(
          ref(db, `posts/${post.id}`),
          { marks }
        );

      } catch (error) {
        alert(error.message);
      }
    }

  }
);


/* =================================
   FIREBASE AUTHENTICATION
================================= */

$("loginBtn").addEventListener(
  "click",
  async () => {

    const email =
      $("authEmail").value.trim();

    const password =
      $("authPass").value;

    if (!email || !password) {
      $("authStatus").textContent =
        "ইমেইল ও পাসওয়ার্ড লিখুন।";
      return;
    }

    try {

      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      $("authStatus").textContent =
        "লগইন সফল।";

    } catch (error) {

      $("authStatus").textContent =
        `লগইন ব্যর্থ: ${error.message}`;

    }

  }
);


$("regBtn").addEventListener(
  "click",
  async () => {

    const email =
      $("authEmail").value.trim();

    const password =
      $("authPass").value;

    if (!email || password.length < 6) {

      $("authStatus").textContent =
        "সঠিক ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।";

      return;
    }

    try {

      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      $("authStatus").textContent =
        "রেজিস্ট্রেশন সফল।";

    } catch (error) {

      $("authStatus").textContent =
        `রেজিস্ট্রেশন ব্যর্থ: ${error.message}`;

    }

  }
);


$("logoutBtn").addEventListener(
  "click",
  async () => {

    try {
      await signOut(auth);
    } catch (error) {
      $("authStatus").textContent =
        error.message;
    }

  }
);


onAuthStateChanged(auth, user => {

  if (user) {

    $("authStatus").textContent =
      `Connected: ${user.email || user.uid}`;

    attachPostListener();
    attachRoomListener();

  } else {

    detachListeners();

    $("authStatus").textContent =
      "Signed out";

    $("postStatus").textContent =
      "Firebase ব্যবহারের জন্য লগইন করুন।";

  }

});


/* =================================
   DRAWER
================================= */

const drawer = $("settingsDrawer");
const backdrop = $("drawerBackdrop");

function openDrawer() {
  drawer.classList.add("open");
  backdrop.classList.add("open");
}

function closeDrawer() {
  drawer.classList.remove("open");
  backdrop.classList.remove("open");
}

$("menuBarBtn").addEventListener(
  "click",
  openDrawer
);

$("closeDrawerBtn").addEventListener(
  "click",
  closeDrawer
);

backdrop.addEventListener(
  "click",
  closeDrawer
);

document.addEventListener(
  "keydown",
  event => {
    if (event.key === "Escape") {
      closeDrawer();
    }
  }
);


/* =================================
   PROFILE SETTINGS
================================= */

$("saveProfileBtn").addEventListener(
  "click",
  () => {

    state.name =
      $("profileName").value.trim() || "Member";

    state.bio =
      $("profileBio").value.trim();

    saveLocal();
    renderSettings();
    closeDrawer();

  }
);


/* =================================
   THEME SETTINGS
================================= */

$("darkBtn").addEventListener(
  "click",
  () => {

    state.dark = !state.dark;

    saveLocal();
    renderSettings();

  }
);


$("eyeBtn").addEventListener(
  "click",
  () => {

    state.eye = !state.eye;

    saveLocal();
    renderSettings();

  }
);


$("fontScale").addEventListener(
  "change",
  event => {

    state.fontScale =
      ["1", "1.08", "1.2"].includes(
        event.target.value
      )
        ? event.target.value
        : "1.08";

    saveLocal();
    renderSettings();

  }
);


/* =================================
   RESTORE HIDDEN POSTS
================================= */

$("restoreHiddenBtn").addEventListener(
  "click",
  async () => {

    if (!auth.currentUser) {
      alert("লগইন করুন।");
      return;
    }

    const mine = state.posts.filter(
      post =>
        post.hidden &&
        post.uid === auth.currentUser.uid
    );

    try {

      await Promise.all(
        mine.map(post =>
          update(
            ref(db, `posts/${post.id}`),
            { hidden: false }
          )
        )
      );

      alert(
        `${mine.length}টি পোস্ট ফেরানো হয়েছে।`
      );

    } catch (error) {
      alert(error.message);
    }

  }
);


/* =================================
   CLEAR LOCAL SETTINGS
================================= */

$("clearLocalBtn").addEventListener(
  "click",
  () => {

    if (!confirm(
      "এই ডিভাইসের সংরক্ষিত সেটিংস মুছবেন?"
    )) {
      return;
    }

    localStorage.removeItem(STORAGE_KEY);

    state = structuredClone(defaults);

    renderAll();

  }
);


/* =================================
   DIRECT MESSAGE
================================= */

$("dmRoom").addEventListener(
  "change",
  attachRoomListener
);


$("dmSendBtn").addEventListener(
  "click",
  async () => {

    const text =
      $("dmInput").value.trim();

    const room =
      $("dmRoom").value.trim() || "global-room";

    if (!text) return;

    if (!auth.currentUser) {

      $("dmStatus").textContent =
        "মেসেজ পাঠাতে লগইন করুন।";

      return;
    }

    if (!validRoom(room)) {

      $("dmStatus").textContent =
        "Room নাম বৈধ নয়।";

      return;
    }

    const message = {

      from: state.name,
      text,
      ts: Date.now(),
      uid: auth.currentUser.uid

    };

    $("dmSendBtn").disabled = true;

    try {

      await push(
        ref(db, `rooms/${room}`),
        message
      );

      $("dmInput").value = "";

      $("dmStatus").textContent =
        "মেসেজ পাঠানো হয়েছে।";

    } catch (error) {

      $("dmStatus").textContent =
        `মেসেজ ব্যর্থ: ${error.message}`;

    } finally {

      $("dmSendBtn").disabled = false;

    }

  }
);


/* =================================
   M3U PLAYLIST PARSER
================================= */

function parseM3U(content) {

  const list = [];

  let name = "";

  for (const raw of content.split(/\r?\n/)) {

    const line = raw.trim();

    if (!line) continue;

    if (line.startsWith("#EXTINF:")) {

      name =
        line.split(",").slice(1).join(",").trim()
        || "Unnamed stream";

      continue;
    }

    if (line.startsWith("#")) continue;

    try {

      const url = new URL(line);

      if (
        url.protocol === "https:" &&
        list.length < 500
      ) {

        list.push({

          no: list.length + 1,
          region: "EXT",
          name:
            name || `Stream ${list.length + 1}`,
          url: url.href

        });

      }

    } catch {}

    name = "";

    if (list.length >= 500) break;

  }

  return list;
}


/* =================================
   LOAD PLAYLIST
================================= */

$("loadPlaylistBtn").addEventListener(
  "click",
  async () => {

    const file =
      $("playlistFile").files?.[0];

    const url =
      $("playlistUrl").value.trim();

    const status =
      $("streamStatus");

    try {

      let content = "";

      if (file) {

        if (file.size > 5 * 1024 * 1024) {
          throw new Error(
            "ফাইল ৫ MB-এর বেশি হতে পারবে না।"
          );
        }

        content = await file.text();

      } else if (url) {

        const parsed = new URL(url);

        if (parsed.protocol !== "https:") {
          throw new Error(
            "শুধু HTTPS URL গ্রহণযোগ্য।"
          );
        }

        const response = await fetch(parsed.href);

        if (!response.ok) {
          throw new Error(
            `HTTP ${response.status}`
          );
        }

        content = await response.text();

      } else {

        throw new Error(
          "M3U ফাইল অথবা HTTPS URL দিন।"
        );

      }

      const channels = parseM3U(content);

      if (!channels.length) {
        throw new Error(
          "কোনো বৈধ HTTPS Stream পাওয়া যায়নি।"
        );
      }

      state.channels = channels;

      saveLocal();
      renderChannels();

      status.textContent =
        `লোড হয়েছে: ${channels.length}টি চ্যানেল`;

    } catch (error) {

      status.textContent =
        `লোড ব্যর্থ: ${error.message}`;

    }

  }
);


/* =================================
   PLAY CHANNEL
================================= */

$("channelList").addEventListener(
  "click",
  event => {

    const button =
      event.target.closest(".play-ch-btn");

    if (!button) return;

    const channel =
      state.channels[
        Number(button.dataset.index)
      ];

    if (!channel?.url) return;

    const player =
      $("streamPlayer");

    player.src = channel.url;

    player.play()
      .then(() => {

        $("streamStatus").textContent =
          `প্লে হচ্ছে: ${channel.name}`;

      })
      .catch(error => {

        $("streamStatus").textContent =
          `প্লে করা যায়নি: ${error.message}`;

      });

  }
);


/* =================================
   ALERT CHECK
================================= */

$("alertBtn").addEventListener(
  "click",
  async () => {

    const output = $("alertOut");

    output.textContent =
      "সংযোগ যাচাই হচ্ছে...";

    try {

      await fetch(
        "https://www.google.com/generate_204",
        { mode: "no-cors" }
      );

      output.textContent =
        "নেটওয়ার্ক অনুরোধ পাঠানো হয়েছে। " +
        "এটি প্রকৃত স্থানীয় দুর্যোগ বা ১৫০ কিমি এলাকার সতর্কতা নয়।";

    } catch (error) {

      output.textContent =
        `সংযোগ যাচাই করা যায়নি: ${error.message}`;

    }

  }
);


/* =================================
   PAGE NAVIGATION
================================= */

let page = 0;
let startX = 0;

const track = $("pagesTrack");

const dock = [
  ...document.querySelectorAll(
    "#bottomDock button"
  )
];

function go(index) {

  page = Math.max(
    0,
    Math.min(2, index)
  );

  track.style.transform =
    `translateX(-${page * 33.333333}%)`;

  dock.forEach((button, index) => {

    button.classList.toggle(
      "active",
      index === page
    );

  });

}


dock.forEach(button => {

  button.addEventListener(
    "click",
    () => {
      go(Number(button.dataset.page));
    }
  );

});


/* =================================
   SWIPE NAVIGATION
================================= */

$("stage").addEventListener(
  "touchstart",
  event => {

    startX =
      event.changedTouches[0]?.clientX || 0;

  },
  { passive: true }
);


$("stage").addEventListener(
  "touchend",
  event => {

    const dx =
      (event.changedTouches[0]?.clientX || startX)
      - startX;

    if (Math.abs(dx) > 65) {

      go(
        page + (dx < 0 ? 1 : -1)
      );

    }

  },
  { passive: true }
);


/* =================================
   INITIALIZE APPLICATION
================================= */

renderAll();

console.log(
  "AYNA BOOK initialized successfully."
);