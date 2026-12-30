
const {
  onCall,
  HttpsError
} = require("firebase-functions/v2/https");

const {
  getFirestore,
  FieldValue
} = require("firebase-admin/firestore");

const {
  getAuth
} = require("firebase-admin/auth");

const {
  initializeApp
} = require("firebase-admin/app");

// Firebase Admin initialization
initializeApp();

const db = getFirestore();
const adminAuth = getAuth();

const PAID_ACCOUNT_TYPES = [
  "business",
  "vip",
  "vvip"
];

// Admin authorization
function requireAdmin(request) {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "Admin login required."
    );
  }

  if (request.auth.token.admin !== true) {
    throw new HttpsError(
      "permission-denied",
      "Admin permission required."
    );
  }
}

// Input validation
function validatePaymentInput(data) {
  const userId = String(data.userId || "").trim();
  const paymentId = String(data.paymentId || "").trim();

  if (!userId || userId.length > 128) {
    throw new HttpsError(
      "invalid-argument",
      "Valid User ID is required."
    );
  }

  if (!paymentId || paymentId.length > 128) {
    throw new HttpsError(
      "invalid-argument",
      "Valid Payment ID is required."
    );
  }

  return { userId, paymentId };
}

// Approve payment
exports.approvePayment = onCall(async (request) => {
  requireAdmin(request);

  const { userId, paymentId } =
    validatePaymentInput(request.data || {});

  const paymentRef = db
    .collection("users")
    .doc(userId)
    .collection("paymentRequests")
    .doc(paymentId);

  const userRef = db.collection("users").doc(userId);

  let accountType;

  await db.runTransaction(async (transaction) => {
    const paymentSnap = await transaction.get(paymentRef);
    const userSnap = await transaction.get(userRef);

    if (!paymentSnap.exists) {
      throw new HttpsError(
        "not-found",
        "Payment request not found."
      );
    }

    if (!userSnap.exists) {
      throw new HttpsError(
        "not-found",
        "User account not found."
      );
    }

    const payment = paymentSnap.data();

    if (payment.uid !== userId) {
      throw new HttpsError(
        "permission-denied",
        "Payment ownership mismatch."
      );
    }

    if (!PAID_ACCOUNT_TYPES.includes(payment.accountType)) {
      throw new HttpsError(
        "invalid-argument",
        "Invalid paid account type."
      );
    }

    if (
      payment.status === "approved" ||
      payment.status === "verified"
    ) {
      accountType = payment.accountType;
      return;
    }

    if (payment.status !== "pending") {
      throw new HttpsError(
        "failed-precondition",
        "Only pending payments can be approved."
      );
    }

    accountType = payment.accountType;

    transaction.update(paymentRef, {
      status: "approved",
      accountStatus: "active",
      verifiedBy: request.auth.uid,
      verifiedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });

    transaction.update(userRef, {
      paymentStatus: "approved",
      accountStatus: "active",
      accountType,
      accountActivatedAt: FieldValue.serverTimestamp(),
      accountActivatedBy: request.auth.uid,
      updatedAt: FieldValue.serverTimestamp()
    });
  });

  // Preserve existing custom claims
  const existingUser = await adminAuth.getUser(userId);
  const oldClaims = existingUser.customClaims || {};

  await adminAuth.setCustomUserClaims(userId, {
    ...oldClaims,
    accountType,
    paymentVerified: true
  });

  return {
    success: true,
    message: "Payment approved and account activated.",
    userId,
    paymentId,
    accountType
  };
});

// Reject payment
exports.rejectPayment = onCall(async (request) => {
  requireAdmin(request);

  const { userId, paymentId } =
    validatePaymentInput(request.data || {});

  const reason = String(
    request.data?.reason || ""
  ).trim();

  if (reason.length > 500) {
    throw new HttpsError(
      "invalid-argument",
      "Rejection reason is too long."
    );
  }

  const paymentRef = db
    .collection("users")
    .doc(userId)
    .collection("paymentRequests")
    .doc(paymentId);

  const userRef = db.collection("users").doc(userId);

  await db.runTransaction(async (transaction) => {
    const paymentSnap = await transaction.get(paymentRef);
    const userSnap = await transaction.get(userRef);

    if (!paymentSnap.exists || !userSnap.exists) {
      throw new HttpsError(
        "not-found",
        "Payment or user account not found."
      );
    }

    const payment = paymentSnap.data();

    if (payment.uid !== userId) {
      throw new HttpsError(
        "permission-denied",
        "Payment ownership mismatch."
      );
    }

    if (
      payment.status === "approved" ||
      payment.status === "verified"
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Approved payment cannot be rejected."
      );
    }

    if (payment.status !== "pending") {
      throw new HttpsError(
        "failed-precondition",
        "Only pending payments can be rejected."
      );
    }

    transaction.update(paymentRef, {
      status: "rejected",
      accountStatus: "pending_payment",
      rejectionReason: reason,
      rejectedBy: request.auth.uid,
      rejectedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });

    transaction.update(userRef, {
      paymentStatus: "rejected",
      accountStatus: "pending_payment",
      updatedAt: FieldValue.serverTimestamp()
    });
  });

  return {
    success: true,
    message: "Payment rejected.",
    userId,
    paymentId
  };
});

// Admin payment system health check
exports.paymentSystemHealth = onCall(async (request) => {
  requireAdmin(request);

  return {
    success: true,
    system: "AYNA BOOK Payment Verification",
    status: "online",
    timestamp: new Date().toISOString()
  };
});
