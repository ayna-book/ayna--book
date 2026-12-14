
const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "100kb" }));

const allowedOrigins = [
  "https://ayna-book.github.io"
];

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error("Origin not allowed"));
  }
}));

const serviceAccountJSON =
  process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

if (!serviceAccountJSON) {
  throw new Error("Firebase service account is missing");
}

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(
      JSON.parse(serviceAccountJSON)
    ),
    databaseURL:
      "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app"
  });
}

const db = admin.database();

function generateAynaId() {
  return "AYNA-" +
    crypto.randomBytes(8).toString("hex").toUpperCase();
}

app.get("/", (req, res) => {
  res.json({
    service: "AYNA BOOK API",
    status: "online"
  });
});

app.post("/api/ayna-id", async (req, res) => {
  try {
    const authHeader = req.headers.authorization || "";

    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required"
      });
    }

    const token = authHeader.slice(7);
    const decoded = await admin.auth().verifyIdToken(token);

    const uid = decoded.uid;

    for (let attempt = 0; attempt < 10; attempt++) {
      const aynaId = generateAynaId();
      const idRef = db.ref("aynaIds/" + aynaId);

      const result = await idRef.transaction(
        current => current === null
          ? { uid, createdAt: Date.now() }
          : undefined
      );

      if (result.committed) {
        return res.json({
          success: true,
          aynaId
        });
      }
    }

    return res.status(503).json({
      error: "Could not allocate AYNA ID"
    });

  } catch (error) {
    console.error("AYNA ID error:", error.message);

    return res.status(500).json({
      error: "Server could not allocate AYNA ID"
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("AYNA BOOK API running on port " + PORT);
});
