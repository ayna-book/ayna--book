
import { auth } from "./firebase-init.js";
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const $ = (id) => document.getElementById(id);

const features = [
  {
    icon: "🌐",
    name: "সোশ্যাল ও<br>কমিউনিকেশন",
    search: "social communication",
    link: "social.html"
  },
  {
    icon: "🤖",
    name: "আর্টিফিশিয়াল<br>ইন্টেলিজেন্স",
    search: "artificial intelligence ai",
    link: "ai.html"
  },
  {
    icon: "⚛️",
    name: "কোয়ান্টাম ও<br>প্রযুক্তি",
    search: "quantum technology",
    link: "technology.html"
  },
  {
    icon: "🌍",
    name: "বিশ্ব সংবাদ ও<br>তথ্য",
    search: "world news information",
    link: "world-news.html"
  },
  {
    icon: "📡",
    name: "রাডার, আবহাওয়া<br>ও লোকেশন",
    search: "radar weather gps location",
    link: "radar.html"
  },
  {
    icon: "🎓",
    name: "শিক্ষা, বিজ্ঞান<br>ও গবেষণা",
    search: "education science research",
    link: "education.html"
  },
  {
    icon: "📅",
    name: "ক্যালেন্ডার, সময়<br>ও নামাজ",
    search: "calendar time prayer",
    link: "calendar.html"
  },
  {
    icon: "🚨",
    name: "সতর্কতা ও<br>জরুরি সেবা",
    search: "alerts emergency safety",
    link: "global-alert.html"
  },
  {
    icon: "💼",
    name: "ব্যবসা ও<br>অ্যাকাউন্ট",
    search: "business account services",
    link: "business.html"
  },
  {
    icon: "🛡️",
    name: "সেটিংস ও<br>নিরাপত্তা",
    search: "settings security privacy",
    link: "account-settings.html"
  }
];

function showError(message) {
  $("loadingText").textContent = message;
}

function renderFeatures() {
  const container = $("featureContainer");
  container.innerHTML = "";

  const section = document.createElement("section");
  section.className = "section";

  const heading = document.createElement("h2");
  heading.className = "section-title";
  heading.textContent = "AYNA BOOK FEATURES";
  section.appendChild(heading);

  const grid = document.createElement("div");
  grid.className = "feature-grid";

  features.forEach((item) => {
    const link = document.createElement("a");
    link.className = "feature";
    link.href = item.link;
    link.dataset.search = item.search;

    const icon = document.createElement("span");
    icon.className = "emoji";
    icon.textContent = item.icon;

    const name = document.createElement("span");
    name.className = "feature-name";
    name.innerHTML = item.name;

    link.append(icon, name);
    grid.appendChild(link);
  });

  section.appendChild(grid);
  container.appendChild(section);
}

function setupSearch() {
  $("search").addEventListener("input", (event) => {
    const query = event.target.value.trim().toLowerCase();
    const cards = document.querySelectorAll(".feature");
    let visible = 0;

    cards.forEach((card) => {
      const text = (
        card.dataset.search + " " + card.textContent
      ).toLowerCase();

      const match = text.includes(query);
      card.classList.toggle("hidden", !match);

      if (match) visible++;
    });

    $("noResults").style.display =
      visible === 0 ? "block" : "none";
  });
}

function setupDrawer() {
  const drawer = $("drawer");
  const backdrop = $("drawerBackdrop");

  function openDrawer() {
    drawer.classList.add("open");
    backdrop.classList.add("open");
  }

  function closeDrawer() {
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
  }

  $("menuButton").addEventListener("click", openDrawer);
  $("closeMenu").addEventListener("click", closeDrawer);
  backdrop.addEventListener("click", closeDrawer);
}

function makeQRCode(user) {
  const qrBox = $("qrCode");
  qrBox.innerHTML = "";

  if (typeof window.QRCode !== "function") {
    qrBox.textContent = "QR";
    return;
  }

  const profileLink =
    window.location.origin +
    window.location.pathname.replace(/[^/]*$/, "") +
    "public-profile.html?uid=" +
    encodeURIComponent(user.uid);

  try {
    new window.QRCode(qrBox, {
      text: profileLink,
      width: 130,
      height: 130,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: window.QRCode.CorrectLevel.H
    });
  } catch (error) {
    console.error("QR error:", error);
    qrBox.textContent = "QR";
  }
}

function showUser(user) {
  $("userName").textContent =
    user.displayName || "AYNA BOOK USER";

  $("userEmail").textContent =
    user.email || "";

  $("friendCount").textContent = "👥 Friends: 0";

  if (user.photoURL) {
    $("profilePhoto").src = user.photoURL;
  }

  makeQRCode(user);

  $("loading").style.display = "none";
  $("app").style.display = "block";
}

async function logout() {
  try {
    await signOut(auth);
    window.location.href = "login.html";
  } catch (error) {
    alert("লগআউট করা যায়নি: " + error.message);
  }
}

$("logout").addEventListener("click", logout);

$("year").textContent = new Date().getFullYear();

renderFeatures();
setupSearch();
setupDrawer();

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  if (!user.emailVerified && user.email) {
    window.location.href = "verify-email.html";
    return;
  }

  showUser(user);
});
