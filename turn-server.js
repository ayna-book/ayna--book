
import "dotenv/config";

import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import admin from "firebase-admin";
import crypto from "node:crypto";

const app = express();

const PORT = Number(process.env.TURN_PORT || 3001);
const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SHARED_SECRET = process.env.TURN_SHARED_SECRET;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

const TURN_URLS = (process.env.TURN_URLS || "")
  .split(",")
  .map(value => value.trim())
  .filter(Boolean);

if (!DATABASE_URL) {
  throw new Error("FIREBASE_DATABASE_URL is required.");
}

if (!SHARED_SECRET || SHARED_SECRET.length < 32) {
  throw new Error(
    "TURN_SHARED_SECRET must contain at least 32 characters."
  );
}

if (!TURN_URLS.length) {
  throw new Error("At least one TURN_URLS entry is required.");
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    databaseURL: DATABASE_URL
  });
}

app.use(cors({
  origin(origin, callback) {
    if (!origin || !ALLOWED_ORIGIN || origin === ALLOWED_ORIGIN) {
      return callback(null, true);
    }
    return callback(new Error("Origin not allowed."));
  },
  methods: ["GET"],
  allowedHeaders: ["Authorization"]
}));

app.use("/api/", rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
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
        error: "Authentication required."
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
    service: "AYNA BOOK TURN",
    timestamp: Date.now()
  });
});

app.get("/api/turn-credentials", authenticate, (req, res) => {
  try {
    const uid = req.authUser.uid;

    // Credentials expire after one hour.
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;

    // Coturn REST API username format: expiry:username
    const username = `${expiresAt}:${uid}`;

    const credential = crypto
      .createHmac("sha1", SHARED_SECRET)
      .update(username)
      .digest("base64");

    return res.json({
      iceServers: [
        {
          urls: TURN_URLS,
          username,
          credential
        }
      ],
      expiresAt
    });

  } catch (error) {
    console.error("TURN credential error:", error);

    return res.status(500).json({
      error: "Unable to generate TURN credentials."
    });
  }
});

app.listen(PORT, () => {
  console.log(`AYNA BOOK TURN server running on port ${PORT}`);
});
