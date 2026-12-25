
import "dotenv/config";

import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import admin from "firebase-admin";

const app = express();

const PORT = Number(process.env.PORT || 3000);
const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

if (!DATABASE_URL || !ALLOWED_ORIGIN) {
  throw new Error(
    "FIREBASE_DATABASE_URL এবং ALLOWED_ORIGIN .env ফাইলে দিতে হবে।"
  );
}

// Firebase Admin SDK
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    databaseURL: DATABASE_URL
  });
}

const db = admin.database();
const auth = admin.auth();
const messaging = admin.messaging();

// Middleware
app.use(cors({
  origin: ALLOWED_ORIGIN.split(",").map(x => x.trim()),
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "20kb" }));

app.use("/api/", rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false
}));

// Authentication middleware
async function verifyFirebaseUser(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const match = header.match(/^Bearer\s+(.+)$/i);

    if (!match) {
      return res.status(401).json({
        success: false,
        message: "Authentication token missing."
      });
    }

    const decoded = await auth.verifyIdToken(match[1]);
    req.user = decoded;

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token."
    });
  }
}

// Health check
app.get("/health", (req, res) => {
  res.json({
    success: true,
    service: "AYNA BOOK FCM Server",
    status: "running"
  });
});

// Send incoming call notification
app.post(
  "/api/send-incoming-call",
  verifyFirebaseUser,
  async (req, res) => {
    try {
      const { callId } = req.body || {};

      if (
        typeof callId !== "string" ||
        !/^[A-Za-z0-9_-]{1,128}$/.test(callId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid call ID."
        });
      }

      // Read call record from Firebase
      const callSnapshot = await db.ref(`calls/${callId}`).get();

      if (!callSnapshot.exists()) {
        return res.status(404).json({
          success: false,
          message: "Call not found."
        });
      }

      const call = callSnapshot.val();

      // Only the actual caller may trigger this notification
      if (call.callerUid !== req.user.uid) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to notify this recipient."
        });
      }

      if (
        call.status !== "ringing" ||
        typeof call.calleeUid !== "string" ||
        !call.calleeUid
      ) {
        return res.status(409).json({
          success: false,
          message: "This call is no longer ringing."
        });
      }

      // Get recipient's registered FCM tokens
      const tokenSnapshot = await db
        .ref(`fcmTokens/${call.calleeUid}`)
        .get();

      if (!tokenSnapshot.exists()) {
        return res.status(404).json({
          success: false,
          message: "Recipient has no registered notification device."
        });
      }

      const tokenEntries = Object.entries(tokenSnapshot.val())
        .filter(([, value]) =>
          value &&
          typeof value.token === "string" &&
          value.token.length > 20
        );

      if (!tokenEntries.length) {
        return res.status(404).json({
          success: false,
          message: "No valid FCM token found."
        });
      }

      // Caller name from Firebase user profile
      const callerProfile = await db
        .ref(`users/${req.user.uid}`)
        .get();

      const callerName =
        callerProfile.val()?.displayName ||
        callerProfile.val()?.name ||
        "AYNA BOOK User";

      const videoEnabled = call.videoEnabled === true;

      const appUrl = process.env.APP_URL;

      if (!appUrl) {
        return res.status(500).json({
          success: false,
          message: "APP_URL is not configured."
        });
      }

      const url = new URL("/", appUrl);
      url.searchParams.set("callId", callId);
      url.searchParams.set("incomingCall", "1");

      const tokens = tokenEntries.map(([, value]) => value.token);

      // FCM data payload values must be strings
      const response = await messaging.sendEachForMulticast({
        tokens,

        data: {
          type: "incoming_call",
          callId,
          callerUid: req.user.uid,
          callerName: String(callerName).slice(0, 80),
          videoEnabled: String(videoEnabled),
          url: url.toString()
        },

        webpush: {
          headers: {
            Urgency: "high",
            TTL: "60"
          }
        }
      });

      // Remove expired/invalid tokens
      const invalidCodes = new Set([
        "messaging/invalid-registration-token",
        "messaging/registration-token-not-registered"
      ]);

      const removals = [];

      response.responses.forEach((result, index) => {
        if (
          !result.success &&
          invalidCodes.has(result.error?.code)
        ) {
          const tokenHash = tokenEntries[index][0];

          removals.push(
            db.ref(
              `fcmTokens/${call.calleeUid}/${tokenHash}`
            ).remove()
          );
        }
      });

      await Promise.allSettled(removals);

      const successCount = response.successCount;

      return res.status(successCount > 0 ? 200 : 502).json({
        success: successCount > 0,
        message: successCount > 0
          ? "Incoming call notification sent."
          : "Notification could not be delivered.",
        successCount,
        failureCount: response.failureCount
      });

    } catch (error) {
      console.error("FCM notification error:", error);

      return res.status(500).json({
        success: false,
        message: "Internal notification server error."
      });
    }
  }
);

// Unknown API route
app.use("/api", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found."
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`AYNA BOOK FCM Server running on port ${PORT}`);
});
