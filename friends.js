
import {
  getDatabase,
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import { auth } from "./firebase.js";

const database = getDatabase();

function currentUser() {
  if (!auth.currentUser) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return auth.currentUser;
}

// SEND FRIEND REQUEST

export async function sendFriendRequest(receiverId) {
  const user = currentUser();

  if (!receiverId || receiverId === user.uid) {
    throw new Error("সঠিক ব্যবহারকারী নির্বাচন করুন।");
  }

  const requestRef = ref(
    database,
    `friendRequests/${receiverId}/${user.uid}`
  );

  const existing = await get(requestRef);

  if (existing.exists()) {
    throw new Error("Friend Request ইতিমধ্যে পাঠানো হয়েছে।");
  }

  await set(requestRef, {
    senderId: user.uid,
    receiverId,
    status: "pending",
    createdAt: Date.now()
  });

  return true;
}

// ACCEPT FRIEND REQUEST

export async function acceptFriendRequest(senderId) {
  const user = currentUser();

  const requestRef = ref(
    database,
    `friendRequests/${user.uid}/${senderId}`
  );

  const snapshot = await get(requestRef);

  if (!snapshot.exists()) {
    throw new Error("Friend Request পাওয়া যায়নি।");
  }

  const request = snapshot.val();

  if (
    request.senderId !== senderId ||
    request.receiverId !== user.uid ||
    request.status !== "pending"
  ) {
    throw new Error("Friend Request গ্রহণ করা সম্ভব নয়।");
  }

  const updates = {};

  updates[`friends/${user.uid}/${senderId}`] = {
    uid: senderId,
    since: Date.now()
  };

  updates[`friends/${senderId}/${user.uid}`] = {
    uid: user.uid,
    since: Date.now()
  };

  updates[`friendRequests/${user.uid}/${senderId}`] = null;

  await update(ref(database), updates);

  return true;
}

// REJECT FRIEND REQUEST

export async function rejectFriendRequest(senderId) {
  const user = currentUser();

  await remove(
    ref(
      database,
      `friendRequests/${user.uid}/${senderId}`
    )
  );
}

// CANCEL SENT REQUEST

export async function cancelFriendRequest(receiverId) {
  const user = currentUser();

  await remove(
    ref(
      database,
      `friendRequests/${receiverId}/${user.uid}`
    )
  );
}

// GET FRIEND REQUESTS

export async function getFriendRequests() {
  const user = currentUser();

  const snapshot = await get(
    ref(database, `friendRequests/${user.uid}`)
  );

  return snapshot.exists()
    ? Object.values(snapshot.val())
    : [];
}

// GET FRIEND LIST

export async function getFriends() {
  const user = currentUser();

  const snapshot = await get(
    ref(database, `friends/${user.uid}`)
  );

  return snapshot.exists()
    ? Object.values(snapshot.val())
    : [];
}

// REMOVE FRIEND

export async function removeFriend(friendId) {
  const user = currentUser();

  const updates = {};

  updates[`friends/${user.uid}/${friendId}`] = null;
  updates[`friends/${friendId}/${user.uid}`] = null;

  await update(ref(database), updates);

  return true;
}

// FOLLOW USER

export async function followUser(targetId) {
  const user = currentUser();

  if (!targetId || targetId === user.uid) {
    throw new Error("নিজেকে Follow করা যাবে না।");
  }

  await set(
    ref(database, `following/${user.uid}/${targetId}`),
    {
      uid: targetId,
      createdAt: Date.now()
    }
  );

  await set(
    ref(database, `followers/${targetId}/${user.uid}`),
    {
      uid: user.uid,
      createdAt: Date.now()
    }
  );

  return true;
}

// UNFOLLOW USER

export async function unfollowUser(targetId) {
  const user = currentUser();

  const updates = {};

  updates[`following/${user.uid}/${targetId}`] = null;
  updates[`followers/${targetId}/${user.uid}`] = null;

  await update(ref(database), updates);
}

// GET FOLLOWERS

export async function getFollowers() {
  const user = currentUser();

  const snapshot = await get(
    ref(database, `followers/${user.uid}`)
  );

  return snapshot.exists()
    ? Object.values(snapshot.val())
    : [];
}

// GET FOLLOWING

export async function getFollowing() {
  const user = currentUser();

  const snapshot = await get(
    ref(database, `following/${user.uid}`)
  );

  return snapshot.exists()
    ? Object.values(snapshot.val())
    : [];
}

// LISTEN TO FRIENDS

export function listenFriends(callback) {
  const user = currentUser();

  return onValue(
    ref(database, `friends/${user.uid}`),
    (snapshot) => {
      callback(
        snapshot.exists()
          ? Object.values(snapshot.val())
          : []
      );
    }
  );
}

// GLOBAL ACCESS

window.AYNA_FRIENDS = {
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  getFriendRequests,
  getFriends,
  removeFriend,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
  listenFriends
};

console.log("AYNA BOOK Friends System Ready");
