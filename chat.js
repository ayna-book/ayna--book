// chat.js
// AYNA BOOK — Messenger Core

import { db, storage } from "./firebase.js";

import {
  ref, get, set, push, update, remove,
  onValue, onChildAdded, onDisconnect,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

export function makeChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

export async function createChat(uid1, uid2) {
  if (!uid1 || !uid2 || uid1 === uid2) {
    throw new Error("সঠিক ব্যবহারকারীর UID দিন।");
  }

  const chatId = makeChatId(uid1, uid2);
  const chatRef = ref(db, `chats/${chatId}`);
  const snapshot = await get(chatRef);

  if (!snapshot.exists()) {
    const data = {
      members: {
        [uid1]: true,
        [uid2]: true
      },
      createdAt: serverTimestamp(),
      lastMessage: "",
      lastMessageAt: serverTimestamp()
    };

    await set(chatRef, data);

    await Promise.all([
      set(ref(db, `userChats/${uid1}/${chatId}`), true),
      set(ref(db, `userChats/${uid2}/${chatId}`), true)
    ]);
  }

  return chatId;
}

export function listenMessages(chatId, callback) {
  const messagesRef = ref(db, `chats/${chatId}/messages`);

  return onValue(messagesRef, snapshot => {
    const messages = [];

    snapshot.forEach(child => {
      messages.push({
        id: child.key,
        ...child.val()
      });
    });

    messages.sort((a, b) =>
      (a.createdAt || 0) - (b.createdAt || 0)
    );

    callback(messages);
  });
}

export async function sendMessage(chatId, senderId, text, extra = {}) {
  const cleanText = String(text || "").trim();

  if (!cleanText && !extra.fileUrl) {
    throw new Error("খালি মেসেজ পাঠানো যাবে না।");
  }

  const messagesRef = ref(db, `chats/${chatId}/messages`);
  const newMessageRef = push(messagesRef);

  const message = {
    senderId,
    text: cleanText,
    type: extra.type || "text",
    fileUrl: extra.fileUrl || "",
    fileName: extra.fileName || "",
    createdAt: Date.now(),
    edited: false,
    deleted: false,
    seenBy: {
      [senderId]: true
    }
  };

  await set(newMessageRef, message);

  await update(ref(db, `chats/${chatId}`), {
    lastMessage: cleanText || message.type,
    lastMessageAt: Date.now(),
    lastSender: senderId
  });

  return newMessageRef.key;
}

export async function editMessage(chatId, messageId, userId, newText) {
  const messageRef = ref(
    db,
    `chats/${chatId}/messages/${messageId}`
  );

  const snapshot = await get(messageRef);

  if (!snapshot.exists()) throw new Error("মেসেজ পাওয়া যায়নি।");

  const message = snapshot.val();

  if (message.senderId !== userId) {
    throw new Error("শুধু নিজের মেসেজ সম্পাদনা করা যাবে।");
  }

  if (message.deleted) throw new Error("মুছে ফেলা মেসেজ সম্পাদনা করা যাবে না।");

  await update(messageRef, {
    text: String(newText).trim(),
    edited: true,
    editedAt: Date.now()
  });
}

export async function deleteMessage(chatId, messageId, userId) {
  const messageRef = ref(
    db,
    `chats/${chatId}/messages/${messageId}`
  );

  const snapshot = await get(messageRef);

  if (!snapshot.exists()) return;

  const message = snapshot.val();

  if (message.senderId !== userId) {
    throw new Error("শুধু নিজের মেসেজ মুছতে পারবেন।");
  }

  await update(messageRef, {
    text: "",
    fileUrl: "",
    deleted: true,
    deletedAt: Date.now()
  });
}

export async function uploadChatFile(chatId, userId, file) {
  if (!file) throw new Error("কোনো ফাইল নির্বাচন করা হয়নি।");

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `messages/${chatId}/${userId}/${Date.now()}_${safeName}`;

  const fileRef = storageRef(storage, path);

  await uploadBytes(fileRef, file, {
    contentType: file.type || "application/octet-stream"
  });

  return {
    fileUrl: await getDownloadURL(fileRef),
    fileName: file.name
  };
}

export async function markMessageSeen(chatId, messageId, userId) {
  await update(
    ref(db, `chats/${chatId}/messages/${messageId}/seenBy`),
    { [userId]: true }
  );
}

export function setOnlineStatus(userId) {
  const statusRef = ref(db, `status/${userId}`);

  const connectedRef = ref(db, ".info/connected");

  return onValue(connectedRef, snapshot => {
    if (snapshot.val() !== true) return;

    onDisconnect(statusRef).set({
      state: "offline",
      lastChanged: Date.now()
    });

    set(statusRef, {
      state: "online",
      lastChanged: Date.now()
    });
  });
}

export function listenUserChats(userId, callback) {
  return onValue(ref(db, `userChats/${userId}`), snapshot => {
    callback(snapshot.val() || {});
  });
}

export function listenUserStatus(userId, callback) {
  return onValue(ref(db, `status/${userId}`), snapshot => {
    callback(snapshot.val() || { state: "offline" });
  });
}

export async function setTyping(chatId, userId, typing) {
  await set(
    ref(db, `chats/${chatId}/typing/${userId}`),
    typing ? true : null
  );
}

export function listenTyping(chatId, callback) {
  return onValue(ref(db, `chats/${chatId}/typing`), snapshot => {
    callback(snapshot.val() || {});
  });
}

// ------------------------------
// WebRTC Audio / Video Call
// ------------------------------

const rtcConfig = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ]
};

export async function startCall({
  chatId,
  callerId,
  calleeId,
  video = false,
  onRemoteStream = () => {},
  onState = () => {}
}) {
  const callRef = push(ref(db, "calls"));
  const callId = callRef.key;

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: video
  });

  const pc = new RTCPeerConnection(rtcConfig);

  stream.getTracks().forEach(track => pc.addTrack(track, stream));

  pc.ontrack = event => onRemoteStream(event.streams[0]);

  pc.onconnectionstatechange = () =>
    onState(pc.connectionState);

  pc.onicecandidate = event => {
    if (event.candidate) {
      push(ref(db, `calls/${callId}/callerCandidates`))
        .set(event.candidate.toJSON());
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  await set(callRef, {
    chatId,
    callerId,
    calleeId,
    video,
    status: "ringing",
    offer: {
      type: offer.type,
      sdp: offer.sdp
    },
    createdAt: Date.now()
  });

  await set(ref(db, `incomingCalls/${calleeId}/${callId}`), true);

  const answerListener = onValue(
    ref(db, `calls/${callId}/answer`),
    async snapshot => {
      const answer = snapshot.val();

      if (answer && !pc.currentRemoteDescription) {
        await pc.setRemoteDescription(answer);
        onState("connected");
      }
    }
  );

  const candidateListener = onChildAdded(
    ref(db, `calls/${callId}/calleeCandidates`),
    snapshot => {
      if (snapshot.exists()) {
        pc.addIceCandidate(snapshot.val()).catch(console.error);
      }
    }
  );

  return {
    callId,
    stream,
    pc,
    close: async () => {
      answerListener();
      candidateListener();
      stream.getTracks().forEach(track => track.stop());
      pc.close();
      await remove(ref(db, `calls/${callId}`));
      await remove(ref(db, `incomingCalls/${calleeId}/${callId}`));
    }
  };
}

export async function answerCall({
  callId,
  userId,
  onRemoteStream = () => {},
  onState = () => {}
}) {
  const callRef = ref(db, `calls/${callId}`);
  const snapshot = await get(callRef);

  if (!snapshot.exists()) throw new Error("কলটি আর পাওয়া যাচ্ছে না।");

  const call = snapshot.val();

  if (call.calleeId !== userId) {
    throw new Error("এই কলটি আপনার জন্য নয়।");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: !!call.video
  });

  const pc = new RTCPeerConnection(rtcConfig);

  stream.getTracks().forEach(track => pc.addTrack(track, stream));

  pc.ontrack = event => onRemoteStream(event.streams[0]);

  pc.onconnectionstatechange = () =>
    onState(pc.connectionState);

  pc.onicecandidate = event => {
    if (event.candidate) {
      push(ref(db, `calls/${callId}/calleeCandidates`))
        .set(event.candidate.toJSON());
    }
  };

  await pc.setRemoteDescription(call.offer);

  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  await update(callRef, {
    answer: {
      type: answer.type,
      sdp: answer.sdp
    },
    status: "answered"
  });

  await remove(ref(db, `incomingCalls/${userId}/${callId}`));

  const candidateListener = onChildAdded(
    ref(db, `calls/${callId}/callerCandidates`),
    snapshot => {
      if (snapshot.exists()) {
        pc.addIceCandidate(snapshot.val()).catch(console.error);
      }
    }
  );

  return {
    callId,
    stream,
    pc,
    close: async () => {
      candidateListener();
      stream.getTracks().forEach(track => track.stop());
      pc.close();
      await remove(callRef);
    }
  };
}

export async function rejectCall(callId, userId) {
  await remove(ref(db, `incomingCalls/${userId}/${callId}`));
  await update(ref(db, `calls/${callId}`), {
    status: "rejected"
  });
}