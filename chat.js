
import {
  getDatabase,
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import { auth } from "./firebase.js";

const database = getDatabase();

const CHAT_LIMIT = 100;

function getCurrentUser() {
  if (!auth.currentUser) {
    throw new Error("প্রথমে AYNA BOOK-এ লগইন করুন।");
  }

  return auth.currentUser;
}

function getChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

// SEND MESSAGE

export async function sendMessage(receiverId, message) {
  const user = getCurrentUser();

  const text = String(message || "").trim();

  if (!receiverId || !text) {
    throw new Error("মেসেজ লিখুন।");
  }

  if (receiverId === user.uid) {
    throw new Error("নিজেকে মেসেজ পাঠানো যাবে না।");
  }

  if (text.length > 5000) {
    throw new Error("মেসেজ সর্বোচ্চ ৫০০০ অক্ষরের হতে পারবে।");
  }

  const chatId = getChatId(user.uid, receiverId);

  const messageRef = push(
    ref(database, `chats/${chatId}/messages`)
  );

  const messageData = {
    id: messageRef.key,
    senderId: user.uid,
    receiverId,
    text,
    createdAt: Date.now(),
    read: false
  };

  await set(messageRef, messageData);

  await update(
    ref(database, `chats/${chatId}/info`),
    {
      lastMessage: text,
      lastMessageTime: Date.now(),
      lastSender: user.uid
    }
  );

  return messageRef.key;
}

// LISTEN TO MESSAGES

export function listenMessages(otherUserId, callback) {
  const user = getCurrentUser();

  if (!otherUserId) {
    throw new Error("ব্যবহারকারী নির্বাচন করুন।");
  }

  const chatId = getChatId(user.uid, otherUserId);

  const messagesQuery = query(
    ref(database, `chats/${chatId}/messages`),
    orderByChild("createdAt"),
    limitToLast(CHAT_LIMIT)
  );

  return onValue(messagesQuery, (snapshot) => {
    const messages = [];

    snapshot.forEach((child) => {
      messages.push(child.val());
    });

    callback(messages);
  });
}

// MARK MESSAGE AS READ

export async function markMessageRead(
  otherUserId,
  messageId
) {
  const user = getCurrentUser();

  const chatId = getChatId(user.uid, otherUserId);

  const messageRef = ref(
    database,
    `chats/${chatId}/messages/${messageId}`
  );

  const snapshot = await get(messageRef);

  if (!snapshot.exists()) return;

  const message = snapshot.val();

  if (message.receiverId !== user.uid) {
    throw new Error("এই মেসেজ পরিবর্তনের অনুমতি নেই।");
  }

  await update(messageRef, {
    read: true
  });
}

// DELETE OWN MESSAGE

export async function deleteMessage(
  otherUserId,
  messageId
) {
  const user = getCurrentUser();

  const chatId = getChatId(user.uid, otherUserId);

  const messageRef = ref(
    database,
    `chats/${chatId}/messages/${messageId}`
  );

  const snapshot = await get(messageRef);

  if (!snapshot.exists()) return;

  const message = snapshot.val();

  if (message.senderId !== user.uid) {
    throw new Error("শুধু নিজের মেসেজ মুছতে পারবেন।");
  }

  await remove(messageRef);
}

// GET CHAT INFO

export async function getChatInfo(otherUserId) {
  const user = getCurrentUser();

  const chatId = getChatId(user.uid, otherUserId);

  const snapshot = await get(
    ref(database, `chats/${chatId}/info`)
  );

  return snapshot.exists() ? snapshot.val() : null;
}

// DISPLAY MESSAGES

export function displayMessages(
  otherUserId,
  containerId = "chatMessages"
) {
  const container = document.getElementById(containerId);

  if (!container) {
    throw new Error("Chat container পাওয়া যায়নি।");
  }

  const user = getCurrentUser();

  return listenMessages(otherUserId, (messages) => {
    container.replaceChildren();

    messages.forEach((message) => {
      const item = document.createElement("div");

      item.className =
        message.senderId === user.uid
          ? "chat-message sent"
          : "chat-message received";

      const content = document.createElement("p");
      content.textContent = message.text;

      const time = document.createElement("small");

      time.textContent = new Date(
        message.createdAt
      ).toLocaleString();

      item.append(content, time);

      if (message.senderId === user.uid) {
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "মুছুন";

        deleteButton.addEventListener("click", async () => {
          try {
            await deleteMessage(otherUserId, message.id);
          } catch (error) {
            alert(error.message);
          }
        });

        item.appendChild(deleteButton);
      }

      container.appendChild(item);
    });

    container.scrollTop = container.scrollHeight;
  });
}

// CHAT FORM

export function setupChatForm(
  receiverId,
  inputId = "chatInput",
  buttonId = "sendMessageButton"
) {
  const input = document.getElementById(inputId);
  const button = document.getElementById(buttonId);

  if (!input || !button) return;

  button.addEventListener("click", async () => {
    const message = input.value.trim();

    if (!message) return;

    button.disabled = true;

    try {
      await sendMessage(receiverId, message);
      input.value = "";
    } catch (error) {
      alert(error.message);
    } finally {
      button.disabled = false;
    }
  });
}

// GLOBAL ACCESS

window.AYNA_CHAT = {
  sendMessage,
  listenMessages,
  markMessageRead,
  deleteMessage,
  getChatInfo,
  displayMessages,
  setupChatForm
};

console.log("AYNA BOOK Chat System Ready");
