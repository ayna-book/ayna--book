import { auth } from "./firebase-init.js";
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const sections = [
  {
    id: "social",
    title: "🌐 SOCIAL & COMMUNICATION",
    items: [
      ["👤", "My Profile", "profile.html"],
      ["👥", "Friends", "friends.html"],
      ["💬", "AYNA Messenger", "messenger.html"],
      ["📝", "Posts", "posts.html"],
      ["⭕", "Stories", "stories.html"],
      ["🎬", "Reels", "reels.html"],
      ["📡", "Live Streaming", "live.html"],
      ["📹", "Video & Voice Calls", "video-call.html"]
    ]
  },
  {
    id: "ai",
    title: "🤖 ARTIFICIAL INTELLIGENCE",
    items: [
      ["🤖", "AYNA AI Hub", "ai-hub.html"],
      ["🧠", "AI Assistant", "ai-assistant.html"],
      ["🌍", "AI Translator", "ai-translate.html"],
      ["✍️", "AI Writing", "ai-writing.html"],
      ["🎨", "AI Image Studio", "ai-image.html"],
      ["🎙️", "AI Audio Studio", "ai-audio.html"]
    ]
  },
  {
    id: "world",
    title: "🌎 WORLD INFORMATION",
    items: [
      ["🌐", "World News", "world-news.html"],
      ["📺", "World TV", "world-tv.html"],
      ["📻", "Bangladesh Radio & TV", "bangla-radio-tv.html"],
      ["🗺️", "World Map", "world-map.html"],
      ["🕒", "World Time", "world-time.html"],
      ["💱", "World Currency", "world-currency.html"]
    ]
  },
  {
    id: "radar",
    title: "🛰️ GPS, RADAR & WEATHER",
    items: [
      ["📡", "Radar", "radar.html"],
      ["🛡️", "Military Radar Information", "military-radar.html"],
      ["🌦️", "Weather", "weather.html"],
      ["🌀", "Cyclone Tracker", "cyclone.html"],
      ["🛰️", "Satellite", "satellite.html"],
      ["📍", "GPS Location", "gps.html"],
      ["🧭", "Compass", "compass.html"]
    ]
  },
  {
    id: "education",
    title: "🎓 EDUCATION & RESEARCH",
    items: [
      ["🎓", "Education", "education.html"],
      ["📚", "Digital Library", "digital-library.html"],
      ["➗", "Mathematics", "mathematics.html"],
      ["⚛️", "Physics", "physics.html"],
      ["🧪", "Chemistry", "chemistry.html"],
      ["🔭", "Space", "space.html"]
    ]
  },
  {
    id: "business",
    title: "💼 BUSINESS & ACCOUNT",
    items: [
      ["🏢", "Business", "business.html"],
      ["⭐", "VIP", "vip.html"],
      ["👑", "VVIP", "vvip.html"],
      ["⚙️", "Account Settings", "account-settings.html"],
      ["🔐", "Security", "security.html"],
      ["❓", "Help", "help.html"]
    ]
  }
];

const container = document.getElementById("featureContainer");

if (container) {
  sections.forEach(section => {
    const sectionBox = document.createElement("section");
    sectionBox.className = "section";
    sectionBox.id = section.id;

    const heading = document.createElement("h2");
    heading.className = "section-title";
    heading.textContent = section.title;

    const grid = document.createElement("div");
    grid.className = "feature-grid";

    section.items.forEach(item => {
      const link = document.createElement("a");
      link.className = "feature";
      link.href = item[2];

      const emoji = document.createElement("span");
      emoji.className = "emoji";
      emoji.textContent = item[0];

      const name = document.createElement("span");
      name.className = "feature-name";
      name.textContent = item[1];

      link.append(emoji, name);
      grid.appendChild(link);
    });

    sectionBox.append(heading, grid);
    container.appendChild(sectionBox);
  });
}

const search = document.getElementById("search");

if (search) {
  search.addEventListener("input", () => {
    const query = search.value.trim().toLowerCase();
    let count = 0;

    document.querySelectorAll(".section").forEach(section => {
      let sectionCount = 0;

      section.querySelectorAll(".feature").forEach(card => {
        const match = card.textContent.toLowerCase().includes(query);
        card.classList.toggle("hidden", !match);
        if (match) {
          count++;
          sectionCount++;
        }
      });

      section.style.display = sectionCount ? "" : "none";
    });

    const noResults = document.getElementById("noResults");
    if (noResults) {
      noResults.style.display = count ? "none" : "block";
    }
  });
}

const menuButton = document.getElementById("menuButton");
const drawer = document.getElementById("drawer");
const backdrop = document.getElementById("drawerBackdrop");

function closeDrawer() {
  drawer?.classList.remove("open");
  backdrop?.classList.remove("open");
  menuButton?.setAttribute("aria-expanded", "false");
}

menuButton?.addEventListener("click", () => {
  drawer?.classList.add("open");
  backdrop?.classList.add("open");
  menuButton.setAttribute("aria-expanded", "true");
});

document.getElementById("closeMenu")?.addEventListener("click", closeDrawer);
backdrop?.addEventListener("click", closeDrawer);

drawer?.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", closeDrawer);
});

const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

onAuthStateChanged(auth, user => {
  if (!user) {
    location.replace("login.html");
    return;
  }

  if (!user.emailVerified) {
    location.replace("verify-email.html");
    return;
  }

  const name = document.getElementById("userName");
  const email = document.getElementById("userEmail");
  const photo = document.getElementById("profilePhoto");

  if (name) name.textContent = user.displayName || "AYNA BOOK USER";
  if (email) email.textContent = user.email || "";
  if (photo && user.photoURL) photo.src = user.photoURL;

  const qr = document.getElementById("qrCode");
  if (qr) {
    qr.innerHTML = "";
    const accountLink =
      location.origin +
      location.pathname.replace(/index\.html$/, "") +
      "public-profile.html?uid=" +
      encodeURIComponent(user.uid);

    if (window.QRCode) {
      new window.QRCode(qr, {
        text: accountLink,
        width: 130,
        height: 130
      });
    }
  }

  const loading = document.getElementById("loading");
  const app = document.getElementById("app");

  if (loading) loading.style.display = "none";
  if (app) app.style.display = "block";
});

document.getElementById("logout")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
    location.replace("login.html");
  } catch (error) {
    alert("Logout failed: " + error.message);
  }
});