
/* =====================================================
   AYNA BOOK — ADMIN CONTROL SYSTEM
   File: admin.js
   Firebase SDK: 10.14.1
===================================================== */

import {
  ref,
  get,
  set,
  update,
  remove,
  query,
  orderByChild,
  equalTo,
  limitToFirst,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import { auth, db } from "./firebase.js";

/* =====================================================
   CONFIGURATION
===================================================== */

const ADMIN_PATH = "admins";
const USERS_PATH = "users";
const REPORTS_PATH = "reports";
const VERIFICATION_PATH = "verificationApplications";
const POSTS_PATH = "posts";

/* =====================================================
   COMMON HELPERS
===================================================== */

function currentUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("অ্যাডমিন হিসেবে লগইন করুন।");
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

function validateText(value, maxLength = 500) {
  const text = String(value || "").trim();

  if (text.length > maxLength) {
    throw new Error(`লেখা সর্বোচ্চ ${maxLength} অক্ষরের হতে পারবে।`);
  }

  return text;
}

/* =====================================================
   CHECK ADMIN ACCESS
===================================================== */

export async function isAdmin() {
  const user = currentUser();

  const snapshot = await get(
    ref(db, `${ADMIN_PATH}/${user.uid}`)
  );

  if (!snapshot.exists()) {
    return false;
  }

  const adminData = snapshot.val();

  return adminData.active === true;
}

export async function requireAdmin() {
  const allowed = await isAdmin();

  if (!allowed) {
    throw new Error("আপনার অ্যাডমিন অনুমতি নেই।");
  }

  return true;
}

/* =====================================================
   GET ADMIN PROFILE
===================================================== */

export async function getAdminProfile() {
  const user = currentUser();

  await requireAdmin();

  const snapshot = await get(
    ref(db, `${ADMIN_PATH}/${user.uid}`)
  );

  return {
    uid: user.uid,
    email: user.email || "",
    ...(snapshot.val() || {})
  };
}

/* =====================================================
   DASHBOARD STATISTICS
===================================================== */

export async function getDashboardStats() {
  await requireAdmin();

  const [
    usersSnapshot,
    postsSnapshot,
    reportsSnapshot,
    verificationSnapshot
  ] = await Promise.all([
    get(ref(db, USERS_PATH)),
    get(ref(db, POSTS_PATH)),
    get(ref(db, REPORTS_PATH)),
    get(ref(db, VERIFICATION_PATH))
  ]);

  const users = usersSnapshot.val() || {};
  const posts = postsSnapshot.val() || {};
  const reports = reportsSnapshot.val() || {};
  const applications = verificationSnapshot.val() || {};

  const reportList = Object.values(reports);
  const verificationList = Object.values(applications);

  return {
    totalUsers: Object.keys(users).length,
    totalPosts: Object.keys(posts).length,
    totalReports: reportList.length,

    pendingReports: reportList.filter(
      item => item.status === "pending"
    ).length,

    pendingVerifications: verificationList.filter(
      item => item.status === "pending"
    ).length,

    approvedVerifications: verificationList.filter(
      item => item.status === "approved"
    ).length,

    suspendedUsers: Object.values(users).filter(
      item => item.status === "suspended"
    ).length
  };
}

/* =====================================================
   GET USERS
===================================================== */

export async function getAllUsers(maxResults = 100) {
  await requireAdmin();

  const safeLimit = Math.max(
    1,
    Math.min(Number(maxResults) || 100, 500)
  );

  const snapshot = await get(
    query(
      ref(db, USERS_PATH),
      limitToFirst(safeLimit)
    )
  );

  if (!snapshot.exists()) {
    return [];
  }

  return Object.entries(snapshot.val()).map(([uid, user]) => ({
    uid,
    ...user
  }));
}

/* =====================================================
   GET SINGLE USER
===================================================== */

export async function getUserDetails(uid) {
  await requireAdmin();

  uid = validateUID(uid);

  const snapshot = await get(
    ref(db, `${USERS_PATH}/${uid}`)
  );

  if (!snapshot.exists()) {
    throw new Error("ব্যবহারকারী পাওয়া যায়নি।");
  }

  return {
    uid,
    ...snapshot.val()
  };
}

/* =====================================================
   SUSPEND USER
===================================================== */

export async function suspendUser(uid, reason) {
  const admin = currentUser();

  await requireAdmin();

  uid = validateUID(uid);
  reason = validateText(reason, 500);

  if (!reason) {
    throw new Error("অ্যাকাউন্ট স্থগিত করার কারণ লিখুন।");
  }

  if (uid === admin.uid) {
    throw new Error("নিজের অ্যাকাউন্ট স্থগিত করা যাবে না।");
  }

  const userSnapshot = await get(
    ref(db, `${USERS_PATH}/${uid}`)
  );

  if (!userSnapshot.exists()) {
    throw new Error("ব্যবহারকারী পাওয়া যায়নি।");
  }

  await update(
    ref(db, `${USERS_PATH}/${uid}`),
    {
      status: "suspended",
      suspensionReason: reason,
      suspendedAt: serverTimestamp(),
      suspendedBy: admin.uid
    }
  );

  return {
    success: true,
    message: "অ্যাকাউন্ট স্থগিত করা হয়েছে।"
  };
}

/* =====================================================
   RESTORE USER ACCOUNT
===================================================== */

export async function restoreUser(uid) {
  const admin = currentUser();

  await requireAdmin();

  uid = validateUID(uid);

  if (uid === admin.uid) {
    throw new Error("এই অপারেশন অনুমোদিত নয়।");
  }

  const snapshot = await get(
    ref(db, `${USERS_PATH}/${uid}`)
  );

  if (!snapshot.exists()) {
    throw new Error("ব্যবহারকারী পাওয়া যায়নি।");
  }

  await update(
    ref(db, `${USERS_PATH}/${uid}`),
    {
      status: "active",
      suspensionReason: null,
      suspendedAt: null,
      suspendedBy: null,
      restoredAt: serverTimestamp(),
      restoredBy: admin.uid
    }
  );

  return {
    success: true,
    message: "অ্যাকাউন্ট পুনরায় সক্রিয় হয়েছে।"
  };
}

/* =====================================================
   GET VERIFICATION APPLICATIONS
===================================================== */

export async function getVerificationApplications(
  status = "pending"
) {
  await requireAdmin();

  const snapshot = await get(
    ref(db, VERIFICATION_PATH)
  );

  if (!snapshot.exists()) {
    return [];
  }

  const applications = Object.entries(snapshot.val()).map(
    ([uid, application]) => ({
      uid,
      ...application
    })
  );

  if (status === "all") {
    return applications;
  }

  return applications.filter(
    application => application.status === status
  );
}

/* =====================================================
   APPROVE VERIFICATION
===================================================== */

export async function approveVerification(uid, adminNote = "") {
  const admin = currentUser();

  await requireAdmin();

  uid = validateUID(uid);
  adminNote = validateText(adminNote, 500);

  const applicationRef = ref(
    db,
    `${VERIFICATION_PATH}/${uid}`
  );

  const snapshot = await get(applicationRef);

  if (!snapshot.exists()) {
    throw new Error("ভেরিফিকেশন আবেদন পাওয়া যায়নি।");
  }

  const application = snapshot.val();

  if (application.status !== "pending") {
    throw new Error("এই আবেদনটি আর Pending অবস্থায় নেই।");
  }

  const updates = {};

  updates[`${VERIFICATION_PATH}/${uid}/status`] = "approved";
  updates[`${VERIFICATION_PATH}/${uid}/adminNote`] = adminNote;
  updates[`${VERIFICATION_PATH}/${uid}/reviewedAt`] =
    serverTimestamp();
  updates[`${VERIFICATION_PATH}/${uid}/reviewedBy`] =
    admin.uid;

  updates[`${USERS_PATH}/${uid}/verified`] = true;
  updates[`${USERS_PATH}/${uid}/verifiedAt`] =
    serverTimestamp();

  await update(ref(db), updates);

  return {
    success: true,
    message: "ভেরিফিকেশন অনুমোদিত হয়েছে।"
  };
}

/* =====================================================
   REJECT VERIFICATION
===================================================== */

export async function rejectVerification(uid, adminNote) {
  const admin = currentUser();

  await requireAdmin();

  uid = validateUID(uid);
  adminNote = validateText(adminNote, 500);

  if (!adminNote) {
    throw new Error("আবেদন বাতিলের কারণ লিখুন।");
  }

  const snapshot = await get(
    ref(db, `${VERIFICATION_PATH}/${uid}`)
  );

  if (!snapshot.exists()) {
    throw new Error("আবেদন পাওয়া যায়নি।");
  }

  if (snapshot.val().status !== "pending") {
    throw new Error("এই আবেদনটি আর Pending অবস্থায় নেই।");
  }

  const updates = {};

  updates[`${VERIFICATION_PATH}/${uid}/status`] = "rejected";
  updates[`${VERIFICATION_PATH}/${uid}/adminNote`] = adminNote;
  updates[`${VERIFICATION_PATH}/${uid}/reviewedAt`] =
    serverTimestamp();
  updates[`${VERIFICATION_PATH}/${uid}/reviewedBy`] =
    admin.uid;

  await update(ref(db), updates);

  return {
    success: true,
    message: "ভেরিফিকেশন আবেদন বাতিল হয়েছে।"
  };
}

/* =====================================================
   GET REPORTS
===================================================== */

export async function getReports(status = "pending") {
  await requireAdmin();

  const snapshot = await get(
    ref(db, REPORTS_PATH)
  );

  if (!snapshot.exists()) {
    return [];
  }

  const reports = Object.entries(snapshot.val()).map(
    ([reportId, report]) => ({
      reportId,
      ...report
    })
  );

  if (status === "all") {
    return reports;
  }

  return reports.filter(
    report => report.status === status
  );
}

/* =====================================================
   UPDATE REPORT STATUS
===================================================== */

export async function updateReportStatus(
  reportId,
  status,
  adminNote = ""
) {
  const admin = currentUser();

  await requireAdmin();

  reportId = validateUID(reportId);

  const allowedStatuses = [
    "pending",
    "reviewing",
    "resolved",
    "rejected"
  ];

  if (!allowedStatuses.includes(status)) {
    throw new Error("সঠিক রিপোর্ট স্ট্যাটাস নির্বাচন করুন।");
  }

  adminNote = validateText(adminNote, 500);

  const reportRef = ref(
    db,
    `${REPORTS_PATH}/${reportId}`
  );

  const snapshot = await get(reportRef);

  if (!snapshot.exists()) {
    throw new Error("রিপোর্ট পাওয়া যায়নি।");
  }

  await update(reportRef, {
    status,
    adminNote,
    reviewedAt: serverTimestamp(),
    reviewedBy: admin.uid
  });

  return {
    success: true,
    message: "রিপোর্টের স্ট্যাটাস আপডেট হয়েছে।"
  };
}

/* =====================================================
   DELETE POST
===================================================== */

export async function deletePost(postId, reason = "") {
  const admin = currentUser();

  await requireAdmin();

  postId = validateUID(postId);
  reason = validateText(reason, 500);

  const postSnapshot = await get(
    ref(db, `${POSTS_PATH}/${postId}`)
  );

  if (!postSnapshot.exists()) {
    throw new Error("পোস্ট পাওয়া যায়নি।");
  }

  const post = postSnapshot.val();

  await remove(
    ref(db, `${POSTS_PATH}/${postId}`)
  );

  const logId = `${Date.now()}_${postId}`;

  await set(
    ref(db, `adminLogs/${logId}`),
    {
      action: "delete_post",
      postId,
      postOwner: post.uid || post.userId || "",
      reason,
      adminUID: admin.uid,
      createdAt: serverTimestamp()
    }
  );

  return {
    success: true,
    message: "পোস্ট মুছে ফেলা হয়েছে।"
  };
}

/* =====================================================
   ADMIN ACTIVITY LOGS
===================================================== */

export async function getAdminLogs(maxResults = 100) {
  await requireAdmin();

  const safeLimit = Math.max(
    1,
    Math.min(Number(maxResults) || 100, 500)
  );

  const snapshot = await get(
    query(
      ref(db, "adminLogs"),
      limitToFirst(safeLimit)
    )
  );

  if (!snapshot.exists()) {
    return [];
  }

  return Object.entries(snapshot.val()).map(
    ([id, log]) => ({
      id,
      ...log
    })
  );
}

/* =====================================================
   ADMIN DASHBOARD DISPLAY
===================================================== */

export async function displayAdminDashboard(container) {
  await requireAdmin();

  const element = typeof container === "string"
    ? document.querySelector(container)
    : container;

  if (!element) {
    throw new Error("Admin dashboard container পাওয়া যায়নি।");
  }

  element.textContent = "ড্যাশবোর্ড লোড হচ্ছে...";

  const stats = await getDashboardStats();

  const cards = [
    ["মোট ব্যবহারকারী", stats.totalUsers],
    ["মোট পোস্ট", stats.totalPosts],
    ["মোট রিপোর্ট", stats.totalReports],
    ["অমীমাংসিত রিপোর্ট", stats.pendingReports],
    ["অপেক্ষমাণ ভেরিফিকেশন", stats.pendingVerifications],
    ["অনুমোদিত ভেরিফিকেশন", stats.approvedVerifications],
    ["স্থগিত অ্যাকাউন্ট", stats.suspendedUsers]
  ];

  element.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = "AYNA BOOK Admin Dashboard";
  element.appendChild(heading);

  const grid = document.createElement("div");
  grid.className = "admin-stats-grid";

  cards.forEach(([label, value]) => {
    const card = document.createElement("div");
    card.className = "admin-stat-card";

    const title = document.createElement("h3");
    title.textContent = label;

    const number = document.createElement("p");
    number.textContent = String(value);

    card.append(title, number);
    grid.appendChild(card);
  });

  element.appendChild(grid);

  return stats;
}

/* =====================================================
   ADMIN USER LIST DISPLAY
===================================================== */

export async function displayAdminUsers(container) {
  await requireAdmin();

  const element = typeof container === "string"
    ? document.querySelector(container)
    : container;

  if (!element) {
    throw new Error("User list container পাওয়া যায়নি।");
  }

  element.textContent = "ব্যবহারকারীর তালিকা লোড হচ্ছে...";

  const users = await getAllUsers(100);

  element.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = "ব্যবহারকারীর তালিকা";
  element.appendChild(heading);

  if (!users.length) {
    element.append("কোনো ব্যবহারকারী পাওয়া যায়নি।");
    return;
  }

  users.forEach(user => {
    const card = document.createElement("div");
    card.className = "admin-user-card";

    const name = document.createElement("strong");
    name.textContent = user.displayName ||
      user.name ||
      user.username ||
      "নামহীন ব্যবহারকারী";

    const status = document.createElement("p");
    status.textContent = `স্ট্যাটাস: ${user.status || "active"}`;

    const uid = document.createElement("small");
    uid.textContent = `UID: ${user.uid}`;

    card.append(name, status, uid);
    element.appendChild(card);
  });
}

/* =====================================================
   ADMIN ACCESS EVENT
===================================================== */

export async function initializeAdminPanel({
  dashboard = "#admin-dashboard",
  users = "#admin-users"
} = {}) {
  const allowed = await isAdmin();

  if (!allowed) {
    throw new Error("এই প্যানেল শুধু অনুমোদিত অ্যাডমিনের জন্য।");
  }

  await displayAdminDashboard(dashboard);
  await displayAdminUsers(users);

  return true;
}

/* =====================================================
   END OF AYNA BOOK ADMIN SYSTEM
===================================================== */
