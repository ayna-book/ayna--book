
/* =========================================================
   AYNA BOOK — ADMIN SETUP
   FILE: admin-setup.js

   কাজ:
   1. Firebase Admin SDK চালু করা
   2. Admin Gmail দিয়ে Firebase user খোঁজা
   3. admin: true Custom Claim সেট করা

   এটি শুধু একবার চালাবেন।
   ========================================================= */

const admin = require("firebase-admin");
const serviceAccount = require("./serviceAccountKey.json");

// ১. এখানে আপনার Admin Gmail বসান
const ADMIN_EMAIL = "YOUR_ADMIN_GMAIL@gmail.com";

// ২. সঠিক Firebase Project যাচাই করুন
const EXPECTED_PROJECT_ID = "ayna-c4ed8";

// ৩. Firebase Admin চালু
if (serviceAccount.project_id !== EXPECTED_PROJECT_ID) {
  console.error("❌ ভুল Firebase Project!");
  console.error("Service Account Project:", serviceAccount.project_id);
  console.error("Expected Project:", EXPECTED_PROJECT_ID);
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// ৪. Admin Claim সেট
async function setupAdmin() {
  try {
    if (
      !ADMIN_EMAIL ||
      ADMIN_EMAIL === "YOUR_ADMIN_GMAIL@gmail.com"
    ) {
      throw new Error("প্রথমে ADMIN_EMAIL-এ আপনার Gmail বসান।");
    }

    const user = await admin.auth().getUserByEmail(ADMIN_EMAIL);

    // আগের Custom Claims অক্ষত রেখে admin যোগ
    const existingClaims = user.customClaims || {};

    await admin.auth().setCustomUserClaims(user.uid, {
      ...existingClaims,
      admin: true
    });

    console.log("✅ AYNA BOOK Admin সফলভাবে সেট হয়েছে!");
    console.log("Email:", user.email);
    console.log("UID:", user.uid);
    console.log("Admin Claim: true");
    console.log("এখন নতুন করে Login করুন বা ID Token Refresh করুন।");

  } catch (error) {
    console.error("❌ Admin Setup ব্যর্থ:", error.message);
    process.exitCode = 1;
  } finally {
    await admin.app().delete();
  }
}

setupAdmin();
