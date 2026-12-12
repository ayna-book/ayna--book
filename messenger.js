/**
 * ============================================================================
 * AYNA BOOK — AYNA MESSENGER MODULE (ayna-messenger.js)
 * Features: Multi-thread chat, Send, Edit, Delete, AI Smart Reply & Text Fix,
 *           and Lifetime Auto-Update sync.
 * Theme: Pure Black (#000000) | Pure White (#FFFFFF) | 24K Gold (#FFD700)
 * ============================================================================
 */

const MSG_CONFIG = Object.freeze({
  storageKey: "ayna_messenger_threads_v1",
  defaultPeer: "AYNA Global Circle"
});

const DEFAULT_THREADS = Object.freeze([
  {
    id: "thread_global",
    title: "AYNA Global Circle",
    messages: [
      {
        id: "m_1",
        sender: "AYNA System",
        text: "AYNA Messenger-এ স্বাগতম! এখানে মেসেজ পাঠান, এডিট/ডিলেট করুন অথবা AI রিপ্লাই ব্যবহার করুন।",
        time: "আজ"
      }
    ]
  },
  {
    id: "thread_ai_desk",
    title: "AYNA AI & Tech Desk",
    messages: [
      {
        id: "m_2",
        sender: "AYNA AI",
        text: "Starlink, 150 Geo Alerts, NASA Telemetry বা যেকোনো বিষয়ে প্রশ্ন করুন।",
        time: "আজ"
      }
    ]
  }
]);

const esc = (s = "") =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export class AynaMessengerEngine {
  constructor(options = {}) {
    this.config = { ...MSG_CONFIG, ...options };
    this.threads = this._loadThreads();
    this.activeThreadId = this.threads[0]?.id || "thread_global";
    this.editingMsgId = null;
  }

  _loadThreads() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.config.storageKey) || "null");
      if (Array.isArray(raw) && raw.length) return raw;
    } catch {}
    return JSON.parse(JSON.stringify(DEFAULT_THREADS));
  }

  _saveThreads() {
    try {
      localStorage.setItem(this.config.storageKey, JSON.stringify(this.threads));
    } catch {}
  }

  _getActiveThread() {
    return (
      this.threads.find((t) => t.id === this.activeThreadId) ||
      this.threads[0] || { id: "thread_global", title: this.config.defaultPeer, messages: [] }
    );
  }

  _cleanAndRefine(raw = "") {
    const cleaned = String(raw)
      .replace(/[ \t]+/g, " ")
      .replace(/\s+([,।.!?])/g, "$1")
      .trim();
    return cleaned || "আপডেট পাঠানো হয়েছে।";
  }

  sendMessage(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return false;
    const thread = this._getActiveThread();
    thread.messages.push({
      id: "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      sender: "আপনি",
      text,
      time: new Date().toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" })
    });
    this._saveThreads();
    this.render();
    return true;
  }

  generateAiReply(promptSeed = "") {
    const thread = this._getActiveThread();
    const lastUserMsg =
      promptSeed.trim() ||
      [...thread.messages].reverse().find((m) => m.sender === "আপনি")?.text ||
      thread.title;

    const replyText = window.AYNA_AI_UNIVERSAL?.ask
      ? window.AYNA_AI_UNIVERSAL.ask(`Messenger • ${thread.title}`, lastUserMsg)
      : `🤖 [AYNA AI]: "${lastUserMsg}" বিষয়ে দ্রুত সহায়তা প্রস্তুত।`;

    thread.messages.push({
      id: "msg_ai_" + Date.now(),
      sender: "AYNA AI",
      text: replyText,
      time: new Date().toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" })
    });
    this._saveThreads();
    this.render();
  }

  updateMessage(msgId, newText) {
    const clean = String(newText || "").trim();
    if (!clean) return;
    const thread = this._getActiveThread();
    const target = thread.messages.find((m) => m.id === msgId);
    if (target) {
      target.text = clean;
      this.editingMsgId = null;
      this._saveThreads();
      this.render();
    }
  }

  deleteMessage(msgId) {
    const thread = this._getActiveThread();
    thread.messages = thread.messages.filter((m) => m.id !== msgId);
    if (this.editingMsgId === msgId) this.editingMsgId = null;
    this._saveThreads();
    this.render();
  }

  render() {
    const container = document.getElementById("messengerContent");
    if (!container) return;

    const thread = this._getActiveThread();

    const threadTabsHtml = this.threads
      .map((t) => {
        const active = t.id === thread.id ? "active" : "";
        return `<button type="button" class="gold-button msg-thread-btn ${active}" data-tid="${esc(t.id)}">${esc(t.title)}</button>`;
      })
      .join("");

    const messagesHtml = thread.messages.length
      ? thread.messages
          .map((m) => {
            const isEditing = this.editingMsgId === m.id;
            return `
              <div class="module-card" style="margin-top:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <strong style="color:#FFD700;">${esc(m.sender)}</strong>
                  <span class="status-pill">${esc(m.time)}</span>
                </div>
                ${
                  isEditing
                    ? `
                      <textarea id="msgEditArea_${esc(m.id)}" rows="2" style="margin-top:8px;">${esc(m.text)}</textarea>
                      <div class="action-row">
                        <button type="button" class="gold-button msg-save-edit" data-mid="${esc(m.id)}">💾 সেভ</button>
                        <button type="button" class="gold-button msg-cancel-edit">✕ বাতিল</button>
                      </div>
                    `
                    : `
                      <p class="post-body-text" style="margin:6px 0;">${esc(m.text)}</p>
                      <div class="action-row">
                        <button type="button" class="gold-button msg-edit-btn" data-mid="${esc(m.id)}">✏️ Edit</button>
                        <button type="button" class="gold-button msg-del-btn" data-mid="${esc(m.id)}">🗑️ Delete</button>
                      </div>
                    `
                }
              </div>
            `;
          })
          .join("")
      : `<p style="margin-top:8px;">এই চ্যাটে কোনো মেসেজ নেই। নিচে লিখে পাঠান।</p>`;

    container.innerHTML = `
      <div class="ayna-card">
        <div class="action-row" style="margin-top:0;">
          ${threadTabsHtml}
        </div>

        <div id="msgListBox" style="margin-top:10px;max-height:340px;overflow-y:auto;">
          ${messagesHtml}
        </div>

        <label for="msgComposerInput">মেসেজ লিখুন</label>
        <textarea id="msgComposerInput" rows="2" placeholder="মেসেজ লিখুন..."></textarea>

        <div class="action-row">
          <button type="button" class="gold-button" id="msgSendBtn">📤 পাঠান</button>
          <button type="button" class="gold-button" id="msgAiFixBtn">✨ AI সংশোধন</button>
          <button type="button" class="gold-button" id="msgAiReplyBtn">🤖 AI রিপ্লাই</button>
        </div>
      </div>
    `;

    container.querySelectorAll(".msg-thread-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.activeThreadId = btn.getAttribute("data-tid");
        this.editingMsgId = null;
        this.render();
      });
    });

    const inputEl = document.getElementById("msgComposerInput");

    document.getElementById("msgSendBtn")?.addEventListener("click", () => {
      if (this.sendMessage(inputEl?.value || "") && inputEl) {
        inputEl.value = "";
      }
    });

    document.getElementById("msgAiFixBtn")?.addEventListener("click", () => {
      if (!inputEl) return;
      inputEl.value = this._cleanAndRefine(inputEl.value);
    });

    document.getElementById("msgAiReplyBtn")?.addEventListener("click", () => {
      this.generateAiReply(inputEl?.value || "");
      if (inputEl) inputEl.value = "";
    });

    container.querySelectorAll(".msg-edit-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.editingMsgId = btn.getAttribute("data-mid");
        this.render();
      });
    });

    container.querySelectorAll(".msg-cancel-edit").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.editingMsgId = null;
        this.render();
      });
    });

    container.querySelectorAll(".msg-save-edit").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mid = btn.getAttribute("data-mid");
        const ta = document.getElementById(`msgEditArea_${mid}`);
        this.updateMessage(mid, ta?.value || "");
      });
    });

    container.querySelectorAll(".msg-del-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mid = btn.getAttribute("data-mid");
        this.deleteMessage(mid);
      });
    });

    if (window.AYNA_AI_UNIVERSAL?.attachToAllButtons) {
      window.AYNA_AI_UNIVERSAL.attachToAllButtons();
    }
  }

  mount() {
    window.AYNA_MESSENGER = this;
    this.render();
    document.addEventListener("ayna:autoUpdateTick", () => {
      this._saveThreads();
      this.render();
    });
  }
}

export function initMessenger(options = {}) {
  const engine = new AynaMessengerEngine(options);
  engine.mount();
  return engine;
}

export async function init(app) {
  const engine = initMessenger();
  if (app && app.bridge) app.bridge.messenger = engine;
  return engine;
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initMessenger(), { once: true });
  } else {
    initMessenger();
  }
}

export default AynaMessengerEngine;