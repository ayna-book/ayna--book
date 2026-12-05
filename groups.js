
/* =========================================================
   AYNA BOOK — groups.js
   File: 19
   Feature: Group Chat Management
   Firebase SDK: 10.14.1
========================================================= */

import {
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import { auth, db } from "./firebase.js";

/* =========================
   AUTH CHECK
========================= */

function currentUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return user;
}

/* =========================
   CREATE GROUP
========================= */

export async function createGroup(groupName, memberUIDs = []) {
  const user = currentUser();

  const name = String(groupName || "").trim();

  if (name.length < 2 || name.length > 60) {
    throw new Error("গ্রুপের নাম ২ থেকে ৬০ অক্ষরের মধ্যে দিন।");
  }

  const members = [...new Set([
    user.uid,
    ...memberUIDs.filter(id => typeof id === "string" && id.trim())
  ])];

  const groupRef = push(ref(db, "groups"));
  const groupId = groupRef.key;

  const memberData = {};

  members.forEach(uid => {
    memberData[uid] = {
      role: uid === user.uid ? "admin" : "member",
      joinedAt: Date.now()
    };
  });

  await set(groupRef, {
    id: groupId,
    name,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    members: memberData
  });

  return groupId;
}

/* =========================
   GET GROUP DETAILS
========================= */

export async function getGroup(groupId) {
  currentUser();

  const snapshot = await get(ref(db, `groups/${groupId}`));

  if (!snapshot.exists()) {
    throw new Error("গ্রুপ পাওয়া যায়নি।");
  }

  return snapshot.val();
}

/* =========================
   CHECK MEMBERSHIP
========================= */

export async function isGroupMember(groupId, uid = auth.currentUser?.uid) {
  if (!uid) return false;

  const snapshot = await get(
    ref(db, `groups/${groupId}/members/${uid}`)
  );

  return snapshot.exists();
}

/* =========================
   CHECK ADMIN
========================= */

export async function isGroupAdmin(groupId, uid = auth.currentUser?.uid) {
  if (!uid) return false;

  const snapshot = await get(
    ref(db, `groups/${groupId}/members/${uid}/role`)
  );

  return snapshot.val() === "admin";
}

/* =========================
   ADD GROUP MEMBER
========================= */

export async function addGroupMember(groupId, memberUID) {
  const user = currentUser();

  if (!memberUID || typeof memberUID !== "string") {
    throw new Error("সঠিক সদস্য UID দিন।");
  }

  if (!(await isGroupAdmin(groupId, user.uid))) {
    throw new Error("শুধু গ্রুপ অ্যাডমিন সদস্য যোগ করতে পারবেন।");
  }

  await set(
    ref(db, `groups/${groupId}/members/${memberUID}`),
    {
      role: "member",
      joinedAt: Date.now()
    }
  );

  return true;
}

/* =========================
   REMOVE GROUP MEMBER
========================= */

export async function removeGroupMember(groupId, memberUID) {
  const user = currentUser();

  if (!(await isGroupAdmin(groupId, user.uid))) {
    throw new Error("শুধু অ্যাডমিন সদস্য বাদ দিতে পারবেন।");
  }

  if (memberUID === user.uid) {
    throw new Error("নিজেকে বাদ দিতে পারবেন না।");
  }

  await remove(
    ref(db, `groups/${groupId}/members/${memberUID}`)
  );

  return true;
}

/* =========================
   LEAVE GROUP
========================= */

export async function leaveGroup(groupId) {
  const user = currentUser();

  if (await isGroupAdmin(groupId, user.uid)) {
    throw new Error("অন্য কাউকে অ্যাডমিন করে তারপর গ্রুপ ছাড়ুন।");
  }

  await remove(
    ref(db, `groups/${groupId}/members/${user.uid}`)
  );

  return true;
}

/* =========================
   CHANGE GROUP NAME
========================= */

export async function renameGroup(groupId, newName) {
  const user = currentUser();

  const name = String(newName || "").trim();

  if (name.length < 2 || name.length > 60) {
    throw new Error("গ্রুপের নাম ২ থেকে ৬০ অক্ষরের মধ্যে দিন।");
  }

  if (!(await isGroupAdmin(groupId, user.uid))) {
    throw new Error("শুধু অ্যাডমিন গ্রুপের নাম পরিবর্তন করতে পারবেন।");
  }

  await update(ref(db, `groups/${groupId}`), {
    name,
    updatedAt: serverTimestamp()
  });

  return true;
}

/* =========================
   CHANGE ADMIN
========================= */

export async function makeGroupAdmin(groupId, memberUID) {
  const user = currentUser();

  if (!(await isGroupAdmin(groupId, user.uid))) {
    throw new Error("শুধু বর্তমান অ্যাডমিন নতুন অ্যাডমিন করতে পারবেন।");
  }

  if (!(await isGroupMember(groupId, memberUID))) {
    throw new Error("এই ব্যক্তি গ্রুপের সদস্য নন।");
  }

  await update(
    ref(db, `groups/${groupId}/members/${memberUID}`),
    { role: "admin" }
  );

  return true;
}

/* =========================
   SEND GROUP MESSAGE
========================= */

export async function sendGroupMessage(groupId, message) {
  const user = currentUser();

  const text = String(message || "").trim();

  if (!text) {
    throw new Error("মেসেজ লিখুন।");
  }

  if (text.length > 5000) {
    throw new Error("মেসেজ সর্বোচ্চ ৫০০০ অক্ষরের হতে পারবে।");
  }

  if (!(await isGroupMember(groupId, user.uid))) {
    throw new Error("আপনি এই গ্রুপের সদস্য নন।");
  }

  const messageRef = push(
    ref(db, `groupMessages/${groupId}`)
  );

  await set(messageRef, {
    id: messageRef.key,
    senderId: user.uid,
    senderName: user.displayName || "AYNA BOOK User",
    text,
    createdAt: serverTimestamp(),
    type: "text"
  });

  await update(ref(db, `groups/${groupId}`), {
    updatedAt: serverTimestamp(),
    lastMessage: text.slice(0, 100)
  });

  return messageRef.key;
}

/* =========================
   LISTEN GROUP MESSAGES
========================= */

export function listenGroupMessages(
  groupId,
  callback,
  maxMessages = 100
) {
  const user = currentUser();

  let active = true;

  const messagesQuery = query(
    ref(db, `groupMessages/${groupId}`),
    orderByChild("createdAt"),
    limitToLast(maxMessages)
  );

  const unsubscribe = onValue(messagesQuery, async snapshot => {
    if (!active) return;

    const membership = await get(
      ref(db, `groups/${groupId}/members/${user.uid}`)
    );

    if (!active) return;

    if (!membership.exists()) {
      callback([]);
      return;
    }

    const messages = [];

    snapshot.forEach(child => {
      messages.push(child.val());
    });

    callback(messages);
  });

  return () => {
    active = false;
    unsubscribe();
  };
}

/* =========================
   DELETE GROUP MESSAGE
========================= */

export async function deleteGroupMessage(groupId, messageId) {
  const user = currentUser();

  const messageRef = ref(
    db,
    `groupMessages/${groupId}/${messageId}`
  );

  const snapshot = await get(messageRef);

  if (!snapshot.exists()) {
    throw new Error("মেসেজ পাওয়া যায়নি।");
  }

  const message = snapshot.val();

  const admin = await isGroupAdmin(groupId, user.uid);

  if (message.senderId !== user.uid && !admin) {
    throw new Error("এই মেসেজ মুছে ফেলার অনুমতি নেই।");
  }

  await remove(messageRef);

  return true;
}

/* =========================
   GET GROUP MEMBERS
========================= */

export async function getGroupMembers(groupId) {
  const user = currentUser();

  if (!(await isGroupMember(groupId, user.uid))) {
    throw new Error("আপনি এই গ্রুপের সদস্য নন।");
  }

  const snapshot = await get(
    ref(db, `groups/${groupId}/members`)
  );

  if (!snapshot.exists()) return [];

  return Object.entries(snapshot.val()).map(([uid, data]) => ({
    uid,
    ...data
  }));
}

/* =========================
   LIST MY GROUPS
========================= */

export async function getMyGroups() {
  const user = currentUser();

  const snapshot = await get(ref(db, "groups"));

  if (!snapshot.exists()) return [];

  const groups = [];

  snapshot.forEach(child => {
    const group = child.val();

    if (group.members?.[user.uid]) {
      groups.push(group);
    }
  });

  return groups.sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
  );
}

/* =========================
   LISTEN MY GROUPS
========================= */

export function listenMyGroups(callback) {
  const user = currentUser();

  const groupsRef = ref(db, "groups");

  return onValue(groupsRef, snapshot => {
    const groups = [];

    snapshot.forEach(child => {
      const group = child.val();

      if (group.members?.[user.uid]) {
        groups.push(group);
      }
    });

    callback(groups);
  });
}

/* =========================
   DISPLAY GROUP MESSAGES
========================= */

export function displayGroupMessages(
  container,
  messages,
  currentUID = auth.currentUser?.uid
) {
  if (!container) return;

  container.replaceChildren();

  messages.forEach(message => {
    const item = document.createElement("div");

    item.className =
      message.senderId === currentUID
        ? "ayna-group-message own"
        : "ayna-group-message";

    const sender = document.createElement("strong");
    sender.textContent = message.senderName || "User";

    const content = document.createElement("p");
    content.textContent = message.text || "";

    const time = document.createElement("small");

    const timestamp =
      typeof message.createdAt === "number"
        ? message.createdAt
        : Date.now();

    time.textContent = new Date(timestamp).toLocaleString();

    item.append(sender, content, time);
    container.appendChild(item);
  });

  container.scrollTop = container.scrollHeight;
}

/* =========================
   DISPLAY GROUP LIST
========================= */

export function displayGroupList(container, groups) {
  if (!container) return;

  container.replaceChildren();

  groups.forEach(group => {
    const item = document.createElement("button");

    item.type = "button";
    item.className = "ayna-group-item";
    item.dataset.groupId = group.id;

    const name = document.createElement("strong");
    name.textContent = group.name || "Unnamed Group";

    const lastMessage = document.createElement("small");
    lastMessage.textContent = group.lastMessage || "নতুন গ্রুপ";

    item.append(name, lastMessage);
    container.appendChild(item);
  });
}
