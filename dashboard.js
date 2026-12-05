
import { auth, firestore, database } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  where
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  ref as dRef,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const $ = id => document.getElementById(id);

let currentUser = null;
let unsubscribeFeed = null;

const status = (message, type = "success") => {
  const box = $("dashboardStatus");
  box.textContent = message;
  box.className = `notice show ${type}`;
};

const bnDigits = s =>
  String(s).replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d));

function showView(name) {
  document.querySelectorAll(".view").forEach(v =>
    v.classList.toggle("active", v.id === `view-${name}`)
  );

  document.querySelectorAll(".nav-btn").forEach(b =>
    b.classList.toggle("active", b.dataset.view === name)
  );

  if (name === "feed") loadFeed();
  if (name === "qr") makeQR();
}

document.querySelectorAll("[data-view]").forEach(b =>
  b.addEventListener("click", () => showView(b.dataset.view))
);

$("year").textContent = new Date().getFullYear();

$("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
    location.replace("./index.html");
  } catch (e) {
    status("লগআউট হয়নি: " + e.message, "error");
  }
});

onAuthStateChanged(auth, async user => {
  if (!user) {
    location.replace("./index.html");
    return;
  }

  currentUser = user;

  $("headerUser").textContent =
    user.displayName || user.email || "AYNA BOOK";

  $("profileName").textContent =
    user.displayName || "ব্যবহারকারী";

  $("profileEmail").textContent = user.email || "";

  $("profilePhoto").src =
    user.photoURL || "https://placehold.co/96x96?text=AB";

  $("largeAvatar").src =
    user.photoURL || "https://placehold.co/100x100?text=AB";

  $("emailValue").textContent = user.email || "—";
  $("nameValue").textContent = user.displayName || "—";
  $("editName").value = user.displayName || "";

  try {
    const snap = await getDoc(doc(firestore, "users", user.uid));

    if (snap.exists()) {
      const p = snap.data();

      $("nameValue").textContent =
        p.name || user.displayName || "—";

      $("phoneValue").textContent = p.phone || "—";
      $("editName").value = p.name || user.displayName || "";
      $("editPhone").value = p.phone || "";

      if (p.photoURL) {
        $("profilePhoto").src = p.photoURL;
        $("largeAvatar").src = p.photoURL;
      }
    }
  } catch (e) {
    status("প্রোফাইল পড়তে সমস্যা: " + e.message, "error");
  }
});

async function loadFeed() {
  if (unsubscribeFeed) unsubscribeFeed();

  const list = $("feedList");
  list.innerHTML = "<p>পোস্ট লোড হচ্ছে…</p>";

  try {
    const q = query(
      collection(firestore, "posts"),
      where("isPublic", "==", true),
      orderBy("createdAt", "desc"),
      limit(50)
    );

    unsubscribeFeed = onSnapshot(
      q,
      snap => {
        list.innerHTML = "";

        const posts = snap.docs.filter(
          d => d.data().isPublic !== false
        );

        if (!posts.length) {
          list.innerHTML =
            "<p class='muted'>এখনো কোনো প্রকাশ্য পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন।</p>";
          return;
        }

        for (const d of posts) {
          const p = d.data();
          const card = document.createElement("article");

          card.className = "feed-card";

          const term = $("globalSearch").value.trim().toLowerCase();

          card.hidden =
            !!term &&
            !(`${p.authorName || ""} ${p.text || ""}`)
              .toLowerCase()
              .includes(term);

          const meta = document.createElement("small");

          meta.textContent =
            `${p.authorName || "AYNA BOOK সদস্য"} · ${
              p.createdAt?.toDate?.().toLocaleString("bn-BD") ||
              "নতুন পোস্ট"
            }`;

          const body = document.createElement("p");
          body.textContent = p.text || "";

          card.append(meta, body);
          list.append(card);
        }
      },
      e => {
        list.textContent = "পোস্ট লোড করা যায়নি: " + e.message;
      }
    );
  } catch (e) {
    list.textContent =
      "Global Feed চালু করতে Firestore Rules ও সংযোগ পরীক্ষা করুন: " +
      e.message;
  }
}

$("postForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!currentUser) {
    status("লগইন সেশন পাওয়া যায়নি। আবার লগইন করুন।", "error");
    return;
  }

  const text = $("postText").value.trim();

  if (text.length < 1) {
    return status("পোস্টের লেখা লিখুন।", "error");
  }

  const btn = $("publishBtn");
  btn.disabled = true;

  try {
    await addDoc(collection(firestore, "posts"), {
      text,
      uid: currentUser.uid,
      authorName: currentUser.displayName || currentUser.email,
      isPublic: $("postPublic").checked,
      createdAt: serverTimestamp()
    });

    $("postForm").reset();
    $("postPublic").checked = true;

    status("পোস্ট সফলভাবে প্রকাশিত হয়েছে।");
    showView("feed");
  } catch (err) {
    status("পোস্ট প্রকাশ হয়নি: " + err.message, "error");
  } finally {
    btn.disabled = false;
  }
});

$("saveProfileBtn").addEventListener("click", async () => {
  if (!currentUser) return;

  const name = $("editName").value.trim();
  const phone = bnDigits($("editPhone").value.trim());

  if (name.length < 2) {
    return status("নাম কমপক্ষে ২ অক্ষরের হতে হবে।", "error");
  }

  if (phone && !/^(?:\+?88)?01[3-9]\d{8}$/.test(phone)) {
    return status("সঠিক বাংলাদেশি মোবাইল নম্বর দিন।", "error");
  }

  const b = $("saveProfileBtn");
  b.disabled = true;

  try {
    await updateProfile(currentUser, {
      displayName: name
    });

    await setDoc(
      doc(firestore, "users", currentUser.uid),
      {
        uid: currentUser.uid,
        name,
        email: currentUser.email || "",
        phone,
        photoURL: currentUser.photoURL || "",
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    $("profileName").textContent = name;
    $("headerUser").textContent = name;
    $("nameValue").textContent = name;
    $("phoneValue").textContent = phone || "—";

    status("প্রোফাইল সংরক্ষণ হয়েছে।");
  } catch (e) {
    status("প্রোফাইল সংরক্ষণ হয়নি: " + e.message, "error");
  } finally {
    b.disabled = false;
  }
});

$("loadNewsBtn").addEventListener("click", async () => {
  const box = $("newsList");
  box.textContent = "সংবাদ লোড হচ্ছে…";

  try {
    const url =
      "https://api.rss2json.com/v1/api.json?rss_url=" +
      encodeURIComponent(
        "https://feeds.bbci.co.uk/news/world/rss.xml"
      );

    const r = await fetch(url);

    if (!r.ok) {
      throw new Error("সংবাদ সার্ভিস সাড়া দেয়নি");
    }

    const data = await r.json();

    if (data.status !== "ok") {
      throw new Error(data.message || "RSS পাওয়া যায়নি");
    }

    box.innerHTML = "";

    data.items.slice(0, 15).forEach(item => {
      const a = document.createElement("a");

      a.href = item.link;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = item.title;
      a.className = "feed-card";

      box.append(a);
    });
  } catch (e) {
    box.textContent =
      "সংবাদ আনা যায়নি। ইন্টারনেট বা RSS সার্ভিস পরে আবার চেষ্টা করুন। " +
      e.message;
  }
});

$("translateBtn").addEventListener("click", async () => {
  const text = $("translateInput").value.trim();

  if (!text) {
    return status("অনুবাদের লেখা দিন।", "error");
  }

  const out = $("translationResult");
  out.textContent = "অনুবাদ হচ্ছে…";

  try {
    const from = $("sourceLang").value;
    const to = $("targetLang").value;

    const url =
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}` +
      `&langpair=${encodeURIComponent((from === "auto" ? "en" : from) + "|" + to)}`;

    const r = await fetch(url);

    if (!r.ok) {
      throw new Error("অনুবাদ সার্ভিস সাড়া দেয়নি");
    }

    const data = await r.json();

    out.textContent =
      data.responseData?.translatedText || "অনুবাদ পাওয়া যায়নি।";
  } catch (e) {
    out.textContent = "অনুবাদ করা যায়নি: " + e.message;
  }
});

$("locateBtn").addEventListener("click", () => {
  const out = $("locationText");

  if (!navigator.geolocation) {
    out.textContent = "এই ব্রাউজারে অবস্থান সুবিধা নেই।";
    return;
  }

  out.textContent = "আপনার অনুমতির অপেক্ষায়…";

  navigator.geolocation.getCurrentPosition(
    pos => {
      const { latitude, longitude } = pos.coords;

      out.textContent =
        `অক্ষাংশ: ${latitude.toFixed(5)}, দ্রাঘিমাংশ: ${longitude.toFixed(5)}`;

      $("mapFrame").src =
        `https://www.openstreetmap.org/export/embed.html?bbox=` +
        `${longitude - 0.025}%2C${latitude - 0.015}%2C` +
        `${longitude + 0.025}%2C${latitude + 0.015}` +
        `&layer=mapnik&marker=${latitude}%2C${longitude}`;
    },
    err => {
      out.textContent = "অবস্থান পাওয়া যায়নি: " + err.message;
    },
    {
      enableHighAccuracy: true,
      timeout: 12000
    }
  );
});

function makeQR() {
  const box = $("accountQr");

  if (box.dataset.ready) return;

  box.innerHTML = "";

  if (typeof QRCode === "undefined") {
    box.textContent =
      "QR লাইব্রেরি লোড হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।";
    return;
  }

  new QRCode(box, {
    text: currentUser?.email || currentUser?.uid || location.origin,
    width: 190,
    height: 190
  });

  $("qrLabel").textContent = currentUser?.email || "";
  box.dataset.ready = "1";
}

$("searchBtn").addEventListener("click", () => {
  showView("feed");

  const term = $("globalSearch").value.trim().toLowerCase();

  if (!term) return;

  const cards = [
    ...$("feedList").querySelectorAll(".feed-card")
  ];

  const found = cards.some(c => !c.hidden);

  if (cards.length && !found) {
    status(
      "এই শব্দের সঙ্গে মেলে এমন পোস্ট পাওয়া যায়নি।",
      "error"
    );
  }
});

$("globalSearch").addEventListener("keydown", e => {
  if (e.key === "Enter") $("searchBtn").click();
});

$("askAiBtn").addEventListener("click", () => {
  $("aiAnswer").textContent =
    "AI Assistant এখনো নিরাপদ AI সার্ভার/API-এর সঙ্গে যুক্ত নয়। " +
    "Firebase Functions বা নিজস্ব backend endpoint তৈরি ও কনফিগার না করা পর্যন্ত AI উত্তর চালু করা হয়নি।";
});
