
"use strict";

/* =========================================================
   AYNA BOOK - SECURE BACKEND API
   Node.js 20+
   Firebase Admin + Gemini AI
   ========================================================= */

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
const crypto = require("crypto");
const rateLimit = require("express-rate-limit");

const app = express();

const PORT = Number(process.env.PORT || 3000);
const APP_NAME = process.env.APP_NAME || "AYNA BOOK";

app.disable("x-powered-by");
app.set("trust proxy", 1);

/* =========================================================
   1. SECURITY CONFIGURATION
   ========================================================= */

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=()");
  next();
});

const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  "https://ayna-book.github.io"
)
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Origin not allowed"));
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: false
}));

app.use(express.json({
  limit: process.env.MAX_REQUEST_BODY_SIZE || "1mb"
}));

app.use(express.urlencoded({
  extended: false,
  limit: "100kb"
}));

/* =========================================================
   2. RATE LIMITING
   ========================================================= */

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    error: "অনেক বেশি অনুরোধ হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।"
  }
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    error: "AI ব্যবহারের সীমা অতিক্রম হয়েছে। পরে চেষ্টা করুন।"
  }
});

app.use(generalLimiter);

/* =========================================================
   3. FIREBASE ADMIN INITIALIZATION
   ========================================================= */

const serviceAccountJSON =
  process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

if (!serviceAccountJSON) {
  throw new Error(
    "FIREBASE_SERVICE_ACCOUNT_JSON environment variable is missing."
  );
}

let serviceAccount;

try {
  serviceAccount = JSON.parse(serviceAccountJSON);
} catch {
  throw new Error("Firebase service account JSON is invalid.");
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL:
      "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app"
  });
}

const db = admin.database();
const firebaseAuth = admin.auth();

/* =========================================================
   4. AUTHENTICATION MIDDLEWARE
   ========================================================= */

async function verifyUser(req, res, next) {
  try {
    const authorization = req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        error: "লগইন প্রয়োজন।"
      });
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        error: "Authentication token পাওয়া যায়নি।"
      });
    }

    const decoded = await firebaseAuth.verifyIdToken(token);

    if (decoded.disabled) {
      return res.status(403).json({
        success: false,
        error: "অ্যাকাউন্ট নিষ্ক্রিয়।"
      });
    }

    req.user = decoded;
    next();

  } catch (error) {
    console.error("Authentication error:", error.message);

    return res.status(401).json({
      success: false,
      error: "লগইন যাচাই করা যায়নি। আবার লগইন করুন।"
    });
  }
}

/* =========================================================
   5. HEALTH CHECK
   ========================================================= */

app.get("/", (req, res) => {
  res.json({
    service: APP_NAME + " API",
    status: "online",
    version: "1.0.0",
    timestamp: new Date().toISOString()
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    server: "online",
    firebase: admin.apps.length > 0,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

/* =========================================================
   6. UNIQUE AYNA ID GENERATOR
   ========================================================= */

function generateAynaId() {
  return "AYNA-" +
    crypto.randomBytes(8).toString("hex").toUpperCase();
}

app.post("/api/ayna-id", verifyUser, async (req, res) => {
  try {
    const uid = req.user.uid;

    const existing = await db.ref("users/" + uid + "/aynaId").get();

    if (existing.exists()) {
      return res.json({
        success: true,
        aynaId: existing.val(),
        existing: true
      });
    }

    for (let attempt = 0; attempt < 10; attempt++) {
      const aynaId = generateAynaId();

      const idRef = db.ref("aynaIds/" + aynaId);

      const result = await idRef.transaction(current => {
        return current === null
          ? {
              uid,
              createdAt: Date.now()
            }
          : undefined;
      });

      if (result.committed) {
        await db.ref("users/" + uid).update({
          aynaId,
          aynaIdCreatedAt: Date.now()
        });

        return res.json({
          success: true,
          aynaId,
          existing: false
        });
      }
    }

    return res.status(503).json({
      success: false,
      error: "AYNA ID তৈরি করা সম্ভব হয়নি।"
    });

  } catch (error) {
    console.error("AYNA ID error:", error.message);

    return res.status(500).json({
      success: false,
      error: "সার্ভারে সমস্যা হয়েছে।"
    });
  }
});

/* =========================================================
   7. GEMINI AI ASSISTANT
   ========================================================= */

app.post(
  "/api/ai/assistant",
  aiLimiter,
  verifyUser,
  async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(503).json({
          success: false,
          error: "AI API এখনো কনফিগার করা হয়নি।"
        });
      }

      const message = req.body.message;

      if (typeof message !== "string" ||
          message.trim().length === 0 ||
          message.length > 10000) {
        return res.status(400).json({
          success: false,
          error: "সঠিক AI বার্তা লিখুন। সর্বোচ্চ ১০,০০০ অক্ষর।"
        });
      }

      const model =
        process.env.GEMINI_MODEL || "gemini-2.5-flash";

      const endpoint =
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(model) +
        ":generateContent";

      const controller = new AbortController();

      const timeout = setTimeout(
        () => controller.abort(),
        30000
      );

      let response;

      try {
        response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text:
                  "You are AYNA BOOK AI Assistant. " +
                  "Help users safely, accurately and respectfully. " +
                  "Support Bengali and other languages. " +
                  "Do not claim that an action was completed unless " +
                  "the relevant system confirms it."
              }]
            },
            contents: [{
              role: "user",
              parts: [{
                text: message.trim()
              }]
            }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 2048
            }
          }),
          signal: controller.signal
        });

      } finally {
        clearTimeout(timeout);
      }

      const data = await response.json();

      if (!response.ok) {
        console.error(
          "Gemini API error:",
          response.status,
          data.error?.message || "Unknown error"
        );

        return res.status(502).json({
          success: false,
          error: "AI সেবা থেকে উত্তর পাওয়া যায়নি। পরে চেষ্টা করুন।"
        });
      }

      const answer = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

      if (!answer) {
        return res.status(502).json({
          success: false,
          error: "AI কোনো উত্তর তৈরি করতে পারেনি।"
        });
      }

      return res.json({
        success: true,
        answer,
        model,
        provider: "Google Gemini",
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error("AI assistant error:", error.message);

      const timeoutError = error.name === "AbortError";

      return res.status(timeoutError ? 504 : 500).json({
        success: false,
        error: timeoutError
          ? "AI উত্তর দিতে বেশি সময় নিচ্ছে। আবার চেষ্টা করুন।"
          : "AI সেবায় সাময়িক সমস্যা হয়েছে।"
      });
    }
  }
);

/* =========================================================
   8. GLOBAL ERROR HANDLER
   ========================================================= */

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "API endpoint পাওয়া যায়নি।"
  });
});

app.use((error, req, res, next) => {
  console.error("Server error:", error.message);

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    success: false,
    error: "সার্ভারে অপ্রত্যাশিত সমস্যা হয়েছে।"
  });
});

/* =========================================================
   9. START SERVER
   ========================================================= */

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(
      `${APP_NAME} API running on port ${PORT}`
    );
  });
}

module.exports = app;
