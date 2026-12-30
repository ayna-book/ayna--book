
/* =========================================================
   AYNA BOOK
   ADVANCED NOTIFICATION USER INTERFACE
   File: notification-ui.js

   FEATURES:
   1. Notification Bell
   2. Unread Counter
   3. Real-time Notification List
   4. Mark as Read
   5. Mark All as Read
   6. Delete Notification
   7. Clear All
   8. Responsive Notification Panel
   9. Accessibility
   10. Firebase Integration
   ========================================================= */

"use strict";

import {
  subscribeNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications,
  openNotification
} from "./notification-center.js";

/* =========================================================
   1. CONFIGURATION
   ========================================================= */

const UI_CONFIG = Object.freeze({
  bellId: "aynaNotificationBell",
  badgeId: "aynaNotificationBadge",
  panelId: "aynaNotificationPanel",
  listId: "aynaNotificationList",
  maxVisible: 100,
  refreshOnFocus: true
});

/* =========================================================
   2. STATE
   ========================================================= */

let notifications = [];
let unsubscribe = null;
let panelOpen = false;
let initialized = false;

/* =========================================================
   3. HTML ESCAPE
   ========================================================= */

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]
  );
}

/* =========================================================
   4. DATE FORMAT
   ========================================================= */

function formatNotificationDate(timestamp) {
  if (!timestamp) return "এখন";

  const date = new Date(Number(timestamp));

  if (Number.isNaN(date.getTime())) {
    return "সময় অজানা";
  }

  return new Intl.DateTimeFormat("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

/* =========================================================
   5. NOTIFICATION ICON
   ========================================================= */

function getNotificationIcon(type) {
  const icons = {
    general: "🔔",
    like: "❤️",
    comment: "💬",
    reply: "↩️",
    friend: "👥",
    follow: "➕",
    message: "✉️",
    mention: "@",
    marketplace: "🛍️",
    security: "🔐",
    system: "⚙️"
  };

  return icons[type] || "🔔";
}

/* =========================================================
   6. CREATE STYLES
   ========================================================= */

function injectNotificationStyles() {
  if (document.getElementById("aynaNotificationStyles")) {
    return;
  }

  const style = document.createElement("style");

  style.id = "aynaNotificationStyles";

  style.textContent = `
    #${UI_CONFIG.bellId} {
      position: relative;
      width: 60px;
      height: 60px;
      min-width: 60px;
      min-height: 60px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 1px solid #d4af55;
      border-radius: 12px;
      background: linear-gradient(145deg,#f4d77d,#b8862b);
      color: #111;
      font-size: 25px;
      cursor: pointer;
      box-shadow: 0 5px 0 #755019;
      transition: transform .15s,box-shadow .15s;
    }

    #${UI_CONFIG.bellId}:active {
      transform: translateY(4px);
      box-shadow: 0 1px 0 #755019;
    }

    #${UI_CONFIG.badgeId} {
      position: absolute;
      top: -5px;
      right: -5px;
      min-width: 21px;
      height: 21px;
      padding: 2px 5px;
      display: none;
      align-items: center;
      justify-content: center;
      border: 2px solid #090909;
      border-radius: 20px;
      background: #e53935;
      color: #fff;
      font-size: 11px;
      font-weight: 900;
    }

    #${UI_CONFIG.panelId} {
      position: fixed;
      z-index: 99999;
      top: 75px;
      right: 12px;
      width: min(390px,calc(100vw - 24px));
      max-height: min(620px,calc(100vh - 100px));
      display: none;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid #b99445;
      border-radius: 16px;
      background: #101010;
      color: #fff;
      box-shadow: 0 15px 45px rgba(0,0,0,.65);
    }

    #${UI_CONFIG.panelId}.active {
      display: flex;
    }

    .ayna-notification-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 15px;
      border-bottom: 1px solid #51401f;
    }

    .ayna-notification-header h3 {
      margin: 0;
      color: #edcf78;
      font-size: 17px;
    }

    .ayna-notification-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .ayna-notification-actions button {
      min-height: 34px;
      padding: 5px 9px;
      border: 1px solid #a8873c;
      border-radius: 7px;
      background: #242018;
      color: #f2d78c;
      font-size: 11px;
      cursor: pointer;
    }

    #${UI_CONFIG.listId} {
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    .ayna-notification-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 13px;
      border-bottom: 1px solid #292929;
      background: #111;
    }

    .ayna-notification-item.unread {
      background: #211c10;
    }

    .ayna-notification-icon {
      width: 38px;
      height: 38px;
      flex: 0 0 38px;
      display: grid;
      place-items: center;
      border: 1px solid #9d7934;
      border-radius: 50%;
      background: #282115;
      font-size: 18px;
    }

    .ayna-notification-content {
      min-width: 0;
      flex: 1;
    }

    .ayna-notification-content h4 {
      margin: 0 0 5px;
      color: #f2d78c;
      font-size: 13px;
      overflow-wrap: anywhere;
    }

    .ayna-notification-content p {
      margin: 0 0 6px;
      color: #ddd;
      font-size: 12px;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }

    .ayna-notification-content time {
      color: #999;
      font-size: 10px;
    }

    .ayna-notification-item button {
      min-width: 34px;
      min-height: 34px;
      border: 1px solid #55421f;
      border-radius: 7px;
      background: #191919;
      color: #f1d17a;
      cursor: pointer;
    }

    .ayna-notification-empty {
      padding: 35px 15px;
      color: #aaa;
      text-align: center;
      font-size: 13px;
    }

    .ayna-notification-footer {
      padding: 10px;
      border-top: 1px solid #51401f;
      color: #999;
      font-size: 11px;
      text-align: center;
    }

    @media(max-width:480px) {
      #${UI_CONFIG.panelId} {
        top: 68px;
        right: 8px;
        width: calc(100vw - 16px);
        max-height: calc(100vh - 85px);
      }

      .ayna-notification-header {
        align-items: flex-start;
        flex-direction: column;
      }
    }
  `;

  document.head.appendChild(style);
}

/* =========================================================
   7. CREATE NOTIFICATION UI
   ========================================================= */

function createNotificationUI() {
  let bell = document.getElementById(
    UI_CONFIG.bellId
  );

  if (!bell) {
    bell = document.createElement("button");

    bell.id = UI_CONFIG.bellId;
    bell.type = "button";
    bell.title = "নোটিফিকেশন";
    bell.setAttribute(
      "aria-label",
      "নোটিফিকেশন খুলুন"
    );

    bell.innerHTML = `
      <span aria-hidden="true">🔔</span>
      <span id="${UI_CONFIG.badgeId}" aria-live="polite">0</span>
    `;

    const header = document.querySelector(
      ".header-right, .header-actions, header"
    );

    if (header) {
      header.appendChild(bell);
    } else {
      document.body.appendChild(bell);
    }
  }

  let panel = document.getElementById(
    UI_CONFIG.panelId
  );

  if (!panel) {
    panel = document.createElement("section");

    panel.id = UI_CONFIG.panelId;

    panel.setAttribute(
      "aria-label",
      "AYNA BOOK নোটিফিকেশন"
    );

    panel.innerHTML = `
      <div class="ayna-notification-header">
        <h3>নোটিফিকেশন</h3>

        <div class="ayna-notification-actions">
          <button
            type="button"
            data-action="read-all"
          >
            সব পড়ুন
          </button>

          <button
            type="button"
            data-action="clear-all"
          >
            সব মুছুন
          </button>

          <button
            type="button"
            data-action="close"
            aria-label="বন্ধ করুন"
          >
            ✕
          </button>
        </div>
      </div>

      <div id="${UI_CONFIG.listId}" aria-live="polite">
        <div class="ayna-notification-empty">
          নোটিফিকেশন লোড হচ্ছে...
        </div>
      </div>

      <div class="ayna-notification-footer">
        AYNA BOOK Smart Notification Center
      </div>
    `;

    document.body.appendChild(panel);
  }

  return { bell, panel };
}

/* =========================================================
   8. UPDATE UNREAD BADGE
   ========================================================= */

function updateBadge() {
  const badge = document.getElementById(
    UI_CONFIG.badgeId
  );

  if (!badge) return;

  const unread = notifications.filter(
    item => !item.read
  ).length;

  badge.textContent =
    unread > 99 ? "99+" : String(unread);

  badge.style.display =
    unread > 0 ? "flex" : "none";

  const bell = document.getElementById(
    UI_CONFIG.bellId
  );

  bell?.setAttribute(
    "aria-label",
    unread
      ? `নোটিফিকেশন, ${unread}টি অপঠিত`
      : "নোটিফিকেশন খুলুন"
  );
}

/* =========================================================
   9. RENDER NOTIFICATION LIST
   ========================================================= */

function renderNotifications() {
  const list = document.getElementById(
    UI_CONFIG.listId
  );

  if (!list) return;

  if (notifications.length === 0) {
    list.innerHTML = `
      <div class="ayna-notification-empty">
        <div style="font-size:35px">🔔</div>
        <p>এখনো কোনো নোটিফিকেশন নেই।</p>
      </div>
    `;

    updateBadge();
    return;
  }

  list.innerHTML = notifications
    .slice(0, UI_CONFIG.maxVisible)
    .map(item => `
      <article
        class="ayna-notification-item ${item.read ? "" : "unread"}"
        data-id="${escapeHTML(item.id)}"
      >
        <div class="ayna-notification-icon">
          ${getNotificationIcon(item.type)}
        </div>

        <div class="ayna-notification-content">
          <h4>${escapeHTML(item.title)}</h4>

          <p>${escapeHTML(item.body)}</p>

          <time>
            ${escapeHTML(
              formatNotificationDate(item.createdAt)
            )}
          </time>
        </div>

        <div>
          ${
            item.read
              ? ""
              : `
                <button
                  type="button"
                  data-action="read"
                  data-id="${escapeHTML(item.id)}"
                  aria-label="পড়া হিসেবে চিহ্নিত করুন"
                  title="পড়া হয়েছে"
                >✓</button>
              `
          }

          <button
            type="button"
            data-action="delete"
            data-id="${escapeHTML(item.id)}"
            aria-label="নোটিফিকেশন মুছুন"
            title="মুছুন"
          >×</button>
        </div>
      </article>
    `)
    .join("");

  updateBadge();
}

/* =========================================================
   10. OPEN AND CLOSE PANEL
   ========================================================= */

function togglePanel() {
  const panel = document.getElementById(
    UI_CONFIG.panelId
  );

  if (!panel) return;

  panelOpen = !panelOpen;

  panel.classList.toggle(
    "active",
    panelOpen
  );

  if (panelOpen) {
    panel.querySelector("button")?.focus();
  }
}

function closePanel() {
  const panel = document.getElementById(
    UI_CONFIG.panelId
  );

  panelOpen = false;

  panel?.classList.remove("active");

  document.getElementById(
    UI_CONFIG.bellId
  )?.focus();
}

/* =========================================================
   11. HANDLE ACTIONS
   ========================================================= */

async function handleAction(action, id) {
  try {
    if (action === "read" && id) {
      await markNotificationRead(id);
    }

    if (action === "read-all") {
      await markAllNotificationsRead();
    }

    if (action === "delete" && id) {
      await deleteNotification(id);
    }

    if (action === "clear-all") {
      const confirmed = window.confirm(
        "আপনি কি সব নোটিফিকেশন মুছে ফেলতে চান?"
      );

      if (confirmed) {
        await clearAllNotifications();
      }
    }

    if (action === "close") {
      closePanel();
    }

  } catch (error) {
    console.error(
      "AYNA BOOK notification UI error:",
      error
    );
  }
}

/* =========================================================
   12. EVENT LISTENERS
   ========================================================= */

function attachEventListeners(bell, panel) {
  bell.addEventListener(
    "click",
    togglePanel
  );

  panel.addEventListener(
    "click",
    async event => {
      const button = event.target.closest(
        "button[data-action]"
      );

      if (button) {
        event.stopPropagation();

        await handleAction(
          button.dataset.action,
          button.dataset.id
        );

        return;
      }

      const item = event.target.closest(
        ".ayna-notification-item"
      );

      if (item) {
        const notification = notifications.find(
          entry => entry.id === item.dataset.id
        );

        if (notification) {
          await openNotification(notification);
        }
      }
    }
  );

  document.addEventListener(
    "click",
    event => {
      if (
        panelOpen &&
        !panel.contains(event.target) &&
        !bell.contains(event.target)
      ) {
        closePanel();
      }
    }
  );

  document.addEventListener(
    "keydown",
    event => {
      if (
        event.key === "Escape" &&
        panelOpen
      ) {
        closePanel();
      }
    }
  );
}

/* =========================================================
   13. START REAL-TIME SUBSCRIPTION
   ========================================================= */

function startRealtimeSubscription() {
  unsubscribe?.();

  unsubscribe = subscribeNotifications(
    result => {
      notifications = result.items || [];

      renderNotifications();

      if (result.error) {
        console.error(
          "Notification subscription:",
          result.error
        );
      }
    }
  );
}

/* =========================================================
   14. INITIALIZE NOTIFICATION UI
   ========================================================= */

export function initializeNotificationUI() {
  if (initialized) {
    return true;
  }

  try {
    injectNotificationStyles();

    const { bell, panel } =
      createNotificationUI();

    attachEventListeners(
      bell,
      panel
    );

    startRealtimeSubscription();

    initialized = true;

    console.info(
      "AYNA BOOK Notification UI initialized."
    );

    return true;

  } catch (error) {
    console.error(
      "Notification UI initialization failed:",
      error
    );

    return false;
  }
}

/* =========================================================
   15. REFRESH NOTIFICATIONS
   ========================================================= */

export function refreshNotificationUI() {
  if (!initialized) {
    return initializeNotificationUI();
  }

  startRealtimeSubscription();

  return true;
}

/* =========================================================
   16. DESTROY NOTIFICATION UI
   ========================================================= */

export function destroyNotificationUI() {
  unsubscribe?.();

  unsubscribe = null;

  document.getElementById(
    UI_CONFIG.bellId
  )?.remove();

  document.getElementById(
    UI_CONFIG.panelId
  )?.remove();

  document.getElementById(
    "aynaNotificationStyles"
  )?.remove();

  notifications = [];

  panelOpen = false;

  initialized = false;
}

/* =========================================================
   17. EXPORT CURRENT STATE
   ========================================================= */

export function getNotificationUIState() {
  return {
    initialized,
    panelOpen,
    total: notifications.length,
    unread: notifications.filter(
      item => !item.read
    ).length
  };
}

console.info(
  "AYNA BOOK notification-ui.js loaded."
);
