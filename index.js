
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getDatabase, ServerValue } = require("firebase-admin/database");

initializeApp();

const db = getDatabase();
const REGION = "asia-southeast1";

// Login যাচাই
function requireUser(req) {
  if (!req.auth) {
    throw new HttpsError(
      "unauthenticated",
      "প্রথমে AYNA BOOK-এ Login করুন।"
    );
  }

  return req.auth.uid;
}

// Admin পরিচয় যাচাই
function requireAdmin(req) {
  const uid = requireUser(req);

  if (req.auth.token.admin !== true) {
    throw new HttpsError(
      "permission-denied",
      "শুধু অনুমোদিত Admin এই কাজ করতে পারবেন।"
    );
  }

  return uid;
}

function clean(value, max) {
  return typeof value === "string"
    ? value.trim().slice(0, max)
    : "";
}

// নিরাপদ HTTPS URL যাচাই
function httpsUrl(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      !!url.hostname &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

// দুটি আলাদা ডোমেইনের উৎস যাচাই
function distinctDomains(urls) {
  const domains = new Set();

  for (const value of urls) {
    if (!httpsUrl(value)) return false;

    const domain = new URL(value)
      .hostname.toLowerCase()
      .replace(/^www\./, "");

    domains.add(domain);
  }

  return domains.size === urls.length;
}

// ১. ব্যবহারকারীর খবর জমা
// সরাসরি প্রকাশ হবে না।
exports.submitNews = onCall(
  { region: REGION },
  async (req) => {
    const uid = requireUser(req);

    const title = clean(req.data?.title, 180);
    const summary = clean(req.data?.summary, 1200);
    const sourceUrl = clean(req.data?.sourceUrl, 1500);

    if (
      title.length < 12 ||
      summary.length < 30 ||
      !httpsUrl(sourceUrl)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "সঠিক শিরোনাম, সারাংশ ও HTTPS সংবাদ-উৎস দিন।"
      );
    }

    const item = {
      title,
      summary,
      sourceUrl,

      sourceDomain: new URL(sourceUrl).hostname,

      country: clean(req.data?.country, 80) || "Unknown",
      language: clean(req.data?.language, 40) || "unknown",
      category: clean(req.data?.category, 60) || "general",

      status: "pending_review",
      verificationStatus: "unverified",

      submittedBy: uid,
      createdAt: ServerValue.TIMESTAMP
    };

    const record = db.ref("newsSubmissions").push();

    await record.set(item);

    return {
      id: record.key,
      status: "pending_review",
      message: "খবরটি যাচাইয়ের জন্য জমা হয়েছে।"
    };
  }
);

// ২. Admin খবর যাচাই ও অনুমোদন
exports.reviewNews = onCall(
  { region: REGION },
  async (req) => {
    const adminUid = requireAdmin(req);

    const id = clean(req.data?.id, 120);
    const decision = clean(req.data?.decision, 20);
    const editorNote = clean(req.data?.editorNote, 1000);

    const evidenceUrls = Array.isArray(req.data?.evidenceUrls)
      ? req.data.evidenceUrls.slice(0, 4).map(
          value => clean(value, 1500)
        )
      : [];

    if (
      !id ||
      !/^[A-Za-z0-9_-]+$/.test(id) ||
      !["approve", "reject"].includes(decision) ||
      editorNote.length < 20
    ) {
      throw new HttpsError(
        "invalid-argument",
        "News ID, সিদ্ধান্ত এবং পর্যালোচনার নোট প্রয়োজন।"
      );
    }

    const submissionRef = db.ref(`newsSubmissions/${id}`);
    const snapshot = await submissionRef.get();

    if (!snapshot.exists()) {
      throw new HttpsError(
        "not-found",
        "খবরটি পাওয়া যায়নি।"
      );
    }

    const item = snapshot.val();

    if (item.status !== "pending_review") {
      throw new HttpsError(
        "failed-precondition",
        "খবরটি ইতিমধ্যে পর্যালোচিত হয়েছে।"
      );
    }

    const reviewedAt = ServerValue.TIMESTAMP;

    // Reject
    if (decision === "reject") {
      await submissionRef.update({
        status: "rejected",
        verificationStatus: "rejected",
        editorNote,
        reviewedBy: adminUid,
        reviewedAt
      });

      return {
        status: "rejected",
        message: "খবরটি প্রকাশের জন্য প্রত্যাখ্যান করা হয়েছে।"
      };
    }

    // Approve করার আগে দুইটি আলাদা উৎস প্রয়োজন
    if (
      evidenceUrls.length < 2 ||
      !distinctDomains(evidenceUrls)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "দুটি আলাদা ডোমেইনের HTTPS প্রমাণ-লিংক দিন।"
      );
    }

    const publishedNews = {
      ...item,

      status: "published",
      verificationStatus: "editor_reviewed",

      evidenceUrls,
      editorNote,

      reviewedBy: adminUid,
      reviewedAt
    };

    // অনুমোদিত খবর প্রকাশ
    await db.ref(`newsPublished/${id}`).set(publishedNews);

    await submissionRef.update({
      status: "approved",
      verificationStatus: "editor_reviewed",
      evidenceUrls,
      editorNote,
      reviewedBy: adminUid,
      reviewedAt
    });

    return {
      status: "published",
      message: "পর্যালোচনার পর খবর প্রকাশিত হয়েছে।"
    };
  }
);

// ৩. পাঠকের Report
exports.reportNews = onCall(
  { region: REGION },
  async (req) => {
    const uid = requireUser(req);

    const id = clean(req.data?.id, 120);
    const reason = clean(req.data?.reason, 300);

    if (
      !id ||
      !/^[A-Za-z0-9_-]+$/.test(id) ||
      reason.length < 5
    ) {
      throw new HttpsError(
        "invalid-argument",
        "News ID ও রিপোর্টের কারণ দিন।"
      );
    }

    const published = await db
      .ref(`newsPublished/${id}`)
      .get();

    if (!published.exists()) {
      throw new HttpsError(
        "not-found",
        "প্রকাশিত খবরটি পাওয়া যায়নি।"
      );
    }

    await db
      .ref(`newsReports/${id}/${uid}`)
      .set({
        reason,
        createdAt: ServerValue.TIMESTAMP
      });

    return {
      message: "আপনার রিপোর্ট Admin-এর কাছে পাঠানো হয়েছে।"
    };
  }
);
