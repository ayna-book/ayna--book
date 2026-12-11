
import { auth, database, authPersistenceReady } from "./firebase-init.js";

import {
  ref,
  get,
  set,
  push,
  onValue,
  off,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const $ = (id) => document.getElementById(id);

const recipientInput = $("messengerUserId");
const startChatButton = $("startChatBtn");
const chatList = $("chatList");
const chatTitle = $("chatTitle");
const messagesList = $("messagesList");
const messageForm = $("messageForm");
const messageInput = $("messageInput");
const messengerStatus = $("messengerStatus");

let currentUser = null;
let currentChatId = null;
let chatListener = null;
let messageListener = null;
let chatListListener = null;

function status(message) {
  if (messengerStatus) {
    messengerStatus.textContent = message;
  }
}

function escapeText(value) {
  return String(value ?? "");
}

function makeChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

function stopListener(listener) {
  if (listener) off(listener);
}

function clearCurrentChat() {
  stopListener(messageListener);

  messageListener = null;
  currentChatId = null;

  if (messagesList) {
    messagesList.replaceChildren();
  }

  if (chatTitle) {
    chatTitle.textContent = "একটি চ্যাট নির্বাচন করুন";
  }
}


// =====================================
// DISPLAY MESSAGE
// =====================================

function displayMessage(messageId, data) {
  const item = document.createElement("div");

  item.className =
    data.senderId === currentUser.uid
      ? "messenger-message own-message"
      : "messenger-message received-message";

  item.dataset.messageId = messageId;

  const text = document.createElement("div");
  text.className = "messenger-message-text";
  text.textContent = escapeText(data.text);

  const time = document.createElement("small");
  time.className = "messenger-message-time";

  if (typeof data.createdAt === "number") {
    time.textContent = new Date(
      data.createdAt
    ).toLocaleString("bn-BD");
  } else {
    time.textContent = "পাঠানো হচ্ছে...";
  }

  item.append(text, time);

  return item;
}


// =====================================
// LOAD MESSAGES
// =====================================

function loadMessages(chatId) {
  stopListener(messageListener);

  messagesList.replaceChildren();

  const messagesRef = ref(
    database,
    `chats/${chatId}/messages`
  );

  messageListener = onValue(
    messagesRef,
    (snapshot) => {
      messagesList.replaceChildren();

      if (!snapshot.exists()) {
        const empty = document.createElement("p");
        empty.textContent = "এখনো কোনো মেসেজ নেই।";
        messagesList.appendChild(empty);
        return;
      }

      const messages = [];

      snapshot.forEach((child) => {
        messages.push({
          id: child.key,
          data: child.val()
        });
      });

      messages.sort((a, b) => {
        return (
          (a.data.createdAt || 0) -
          (b.data.createdAt || 0)
        );
      });

      // Show the latest 100 messages.
      messages.slice(-100).forEach(({ id, data }) => {
        messagesList.appendChild(
          displayMessage(id, data)
        );
      });

      messagesList.scrollTop =
        messagesList.scrollHeight;
    },
    (error) => {
      console.error("Message loading error:", error);
      status("মেসেজ লোড করা যায়নি।");
    }
  );
}


// =====================================
// OPEN CHAT
// =====================================

async function openChat(chatId, otherUid) {
  if (!currentUser || !chatId) return;

  try {
    const chatRef = ref(
      database,
      `chats/${chatId}`
    );

    const snapshot = await get(chatRef);

    if (!snapshot.exists()) {
      status("চ্যাট পাওয়া যায়নি।");
      return;
    }

    const chat = snapshot.val();

    if (
      !chat.members ||
      chat.members[currentUser.uid] !== true
    ) {
      status("এই চ্যাট ব্যবহারের অনুমতি নেই।");
      return;
    }

    currentChatId = chatId;

    if (chatTitle) {
      chatTitle.textContent =
        `ব্যক্তিগত চ্যাট • ${otherUid}`;
    }

    loadMessages(chatId);
    status("চ্যাট সংযুক্ত হয়েছে।");

  } catch (error) {
    console.error("Open chat error:", error);
    status("চ্যাট খুলতে সমস্যা হয়েছে।");
  }
}


// =====================================
// CREATE OR OPEN PRIVATE CHAT
// =====================================

async function startPrivateChat() {
  if (!currentUser) {
    status("প্রথমে লগইন করুন।");
    return;
  }

  const otherUid = recipientInput?.value.trim();

  if (!otherUid) {
    status("অন্য ব্যবহারকারীর Firebase UID লিখুন।");
    return;
  }

  if (otherUid === currentUser.uid) {
    status("নিজের সঙ্গে চ্যাট শুরু করা যাবে না।");
    return;
  }

  startChatButton.disabled = true;

  try {
    const chatId = makeChatId(
      currentUser.uid,
      otherUid
    );

    const chatRef = ref(
      database,
      `chats/${chatId}`
    );

    const snapshot = await get(chatRef);

    if (!snapshot.exists()) {
      const members = {
        [currentUser.uid]: true,
        [otherUid]: true
      };

      await set(chatRef, {
        members,
        createdAt: Date.now()
      });

      // Create each participant's chat index.
      await set(
        ref(
          database,
          `userChats/${currentUser.uid}/${chatId}`
        ),
        {
          otherUid,
          createdAt: Date.now()
        }
      );

      await set(
        ref(
          database,
          `userChats/${otherUid}/${chatId}`
        ),
        {
          otherUid: currentUser.uid,
          createdAt: Date.now()
        }
      );
    }

    await openChat(chatId, otherUid);

    if (recipientInput) {
      recipientInput.value = "";
    }

  } catch (error) {
    console.error("Start chat error:", error);
    status(
      "চ্যাট তৈরি হয়নি। UID এবং Database Rules পরীক্ষা করুন।"
    );
  } finally {
    startChatButton.disabled = false;
  }
}


// =====================================
// SEND MESSAGE
// =====================================

async function sendMessage(event) {
  event.preventDefault();

  if (!currentUser) {
    status("মেসেজ পাঠাতে লগইন করুন।");
    return;
  }

  if (!currentChatId) {
    status("প্রথমে একটি চ্যাট নির্বাচন করুন।");
    return;
  }

  const text = messageInput.value.trim();

  if (!text) return;

  if (text.length > 5000) {
    status("মেসেজ ৫০০০ অক্ষরের মধ্যে রাখুন।");
    return;
  }

  const submitButton = messageForm.querySelector(
    'button[type="submit"]'
  );

  submitButton.disabled = true;

  try {
    const messagesRef = ref(
      database,
      `chats/${currentChatId}/messages`
    );

    const newMessageRef = push(messagesRef);

    await set(newMessageRef, {
      senderId: currentUser.uid,
      text,
      createdAt: serverTimestamp()
    });

    messageInput.value = "";
    messageInput.focus();

  } catch (error) {
    console.error("Send message error:", error);
    status("মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।");
  } finally {
    submitButton.disabled = false;
  }
}


// =====================================
// LOAD USER CHAT LIST
// =====================================

function loadChatList() {
  if (!currentUser || !chatList) return;

  stopListener(chatListListener);

  const userChatsRef = ref(
    database,
    `userChats/${currentUser.uid}`
  );

  chatListListener = onValue(
    userChatsRef,
    (snapshot) => {
      chatList.replaceChildren();

      if (!snapshot.exists()) {
        const empty = document.createElement("p");
        empty.textContent = "আপনার কোনো চ্যাট নেই।";
        chatList.appendChild(empty);
        return;
      }

      const chats = [];

      snapshot.forEach((child) => {
        chats.push({
          chatId: child.key,
          ...child.val()
        });
      });

      chats.sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );

      chats.forEach((chat) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "messenger-chat-item";
        button.textContent =
          `ব্যবহারকারী: ${chat.otherUid || "Unknown"}`;

        button.addEventListener("click", () => {
          openChat(chat.chatId, chat.otherUid);
        });

        chatList.appendChild(button);
      });
    },
    (error) => {
      console.error("Chat list error:", error);
      status("চ্যাট তালিকা লোড করা যায়নি।");
    }
  );
}


// =====================================
// AUTH STATE
// =====================================

async function initializeMessenger() {
  await authPersistenceReady;

  onAuthStateChanged(auth, (user) => {
    currentUser = user;

    stopListener(chatListListener);
    clearCurrentChat();

    if (!user) {
      if (chatList) chatList.replaceChildren();

      status("Messenger ব্যবহার করতে লগইন করুন।");

      if (startChatButton) {
        startChatButton.disabled = true;
      }

      if (messageInput) {
        messageInput.disabled = true;
      }

      return;
    }

    if (startChatButton) {
      startChatButton.disabled = false;
    }

    if (messageInput) {
      messageInput.disabled = false;
    }

    status("AYNA BOOK Messenger প্রস্তুত।");

    loadChatList();
  });
}


// =====================================
// EVENT LISTENERS
// =====================================

if (startChatButton) {
  startChatButton.addEventListener(
    "click",
    startPrivateChat
  );
}

if (messageForm) {
  messageForm.addEventListener(
    "submit",
    sendMessage
  );
}

initializeMessenger().catch((error) => {
  console.error("Messenger initialization error:", error);
  status("Messenger চালু করা যায়নি।");
});

console.log("AYNA BOOK Messenger loaded.");
