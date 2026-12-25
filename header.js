
/* =========================================================
   AYNA BOOK — SMART DIGITAL HEADER CONTROLLER
   File: header.js
   Compatible with the supplied index.html header
   ========================================================= */

const Header = (() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const drawer = $("sideDrawer");
  const overlay = $("drawerOverlay");
  const menuToggle = $("menuToggle");
  const closeButton = $("closeDrawer");

  let isOpen = false;
  let previousFocus = null;

  const pageNames = {
    feed: "হোম",
    profile: "প্রোফাইল",
    friends: "বন্ধু",
    chat: "মেসেঞ্জার",
    media: "মিডিয়া",
    ai: "AI Assistant",
    notifications: "নোটিফিকেশন",
    settings: "সেটিংস",
    security: "নিরাপত্তা",
    accessibility: "Accessibility",
    language: "ভাষা ও অনুবাদ",
    help: "সাহায্য"
  };

  /* ---------- Drawer Open ---------- */

  function openDrawer() {
    if (!drawer || !overlay || isOpen) return;

    previousFocus = document.activeElement;
    isOpen = true;

    drawer.hidden = false;
    overlay.hidden = false;

    drawer.removeAttribute("inert");
    drawer.setAttribute("aria-hidden", "false");

    menuToggle?.setAttribute("aria-expanded", "true");

    document.body.classList.add("drawer-open");

    requestAnimationFrame(() => {
      drawer.classList.add("drawer-visible");
      closeButton?.focus();
    });
  }

  /* ---------- Drawer Close ---------- */

  function closeDrawer() {
    if (!drawer || !overlay || !isOpen) return;

    isOpen = false;

    drawer.classList.remove("drawer-visible");
    drawer.setAttribute("aria-hidden", "true");
    drawer.setAttribute("inert", "");

    overlay.hidden = true;
    menuToggle?.setAttribute("aria-expanded", "false");

    document.body.classList.remove("drawer-open");

    if (previousFocus?.isConnected) {
      previousFocus.focus();
    }
  }

  /* ---------- Page Navigation ---------- */

  function navigateTo(page) {
    if (!page) return;

    const target = document.querySelector(
      `[data-page="${CSS.escape(page)}"]`
    );

    if (!target) {
      announce(`${pageNames[page] || page} পেজ পাওয়া যায়নি`);
      return;
    }

    document.querySelectorAll("[data-page]").forEach((section) => {
      section.hidden = section !== target;
      section.setAttribute(
        "aria-hidden",
        section === target ? "false" : "true"
      );
    });

    document.querySelectorAll("[data-nav]").forEach((button) => {
      const active = button.dataset.nav === page;

      button.classList.toggle("active", active);

      if (active) {
        button.setAttribute("aria-current", "page");
      } else {
        button.removeAttribute("aria-current");
      }
    });

    document.querySelectorAll("[data-drawer-nav]").forEach((button) => {
      const active = button.dataset.drawerNav === page;
      button.classList.toggle("active", active);
    });

    closeDrawer();

    target.scrollIntoView({
      behavior: window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches ? "auto" : "smooth",
      block: "start"
    });

    announce(`${pageNames[page] || page} পেজ খোলা হয়েছে`);
  }

  /* ---------- Screen Reader Announcement ---------- */

  function announce(message) {
    let live = $("headerAnnouncement");

    if (!live) {
      live = document.createElement("div");
      live.id = "headerAnnouncement";
      live.className = "visually-hidden";
      live.setAttribute("role", "status");
      live.setAttribute("aria-live", "polite");
      document.body.appendChild(live);
    }

    live.textContent = "";

    requestAnimationFrame(() => {
      live.textContent = message;
    });
  }

  /* ---------- User Profile ---------- */

  function updateUser(user = {}) {
    const name = user.displayName || user.name || "Guest";
    const email = user.email || "অ্যাকাউন্ট";
    const photo = user.photoURL || user.photo || "./icons/default-user.png";

    if ($("currentUserName")) {
      $("currentUserName").textContent = name;
    }

    if ($("drawerUserName")) {
      $("drawerUserName").textContent = name;
    }

    if ($("drawerUserEmail")) {
      $("drawerUserEmail").textContent = email;
    }

    if ($("drawerProfilePhoto")) {
      $("drawerProfilePhoto").src = photo;
      $("drawerProfilePhoto").alt = `${name} প্রোফাইল ছবি`;
    }
  }

  /* ---------- Firebase Status ---------- */

  function setFirebaseStatus(status, message) {
    const element = $("firebaseStatus");

    if (!element) return;

    element.textContent = message || status;

    element.dataset.status = status;

    element.classList.remove(
      "status-connected",
      "status-connecting",
      "status-error"
    );

    const classes = {
      connected: "status-connected",
      connecting: "status-connecting",
      error: "status-error"
    };

    element.classList.add(classes[status] || "status-connecting");
  }

  /* ---------- Internet Connection ---------- */

  function updateConnection() {
    const element = $("connectionStatus");

    if (!element) return;

    if (navigator.onLine) {
      element.textContent = "Internet Connected";
      element.dataset.status = "connected";
    } else {
      element.textContent = "Offline";
      element.dataset.status = "offline";
    }
  }

  /* ---------- Event Listeners ---------- */

  function initialize() {
    if (!drawer || !overlay || !menuToggle) {
      console.warn("AYNA BOOK Header: Required HTML elements missing.");
      return;
    }

    menuToggle.addEventListener("click", () => {
      isOpen ? closeDrawer() : openDrawer();
    });

    closeButton?.addEventListener("click", closeDrawer);

    overlay.addEventListener("click", closeDrawer);

    document.addEventListener("keydown", (event) => {
      if (!isOpen) return;

      if (event.key === "Escape") {
        closeDrawer();
        return;
      }

      if (event.key === "Tab") {
        const focusable = drawer.querySelectorAll(
          'button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]'
        );

        const items = Array.from(focusable).filter(
          (element) => element.offsetParent !== null
        );

        if (!items.length) return;

        const first = items[0];
        const last = items[items.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === last
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    /* Bottom Navigation */

    document.querySelectorAll("[data-nav]").forEach((button) => {
      button.addEventListener("click", () => {
        navigateTo(button.dataset.nav);
      });
    });

    /* Sidebar Navigation */

    document.querySelectorAll("[data-drawer-nav]").forEach((button) => {
      button.addEventListener("click", () => {
        const page = button.dataset.drawerNav;

        if (page === "logout") {
          closeDrawer();

          document.dispatchEvent(
            new CustomEvent("ayna:logout-request")
          );

          return;
        }

        navigateTo(page);
      });
    });

    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);

    updateConnection();

    setFirebaseStatus("connecting", "Firebase Connecting");

    console.info("AYNA BOOK Header Initialized");
  }

  return {
    initialize,
    openDrawer,
    closeDrawer,
    navigateTo,
    updateUser,
    setFirebaseStatus,
    updateConnection,
    isDrawerOpen: () => isOpen
  };
})();

/* ---------- Start Header ---------- */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    Header.initialize,
    { once: true }
  );
} else {
  Header.initialize();
}

/* ---------- Global Header API ---------- */

window.AYNAHeader = Header;
