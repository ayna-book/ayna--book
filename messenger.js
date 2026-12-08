
/* =====================================================
   AYNA BOOK
   FILE: messenger.js
   FIREBASE SDK: 10.12.2

   FEATURES:
   1. Text Message
   2. Image / Audio Message
   3. Seen Status
   4. Typing Indicator
   5. Online / Offline
   6. Delete Own Message
   7. Live Messages
   8. Message History
   ===================================================== */

import { auth, rtdb, storage, authPersistenceReady } from "./firebase.js";

import {
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue,
  onDisconnect,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// =====================================================
// AUTHENTICATION
// =====================================================

async function currentUser() {
  await authPersistenceReady;

  if (!auth.currentUser) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return auth.currentUser;
}

// =====================================================
// CHAT ID
// =====================================================

function chatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

// =====================================================
// CHECK CHAT MEMBERSHIP
// =====================================================

async function verifyChatMember(id, uid) {
  const snapshot = await get(
    ref(rtdb, `chats/${id}/members/${uid}`)
  );

  if (!snapshot.exists() || snapshot.val() !== true) {
    throw new Error("এই Chat-এর সদস্য নন।");
  }

  return true;
}

// =====================================================
// SEND TEXT MESSAGE
// =====================================================

export async function sendChatMessage(receiverId, text) {
  const user = await currentUser();

  text = String(text || "").trim();

  if (!receiverId || receiverId === user.uid || !text) {
    throw new Error("সঠিক প্রাপক ও মেসেজ দিন।");
  }

  if (text.length > 5000) {
    throw new Error("মেসেজ সর্বোচ্চ ৫০০০ অক্ষর হতে পারবে।");
  }

  const id = chatId(user.uid, receiverId);

  await verifyChatMember(id, user.uid);
  await verifyChatMember(id, receiverId);

  const messageRef = push(
    ref(rtdb, `chats/${id}/messages`)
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

  await update(ref(rtdb, `chats/${id}/info`), {
    lastMessage: text,
    lastSender: user.uid,
    lastMessageTime: Date.now()
  });

  return messageRef.key;
}

// =====================================================
// SEND IMAGE / AUDIO MEDIA
// =====================================================

export async function sendChatMedia(receiverId, file) {
  const user = await currentUser();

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
    throw new Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");
  }

  if (file.size <= 0 || file.size >= 20 * 1024 * 1024) {
    throw new Error("ফাইল ২০ MB-এর কম হতে হবে।");
  }

  const id = chatId(user.uid, receiverId);

  await verifyChatMember(id, user.uid);
  await verifyChatMember(id, receiverId);

  const messageRef = push(
    ref(rtdb, `chats/${id}/messages`)
  );

  const type = file.type.startsWith("image/")
    ? "image"
    : "audio";

  // IMPORTANT: Matches storage.rules
  const path =
    `chatMedia/${user.uid}/${id}/${messageRef.key}`;

  const fileRef = storageRef(storage, path);

  let uploaded = false;

  try {
    await uploadBytes(fileRef, file, {
      contentType: file.type
    });

    uploaded = true;

    const mediaURL = await getDownloadURL(fileRef);

    const message = {
      id: messageRef.key,
      senderId: user.uid,
      receiverId,
      type,
      mediaURL,
      storagePath: path,
      fileName: file.name || "media",
      createdAt: Date.now(),
      seen: false
    };

    await set(messageRef, message);

    await update(ref(rtdb, `chats/${id}/info`), {
      lastMessage: type === "image"
        ? "ছবি পাঠানো হয়েছে"
        : "অডিও পাঠানো হয়েছে",
      lastSender: user.uid,
      lastMessageTime: Date.now()
    });

    return messageRef.key;

  } catch (error) {
    if (uploaded) {
      await deleteObject(fileRef).catch(console.error);
    }

    throw error;
  }
}

// =====================================================
// MARK MESSAGE AS SEEN
// =====================================================

export async function markMessageSeen(otherUserId, messageId) {
  const user = await currentUser();

  const id = chatId(user.uid, otherUserId);

  await verifyChatMember(id, user.uid);

  const messageRef = ref(
    rtdb,
    `chats/${id}/messages/${messageId}`
  );

  const snapshot = await get(messageRef);

  if (!snapshot.exists()) return false;

  const message = snapshot.val();

  if (message.receiverId !== user.uid) {
    throw new Error("এই মেসেজ পরিবর্তনের অনুমতি নেই।");
  }

  if (message.seen) return true;

  await update(messageRef, {
    seen: true,
    seenAt: Date.now()
  });

  return true;
}

// =====================================================
// TYPING INDICATOR
// =====================================================

export async function setTyping(otherUserId, typing) {
  const user = await currentUser();

  const id = chatId(user.uid, otherUserId);

  await verifyChatMember(id, user.uid);

  const typingRef = ref(
    rtdb,
    `chats/${id}/typing/${user.uid}`
  );

  if (typing) {
    await set(typingRef, true);
  } else {
    await remove(typingRef);
  }
}

export async function listenTyping(otherUserId, callback) {
  const user = await currentUser();

  const id = chatId(user.uid, otherUserId);

  await verifyChatMember(id, user.uid);

  return onValue(
    ref(rtdb, `chats/${id}/typing`),
    (snapshot) => {
      const typingUsers = snapshot.val() || {};
      callback(Boolean(typingUsers[otherUserId]));
    }
  );
}

// =====================================================
// ONLINE / OFFLINE STATUS
// =====================================================

export async function setOnlineStatus() {
  const user = await currentUser();

  const statusRef = ref(
    rtdb,
    `presence/${user.uid}`
  );

  const connectedRef = ref(
    rtdb,
    ".info/connected"
  );

  return onValue(connectedRef, async (snapshot) => {
    if (snapshot.val() !== true) return;

    try {
      await onDisconnect(statusRef).set({
        online: false,
        lastSeen: serverTimestamp()
      });

      await set(statusRef, {
        online: true,
        lastSeen: serverTimestamp()
      });

    } catch (error) {
      console.error("Presence error:", error);
    }
  });
}

export function listenUserStatus(userId, callback) {
  return onValue(
    ref(rtdb, `presence/${userId}`),
    (snapshot) => {
      callback(snapshot.val() || {
        online: false,
        lastSeen: null
      });
    }
  );
}

// =====================================================
// DELETE OWN MESSAGE
// =====================================================

export async function deleteChatMessage(otherUserId, messageId) {
  const user = await currentUser();

  const id = chatId(user.uid, otherUserId);

  await verifyChatMember(id, user.uid);

  const messageRef = ref(
    rtdb,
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
    await deleteObject(
      storageRef(storage, message.storagePath)
    ).catch((error) => {
      console.error("Media delete error:", error);
    });
  }

  return true;
}

// =====================================================
// GET CHAT MESSAGES
// =====================================================

export async function getChatMessages(otherUserId) {
  const user = await currentUser();

  const id = chatId(user.uid, otherUserId);

  await verifyChatMember(id, user.uid);

  const snapshot = await get(
    ref(rtdb, `chats/${id}/messages`)
  );

  if (!snapshot.exists()) return [];

  return Object.values(snapshot.val()).sort(
    (a, b) => a.createdAt - b.createdAt
  );
}

// =====================================================
// LISTEN CHAT MESSAGES
// =====================================================

export async function listenChatMessages(otherUserId, callback) {
  const user = await currentUser();

  const id = chatId(user.uid, otherUserId);

  await verifyChatMember(id, user.uid);

  return onValue(
    ref(rtdb, `chats/${id}/messages`),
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

// =====================================================
// DISPLAY MESSAGES
// =====================================================

export async function displayMessenger(
  otherUserId,
  containerId = "messengerMessages"
) {
  const container = document.getElementById(containerId);

  if (!container) {
    throw new Error("Messenger container পাওয়া যায়নি।");
  }

  const user = await currentUser();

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

      } else if (!message.seen) {
        markMessageSeen(otherUserId, message.id)
          .catch(console.error);
      }

      container.appendChild(item);
    });

    container.scrollTop = container.scrollHeight;
  });
}

// =====================================================
// GLOBAL ACCESS
// =====================================================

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
