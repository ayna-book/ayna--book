
/* =========================================================
   AYNA BOOK — MESSENGER ENGINE
   File: messenger-engine.js
   Version: 1.0.0
   Firebase SDK: 13.5.0

   Features:
   1. Create private/group conversations
   2. Send text messages
   3. Receive messages in real time
   4. Edit own messages
   5. Delete own messages
   6. Mark conversations as read
   7. Load recent messages
   8. Observe new messages

   Database:
   conversations/{conversationId}/
========================================================= */

import {
  ref,
  get,
  set,
  push,
  update,
  remove,
  query,
  orderByChild,
  limitToLast,
  onChildAdded,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  auth,
  database
} from "./firebase.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const CONFIG = Object.freeze({
  MAX_MESSAGE_LENGTH: 10000,
  MAX_PARTICIPANTS: 100,
  DEFAULT_MESSAGE_LIMIT: 50,
  MAX_MESSAGE_LIMIT: 200
});

/* =========================================================
   2. VALIDATION
========================================================= */

function validateUID(uid) {
  return (
    typeof uid === "string" &&
    uid.length >= 1 &&
    uid.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(uid)
  );
}

function validateConversationId(id) {
  return (
    typeof id === "string" &&
    id.length >= 1 &&
    id.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(id)
  );
}

function validateMessage(text) {
  if (typeof text !== "string") {
    throw new Error("Message must be text.");
  }

  const cleaned = text.trim();

  if (!cleaned) {
    throw new Error("Message cannot be empty.");
  }

  if (cleaned.length > CONFIG.MAX_MESSAGE_LENGTH) {
    throw new Error("Message is too long.");
  }

  return cleaned;
}

/* =========================================================
   3. ENGINE FACTORY
========================================================= */

export function createAynaMessengerEngine({
  authInstance = auth,
  databaseInstance = database
} = {}) {

  if (!authInstance || !databaseInstance) {
    throw new Error(
      "[AYNA Messenger] Firebase services are missing."
    );
  }

  /* -------------------------------------------------------
     CURRENT USER
  ------------------------------------------------------- */

  function requireUser() {
    const user = authInstance.currentUser;

    if (!user) {
      throw new Error("Please log in first.");
    }

    return user;
  }

  /* -------------------------------------------------------
     CHECK CONVERSATION MEMBERSHIP
  ------------------------------------------------------- */

  async function requireMembership(conversationId, uid) {
    if (!validateConversationId(conversationId)) {
      throw new Error("Invalid conversation ID.");
    }

    const conversationRef = ref(
      databaseInstance,
      `conversations/${conversationId}`
    );

    const snapshot = await get(conversationRef);

    if (!snapshot.exists()) {
      throw new Error("Conversation not found.");
    }

    const conversation = snapshot.val();

    if (conversation.members?.[uid] !== true) {
      throw new Error(
        "You are not a member of this conversation."
      );
    }

    return conversation;
  }

  /* =======================================================
     4. CREATE CONVERSATION
  ======================================================= */

  async function createConversation({
    participantUIDs = [],
    type = "private",
    title = ""
  } = {}) {

    const user = requireUser();

    if (!Array.isArray(participantUIDs)) {
      throw new Error("Invalid participant list.");
    }

    const members = [...new Set([
      user.uid,
      ...participantUIDs
    ])];

    if (
      members.length < 2 ||
      members.length > CONFIG.MAX_PARTICIPANTS
    ) {
      throw new Error("Invalid number of participants.");
    }

    if (!members.every(validateUID)) {
      throw new Error("Invalid participant UID.");
    }

    if (
      type !== "private" &&
      type !== "group"
    ) {
      throw new Error("Invalid conversation type.");
    }

    if (type === "private" && members.length !== 2) {
      throw new Error(
        "Private conversation requires exactly two members."
      );
    }

    const cleanTitle = String(title).trim().slice(0, 100);

    if (type === "group" && !cleanTitle) {
      throw new Error("Group title is required.");
    }

    const conversationRef = push(
      ref(databaseInstance, "conversations")
    );

    const conversationId = conversationRef.key;

    if (!conversationId) {
      throw new Error("Could not create conversation ID.");
    }

    const memberMap = {};

    members.forEach(uid => {
      memberMap[uid] = true;
    });

    const conversationData = {
      type,
      title: cleanTitle,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      members: memberMap,
      lastMessage: null,
      lastMessageAt: null
    };

    await set(conversationRef, conversationData);

    return {
      success: true,
      conversationId,
      type,
      members
    };
  }

  /* =======================================================
     5. SEND MESSAGE
  ======================================================= */

  async function sendMessage(
    conversationId,
    messageText
  ) {

    const user = requireUser();

    const text = validateMessage(messageText);

    await requireMembership(
      conversationId,
      user.uid
    );

    const messagesRef = ref(
      databaseInstance,
      `conversations/${conversationId}/messages`
    );

    const messageRef = push(messagesRef);

    const messageData = {
      messageId: messageRef.key,
      senderUid: user.uid,
      text,
      type: "text",
      createdAt: serverTimestamp(),
      editedAt: null,
      deleted: false
    };

    await set(messageRef, messageData);

    await update(
      ref(
        databaseInstance,
        `conversations/${conversationId}`
      ),
      {
        lastMessage: text.slice(0, 200),
        lastMessageAt: serverTimestamp(),
        lastMessageSender: user.uid
      }
    );

    return {
      success: true,
      messageId: messageRef.key,
      conversationId
    };
  }

  /* =======================================================
     6. LOAD RECENT MESSAGES
  ======================================================= */

  async function getMessages(
    conversationId,
    messageLimit = CONFIG.DEFAULT_MESSAGE_LIMIT
  ) {

    const user = requireUser();

    await requireMembership(
      conversationId,
      user.uid
    );

    const safeLimit = Math.max(
      1,
      Math.min(
        Number(messageLimit) || CONFIG.DEFAULT_MESSAGE_LIMIT,
        CONFIG.MAX_MESSAGE_LIMIT
      )
    );

    const messagesQuery = query(
      ref(
        databaseInstance,
        `conversations/${conversationId}/messages`
      ),
      orderByChild("createdAt"),
      limitToLast(safeLimit)
    );

    const snapshot = await get(messagesQuery);

    if (!snapshot.exists()) {
      return [];
    }

    const messages = [];

    snapshot.forEach(child => {
      messages.push({
        id: child.key,
        ...child.val()
      });
    });

    return messages;
  }

  /* =======================================================
     7. REAL-TIME MESSAGE LISTENER
  ======================================================= */

  async function observeMessages(
    conversationId,
    callback
  ) {

    const user = requireUser();

    if (typeof callback !== "function") {
      throw new Error("Callback function is required.");
    }

    await requireMembership(
      conversationId,
      user.uid
    );

    const messagesQuery = query(
      ref(
        databaseInstance,
        `conversations/${conversationId}/messages`
      ),
      orderByChild("createdAt"),
      limitToLast(CONFIG.DEFAULT_MESSAGE_LIMIT)
    );

    return onChildAdded(
      messagesQuery,
      snapshot => {
        callback({
          id: snapshot.key,
          ...snapshot.val()
        });
      },
      error => {
        console.error(
          "[AYNA Messenger] Listener error:",
          error
        );
      }
    );
  }

  /* =======================================================
     8. EDIT OWN MESSAGE
  ======================================================= */

  async function editMessage(
    conversationId,
    messageId,
    newText
  ) {

    const user = requireUser();

    const text = validateMessage(newText);

    await requireMembership(
      conversationId,
      user.uid
    );

    if (!validateConversationId(messageId)) {
      throw new Error("Invalid message ID.");
    }

    const messageRef = ref(
      databaseInstance,
      `conversations/${conversationId}/messages/${messageId}`
    );

    const snapshot = await get(messageRef);

    if (!snapshot.exists()) {
      throw new Error("Message not found.");
    }

    const message = snapshot.val();

    if (message.senderUid !== user.uid) {
      throw new Error("You cannot edit another user's message.");
    }

    if (message.deleted === true) {
      throw new Error("Deleted messages cannot be edited.");
    }

    await update(messageRef, {
      text,
      editedAt: serverTimestamp()
    });

    return {
      success: true,
      messageId
    };
  }

  /* =======================================================
     9. DELETE OWN MESSAGE
  ======================================================= */

  async function deleteMessage(
    conversationId,
    messageId
  ) {

    const user = requireUser();

    await requireMembership(
      conversationId,
      user.uid
    );

    if (!validateConversationId(messageId)) {
      throw new Error("Invalid message ID.");
    }

    const messageRef = ref(
      databaseInstance,
      `conversations/${conversationId}/messages/${messageId}`
    );

    const snapshot = await get(messageRef);

    if (!snapshot.exists()) {
      throw new Error("Message not found.");
    }

    const message = snapshot.val();

    if (message.senderUid !== user.uid) {
      throw new Error("You cannot delete another user's message.");
    }

    await update(messageRef, {
      text: "",
      deleted: true,
      deletedAt: serverTimestamp()
    });

    return {
      success: true,
      messageId
    };
  }

  /* =======================================================
     10. MARK CONVERSATION AS READ
  ======================================================= */

  async function markAsRead(conversationId) {

    const user = requireUser();

    await requireMembership(
      conversationId,
      user.uid
    );

    await set(
      ref(
        databaseInstance,
        `conversations/${conversationId}/reads/${user.uid}`
      ),
      {
        lastReadAt: serverTimestamp()
      }
    );

    return {
      success: true,
      conversationId
    };
  }

  /* =======================================================
     11. GET CONVERSATION
  ======================================================= */

  async function getConversation(conversationId) {

    const user = requireUser();

    const conversation = await requireMembership(
      conversationId,
      user.uid
    );

    return {
      id: conversationId,
      ...conversation
    };
  }

  /* =======================================================
     12. LIST MY CONVERSATIONS
  ======================================================= */

  async function listMyConversations() {

    const user = requireUser();

    const snapshot = await get(
      ref(databaseInstance, "conversations")
    );

    if (!snapshot.exists()) {
      return [];
    }

    const result = [];

    snapshot.forEach(child => {
      const conversation = child.val();

      if (conversation.members?.[user.uid] === true) {
        result.push({
          id: child.key,
          ...conversation
        });
      }
    });

    result.sort((a, b) => {
      const timeA = a.lastMessageAt || a.createdAt || 0;
      const timeB = b.lastMessageAt || b.createdAt || 0;
      return timeB - timeA;
    });

    return result;
  }

  /* =======================================================
     13. ENGINE STATUS
  ======================================================= */

  function getStatus() {
    return {
      engine: "AYNA Messenger Engine",
      version: "1.0.0",
      authenticated: Boolean(authInstance.currentUser),
      currentUID: authInstance.currentUser?.uid || null,
      connected: true
    };
  }

  /* =======================================================
     14. PUBLIC API
  ======================================================= */

  return Object.freeze({

    createConversation,
    sendMessage,
    getMessages,
    observeMessages,
    editMessage,
    deleteMessage,
    markAsRead,
    getConversation,
    listMyConversations,
    getStatus

  });
}

/* =========================================================
   15. DEFAULT ENGINE INSTANCE
========================================================= */

export const aynaMessenger =
  createAynaMessengerEngine();

/* =========================================================
   END — AYNA MESSENGER ENGINE
========================================================= */
