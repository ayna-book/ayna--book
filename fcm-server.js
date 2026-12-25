
import "dotenv/config";

import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import admin from "firebase-admin";

const app = express();

const PORT = Number(process.env.PORT || 3000);
const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

if (!DATABASE_URL) {
  throw new Error("FIREBASE_DATABASE_URL is required.");
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    databaseURL: DATABASE_URL
  });
}

const db = admin.database();

app.use(cors({
  origin(origin, callback) {
    if (!origin || !ALLOWED_ORIGIN || origin === ALLOWED_ORIGIN) {
      return callback(null, true);
    }
    return callback(new Error("Origin not allowed."));
  },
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

function getBearerToken(req) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

async function authenticate(req, res, next) {
  try {
    const token = getBearerToken(req);

    if (!token) {
      return res.status(401).json({
        error: "Authorization token required."
      });
    }

    req.authUser = await admin.auth().verifyIdToken(token);
    next();
  } catch {
    return res.status(401).json({
      error: "Invalid or expired authentication token."
    });
  }
}

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "AYNA BOOK FCM",
    timestamp: Date.now()
  });
});

app.post("/api/send-incoming-call", authenticate, async (req, res) => {
  try {
    const { callId } = req.body || {};

    if (
      typeof callId !== "string" ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(callId)
    ) {
      return res.status(400).json({
        error: "A valid callId is required."
      });
    }

    const callRef = db.ref(`calls/${callId}`);
    const callSnapshot = await callRef.get();

    if (!callSnapshot.exists()) {
      return res.status(404).json({
        error: "Call not found."
      });
    }

    const call = callSnapshot.val();
    const callerUid = req.authUser.uid;

    if (call.callerUid !== callerUid) {
      return res.status(403).json({
        error: "You are not the caller."
      });
    }

    if (call.status !== "ringing") {
      return res.status(409).json({
        error: "Call is no longer ringing."
      });
    }

    const calleeUid = call.calleeUid;

    if (!calleeUid || calleeUid === callerUid) {
      return res.status(400).json({
        error: "Invalid call recipient."
      });
    }

    const tokenSnapshot = await db.ref(`fcmTokens/${calleeUid}`).get();

    if (!tokenSnapshot.exists()) {
      return res.json({
        sent: 0,
        message: "Recipient has no registered notification token."
      });
    }

    const tokenEntries = Object.entries(tokenSnapshot.val() || {})
      .filter(([, item]) => item && typeof item.token === "string");

    if (!tokenEntries.length) {
      return res.json({
        sent: 0,
        message: "No valid notification tokens found."
      });
    }

    const callerName = String(call.callerName || "AYNA BOOK User")
      .slice(0, 80);

    const videoEnabled = call.videoEnabled === true ? "true" : "false";

    const tokens = tokenEntries.map(([, item]) => item.token);

    const message = {
      tokens,
      data: {
        type: "incoming_call",
        callId,
        callerUid,
        callerName,
        videoEnabled,
        url: "/?callId=" + encodeURIComponent(callId)
      },
      webpush: {
        headers: {
          Urgency: "high",
          TTL: "60"
        }
      }
    };

    const result = await admin.messaging().sendEachForMulticast(message);

    const invalidCodes = new Set([
      "messaging/invalid-registration-token",
      "messaging/registration-token-not-registered"
    ]);

    const cleanup = [];

    result.responses.forEach((response, index) => {
      if (!response.success && invalidCodes.has(response.error?.code)) {
        const tokenKey = tokenEntries[index][0];
        cleanup.push(
          db.ref(`fcmTokens/${calleeUid}/${tokenKey}`).remove()
        );
      }
    });

    await Promise.allSettled(cleanup);

    return res.json({
      sent: result.successCount,
      failed: result.failureCount,
      message: "Incoming call notification processed."
    });

  } catch (error) {
    console.error("FCM send error:", error);

    return res.status(500).json({
      error: "Unable to send call notification."
    });
  }
});

app.listen(PORT, () => {
  console.log(`AYNA BOOK FCM server running on port ${PORT}`);
});
