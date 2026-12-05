
/* =====================================================
   AYNA BOOK — SECURITY & PRIVACY SYSTEM
   File: security.js
   Firebase SDK: 10.14.1
===================================================== */

import {
  ref,
  get,
  set,
  update,
  push,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import {
  onAuthStateChanged,
  signOut,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  auth,
  db
} from "./firebase.js";

/* =====================================================
   CONFIGURATION
===================================================== */

const USERS_PATH = "users";
const SECURITY_PATH = "securityLogs";
const BLOCK_PATH = "blockedUsers";

const MAX_LOGS_PER_SESSION = 20;

/* =====================================================
   COMMON HELPERS
===================================================== */

function getUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে AYNA BOOK-এ লগইন করুন।");
  }

  return user;
}

function validateUID(uid) {
  if (
    typeof uid !== "string" ||
    uid.length < 5 ||
    uid.length > 128
  ) {
    throw new Error("সঠিক User ID পাওয়া যায়নি।");
  }

  return uid;
}

/* =====================================================
   AUTHENTICATION STATE
===================================================== */

export function listenAuthState(callback) {
  if (typeof callback !== "function") {
    throw new Error("একটি callback function প্রয়োজন।");
  }

  return onAuthStateChanged(auth, user => {
    callback(user || null);
  });
}

/* =====================================================
   CHECK ACCOUNT STATUS
===================================================== */

export async function checkAccountStatus(uid = auth.currentUser?.uid) {
  if (!uid) {
    return {
      active: false,
      reason: "not_logged_in"
    };
  }

  uid = validateUID(uid);

  const snapshot = await get(
    ref(db, `${USERS_PATH}/${uid}`)
  );

  if (!snapshot.exists()) {
    return {
      active: false,
      reason: "profile_not_found"
    };
  }

  const user = snapshot.val();

  if (user.status === "suspended") {
    return {
      active: false,
      reason: "suspended",
      message: user.suspensionReason || "আপনার অ্যাকাউন্ট স্থগিত।"
    };
  }

  if (user.status === "disabled") {
    return {
      active: false,
      reason: "disabled"
    };
  }

  return {
    active: true,
    reason: "active"
  };
}

/* =====================================================
   REQUIRE ACTIVE ACCOUNT
===================================================== */

export async function requireActiveAccount() {
  const user = getUser();

  const status = await checkAccountStatus(user.uid);

  if (!status.active) {
    throw new Error(
      status.message ||
      "আপনার অ্যাকাউন্ট বর্তমানে সক্রিয় নয়।"
    );
  }

  return true;
}

/* =====================================================
   SECURITY LOG
===================================================== */

export async function createSecurityLog({
  action,
  description = ""
}) {
  const user = getUser();

  const allowedActions = [
    "login",
    "logout",
    "password_change",
    "profile_update",
    "security_check",
    "suspicious_activity",
    "account_recovery"
  ];

  if (!allowedActions.includes(action)) {
    throw new Error("অজানা নিরাপত্তা কার্যক্রম।");
  }

  description = String(description || "").slice(0, 300);

  const logsRef = ref(
    db,
    `${SECURITY_PATH}/${user.uid}`
  );

  const newLogRef = push(logsRef);

  await set(newLogRef, {
    action,
    description,
    createdAt: serverTimestamp()
  });

  return newLogRef.key;
}

/* =====================================================
   GET MY SECURITY LOGS
===================================================== */

export async function getMySecurityLogs(maxResults = 20) {
  const user = getUser();

  const safeLimit = Math.max(
    1,
    Math.min(Number(maxResults) || 20, 100)
  );

  const snapshot = await get(
    ref(db, `${SECURITY_PATH}/${user.uid}`)
  );

  if (!snapshot.exists()) {
    return [];
  }

  return Object.entries(snapshot.val())
    .map(([id, log]) => ({
      id,
      ...log
    }))
    .sort((a, b) => {
      const timeA = Number(a.createdAt || 0);
      const timeB = Number(b.createdAt || 0);

      return timeB - timeA;
    })
    .slice(0, safeLimit);
}

/* =====================================================
   CHANGE PASSWORD
===================================================== */

export async function changeMyPassword(
  currentPassword,
  newPassword
) {
  const user = getUser();

  if (!user.email) {
    throw new Error(
      "এই অ্যাকাউন্টে ইমেইল পাসওয়ার্ড লগইন পাওয়া যায়নি।"
    );
  }

  if (
    typeof currentPassword !== "string" ||
    !currentPassword
  ) {
    throw new Error("বর্তমান পাসওয়ার্ড লিখুন।");
  }

  if (
    typeof newPassword !== "string" ||
    newPassword.length < 8
  ) {
    throw new Error("নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
  }

  const credential = EmailAuthProvider.credential(
    user.email,
    currentPassword
  );

  await reauthenticateWithCredential(user, credential);

  await updatePassword(user, newPassword);

  await createSecurityLog({
    action: "password_change",
    description: "ব্যবহারকারী পাসওয়ার্ড পরিবর্তন করেছেন।"
  });

  return true;
}

/* =====================================================
   LOGOUT
===================================================== */

export async function secureLogout() {
  const user = auth.currentUser;

  if (user) {
    try {
      await createSecurityLog({
        action: "logout",
        description: "ব্যবহারকারী লগআউট করেছেন।"
      });
    } catch (error) {
      console.warn("Security log failed:", error);
    }
  }

  await signOut(auth);

  return true;
}

/* =====================================================
   CHECK BLOCK STATUS
===================================================== */

export async function isBlockedEitherWay(targetUID) {
  const user = getUser();

  targetUID = validateUID(targetUID);

  if (targetUID === user.uid) {
    return false;
  }

  const [myBlockSnapshot, theirBlockSnapshot] =
    await Promise.all([
      get(
        ref(db, `${BLOCK_PATH}/${user.uid}/${targetUID}`)
      ),
      get(
        ref(db, `${BLOCK_PATH}/${targetUID}/${user.uid}`)
      )
    ]);

  return myBlockSnapshot.exists() ||
    theirBlockSnapshot.exists();
}

/* =====================================================
   CHECK VERIFIED ACCOUNT
===================================================== */

export async function checkVerifiedAccount(uid = auth.currentUser?.uid) {
  if (!uid) return false;

  uid = validateUID(uid);

  const snapshot = await get(
    ref(db, `${USERS_PATH}/${uid}/verified`)
  );

  return snapshot.val() === true;
}

/* =====================================================
   SECURITY CHECK
===================================================== */

export async function runSecurityCheck() {
  const user = getUser();

  const account = await checkAccountStatus(user.uid);

  if (!account.active) {
    return {
      safe: false,
      accountStatus: account,
      message: "অ্যাকাউন্ট নিরাপত্তা যাচাই ব্যর্থ হয়েছে।"
    };
  }

  await createSecurityLog({
    action: "security_check",
    description: "অ্যাকাউন্ট নিরাপত্তা পরীক্ষা সম্পন্ন।"
  });

  return {
    safe: true,
    accountStatus: account,
    emailVerified: user.emailVerified,
    message: "অ্যাকাউন্ট সক্রিয় আছে।"
  };
}

/* =====================================================
   SECURITY LOG DISPLAY
===================================================== */

export async function displaySecurityLogs(container) {
  const element = typeof container === "string"
    ? document.querySelector(container)
    : container;

  if (!element) {
    throw new Error("Security log container পাওয়া যায়নি।");
  }

  element.textContent = "নিরাপত্তা লগ লোড হচ্ছে...";

  const logs = await getMySecurityLogs(30);

  element.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "আমার নিরাপত্তা কার্যক্রম";

  element.appendChild(heading);

  if (!logs.length) {
    element.append("কোনো নিরাপত্তা লগ পাওয়া যায়নি।");
    return [];
  }

  logs.forEach(log => {
    const item = document.createElement("div");
    item.className = "security-log-item";

    const action = document.createElement("strong");
    action.textContent = log.action || "Activity";

    const description = document.createElement("p");
    description.textContent = log.description || "";

    const date = document.createElement("small");

    if (typeof log.createdAt === "number") {
      date.textContent = new Date(
        log.createdAt
      ).toLocaleString();
    } else {
      date.textContent = "সময় পাওয়া যায়নি";
    }

    item.append(action, description, date);
    element.appendChild(item);
  });

  return logs;
}

/* =====================================================
   PASSWORD VALIDATION
===================================================== */

export function validatePasswordStrength(password) {
  if (typeof password !== "string") {
    return {
      valid: false,
      score: 0,
      message: "পাসওয়ার্ড লিখুন।"
    };
  }

  let score = 0;

  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const messages = [
    "খুব দুর্বল পাসওয়ার্ড",
    "দুর্বল পাসওয়ার্ড",
    "আরও শক্তিশালী করুন",
    "মাঝারি পাসওয়ার্ড",
    "ভালো পাসওয়ার্ড",
    "শক্তিশালী পাসওয়ার্ড",
    "অত্যন্ত শক্তিশালী পাসওয়ার্ড"
  ];

  return {
    valid: password.length >= 8,
    score,
    message: messages[score]
  };
}

/* =====================================================
   PASSWORD STRENGTH DISPLAY
===================================================== */

export function displayPasswordStrength(password, container) {
  const element = typeof container === "string"
    ? document.querySelector(container)
    : container;

  if (!element) return null;

  const result = validatePasswordStrength(password);

  element.textContent = result.message;
  element.dataset.score = String(result.score);

  return result;
}

/* =====================================================
   END OF SECURITY SYSTEM
===================================================== */
