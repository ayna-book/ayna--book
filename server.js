
/* ============================================================
   AYNA BOOK ★ GLOBAL SUPER APP
   FILE: server.js
   NODE.JS + FIREBASE ADMIN SDK

   SERVICES:
   1. Firebase Admin Authentication
   2. Cloud Firestore
   3. Account Management
   4. Admin Authorization
   5. User Verification
   6. Health Check

   DATABASE: CLOUD FIRESTORE ONLY
   ============================================================ */

const express = require("express");
const admin = require("firebase-admin");
const cors = require("cors");

const app = express();

app.use(cors({
  origin: [
    "https://ayna-book.github.io",
    "https://ayna-book.firebaseapp.com"
  ]
}));

app.use(express.json({ limit: "1mb" }));


/* ============================================================
   1. FIREBASE ADMIN INITIALIZATION
   ============================================================ */

// Set GOOGLE_APPLICATION_CREDENTIALS to your service
// account JSON path in the server environment.
// Never upload the service account JSON to GitHub.

admin.initializeApp({
  credential: admin.credential.applicationDefault()
});

const auth = admin.auth();
const db = admin.firestore();


/* ============================================================
   2. AUTHENTICATION MIDDLEWARE
   ============================================================ */

async function verifyUser(req, res, next) {

  try {

    const header = req.headers.authorization || "";

    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token missing."
      });
    }

    const token = header.slice(7);

    const decoded = await auth.verifyIdToken(token);

    req.user = decoded;

    next();

  } catch (error) {

    console.error("Token verification:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired login session."
    });

  }

}


/* ============================================================
   3. ADMIN AUTHORIZATION
   ============================================================ */

async function verifyAdmin(req, res, next) {

  try {

    // Admin access requires a server-issued custom claim.
    if (req.user.admin !== true) {

      return res.status(403).json({
        success: false,
        message: "Admin permission required."
      });

    }

    next();

  } catch (error) {

    return res.status(403).json({
      success: false,
      message: "Admin verification failed."
    });

  }

}


/* ============================================================
   4. HEALTH CHECK
   ============================================================ */

app.get("/", (req, res) => {

  res.json({
    success: true,
    app: "AYNA BOOK",
    backend: "ONLINE",
    database: "CLOUD FIRESTORE",
    adminSDK: "CONNECTED"
  });

});


/* ============================================================
   5. CURRENT USER PROFILE
   ============================================================ */

app.get("/api/profile", verifyUser, async (req, res) => {

  try {

    const userDoc = await db
      .collection("users")
      .doc(req.user.uid)
      .get();

    if (!userDoc.exists) {

      return res.status(404).json({
        success: false,
        message: "Profile not found."
      });

    }

    return res.json({
      success: true,
      profile: userDoc.data()
    });

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Profile retrieval failed."
    });

  }

});


/* ============================================================
   6. ADMIN: LIST USERS
   ============================================================ */

app.get(
  "/api/admin/users",
  verifyUser,
  verifyAdmin,
  async (req, res) => {

    try {

      const pageToken = req.query.pageToken || undefined;

      const result = await auth.listUsers(100, pageToken);

      const users = result.users.map(user => ({

        uid: user.uid,
        email: user.email || null,
        displayName: user.displayName || null,
        emailVerified: user.emailVerified,
        disabled: user.disabled,
        creationTime: user.metadata.creationTime,
        lastSignInTime: user.metadata.lastSignInTime

      }));

      return res.json({
        success: true,
        users,
        nextPageToken: result.pageToken || null
      });

    } catch (error) {

      console.error(error);

      return res.status(500).json({
        success: false,
        message: "Could not load users."
      });

    }

  }
);


/* ============================================================
   7. ADMIN: BLOCK / UNBLOCK USER
   ============================================================ */

app.patch(
  "/api/admin/users/:uid/status",
  verifyUser,
  verifyAdmin,
  async (req, res) => {

    try {

      const uid = req.params.uid;

      const disabled = req.body.disabled;

      if (typeof disabled !== "boolean") {

        return res.status(400).json({
          success: false,
          message: "disabled must be true or false."
        });

      }

      if (uid === req.user.uid) {

        return res.status(400).json({
          success: false,
          message: "You cannot disable your own admin account."
        });

      }

      await auth.updateUser(uid, { disabled });

      await db.collection("adminLogs").add({

        adminUid: req.user.uid,
        targetUid: uid,
        action: disabled ? "BLOCK_USER" : "UNBLOCK_USER",
        createdAt: admin.firestore.FieldValue.serverTimestamp()

      });

      return res.json({
        success: true,
        message: disabled
          ? "User blocked successfully."
          : "User unblocked successfully."
      });

    } catch (error) {

      console.error(error);

      return res.status(500).json({
        success: false,
        message: "Account status update failed."
      });

    }

  }
);


/* ============================================================
   8. ADMIN: SET VERIFIED EMAIL
   ============================================================ */

app.patch(
  "/api/admin/users/:uid/verify-email",
  verifyUser,
  verifyAdmin,
  async (req, res) => {

    try {

      const uid = req.params.uid;

      await auth.updateUser(uid, {
        emailVerified: true
      });

      await db.collection("adminLogs").add({

        adminUid: req.user.uid,
        targetUid: uid,
        action: "EMAIL_VERIFIED_BY_ADMIN",
        createdAt: admin.firestore.FieldValue.serverTimestamp()

      });

      return res.json({
        success: true,
        message: "Email verification status updated."
      });

    } catch (error) {

      console.error(error);

      return res.status(500).json({
        success: false,
        message: "Email verification update failed."
      });

    }

  }
);


/* ============================================================
   9. ADMIN: DASHBOARD SUMMARY
   ============================================================ */

app.get(
  "/api/admin/dashboard",
  verifyUser,
  verifyAdmin,
  async (req, res) => {

    try {

      const result = await auth.listUsers(1000);

      const users = result.users;

      return res.json({

        success: true,

        totalUsers: users.length,

        verifiedUsers: users.filter(
          user => user.emailVerified
        ).length,

        disabledUsers: users.filter(
          user => user.disabled
        ).length,

        activeUsers: users.filter(
          user => !user.disabled
        ).length

      });

    } catch (error) {

      console.error(error);

      return res.status(500).json({
        success: false,
        message: "Dashboard data unavailable."
      });

    }

  }
);


/* ============================================================
   10. ERROR HANDLER
   ============================================================ */

app.use((error, req, res, next) => {

  console.error("SERVER ERROR:", error);

  res.status(500).json({
    success: false,
    message: "Internal server error."
  });

});


/* ============================================================
   11. START SERVER
   ============================================================ */

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

  console.log("==================================");
  console.log("AYNA BOOK BACKEND STARTED");
  console.log("PORT:", PORT);
  console.log("AUTHENTICATION: READY");
  console.log("CLOUD FIRESTORE: READY");
  console.log("ADMIN SDK: READY");
  console.log("==================================");

});
