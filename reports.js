
/* =====================================================
   AYNA BOOK — REPORT & SAFETY SYSTEM
   File: reports.js
   Firebase SDK: 10.14.1
===================================================== */

import {
  ref,
  push,
  set,
  get,
  update,
  query,
  orderByChild,
  equalTo,
  limitToLast,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import { auth, db } from "./firebase.js";

/* =========================
   CONFIGURATION
========================= */

const REPORTS_PATH = "reports";

const REPORT_TYPES = [
  "user",
  "post",
  "comment",
  "message"
];

const REPORT_REASONS = [
  "spam",
  "fake_account",
  "harassment",
  "hate_speech",
  "violence",
  "sexual_content",
  "scam",
  "impersonation",
  "other"
];

/* =========================
   AUTH CHECK
========================= */

function getCurrentUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("রিপোর্ট করতে প্রথমে লগইন করুন।");
  }

  return user;
}

/* =========================
   SUBMIT REPORT
========================= */

export async function submitReport({
  type,
  targetId,
  reason,
  description = ""
}) {
  const user = getCurrentUser();

  if (!REPORT_TYPES.includes(type)) {
    throw new Error("সঠিক রিপোর্টের ধরন নির্বাচন করুন।");
  }

  if (!targetId || typeof targetId !== "string") {
    throw new Error("যাকে রিপোর্ট করছেন তার ID পাওয়া যায়নি।");
  }

  if (targetId === user.uid && type === "user") {
    throw new Error("নিজের অ্যাকাউন্ট রিপোর্ট করা যাবে না।");
  }

  if (!REPORT_REASONS.includes(reason)) {
    throw new Error("রিপোর্টের কারণ নির্বাচন করুন।");
  }

  const details = String(description || "").trim();

  if (details.length > 1000) {
    throw new Error("বিবরণ সর্বোচ্চ ১০০০ অক্ষরের হতে পারবে।");
  }

  const reportRef = push(ref(db, REPORTS_PATH));

  const reportData = {
    id: reportRef.key,
    reporterId: user.uid,
    reporterName: user.displayName || "AYNA BOOK User",
    type,
    targetId,
    reason,
    description: details,
    status: "pending",
    createdAt: serverTimestamp()
  };

  await set(reportRef, reportData);

  return reportRef.key;
}

/* =========================
   REPORT USER
========================= */

export async function reportUser(uid, reason, description = "") {
  return submitReport({
    type: "user",
    targetId: uid,
    reason,
    description
  });
}

/* =========================
   REPORT POST
========================= */

export async function reportPost(postId, reason, description = "") {
  return submitReport({
    type: "post",
    targetId: postId,
    reason,
    description
  });
}

/* =========================
   REPORT COMMENT
========================= */

export async function reportComment(commentId, reason, description = "") {
  return submitReport({
    type: "comment",
    targetId: commentId,
    reason,
    description
  });
}

/* =========================
   REPORT MESSAGE
========================= */

export async function reportMessage(messageId, reason, description = "") {
  return submitReport({
    type: "message",
    targetId: messageId,
    reason,
    description
  });
}

/* =========================
   GET MY REPORTS
========================= */

export async function getMyReports() {
  const user = getCurrentUser();

  const reportsQuery = query(
    ref(db, REPORTS_PATH),
    orderByChild("reporterId"),
    equalTo(user.uid),
    limitToLast(50)
  );

  const snapshot = await get(reportsQuery);

  if (!snapshot.exists()) return [];

  const reports = [];

  snapshot.forEach(child => {
    reports.push(child.val());
  });

  return reports.reverse();
}

/* =========================
   GET REPORT DETAILS
========================= */

export async function getMyReport(reportId) {
  const user = getCurrentUser();

  const snapshot = await get(
    ref(db, `${REPORTS_PATH}/${reportId}`)
  );

  if (!snapshot.exists()) {
    throw new Error("রিপোর্ট পাওয়া যায়নি।");
  }

  const report = snapshot.val();

  if (report.reporterId !== user.uid) {
    throw new Error("এই রিপোর্ট দেখার অনুমতি নেই।");
  }

  return report;
}

/* =========================
   ADMIN CHECK
========================= */

/*
শুধু UI-তে role পরীক্ষা যথেষ্ট নয়।
Firebase Rules-এও admin permission
যাচাই করতে হবে।
*/

export async function isAdmin() {
  const user = getCurrentUser();

  const snapshot = await get(
    ref(db, `admins/${user.uid}`)
  );

  return snapshot.val() === true;
}

/* =========================
   GET PENDING REPORTS
========================= */

export async function getPendingReports() {
  const user = getCurrentUser();

  if (!(await isAdmin())) {
    throw new Error("শুধু অ্যাডমিন রিপোর্ট দেখতে পারবেন।");
  }

  const reportsQuery = query(
    ref(db, REPORTS_PATH),
    orderByChild("status"),
    equalTo("pending"),
    limitToLast(100)
  );

  const snapshot = await get(reportsQuery);

  if (!snapshot.exists()) return [];

  const reports = [];

  snapshot.forEach(child => {
    reports.push(child.val());
  });

  return reports.reverse();
}

/* =========================
   UPDATE REPORT STATUS
========================= */

export async function updateReportStatus(reportId, status, adminNote = "") {
  const user = getCurrentUser();

  if (!(await isAdmin())) {
    throw new Error("শুধু অ্যাডমিন রিপোর্টের অবস্থা পরিবর্তন করতে পারবেন।");
  }

  const allowedStatuses = [
    "pending",
    "reviewing",
    "resolved",
    "rejected"
  ];

  if (!allowedStatuses.includes(status)) {
    throw new Error("সঠিক রিপোর্ট স্ট্যাটাস নির্বাচন করুন।");
  }

  const snapshot = await get(
    ref(db, `${REPORTS_PATH}/${reportId}`)
  );

  if (!snapshot.exists()) {
    throw new Error("রিপোর্ট পাওয়া যায়নি।");
  }

  await update(
    ref(db, `${REPORTS_PATH}/${reportId}`),
    {
      status,
      adminNote: String(adminNote || "").trim().slice(0, 500),
      reviewedBy: user.uid,
      reviewedAt: serverTimestamp()
    }
  );

  return true;
}

/* =========================
   DISPLAY MY REPORTS
========================= */

export function displayMyReports(container, reports) {
  if (!container) return;

  container.replaceChildren();

  if (!reports.length) {
    const empty = document.createElement("p");
    empty.textContent = "আপনি এখনো কোনো রিপোর্ট করেননি।";
    container.appendChild(empty);
    return;
  }

  reports.forEach(report => {
    const card = document.createElement("article");
    card.className = "ayna-report-card";

    const title = document.createElement("h3");
    title.textContent = getReportTypeLabel(report.type);

    const reason = document.createElement("p");
    reason.textContent =
      "কারণ: " + getReportReasonLabel(report.reason);

    const status = document.createElement("strong");
    status.textContent =
      "অবস্থা: " + getStatusLabel(report.status);

    const description = document.createElement("p");
    description.textContent = report.description || "কোনো বিবরণ নেই।";

    card.append(title, reason, status, description);
    container.appendChild(card);
  });
}

/* =========================
   DISPLAY ADMIN REPORTS
========================= */

export function displayAdminReports(container, reports, onUpdate) {
  if (!container) return;

  container.replaceChildren();

  if (!reports.length) {
    const empty = document.createElement("p");
    empty.textContent = "কোনো অপেক্ষমাণ রিপোর্ট নেই।";
    container.appendChild(empty);
    return;
  }

  reports.forEach(report => {
    const card = document.createElement("article");
    card.className = "ayna-report-card";

    const title = document.createElement("h3");
    title.textContent = getReportTypeLabel(report.type);

    const reason = document.createElement("p");
    reason.textContent =
      "কারণ: " + getReportReasonLabel(report.reason);

    const description = document.createElement("p");
    description.textContent = report.description || "কোনো বিবরণ নেই।";

    const target = document.createElement("p");
    target.textContent = "Target ID: " + report.targetId;

    const select = document.createElement("select");

    [
      ["pending", "Pending"],
      ["reviewing", "Reviewing"],
      ["resolved", "Resolved"],
      ["rejected", "Rejected"]
    ].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      option.selected = value === report.status;
      select.appendChild(option);
    });

    const note = document.createElement("textarea");
    note.placeholder = "অ্যাডমিন নোট (ঐচ্ছিক)";
    note.maxLength = 500;

    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "স্ট্যাটাস আপডেট";

    button.addEventListener("click", async () => {
      try {
        await onUpdate(report.id, select.value, note.value);
        button.textContent = "সংরক্ষিত";
      } catch (error) {
        alert(error.message);
      }
    });

    card.append(title, reason, description, target, select, note, button);
    container.appendChild(card);
  });
}

/* =========================
   LABEL HELPERS
========================= */

export function getReportTypeLabel(type) {
  const labels = {
    user: "ব্যবহারকারী রিপোর্ট",
    post: "পোস্ট রিপোর্ট",
    comment: "কমেন্ট রিপোর্ট",
    message: "মেসেজ রিপোর্ট"
  };

  return labels[type] || "রিপোর্ট";
}

export function getReportReasonLabel(reason) {
  const labels = {
    spam: "স্প্যাম",
    fake_account: "ভুয়া অ্যাকাউন্ট",
    harassment: "হয়রানি",
    hate_speech: "ঘৃণামূলক বক্তব্য",
    violence: "সহিংসতা",
    sexual_content: "যৌন বা অনুপযুক্ত কনটেন্ট",
    scam: "প্রতারণা",
    impersonation: "অন্যের পরিচয় ব্যবহার",
    other: "অন্যান্য"
  };

  return labels[reason] || "অন্যান্য";
}

export function getStatusLabel(status) {
  const labels = {
    pending: "অপেক্ষমাণ",
    reviewing: "পর্যালোচনা চলছে",
    resolved: "সমাধান হয়েছে",
    rejected: "গ্রহণ করা হয়নি"
  };

  return labels[status] || status;
}
