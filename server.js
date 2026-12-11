
import express from "express";
import admin from "firebase-admin";
import { AccessToken } from "livekit-server-sdk";

const app = express();

app.use(express.json({ limit: "20kb" }));

// ======================================
// ENVIRONMENT CONFIGURATION
// ======================================

const PORT = process.env.PORT || 3000;

const LIVEKIT_URL = process.env.LIVEKIT_URL;
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY;
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET;

// ======================================
// CHECK REQUIRED CONFIGURATION
// ======================================

const requiredVariables = [
  "LIVEKIT_URL",
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET"
];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    console.error(`Missing environment variable: ${variable}`);
    process.exit(1);
  }
}

// ======================================
// FIREBASE ADMIN INITIALIZATION
// ======================================

if (!admin.apps.length) {
  const serviceAccountJSON =
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  if (serviceAccountJSON) {
    const serviceAccount = JSON.parse(serviceAccountJSON);

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  } else {
    // Use Application Default Credentials
    // on Google Cloud services.
    admin.initializeApp({
      credential: admin.credential.applicationDefault()
    });
  }
}

const firestore = admin.firestore();


// ======================================
// AUTHENTICATION MIDDLEWARE
// ======================================

async function verifyFirebaseUser(req, res, next) {
  try {
    const authorization = req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Firebase Authentication Token প্রয়োজন।"
      });
    }

    const idToken = authorization.substring(7);

    const decodedToken =
      await admin.auth().verifyIdToken(idToken);

    req.user = decodedToken;

    next();

  } catch (error) {
    console.error("Firebase authentication error:", error.message);

    return res.status(401).json({
      error: "আপনার Login যাচাই করা যায়নি। আবার Login করুন।"
    });
  }
}


// ======================================
// VALIDATE ROOM NAME
// ======================================

function getLiveDocumentId(roomName) {
  if (typeof roomName !== "string") {
    return null;
  }

  if (!/^ayna_[A-Za-z0-9_-]{10,100}$/.test(roomName)) {
    return null;
  }

  return roomName.substring(5);
}


// ======================================
// VERIFY LIVE DOCUMENT
// ======================================

async function verifyLiveRoom(roomName, userId, role) {
  const liveId = getLiveDocumentId(roomName);

  if (!liveId) {
    throw new Error("সঠিক Live Room পাওয়া যায়নি।");
  }

  const liveRef = firestore
    .collection("liveStreams")
    .doc(liveId);

  const snapshot = await liveRef.get();

  if (!snapshot.exists) {
    throw new Error("এই Live পাওয়া যায়নি।");
  }

  const live = snapshot.data();

  if (live.roomName !== roomName) {
    throw new Error("Live Room যাচাই ব্যর্থ হয়েছে।");
  }

  if (
    live.status !== "live" ||
    live.visibility !== "public"
  ) {
    throw new Error("এই Live বর্তমানে চালু নেই।");
  }

  if (role === "publisher") {
    if (live.hostUid !== userId) {
      throw new Error(
        "শুধু Live Host সম্প্রচার শুরু করতে পারবেন।"
      );
    }
  }

  if (role === "viewer") {
    if (live.hostUid === userId) {
      throw new Error(
        "Host হিসেবে নিজের Live দেখার প্রয়োজন নেই।"
      );
    }
  }

  return live;
}


// ======================================
// GENERATE LIVEKIT TOKEN
// ======================================

async function createLiveKitToken({
  identity,
  displayName,
  roomName,
  role
}) {
  const token = new AccessToken(
    LIVEKIT_API_KEY,
    LIVEKIT_API_SECRET,
    {
      identity,
      name: displayName,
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

  return await token.toJwt();
}


// ======================================
// LIVEKIT TOKEN API
// ======================================

app.post(
  "/api/livekit-token",
  verifyFirebaseUser,
  async (req, res) => {

    try {
      const { roomName, role } = req.body;

      const userId = req.user.uid;

      if (
        typeof roomName !== "string" ||
        !["publisher", "viewer"].includes(role)
      ) {
        return res.status(400).json({
          error: "সঠিক Room Name অথবা Role দেওয়া হয়নি।"
        });
      }

      // Check Firestore live document.
      const live = await verifyLiveRoom(
        roomName,
        userId,
        role
      );

      const displayName =
        req.user.name || "AYNA BOOK User";

      const token = await createLiveKitToken({
        identity: userId,
        displayName,
        roomName,
        role
      });

      return res.status(200).json({
        success: true,
        token,
        serverUrl: LIVEKIT_URL,
        role,
        liveId: live.roomName.substring(5)
      });

    } catch (error) {
      console.error("LiveKit token error:", error.message);

      return res.status(403).json({
        error: error.message || "Live Token তৈরি করা যায়নি।"
      });
    }
  }
);


// ======================================
// HEALTH CHECK
// ======================================

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    service: "AYNA BOOK Live Server",
    status: "running"
  });
});


// ======================================
// ERROR HANDLER
// ======================================

app.use((error, req, res, next) => {
  console.error("Server error:", error);

  res.status(500).json({
    error: "সার্ভারে সমস্যা হয়েছে। পরে চেষ্টা করুন।"
  });
});


// ======================================
// START SERVER
// ======================================

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `AYNA BOOK Live Server running on port ${PORT}`
  );
});
