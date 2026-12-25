
/* =========================================
   AYNA BOOK - SECURE FCM PUSH SERVER
   File: fcm-server.js
========================================= */

import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";

import {
  initializeApp,
  applicationDefault
} from "firebase-admin/app";

import {
  getAuth
} from "firebase-admin/auth";

import {
  getDatabase
} from "firebase-admin/database";

import {
  getMessaging
} from "firebase-admin/messaging";

/* =========================================
   FIREBASE ADMIN INITIALIZATION
========================================= */

initializeApp({
  credential: applicationDefault(),

  databaseURL:
    "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app"
});

const adminAuth = getAuth();
const adminDB = getDatabase();
const adminMessaging = getMessaging();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "20kb" }));

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN,
  methods: ["POST"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use("/api/", rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false
}));

/* =========================================
   AUTHENTICATION MIDDLEWARE
========================================= */

async function verifyFirebaseUser(req, res, next) {
  try {
    const authorization = req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required"
      });
    }

    const idToken = authorization.slice(7);

    const decoded = await adminAuth.verifyIdToken(
      idToken,
      true
    );

    req.user = decoded;

    next();

  } catch (error) {
    console.error("Authentication failed:", error.message);

    return res.status(401).json({
      error: "Invalid authentication token"
    });
  }
}

/* =========================================
   SEND INCOMING CALL PUSH
========================================= */

app.post(
  "/api/send-incoming-call",
  verifyFirebaseUser,
  async (req, res) => {
    try {
      const callerUid = req.user.uid;
      const { callId } = req.body || {};

      if (
        typeof callId !== "string" ||
        !/^[A-Za-z0-9_-]{1,150}$/.test(callId)
      ) {
        return res.status(400).json({
          error: "Invalid call ID"
        });
      }

      /* Verify call record */

      const callSnapshot = await adminDB
        .ref(`calls/${callId}`)
        .get();

      if (!callSnapshot.exists()) {
        return res.status(404).json({
          error: "Call not found"
        });
      }

      const call = callSnapshot.val();

      if (
        call.callerUid !== callerUid ||
        !call.calleeUid ||
        call.status !== "ringing"
      ) {
        return res.status(403).json({
          error: "Call is not authorized for notification"
        });
      }

      const recipientUid = call.calleeUid;

      /* Read recipient FCM tokens */

      const tokenSnapshot = await adminDB
        .ref(`fcmTokens/${recipientUid}`)
        .get();

      if (!tokenSnapshot.exists()) {
        return res.status(200).json({
          success: true,
          sent: 0,
          message: "Recipient has no registered devices"
        });
      }

      const tokenRecords = tokenSnapshot.val() || {};

      const tokenEntries = Object.entries(tokenRecords)
        .filter(([, record]) =>
          record &&
          typeof record.token === "string" &&
          record.token.length > 20
        );

      if (!tokenEntries.length) {
        return res.status(200).json({
          success: true,
          sent: 0,
          message: "No valid FCM tokens"
        });
      }

      const tokens = tokenEntries.map(
        ([, record]) => record.token
      );

      const callerName =
        String(call.callerName || "AYNA BOOK ব্যবহারকারী")
          .slice(0, 80);

      /* Data-only push.
         Service Worker will create the notification. */

      const response = await adminMessaging.sendEachForMulticast({
        tokens,

        data: {
          type: "incoming_call",
          callId,
          callerUid,
          callerName,
          videoEnabled: String(Boolean(call.videoEnabled)),
          url: "/"
        },

        webpush: {
          headers: {
            TTL: "60",
            Urgency: "high"
          }
        }
      });

      /* Remove invalid or expired tokens */

      const invalidCodes = [
        "messaging/invalid-registration-token",
        "messaging/registration-token-not-registered"
      ];

      const removals = [];

      response.responses.forEach((result, index) => {
        if (
          !result.success &&
          invalidCodes.includes(result.error?.code)
        ) {
          const [tokenHash] = tokenEntries[index];

          removals.push(
            adminDB
              .ref(`fcmTokens/${recipientUid}/${tokenHash}`)
              .remove()
          );
        }
      });

      await Promise.allSettled(removals);

      return res.status(200).json({
        success: true,
        sent: response.successCount,
        failed: response.failureCount
      });

    } catch (error) {
      console.error("FCM sending error:", error);

      return res.status(500).json({
        error: "Unable to send call notification"
      });
    }
  }
);

/* =========================================
   HEALTH CHECK
========================================= */

app.get("/health", (req, res) => {
  res.json({
    service: "AYNA BOOK FCM",
    status: "running"
  });
});

/* =========================================
   START SERVER
========================================= */

app.listen(PORT, () => {
  console.log(`AYNA BOOK FCM server running on port ${PORT}`);
});
