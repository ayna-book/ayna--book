
import {
  getDatabase,
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue,
  onDisconnect,
  serverTimestamp,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

import { auth } from "./firebase.js";

const database = getDatabase();
const storage = getStorage();

function currentUser() {
  if (!auth.currentUser) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return auth.currentUser;
}

function chatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

// SEND MESSAGE

export async function sendChatMessage(receiverId, text) {
  const user = currentUser();

  text = String(text || "").trim();

  if (!receiverId || receiverId === user.uid || !text) {
    throw new Error("সঠিক প্রাপকের পরিচয় ও মেসেজ দিন।");
  }

  if (text.length > 5000) {
    throw new Error("মেসেজ সর্বোচ্চ ৫০০০ অক্ষরের হতে পারবে।");
  }

  const id = chatId(user.uid, receiverId);

  const messageRef = push(
    ref(database, `chats/${id}/messages`)
  );

  const message = {
    id: messageRef.key,
    senderId: user.uid,
    receiverId,
    text,
    type: "text",
    createdAt: Date.now(),
    seen: false
  };

  await set(messageRef, message);

  await update(ref(database, `chats/${id}/info`), {
    lastMessage: text,
    lastSender: user.uid,
    lastMessageTime: Date.now()
  });

  return messageRef.key;
}

// SEND MEDIA

export async function sendChatMedia(receiverId, file) {
  const user = currentUser();

  if (!receiverId || receiverId === user.uid) {
    throw new Error("সঠিক প্রাপক নির্বাচন করুন।");
  }

  if (!file) {
    throw new Error("একটি ফাইল নির্বাচন করুন।");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "audio/webm",
    "audio/ogg",
    "audio/mp4"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("এই মিডিয়া ফরম্যাট সমর্থিত নয়।");
  }

  if (file.size > 20 * 1024 * 1024) {
    throw new Error("ফাইল সর্বোচ্চ ২০ MB হতে পারবে।");
  }

  const id = chatId(user.uid, receiverId);

  const messageRef = push(
    ref(database, `chats/${id}/messages`)
  );

  const type = file.type.startsWith("image/")
    ? "image"
    : "audio";

  const path =
    `chatMedia/${id}/${messageRef.key}`;

  const fileRef = storageRef(storage, path);

  await uploadBytes(fileRef, file, {
    contentType: file.type
  });

  const mediaURL = await getDownloadURL(fileRef);

  const message = {
    id: messageRef.key,
    senderId: user.uid,
    receiverId,
    type,
    mediaURL,
    storagePath: path,
    fileName: file.name,
    createdAt: Date.now(),
    seen: false
  };

  try {
    await set(messageRef, message);

    await update(ref(database, `chats/${id}/info`), {
      lastMessage: type === "image"
        ? "ছবি পাঠানো হয়েছে"
        : "ভয়েস মেসেজ পাঠানো হয়েছে",
      lastSender: user.uid,
      lastMessageTime: Date.now()
    });

  } catch (error) {
    throw error;
  }

  return messageRef.key;
}

// MARK AS SEEN

export async function markMessageSeen(otherUserId, messageId) {
  const user = currentUser();

  const id = chatId(user.uid, otherUserId);

  const messageRef = ref(
    database,
    `chats/${id}/messages/${messageId}`
  );

  const snapshot = await get(messageRef);

  if (!snapshot.exists()) return false;

  const message = snapshot.val();

  if (message.receiverId !== user.uid) {
    throw new Error("এই মেসেজ পরিবর্তনের অনুমতি নেই।");
  }

  await update(messageRef, {
    seen: true,
    seenAt: Date.now()
  });

  return true;
}

// TYPING INDICATOR

export async function setTyping(otherUserId, typing) {
  const user = currentUser();

  const id = chatId(user.uid, otherUserId);

  const typingRef = ref(
    database,
    `chats/${id}/typing/${user.uid}`
  );

  if (typing) {
    await set(typingRef, true);
  } else {
    await remove(typingRef);
  }
}

export function listenTyping(otherUserId, callback) {
  const user = currentUser();

  const id = chatId(user.uid, otherUserId);

  return onValue(
    ref(database, `chats/${id}/typing`),
    (snapshot) => {
      const typingUsers = snapshot.val() || {};

      callback(Boolean(typingUsers[otherUserId]));
    }
  );
}

// ONLINE / OFFLINE STATUS

export async function setOnlineStatus() {
  const user = currentUser();

  const statusRef = ref(
    database,
    `presence/${user.uid}`
  );

  const connectedRef = ref(database, ".info/connected");

  return onValue(connectedRef, async (snapshot) => {
    if (snapshot.val() !== true) return;

    const offlineStatus = {
      online: false,
      lastSeen: serverTimestamp()
    };

    await onDisconnect(statusRef).set(offlineStatus);

    await set(statusRef, {
      online: true,
      lastSeen: serverTimestamp()
    });
  });
}

export function listenUserStatus(userId, callback) {
  return onValue(
    ref(database, `presence/${userId}`),
    (snapshot) => {
      callback(snapshot.val() || {
        online: false,
        lastSeen: null
      });
    }
  );
}

// DELETE OWN MESSAGE

export async function deleteChatMessage(otherUserId, messageId) {
  const user = currentUser();

  const id = chatId(user.uid, otherUserId);

  const messageRef = ref(
    database,
    `chats/${id}/messages/${messageId}`
  );

  const snapshot = await get(messageRef);

  if (!snapshot.exists()) return false;

  const message = snapshot.val();

  if (message.senderId !== user.uid) {
    throw new Error("শুধু নিজের মেসেজ মুছতে পারবেন।");
  }

  await remove(messageRef);

  if (message.storagePath) {
    const fileRef = storageRef(storage, message.storagePath);

    await import(
      "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js"
    ).then(({ deleteObject }) => {
      return deleteObject(fileRef);
    }).catch(console.error);
  }

  return true;
}

// GET MESSAGES

export async function getChatMessages(otherUserId) {
  const user = currentUser();

  const id = chatId(user.uid, otherUserId);

  const snapshot = await get(
    ref(database, `chats/${id}/messages`)
  );

  if (!snapshot.exists()) return [];

  return Object.values(snapshot.val()).sort(
    (a, b) => a.createdAt - b.createdAt
  );
}

// LISTEN MESSAGES

export function listenChatMessages(otherUserId, callback) {
  const user = currentUser();

  const id = chatId(user.uid, otherUserId);

  return onValue(
    ref(database, `chats/${id}/messages`),
    (snapshot) => {
      const messages = snapshot.exists()
        ? Object.values(snapshot.val())
        : [];

      messages.sort(
        (a, b) => a.createdAt - b.createdAt
      );

      callback(messages);
    }
  );
}

// DISPLAY MESSAGES

export function displayMessenger(
  otherUserId,
  containerId = "messengerMessages"
) {
  const container = document.getElementById(containerId);

  if (!container) {
    throw new Error("Messenger container পাওয়া যায়নি।");
  }

  const user = currentUser();

  return listenChatMessages(otherUserId, (messages) => {
    container.replaceChildren();

    messages.forEach((message) => {
      const item = document.createElement("div");

      item.className =
        message.senderId === user.uid
          ? "messenger-message sent"
          : "messenger-message received";

      if (message.type === "image") {
        const image = document.createElement("img");

        image.src = message.mediaURL;
        image.alt = "Chat image";
        image.className = "chat-media";

        item.appendChild(image);

      } else if (message.type === "audio") {
        const audio = document.createElement("audio");

        audio.src = message.mediaURL;
        audio.controls = true;

        item.appendChild(audio);

      } else {
        const text = document.createElement("p");

        text.textContent = message.text || "";

        item.appendChild(text);
      }

      const time = document.createElement("small");

      time.textContent = new Date(
        message.createdAt
      ).toLocaleTimeString();

      item.appendChild(time);

      if (message.senderId === user.uid) {
        const status = document.createElement("small");

        status.textContent = message.seen
          ? " ✓✓ Seen"
          : " ✓ Sent";

        item.appendChild(status);

      } else if (!message.seen) {
        markMessageSeen(otherUserId, message.id)
          .catch(console.error);
      }

      if (message.senderId === user.uid) {
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", async () => {
          try {
            await deleteChatMessage(
              otherUserId,
              message.id
            );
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

// GLOBAL ACCESS

window.AYNA_MESSENGER = {
  sendChatMessage,
  sendChatMedia,
  markMessageSeen,
  setTyping,
  listenTyping,
  setOnlineStatus,
  listenUserStatus,
  deleteChatMessage,
  getChatMessages,
  listenChatMessages,
  displayMessenger
};

console.log("AYNA BOOK Messenger Ready");
