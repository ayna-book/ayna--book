
/* =========================================
   AYNA BOOK - MESSENGER CHAT MODULE
   Firebase Realtime Database
========================================= */

import {
  getDatabase,
  ref,
  push,
  set,
  onValue,
  query,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

const chatAuth = getAuth();
const chatDB = getDatabase();

const chatElement = (id) => document.getElementById(id);

let activeChatKey = null;
let activeChatListener = null;

/* নিরাপদ HTML */
function chatEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

/* দুই UID থেকে একই Chat ID */
function createChatKey(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

/* Messenger খোলা */
async function startChat() {
  const user = chatAuth.currentUser;

  if (!user) {
    alert("চ্যাট করতে প্রথমে লগইন করুন।");
    return;
  }

  const recipientInput = chatElement("chatUid");
  const recipientUid = recipientInput?.value.trim();

  if (!recipientUid) {
    alert("যাঁর সঙ্গে চ্যাট করবেন তাঁর User UID লিখুন।");
    recipientInput?.focus();
    return;
  }

  if (recipientUid === user.uid) {
    alert("নিজের সঙ্গে চ্যাট করা যাবে না।");
    return;
  }

  activeChatKey = createChatKey(user.uid, recipientUid);

  const messageList = chatElement("messagesList");

  if (messageList) {
    messageList.innerHTML =
      '<p class="chat-loading">মেসেজ লোড হচ্ছে...</p>';
  }

  if (activeChatListener) {
    activeChatListener();
    activeChatListener = null;
  }

  const messagesRef = query(
    ref(chatDB, `chats/${activeChatKey}/messages`),
    limitToLast(100)
  );

  activeChatListener = onValue(
    messagesRef,
    snapshot => {
      if (!messageList) return;

      messageList.innerHTML = "";

      if (!snapshot.exists()) {
        messageList.innerHTML =
          '<p class="chat-empty">এখনো কোনো মেসেজ নেই। প্রথম মেসেজ পাঠান।</p>';
        return;
      }

      snapshot.forEach(child => {
        const message = child.val();

        const ownMessage = message.senderUid === user.uid;

        const item = document.createElement("div");
        item.className = ownMessage
          ? "chat-message own-message"
          : "chat-message other-message";

        const time = message.createdAt
          ? new Date(message.createdAt).toLocaleString()
          : "";

        item.innerHTML = `
          <div class="message-bubble">
            <div class="message-sender">
              ${chatEscape(message.senderName || "AYNA BOOK User")}
            </div>
            <div class="message-text">
              ${chatEscape(message.text)}
            </div>
            <small>${chatEscape(time)}</small>
          </div>
        `;

        messageList.appendChild(item);
      });

      messageList.scrollTop = messageList.scrollHeight;
    },
    error => {
      console.error("Chat loading error:", error);

      if (messageList) {
        messageList.textContent =
          "চ্যাট লোড করা যায়নি। Firebase Rules ও chatMembers পরীক্ষা করুন।";
      }
    }
  );

  const chatPage = chatElement("page-messenger");

  if (chatPage) {
    chatPage.classList.add("active");
  }

  chatElement("messageText")?.focus();
}

/* মেসেজ পাঠানো */
async function sendChatMessage() {
  const user = chatAuth.currentUser;

  if (!user) {
    alert("প্রথমে লগইন করুন।");
    return;
  }

  if (!activeChatKey) {
    alert("প্রথমে একজন ব্যবহারকারীর চ্যাট খুলুন।");
    return;
  }

  const input = chatElement("messageText");
  const message = input?.value.trim();

  if (!message) return;

  const sendButton = chatElement("sendMessage");

  if (sendButton) sendButton.disabled = true;

  try {
    const messageRef = push(
      ref(chatDB, `chats/${activeChatKey}/messages`)
    );

    await set(messageRef, {
      senderUid: user.uid,
      senderName: user.displayName || user.email || "AYNA BOOK User",
      text: message,
      createdAt: Date.now()
    });

    input.value = "";
    input.focus();

  } catch (error) {
    console.error("Message sending error:", error);

    alert(
      "মেসেজ পাঠানো যায়নি। আপনার chatMembers এবং Firebase Database Rules পরীক্ষা করুন।"
    );

  } finally {
    if (sendButton) sendButton.disabled = false;
  }
}

/* Enter চাপলে মেসেজ পাঠানো */
chatElement("messageText")?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendChatMessage();
  }
});

/* চ্যাট খোলার বাটন */
chatElement("openChat")?.addEventListener("click", startChat);

/* মেসেজ পাঠানোর বাটন */
chatElement("sendMessage")?.addEventListener(
  "click",
  sendChatMessage
);

/* অন্য মডিউল থেকে ব্যবহারের জন্য */
window.AYNA_CHAT = {
  startChat,
  sendChatMessage,
  getActiveChatKey: () => activeChatKey,

  stopChat() {
    if (activeChatListener) {
      activeChatListener();
      activeChatListener = null;
    }

    activeChatKey = null;
  }
};
