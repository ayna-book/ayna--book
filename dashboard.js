
import { auth, db as database, storage } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  push,
  set,
  onValue,
  remove,
  get,
  update
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const $ = id => document.getElementById(id);
const feed = $("feed");
const postText = $("postText");
const mediaFile = $("mediaFile");

let currentUser = null;
let allPosts = [];
let unsubscribePosts = null;
let activeUploadTask = null;
let postCancelled = false;

const AI_API_URL = "/api/ai-writing";
const NEWS_API_URL = "/api/news";

function userName(user) {
  return String(
    user.displayName ||
    (user.email ? user.email.split("@")[0] : "AYNA BOOK User")
  ).slice(0, 80);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function status(text) {
  $("status").textContent = text;
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value, location.origin);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : "";
  } catch {
    return "";
  }
}

function profileUrl(uid) {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("profile", uid);
  return url.toString();
}

function setAvatar(imageId, placeholderId, url, name) {
  const img = $(imageId);
  const placeholder = $(placeholderId);
  const safeUrl = safeHttpUrl(url);

  if (safeUrl) {
    img.src = safeUrl;
    img.hidden = false;
    placeholder.hidden = true;

    img.onerror = () => {
      img.hidden = true;
      placeholder.hidden = false;
    };
  } else {
    img.removeAttribute("src");
    img.hidden = true;
    placeholder.hidden = false;
    placeholder.textContent =
      (name || "A").trim().charAt(0).toUpperCase() || "A";
  }
}

async function syncPublicProfile(user, url = user.photoURL || "") {
  const profile = {
    displayName: userName(user),
    updatedAt: Date.now()
  };

  if (url) profile.photoURL = url;

  await update(
    ref(database, "publicProfiles/" + user.uid),
    profile
  );
}

function makeQr(url) {
  const box = $("qrCode");
  box.replaceChildren();

  if (typeof window.QRCode !== "function") {
    box.textContent = "QR লাইব্রেরি লোড হয়নি।";
    return;
  }

  new window.QRCode(box, {
    text: url,
    width: 170,
    height: 170,
    colorDark: "#10152f",
    colorLight: "#fff",
    correctLevel: window.QRCode.CorrectLevel.H
  });
}

async function shareUrl(url) {
  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK Profile",
        text: "AYNA BOOK-এ আমার প্রোফাইল দেখুন",
        url
      });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      $("shareStatus").textContent = "প্রোফাইল লিংক কপি হয়েছে।";
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      $("shareStatus").textContent =
        "শেয়ার করা যায়নি: " + error.message;
    }
  }
}

async function loadPublicProfile(uid) {
  $("viewPublicProfile").hidden = false;
  $("publicName").textContent = "প্রোফাইল লোড হচ্ছে...";

  try {
    const snapshot = await get(
      ref(database, "publicProfiles/" + uid)
    );

    if (!snapshot.exists()) {
      $("publicName").textContent =
        "এই Public Profile পাওয়া যায়নি।";
      return;
    }

    const profile = snapshot.val() || {};

    $("publicName").textContent =
      profile.displayName || "AYNA BOOK User";

    $("publicBio").textContent =
      profile.bio || "AYNA BOOK-এর সদস্য";

    setAvatar(
      "publicAvatar",
      "publicAvatarPlaceholder",
      profile.photoURL || "",
      profile.displayName || "A"
    );

    $("publicShareBtn").onclick = () =>
      shareUrl(profileUrl(uid));

  } catch (error) {
    $("publicName").textContent =
      "প্রোফাইল লোড করা যায়নি: " + error.message;
  }
}

/* =========================
   AI ASSISTANT
========================= */

async function runAI(
  action,
  text = postText.value.trim(),
  targetLanguage = ""
) {
  if (!currentUser) {
    throw Error("প্রথমে Login করুন।");
  }

  if (!text && action !== "caption") {
    throw Error("আগে কিছু লেখা দিন।");
  }

  const buttons = document.querySelectorAll("[data-ai]");
  buttons.forEach(button => button.disabled = true);

  $("aiStatus").textContent = "AI কাজ করছে...";

  try {
    const token = await currentUser.getIdToken();

    const response = await fetch(AI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + token
      },
      body: JSON.stringify({
        action,
        text,
        targetLanguage
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw Error(data.error || "AI server error");
    }

    const output = data.result || data.text;

    if (typeof output !== "string" || !output.trim()) {
      throw Error("AI কোনো লেখা ফেরত দেয়নি।");
    }

    return output;

  } finally {
    buttons.forEach(button => button.disabled = false);
  }
}

document.querySelectorAll("[data-ai]").forEach(button => {
  button.onclick = async () => {
    try {
      postText.value = await runAI(button.dataset.ai);
      $("aiStatus").textContent = "✅ AI লেখা প্রস্তুত।";
    } catch (error) {
      $("aiStatus").textContent =
        "AI Backend সমস্যা: " + error.message;
    }
  };
});

/* =========================
   TEXT TOOLS
========================= */

$("upperBtn").onclick = () => {
  postText.value = postText.value.toUpperCase();
};

$("lowerBtn").onclick = () => {
  postText.value = postText.value.toLowerCase();
};

$("titleBtn").onclick = () => {
  postText.value = postText.value
    .toLowerCase()
    .replace(/\b\w/g, c => c.toUpperCase());
};

$("sentenceBtn").onclick = () => {
  postText.value = postText.value
    .toLowerCase()
    .replace(/(^\s*\S|[.!?]\s+\S)/g, c => c.toUpperCase());
};

/* =========================
   TRANSLATOR
========================= */

$("translateBtn").onclick = async () => {
  const text = $("translateText").value.trim();
  const language = $("targetLanguage").value.trim();

  if (!text || !language) {
    $("translationResult").textContent =
      "লেখা এবং অনুবাদের ভাষা দিন।";
    return;
  }

  $("translateBtn").disabled = true;

  try {
    $("translationResult").textContent =
      await runAI("translate", text, language);
  } catch (error) {
    $("translationResult").textContent =
      "অনুবাদ করা যায়নি: " + error.message;
  } finally {
    $("translateBtn").disabled = false;
  }
};

/* =========================
   NEWS
========================= */

async function loadNews() {
  const list = $("newsList");
  const message = $("newsStatus");

  $("refreshNewsBtn").disabled = true;
  message.textContent = "সংবাদ লোড হচ্ছে...";
  list.replaceChildren();

  try {
    const url = new URL(NEWS_API_URL, location.origin);

    url.searchParams.set("country", $("newsCountry").value);
    url.searchParams.set("language", $("newsLanguage").value);
    url.searchParams.set("category", $("newsCategory").value);

    const response = await fetch(url, {
      headers: currentUser
        ? {
            "Authorization":
              "Bearer " + await currentUser.getIdToken()
          }
        : {}
    });

    if (!response.ok) {
      throw Error(
        response.status === 404
          ? "News Backend এখনো তৈরি/সংযুক্ত করা হয়নি।"
          : "News API উত্তর দেয়নি।"
      );
    }

    const data = await response.json();

    const items = Array.isArray(data.articles)
      ? data.articles
      : Array.isArray(data.news)
        ? data.news
        : [];

    if (!items.length) {
      throw Error("এই বিভাগে এখন কোনো সংবাদ নেই।");
    }

    items.slice(0, 20).forEach(news => {
      const card = el("article", "news-item");
      const imageUrl = safeHttpUrl(news.image);

      if (imageUrl) {
        const image = document.createElement("img");
        image.src = imageUrl;
        image.alt = "News image";
        image.loading = "lazy";
        image.referrerPolicy = "no-referrer";
        card.append(image);
      }

      const body = el("div");
      const articleUrl = safeHttpUrl(news.url);

      if (articleUrl) {
        const link = el(
          "a",
          "",
          news.title || "সংবাদ পড়ুন"
        );
        link.href = articleUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        body.append(link);
      } else {
        body.append(
          el("strong", "", news.title || "সংবাদ")
        );
      }

      if (news.description) {
        body.append(el("p", "", news.description));
      }

      body.append(
        el(
          "div",
          "news-meta",
          `${news.source || "সংবাদমাধ্যম"} · ${news.publishedAt || ""}`
        )
      );

      card.append(body);
      list.append(card);
    });

    message.textContent = "সর্বশেষ সংবাদ দেখানো হচ্ছে।";

  } catch (error) {
    list.append(
      el(
        "div",
        "status-note",
        "লাইভ সংবাদ চালু করতে /api/news Backend এবং নির্ভরযোগ্য News API যুক্ত করতে হবে। কোনো বানানো খবর দেখানো হচ্ছে না।"
      )
    );

    message.textContent = error.message;

  } finally {
    $("refreshNewsBtn").disabled = false;
  }
}

$("refreshNewsBtn").onclick = loadNews;

["newsCountry", "newsLanguage", "newsCategory"].forEach(id => {
  $(id).onchange = loadNews;
});

/* =========================
   SATELLITE MAP & LOCATION
========================= */

$("satelliteBtn").onclick = () => {
  window.open(
    "https://www.google.com/maps/@0,0,2z/data=!5m1!1e1",
    "_blank",
    "noopener"
  );
};

$("locationBtn").onclick = () => {
  const output = $("locationStatus");

  if (!navigator.geolocation) {
    output.textContent =
      "এই Browser-এ Location সুবিধা নেই।";
    return;
  }

  output.textContent = "অবস্থান খোঁজা হচ্ছে...";

  navigator.geolocation.getCurrentPosition(
    position => {
      output.textContent =
        "অবস্থান পাওয়া গেছে। Satellite Map খুলছে...";

      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      window.open(
        `https://www.google.com/maps?q=${latitude},${longitude}&t=k`,
        "_blank",
        "noopener"
      );
    },
    () => {
      output.textContent =
        "Location পাওয়া যায়নি। Permission পরীক্ষা করুন।";
    },
    {
      enableHighAccuracy: true,
      timeout: 15000
    }
  );
};

/* =========================
   PROFILE SHARE
========================= */

$("shareProfileBtn").onclick = () => {
  if (currentUser) {
    shareUrl(profileUrl(currentUser.uid));
  }
};

$("copyProfileBtn").onclick = async () => {
  if (!currentUser) return;

  try {
    await navigator.clipboard.writeText(
      profileUrl(currentUser.uid)
    );
    $("shareStatus").textContent = "লিংক কপি হয়েছে।";
  } catch {
    $("shareStatus").textContent =
      "লিংক কপি করা যায়নি।";
  }
};

/* =========================
   PROFILE PHOTO
========================= */

$("profilePhotoInput").onchange = async () => {
  const file = $("profilePhotoInput").files[0];
  const output = $("profilePhotoStatus");

  if (!file || !currentUser) return;

  if (
    !file.type.startsWith("image/") ||
    file.size > 10 * 1024 * 1024
  ) {
    output.textContent =
      "শুধু ১০ MB-এর মধ্যে ছবি নির্বাচন করুন।";
    $("profilePhotoInput").value = "";
    return;
  }

  output.textContent = "ছবি আপলোড হচ্ছে...";

  try {
    const safeName = file.name
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 150);

    const fileRef = storageRef(
      storage,
      `profilePhotos/${currentUser.uid}/${Date.now()}_${safeName}`
    );

    const task = uploadBytesResumable(fileRef, file, {
      contentType: file.type
    });

    await new Promise((resolve, reject) => {
      task.on(
        "state_changed",
        snapshot => {
          const percent = Math.round(
            snapshot.bytesTransferred /
            snapshot.totalBytes * 100
          );
          output.textContent = `আপলোড হচ্ছে ${percent}%`;
        },
        reject,
        resolve
      );
    });

    const url = await getDownloadURL(task.snapshot.ref);

    await updateProfile(currentUser, {
      photoURL: url
    });

    await syncPublicProfile(currentUser, url);

    setAvatar(
      "sideAvatar",
      "sideAvatarPlaceholder",
      url,
      userName(currentUser)
    );

    setAvatar(
      "myAvatar",
      "myAvatarPlaceholder",
      url,
      userName(currentUser)
    );

    output.textContent = "প্রোফাইল ছবি আপডেট হয়েছে।";
    makeQr(profileUrl(currentUser.uid));

  } catch (error) {
    output.textContent =
      "ছবি আপডেট হয়নি: " + error.message;
  } finally {
    $("profilePhotoInput").value = "";
  }
};

/* =========================
   MEDIA VALIDATION
========================= */

function mediaInfo(file) {
  if (!file) return null;

  const type = file.type || "";

  if (type.startsWith("image/")) {
    return {
      type: "image",
      folder: "posts",
      max: 50 * 1048576,
      label: "ছবি"
    };
  }

  if (type.startsWith("audio/")) {
    return {
      type: "audio",
      folder: "audioPosts",
      max: 100 * 1048576,
      label: "অডিও"
    };
  }

  if (type.startsWith("video/")) {
    return {
      type: "video",
      folder: "videoPosts",
      max: 500 * 1048576,
      label: "ভিডিও"
    };
  }

  throw Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");
}

mediaFile.onchange = () => {
  const file = mediaFile.files[0];
  if (!file) return;

  try {
    const info = mediaInfo(file);

    if (file.size > info.max) {
      $("fileName").textContent =
        `${info.label} ফাইলের সাইজ সীমা অতিক্রম করেছে।`;
      mediaFile.value = "";
      return;
    }

    $("fileName").textContent =
      `নির্বাচিত ${info.label}: ${file.name} (${(file.size / 1048576).toFixed(1)} MB)`;

  } catch (error) {
    $("fileName").textContent = error.message;
    mediaFile.value = "";
  }
};

/* =========================
   POST UPLOAD
========================= */

function resetPost() {
  $("publishBtn").disabled = false;
  $("cancelPostBtn").hidden = true;
  $("uploadProgress").style.display = "none";
  $("uploadProgress").value = 0;
  activeUploadTask = null;
}

$("cancelPostBtn").onclick = () => {
  postCancelled = true;

  if (activeUploadTask) {
    activeUploadTask.cancel();
  } else {
    resetPost();
  }
};

function uploadMedia(file, fileRef, type) {
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, file, {
      contentType: file.type,
      customMetadata: {
        uploadedBy: currentUser.uid,
        mediaType: type
      }
    });

    activeUploadTask = task;

    task.on(
      "state_changed",
      snapshot => {
        const percent = Math.round(
          snapshot.bytesTransferred /
          snapshot.totalBytes * 100
        );

        $("uploadProgress").value = percent;
        status(`মিডিয়া আপলোড হচ্ছে... ${percent}%`);
      },
      reject,
      async () => {
        try {
          resolve(await getDownloadURL(task.snapshot.ref));
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

$("postForm").onsubmit = async event => {
  event.preventDefault();

  if (!currentUser) {
    status("প্রথমে Login করুন।");
    return;
  }

  if (activeUploadTask) return;

  const text = postText.value.trim();
  const file = mediaFile.files[0];

  if (!text && !file) {
    status("লেখা অথবা মিডিয়া দিন।");
    return;
  }

  let info;

  try {
    info = mediaInfo(file);

    if (file && (!file.type || file.size > info.max)) {
      throw Error("ফাইলের ধরন বা সাইজ সীমা সঠিক নয়।");
    }
  } catch (error) {
    status(error.message);
    return;
  }

  postCancelled = false;

  $("publishBtn").disabled = true;
  $("cancelPostBtn").hidden = false;

  if (file) {
    $("uploadProgress").style.display = "block";
    $("uploadProgress").value = 0;
  }

  status("পোস্ট প্রকাশের প্রস্তুতি...");

  let uploadedRef = null;
  let postSaved = false;

  try {
    let mediaUrl = "";
    let mediaPath = "";

    if (file) {
      const safeName = file.name
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(0, 150);

      mediaPath =
        `${info.folder}/${currentUser.uid}/${Date.now()}_${safeName}`;

      uploadedRef = storageRef(storage, mediaPath);

      mediaUrl = await uploadMedia(
        file,
        uploadedRef,
        info.type
      );
    }

    if (postCancelled) {
      throw Error("পোস্ট বাতিল করা হয়েছে।");
    }

    const postData = {
      uid: currentUser.uid,
      authorName: userName(currentUser),
      text,
      createdAt: Date.now()
    };

    if (file) {
      postData.mediaUrl = mediaUrl;
      postData.mediaType = info.type;
      postData.mediaName = file.name.slice(0, 255);
      postData.mediaPath = mediaPath;
    }

    const postRef = push(ref(database, "posts"));

    await set(postRef, postData);

    postSaved = true;

    postText.value = "";
    mediaFile.value = "";
    $("fileName").textContent = "";

    status("✅ আপনার পোস্ট প্রকাশ হয়েছে!");

  } catch (error) {
    if (uploadedRef && !postSaved) {
      try {
        await deleteObject(uploadedRef);
      } catch (cleanupError) {
        console.warn(
          "Uploaded media cleanup failed:",
          cleanupError
        );
      }
    }

    const code = error.code ? ` [${error.code}]` : "";
    status("পোস্ট করা যায়নি: " + error.message + code);

  } finally {
    resetPost();
  }
};

/* =========================
   FEED & REACTIONS
========================= */

const REACTIONS = [
  { key: "like", emoji: "👍", label: "Like" },
  { key: "love", emoji: "❤️", label: "Love" },
  { key: "care", emoji: "🤗", label: "Care" },
  { key: "haha", emoji: "😂", label: "Haha" },
  { key: "wow", emoji: "😮", label: "Wow" },
  { key: "sad", emoji: "😢", label: "Sad" },
  { key: "angry", emoji: "😡", label: "Angry" }
];

function renderFeed() {
  feed.replaceChildren();

  const query = $("searchInput").value.trim().toLowerCase();

  const rows = allPosts.filter(post =>
    [
      post.text,
      post.authorName,
      post.mediaName
    ].some(value =>
      String(value || "").toLowerCase().includes(query)
    )
  );

  if (!rows.length) {
    feed.append(
      el(
        "div",
        "empty",
        query
          ? "কোনো পোস্ট পাওয়া যায়নি।"
          : "এখনো কোনো পোস্ট নেই।"
      )
    );
    return;
  }

  rows.forEach(post => {
    feed.append(createPostCard(post));
  });
}

function createPostCard(post) {
  const card = el("article", "post");
  const heading = el("div", "post-head");

  heading.append(
    el("strong", "", post.authorName || "AYNA BOOK User"),
    el(
      "div",
      "muted",
      post.createdAt
        ? new Date(post.createdAt).toLocaleString("bn-BD")
        : "সময় অজানা"
    )
  );

  if (post.editedAt) {
    heading.append(
      el("span", "edited-label", "✏️ সম্পাদিত")
    );
  }

  card.append(heading);

  if (post.text) {
    card.append(el("div", "post-text", post.text));
  }

  const mediaUrl = safeHttpUrl(post.mediaUrl);

  if (mediaUrl) {
    let media;

    if (post.mediaType === "video") {
      media = document.createElement("video");
      media.controls = true;
      media.preload = "metadata";
      media.playsInline = true;
      media.className = "post-media post-video";

    } else if (post.mediaType === "audio") {
      media = document.createElement("audio");
      media.controls = true;
      media.preload = "metadata";
      media.className = "post-audio";

    } else {
      media = document.createElement("img");
      media.alt = "Post image";
      media.loading = "lazy";
      media.className = "post-media";
    }

    media.src = mediaUrl;
    card.append(media);
  }

  const reactions = post.reactions || {};
  const myReaction = reactions[currentUser.uid] || "";
  const reactionBar = el("div", "reaction-bar");

  REACTIONS.forEach(reaction => {
    const count = Object.values(reactions).filter(
      value => value === reaction.key
    ).length;

    const button = el(
      "button",
      "reaction-btn" +
        (myReaction === reaction.key ? " active" : ""),
      `${reaction.emoji} ${count || ""}`
    );

    button.type = "button";
    button.title = reaction.label;
    button.setAttribute(
      "aria-label",
      `${reaction.label} reaction, ${count} জন`
    );

    button.onclick = async () => {
      button.disabled = true;

      try {
        const path = ref(
          database,
          `posts/${post.id}/reactions/${currentUser.uid}`
        );

        if (myReaction === reaction.key) {
          await remove(path);
        } else {
          await set(path, reaction.key);
        }

      } catch (error) {
        alert("রিয়াক্ট দেওয়া যায়নি: " + error.message);
      } finally {
        button.disabled = false;
      }
    };

    reactionBar.append(button);
  });

  const likeButton = el(
    "button",
    "secondary",
    `👍 Like (${Object.keys(post.likes || {})
      .filter(uid => post.likes[uid] === true).length})`
  );

  likeButton.onclick = async () => {
    likeButton.disabled = true;

    try {
      const path = ref(
        database,
        `posts/${post.id}/likes/${currentUser.uid}`
      );

      if (post.likes?.[currentUser.uid]) {
        await remove(path);
      } else {
        await set(path, true);
      }
    } catch (error) {
      alert("Like করা যায়নি: " + error.message);
    } finally {
      likeButton.disabled = false;
    }
  };

  const copyButton = el("button", "secondary", "📋 Copy");

  copyButton.onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        post.text || mediaUrl || ""
      );
      copyButton.textContent = "কপি হয়েছে";
    } catch {
      alert("কপি করা যায়নি।");
    }
  };

  const shareButton = el("button", "secondary", "↗ Share");

  shareButton.onclick = async () => {
    const data = {
      title: "AYNA BOOK",
      text: post.text || "AYNA BOOK Post",
      url: location.href
    };

    try {
      if (navigator.share) {
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(
          data.text + " " + data.url
        );
        alert("লিংক কপি হয়েছে।");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        alert("Share করা যায়নি।");
      }
    }
  };

  /* COMMENTS */

  const comments = post.comments || {};

  const commentButton = el(
    "button",
    "secondary",
    `💬 Comment (${Object.keys(comments).length})`
  );

  const commentArea = el("div", "comment-area");
  const commentList = el("div");

  Object.values(comments)
    .filter(value => value && typeof value === "object")
    .sort(
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    )
    .slice(-10)
    .forEach(comment => {
      commentList.append(
        el(
          "div",
          "comment",
          `${comment.authorName || "User"}: ${comment.text || ""}`
        )
      );
    });

  const commentForm = el("form", "comment-box");
  const input = document.createElement("input");

  input.placeholder = "মন্তব্য লিখুন...";
  input.maxLength = 1000;
  input.required = true;

  const sendButton = el("button", "gold-btn", "Send");
  sendButton.type = "submit";

  commentForm.append(input, sendButton);

  commentForm.onsubmit = async event => {
    event.preventDefault();

    const text = input.value.trim();
    if (!text) return;

    sendButton.disabled = true;

    try {
      await set(
        push(ref(database, `posts/${post.id}/comments`)),
        {
          uid: currentUser.uid,
          authorName: userName(currentUser),
          text,
          createdAt: Date.now()
        }
      );

      input.value = "";

    } catch (error) {
      alert("মন্তব্য পাঠানো যায়নি: " + error.message);
    } finally {
      sendButton.disabled = false;
    }
  };

  commentButton.onclick = () => {
    commentArea.hidden = !commentArea.hidden;
  };

  commentArea.append(commentList, commentForm);
  commentArea.hidden = true;

  const actions = el("div", "post-actions");

  actions.append(
    likeButton,
    commentButton,
    copyButton,
    shareButton
  );

  /* EDIT & DELETE */

  if (post.uid === currentUser.uid) {
    const editButton = el(
      "button",
      "secondary",
      "✏️ Edit / সংশোধন"
    );

    editButton.onclick = async () => {
      const updatedText = prompt(
        "পোস্টটি সম্পাদনা করুন:",
        post.text || ""
      );

      if (updatedText === null) return;

      if (!updatedText.trim() && !post.mediaUrl) {
        alert("খালি পোস্ট রাখা যাবে না।");
        return;
      }

      editButton.disabled = true;

      try {
        await update(
          ref(database, `posts/${post.id}`),
          {
            text: updatedText.trim(),
            edited: true,
            editedAt: Date.now()
          }
        );

      } catch (error) {
        alert(
          "পোস্ট সম্পাদনা করা যায়নি: " + error.message
        );
      } finally {
        editButton.disabled = false;
      }
    };

    const deleteButton = el(
      "button",
      "danger-btn",
      "🗑️ Delete"
    );

    deleteButton.onclick = async () => {
      if (!confirm(
        "আপনি কি নিশ্চিত এই পোস্টটি স্থায়ীভাবে ডিলিট করতে চান?"
      )) {
        return;
      }

      deleteButton.disabled = true;

      try {
        if (post.mediaPath) {
          try {
            await deleteObject(
              storageRef(storage, post.mediaPath)
            );
          } catch (storageError) {
            console.warn(
              "Media cleanup failed:",
              storageError
            );
          }
        }

        await remove(ref(database, `posts/${post.id}`));

      } catch (error) {
        alert(
          "পোস্ট ডিলিট করা যায়নি: " + error.message
        );
      } finally {
        deleteButton.disabled = false;
      }
    };

    actions.append(editButton, deleteButton);
  }

  card.append(reactionBar, actions, commentArea);

  return card;
}

/* =========================
   SEARCH & LOGOUT
========================= */

$("searchInput").oninput = renderFeed;

$("logoutBtn").onclick = async () => {
  try {
    await signOut(auth);
    location.replace("./index.html");
  } catch (error) {
    alert("Logout করা যায়নি: " + error.message);
  }
};

/* =========================
   FIREBASE AUTH & FEED
========================= */

onAuthStateChanged(auth, async user => {
  if (!user) {
    if (unsubscribePosts) {
      unsubscribePosts();
      unsubscribePosts = null;
    }

    location.replace("./index.html");
    return;
  }

  currentUser = user;

  const name = userName(user);

  $("headerUser").textContent = name;
  $("profileName").textContent = name;
  $("profileEmail").textContent = user.email || "";
  $("myName").textContent = name;
  $("myEmail").textContent = "Email: " + (user.email || "");

  setAvatar(
    "sideAvatar",
    "sideAvatarPlaceholder",
    user.photoURL || "",
    name
  );

  setAvatar(
    "myAvatar",
    "myAvatarPlaceholder",
    user.photoURL || "",
    name
  );

  $("qrDisplayName").textContent = name;

  const url = profileUrl(user.uid);
  $("profileShareUrl").textContent = url;
  makeQr(url);

  try {
    await syncPublicProfile(user, user.photoURL || "");
  } catch (error) {
    $("shareStatus").textContent =
      "Public Profile সংরক্ষণ হয়নি: " + error.message;
  }

  const requested =
    new URLSearchParams(location.search).get("profile");

  if (requested) {
    await loadPublicProfile(requested);

    $("viewPublicProfile").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  if (unsubscribePosts) {
    unsubscribePosts();
  }

  unsubscribePosts = onValue(
    ref(database, "posts"),

    snapshot => {
      const data = snapshot.val() || {};

      allPosts = Object.entries(data)
        .filter(([, post]) =>
          post && typeof post === "object"
        )
        .map(([id, post]) => ({ ...post, id }));

      allPosts.sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );

      renderFeed();
    },

    () => {
      feed.replaceChildren(
        el(
          "div",
          "empty",
          "পোস্ট লোড করা যায়নি। Firebase Database Rules পরীক্ষা করুন।"
        )
      );
    }
  );

  loadNews();
});
