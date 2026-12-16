
/* =========================================================
   AYNA BOOK — APP.JS
   Main Application Controller
   Compatible with the supplied index.html and styles.css
   ========================================================= */

"use strict";

/* ---------- APP CONFIGURATION ---------- */

const AYNA_APP = {
  name: "AYNA BOOK",
  version: "1.0.0",
  pages: [
    "home",
    "explore",
    "create",
    "chat",
    "profile",
    "education",
    "ai",
    "satellite",
    "humanity",
    "news",
    "safety"
  ],
  currentPage: "home"
};

window.AYNA_APP = AYNA_APP;


/* ---------- DOM HELPERS ---------- */

const $ = (selector, root = document) =>
  root.querySelector(selector);

const $$ = (selector, root = document) =>
  [...root.querySelectorAll(selector)];

function getElement(id) {
  return document.getElementById(id);
}

function showToast(message, duration = 3000) {
  const toast = getElement("toast");

  if (!toast) {
    console.info("AYNA BOOK:", message);
    return;
  }

  toast.textContent = message;
  toast.classList.add("show");
  toast.setAttribute("role", "status");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, duration);
}


/* ---------- PAGE NAVIGATION ---------- */

function openPage(pageName) {
  if (!AYNA_APP.pages.includes(pageName)) {
    showToast("এই পেজটি পাওয়া যায়নি।");
    return;
  }

  AYNA_APP.currentPage = pageName;

  $$(".page").forEach(page => {
    const active = page.id === `${pageName}Page`;

    page.classList.toggle("active", active);
    page.hidden = !active;
  });

  $$("[data-page]").forEach(button => {
    const active = button.dataset.page === pageName;

    button.classList.toggle("active", active);

    if (active) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  const sideMenu = getElement("sideMenu");

  if (sideMenu) {
    sideMenu.classList.remove("open");
    sideMenu.setAttribute("aria-hidden", "true");
  }

  window.dispatchEvent(
    new CustomEvent("ayna:page-change", {
      detail: { page: pageName }
    })
  );

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}


/* ---------- MENU CONTROL ---------- */

function toggleMenu() {
  const menu = getElement("sideMenu");

  if (!menu) return;

  const isOpen = menu.classList.toggle("open");

  menu.setAttribute("aria-hidden", String(!isOpen));

  const menuButton = getElement("menuToggle");

  if (menuButton) {
    menuButton.setAttribute("aria-expanded", String(isOpen));
  }
}


/* ---------- CONNECTION STATUS ---------- */

function updateNetworkStatus() {
  const connection =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection;

  const online = navigator.onLine;

  const status = getElement("networkStatus");
  const type = getElement("connectionType");
  const speed = getElement("networkSpeed");
  const saver = getElement("dataSaverStatus");
  const internet = getElement("internetStatus");
  const message = getElement("networkMessage");

  if (status) {
    status.textContent = online ? "ONLINE" : "OFFLINE";
  }

  if (internet) {
    internet.textContent = online
      ? "ইন্টারনেট সংযুক্ত"
      : "ইন্টারনেট সংযোগ নেই";
  }

  if (connection) {
    if (type) {
      type.textContent = connection.effectiveType || "তথ্য নেই";
    }

    if (speed) {
      speed.textContent =
        connection.downlink != null
          ? `${connection.downlink} Mbps (আনুমানিক)`
          : "গতি নির্ণয় করা যায়নি";
    }

    if (saver) {
      saver.textContent = connection.saveData
        ? "চালু"
        : "বন্ধ";
    }
  } else {
    if (type) type.textContent = "তথ্য পাওয়া যায়নি";
    if (speed) speed.textContent = "পরিমাপ সমর্থিত নয়";
    if (saver) saver.textContent = "তথ্য পাওয়া যায়নি";
  }

  if (message) {
    message.textContent = online
      ? "আপনার ডিভাইস ইন্টারনেটে সংযুক্ত।"
      : "ইন্টারনেট সংযোগ পরীক্ষা করুন।";
  }
}

window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);


/* ---------- SATELLITE INFORMATION ---------- */

function checkSatellite() {
  const status = getElement("satelliteStatus");
  const details = getElement("satelliteDetails");

  const message =
    "এই ফোনে সরাসরি Satellite-to-Mobile সংযোগ চালু আছে কি না " +
    "শুধু ওয়েবসাইট দিয়ে নিশ্চিত করা যায় না। অপারেটর, ফোনের " +
    "সমর্থন, সফটওয়্যার এবং সংশ্লিষ্ট স্যাটেলাইট সেবার অনুমোদন প্রয়োজন।";

  if (status) {
    status.textContent = "যাচাই প্রয়োজন";
  }

  if (details) {
    details.textContent = message;
  }

  showToast("স্যাটেলাইট সংযোগের তথ্য দেখানো হয়েছে।");

  window.dispatchEvent(
    new CustomEvent("ayna:satellite-check")
  );
}


/* ---------- MEDIA SELECTION ---------- */

let selectedMedia = null;

const mediaInput = getElement("mediaInput");
const mediaPreview = getElement("mediaPreview");

function openMediaPicker(type) {
  if (!mediaInput) {
    showToast("মিডিয়া ইনপুট পাওয়া যায়নি।");
    return;
  }

  const acceptedTypes = {
    photo: "image/*",
    video: "video/*",
    audio: "audio/*"
  };

  if (!acceptedTypes[type]) {
    if (type === "live") {
      showToast(
        "লাইভ ভিডিও চালুর জন্য স্ট্রিমিং সার্ভার প্রয়োজন।"
      );

      window.dispatchEvent(
        new CustomEvent("ayna:live-request")
      );

      return;
    }

    return;
  }

  selectedMedia = null;
  mediaInput.value = "";
  mediaInput.accept = acceptedTypes[type];
  mediaInput.dataset.mediaType = type;
  mediaInput.click();
}

if (mediaInput) {
  mediaInput.addEventListener("change", () => {
    const file = mediaInput.files?.[0];

    if (!file) return;

    const type = mediaInput.dataset.mediaType;

    const validTypes = {
      photo: file.type.startsWith("image/"),
      video: file.type.startsWith("video/"),
      audio: file.type.startsWith("audio/")
    };

    if (!validTypes[type]) {
      showToast("নির্বাচিত ফাইলের ধরন সঠিক নয়।");
      mediaInput.value = "";
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      showToast("ফাইলটি ৫০ MB-এর বেশি। ছোট ফাইল নির্বাচন করুন।");
      mediaInput.value = "";
      return;
    }

    selectedMedia = {
      file,
      type,
      name: file.name,
      size: file.size
    };

    if (mediaPreview) {
      mediaPreview.replaceChildren();

      const url = URL.createObjectURL(file);
      let preview;

      if (type === "photo") {
        preview = document.createElement("img");
        preview.alt = "নির্বাচিত ছবির প্রিভিউ";
      } else if (type === "video") {
        preview = document.createElement("video");
        preview.controls = true;
      } else {
        preview = document.createElement("audio");
        preview.controls = true;
      }

      preview.src = url;
      preview.style.maxWidth = "100%";
      preview.style.maxHeight = "260px";

      mediaPreview.appendChild(preview);

      const fileName = document.createElement("p");
      fileName.textContent = file.name;
      mediaPreview.appendChild(fileName);
    }

    showToast("মিডিয়া নির্বাচন সম্পন্ন হয়েছে।");
  });
}


/* ---------- PUBLISH POST ---------- */

function publishPost() {
  const postText = getElement("postText");
  const publishStatus = getElement("publishStatus");

  const text = postText?.value.trim() || "";

  if (!text && !selectedMedia) {
    showToast("লেখা অথবা ছবি/ভিডিও/অডিও নির্বাচন করুন।");
    return;
  }

  const postData = {
    text,
    media: selectedMedia,
    createdAt: new Date().toISOString()
  };

  if (publishStatus) {
    publishStatus.textContent =
      "পোস্ট প্রস্তুত। প্রকাশের জন্য পোস্ট ইঞ্জিন প্রয়োজন।";
  }

  window.dispatchEvent(
    new CustomEvent("ayna:post-request", {
      detail: postData,
      cancelable: true
    })
  );

  showToast("পোস্টের তথ্য পোস্ট ইঞ্জিনে পাঠানো হয়েছে।");
}


/* ---------- PROFILE PHOTO PREVIEW ---------- */

function chooseProfilePhoto() {
  const input = getElement("photoInput");

  if (input) {
    input.accept = "image/*";
    input.click();
  }
}

const photoInput = getElement("photoInput");

if (photoInput) {
  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("শুধু ছবি নির্বাচন করুন।");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast("ছবির আকার ৫ MB-এর মধ্যে রাখুন।");
      return;
    }

    const url = URL.createObjectURL(file);

    const profilePreview = getElement("profilePreview");
    const profilePhotoButton = getElement("profilePhotoButton");

    if (profilePreview) {
      profilePreview.src = url;
    }

    if (profilePhotoButton) {
      const image = $("img", profilePhotoButton);

      if (image) {
        image.src = url;
      }
    }

    window.dispatchEvent(
      new CustomEvent("ayna:profile-photo-selected", {
        detail: { file, url }
      })
    );

    showToast("ছবির প্রিভিউ তৈরি হয়েছে। সংরক্ষণের জন্য ইউজার ইঞ্জিন প্রয়োজন।");
  });
}


/* ---------- QR MODAL ---------- */

function openQR() {
  const modal = getElement("qrModal");

  if (!modal) {
    showToast("QR উইন্ডো পাওয়া যায়নি।");
    return;
  }

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");

  const display = getElement("qrDisplay");

  if (display) {
    display.textContent =
      "আপনার AYNA BOOK QR কোড তৈরি করতে QR ইঞ্জিন সংযুক্ত করতে হবে।";
  }

  window.dispatchEvent(
    new CustomEvent("ayna:qr-request")
  );
}

function closeQR() {
  const modal = getElement("qrModal");

  if (!modal) return;

  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}


/* ---------- GENERAL ACTION BUTTONS ---------- */

function runAction(action) {
  const actions = {
    "load-explore": () => openPage("explore"),
    "open-messenger": () => openPage("chat"),
    "open-account": () => openPage("profile"),
    "load-news": () => openPage("news"),
    "security-settings": () => openPage("safety")
  };

  if (actions[action]) {
    actions[action]();
    return;
  }

  showToast("এই কার্যক্রমটি এখনো সংযুক্ত হয়নি।");
}


/* ---------- AI REQUEST ---------- */

function submitAIRequest() {
  const prompt = getElement("aiPrompt");
  const response = getElement("aiResponse");

  const question = prompt?.value.trim();

  if (!question) {
    showToast("প্রথমে আপনার প্রশ্ন লিখুন।");
    return;
  }

  if (response) {
    response.textContent =
      "AI সার্ভার এখনো সংযুক্ত হয়নি। প্রকৃত AI উত্তর পেতে নিরাপদ AI API ও ব্যাকএন্ড প্রয়োজন।";
  }

  window.dispatchEvent(
    new CustomEvent("ayna:ai-request", {
      detail: { prompt: question }
    })
  );
}


/* ---------- EVENT LISTENERS ---------- */

document.addEventListener("click", event => {
  const pageButton = event.target.closest("[data-page]");

  if (pageButton) {
    openPage(pageButton.dataset.page);
    return;
  }

  const mediaButton = event.target.closest("[data-media]");

  if (mediaButton) {
    openMediaPicker(mediaButton.dataset.media);
    return;
  }

  const actionButton = event.target.closest("[data-action]");

  if (actionButton) {
    runAction(actionButton.dataset.action);
  }
});

getElement("menuToggle")?.addEventListener("click", toggleMenu);

getElement("refreshNetwork")?.addEventListener(
  "click",
  updateNetworkStatus
);

getElement("checkSatellite")?.addEventListener(
  "click",
  checkSatellite
);

getElement("satellitePageCheck")?.addEventListener(
  "click",
  checkSatellite
);

getElement("publishButton")?.addEventListener(
  "click",
  publishPost
);

getElement("profilePhotoButton")?.addEventListener(
  "click",
  chooseProfilePhoto
);

getElement("changePhotoButton")?.addEventListener(
  "click",
  chooseProfilePhoto
);

getElement("qrButton")?.addEventListener("click", openQR);
getElement("closeQr")?.addEventListener("click", closeQR);

getElement("aiSubmit")?.addEventListener(
  "click",
  submitAIRequest
);

getElement("notificationButton")?.addEventListener(
  "click",
  () => showToast("নোটিফিকেশন ইঞ্জিন সংযুক্ত হলে এখানে দেখা যাবে।")
);

getElement("logoutButton")?.addEventListener(
  "click",
  () => {
    window.dispatchEvent(
      new CustomEvent("ayna:logout-request")
    );

    showToast("লগআউটের জন্য Auth Engine প্রয়োজন।");
  }
);


/* ---------- MODAL CLOSE ---------- */

getElement("qrModal")?.addEventListener("click", event => {
  if (event.target.id === "qrModal") {
    closeQR();
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeQR();

    const menu = getElement("sideMenu");

    if (menu?.classList.contains("open")) {
      toggleMenu();
    }
  }
});


/* ---------- APP STARTUP ---------- */

function initializeAYNA() {
  // Show the home page at startup.
  openPage("home");

  // Read the available network information.
  updateNetworkStatus();

  // Announce application readiness.
  document.documentElement.dataset.aynaReady = "true";

  console.info(
    `${AYNA_APP.name} v${AYNA_APP.version} initialized.`
  );

  window.dispatchEvent(
    new CustomEvent("ayna:app-ready")
  );
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeAYNA,
    { once: true }
  );
} else {
  initializeAYNA();
}

/* ================= END OF APP.JS ================= */
