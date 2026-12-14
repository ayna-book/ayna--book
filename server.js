
/* =========================================================
   AYNA BOOK — BACKEND SERVER
   File: server.js

   Platform: Render Free
   Runtime: Node.js
   API: Express
   Authentication: Firebase Admin
   Live Video: LiveKit

   IMPORTANT:
   Never put private keys in this file or GitHub.
========================================================= */

import express from "express";
import cors from "cors";
import admin from "firebase-admin";
import { AccessToken } from "livekit-server-sdk";

/* =========================================================
   1. SERVER CONFIGURATION
========================================================= */

const app = express();

const PORT = Number(process.env.PORT) || 3000;

const LIVEKIT_URL = process.env.LIVEKIT_URL;
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY;
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET;

const NODE_ENV = process.env.NODE_ENV || "production";

app.disable("x-powered-by");

app.use(express.json({
  limit: "20kb"
}));

/* =========================================================
   2. CORS CONFIGURATION

   Set ALLOWED_ORIGINS in Render:
   https://ayna-book.github.io

   For multiple origins, separate with commas.
========================================================= */

const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  "https://ayna-book.github.io"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // Allow server-to-server requests without an Origin header.
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(
      new Error("Origin not allowed by CORS")
    );
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: false,
  maxAge: 600
}));

/* =========================================================
   3. FIREBASE ADMIN INITIALIZATION

   Render Environment Variable:
   FIREBASE_SERVICE_ACCOUNT_JSON

   Paste the complete service account JSON as a secret.
   Never commit it to GitHub.
========================================================= */

function initializeFirebaseAdmin() {
  if (admin.apps.length > 0) {
    return admin.app();
  }

  const serviceAccountText =
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  if (serviceAccountText) {
    let serviceAccount;

    try {
      serviceAccount = JSON.parse(serviceAccountText);
    } catch {
      throw new Error(
        "FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON."
      );
    }

    return admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  }

  /*
   * Alternative: Application Default Credentials.
   * Configure credentials securely in the hosting environment.
   */
  return admin.initializeApp({
    credential: admin.credential.applicationDefault()
  });
}

const firebaseApp = initializeFirebaseAdmin();

const firestore = admin.firestore(firebaseApp);

/* =========================================================
   4. CHECK REQUIRED LIVEKIT CONFIGURATION
========================================================= */

function liveKitConfigured() {
  return Boolean(
    LIVEKIT_URL &&
    LIVEKIT_API_KEY &&
    LIVEKIT_API_SECRET
  );
}

/* =========================================================
   5. HEALTH CHECK
========================================================= */

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    service: "AYNA BOOK Backend",
    status: "online",
    environment: NODE_ENV,
    firebase: "initialized",
    liveKitConfigured: liveKitConfigured(),
    timestamp: new Date().toISOString()
  });
});

/* =========================================================
   6. FIREBASE BEARER TOKEN VERIFICATION
========================================================= */

async function verifyFirebaseUser(req, res, next) {
  try {
    const authorization =
      req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        error: "Authentication token is required."
      });
    }

    const idToken = authorization.slice(7).trim();

    if (!idToken) {
      return res.status(401).json({
        success: false,
        error: "Authentication token is empty."
      });
    }

    const decodedToken =
      await admin.auth(firebaseApp).verifyIdToken(idToken);

    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email || null,
      emailVerified: decodedToken.email_verified === true
    };

    return next();

  } catch (error) {
    console.error(
      "Firebase token verification failed:",
      error.message
    );

    return res.status(401).json({
      success: false,
      error: "Invalid or expired authentication token."
    });
  }
}

/* =========================================================
   7. LIVEKIT TOKEN API

   POST /api/livekit-token

   Headers:
   Authorization: Bearer FIREBASE_ID_TOKEN

   JSON:
   {
     "roomName": "ayna-room-123",
     "role": "publisher"
   }

   Firestore document:
   liveStreams/{roomName}

   Expected fields:
   hostUid: Firebase UID of the host
   status: "live" when viewers may join

   Publisher: only the hostUid may publish.
   Viewer: may join only while status is "live".
========================================================= */

app.post(
  "/api/livekit-token",
  verifyFirebaseUser,
  async (req, res) => {
    try {
      if (!liveKitConfigured()) {
        return res.status(503).json({
          success: false,
          error: "LiveKit server is not configured."
        });
      }

      const roomName =
        typeof req.body?.roomName === "string"
          ? req.body.roomName.trim()
          : "";

      const role =
        typeof req.body?.role === "string"
          ? req.body.role.trim().toLowerCase()
          : "";

      if (!roomName || roomName.length > 100) {
        return res.status(400).json({
          success: false,
          error: "A valid roomName is required."
        });
      }

      /*
       * Restrict room names to safe characters.
       */
      if (!/^[a-zA-Z0-9_-]+$/.test(roomName)) {
        return res.status(400).json({
          success: false,
          error: "Room name contains invalid characters."
        });
      }

      if (!["publisher", "viewer"].includes(role)) {
        return res.status(400).json({
          success: false,
          error: "Role must be publisher or viewer."
        });
      }

      const streamReference = firestore
        .collection("liveStreams")
        .doc(roomName);

      const streamSnapshot =
        await streamReference.get();

      if (!streamSnapshot.exists) {
        return res.status(404).json({
          success: false,
          error: "Live stream was not found."
        });
      }

      const stream = streamSnapshot.data();

      if (role === "publisher") {
        if (stream.hostUid !== req.user.uid) {
          return res.status(403).json({
            success: false,
            error: "Only the stream host can publish."
          });
        }

        if (
          stream.status !== "scheduled" &&
          stream.status !== "live"
        ) {
          return res.status(403).json({
            success: false,
            error: "This stream is not available for publishing."
          });
        }

      } else {
        if (stream.status !== "live") {
          return res.status(403).json({
            success: false,
            error: "This stream is not currently live."
          });
        }
      }

      const participantIdentity = req.user.uid;

      const participantName =
        req.user.email || `AYNA-${req.user.uid.slice(0, 8)}`;

      const token = new AccessToken(
        LIVEKIT_API_KEY,
        LIVEKIT_API_SECRET,
        {
          identity: participantIdentity,
          name: participantName,
          ttl: "1h"
        }
      );

      token.addGrant({
        roomJoin: true,
        room: roomName,
        canPublish: role === "publisher",
        canSubscribe: true,
        canPublishData: role === "publisher"
      });

      const jwt = await token.toJwt();

      return res.status(200).json({
        success: true,
        token: jwt,
        serverUrl: LIVEKIT_URL,
        roomName,
        role,
        expiresIn: 3600
      });

    } catch (error) {
      console.error(
        "LiveKit token error:",
        error
      );

      return res.status(500).json({
        success: false,
        error: "Could not create LiveKit access token."
      });
    }
  }
);

/* =========================================================
   8. NOT FOUND
========================================================= */

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "API endpoint not found."
  });
});

/* =========================================================
   9. GLOBAL ERROR HANDLER
========================================================= */

app.use((error, req, res, next) => {
  console.error(
    "Server error:",
    error.message
  );

  if (res.headersSent) {
    return next(error);
  }

  if (error.message === "Origin not allowed by CORS") {
    return res.status(403).json({
      success: false,
      error: "Origin not allowed."
    });
  }

  return res.status(500).json({
    success: false,
    error: "Internal server error."
  });
});

/* =========================================================
   10. START SERVER
========================================================= */

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `AYNA BOOK Backend listening on port ${PORT}`
  );

  console.log(
    `Environment: ${NODE_ENV}`
  );

  console.log(
    `LiveKit configured: ${liveKitConfigured()}`
  );
});

/* =========================================================
   END OF AYNA BOOK SERVER
========================================================= */
