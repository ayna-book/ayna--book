import express from "express";
import crypto from "node:crypto";
import cors from "cors";

const app = express();

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN
}));

const PORT = process.env.PORT || 3000;
const TURN_SECRET = process.env.TURN_SHARED_SECRET;
const TURN_URLS = (process.env.TURN_URLS || "")
  .split(",")
  .map(url => url.trim())
  .filter(Boolean);

app.get("/api/turn-credentials", (req, res) => {
  try {
    if (!TURN_SECRET || !TURN_URLS.length) {
      return res.status(503).json({
        error: "TURN service is not configured"
      });
    }

    // Credentials ১ ঘণ্টা পর মেয়াদোত্তীর্ণ হবে
    const expiry = Math.floor(Date.now() / 1000) + 3600;

    // Coturn REST API username format
    const username = `${expiry}:${crypto.randomUUID()}`;

    // HMAC-SHA1 password
    const password = crypto
      .createHmac("sha1", TURN_SECRET)
      .update(username)
      .digest("base64");

    res.setHeader("Cache-Control", "no-store");

    return res.json({
      iceServers: [
        {
          urls: TURN_URLS,
          username,
          credential: password
        },
        {
          urls: [
            "stun:stun.l.google.com:19302",
            "stun:stun1.l.google.com:19302"
          ]
        }
      ],
      expiresAt: expiry
    });

  } catch (error) {
    console.error("TURN credentials error:", error);

    return res.status(500).json({
      error: "Unable to create TURN credentials"
    });
  }
});

app.listen(PORT, () => {
  console.log(`TURN credential API running on port ${PORT}`);
});