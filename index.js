
/* =====================================================
   AYNA BOOK — LIVEKIT SECURE TOKEN SERVER
   Firebase Cloud Functions v2
   Region: asia-southeast1
===================================================== */

import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

import { onRequest } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";

import { AccessToken } from "livekit-server-sdk";

initializeApp();

const db = getFirestore();

const LIVEKIT_API_KEY = defineSecret("LIVEKIT_API_KEY");
const LIVEKIT_API_SECRET = defineSecret("LIVEKIT_API_SECRET");
const LIVEKIT_URL = defineSecret("LIVEKIT_URL");

export const livekitToken = onRequest(
  {
    region: "asia-southeast1",
    secrets: [
      LIVEKIT_API_KEY,
      LIVEKIT_API_SECRET,
      LIVEKIT_URL
    ],
    timeoutSeconds: 30,
    memory: "256MiB"
  },

  async (req, res) => {
    res.set("Cache-Control", "no-store");

    if (req.method !== "POST") {
      return res.status(405).json({
        error: "POST method required."
      });
    }

    try {
      // 1. Verify Firebase authentication
      const authorization = req.headers.authorization || "";
      const match = authorization.match(/^Bearer (.+)$/);

      if (!match) {
        return res.status(401).json({
          error: "Authentication required."
        });
      }

      const decoded = await getAuth().verifyIdToken(match[1]);
      const uid = decoded.uid;

      // 2. Validate request
      const { roomName, role } = req.body || {};

      if (
        typeof roomName !== "string" ||
        !/^ayna_[A-Za-z0-9_-]{10,128}$/.test(roomName)
      ) {
        return res.status(400).json({
          error: "Invalid room name."
        });
      }

      if (!["publisher", "viewer"].includes(role)) {
        return res.status(400).json({
          error: "Invalid participant role."
        });
      }

      // 3. Confirm the room belongs to an active live stream
      const liveId = roomName.substring(5);

      const liveRef = db.collection("liveStreams").doc(liveId);
      const liveSnapshot = await liveRef.get();

      if (!liveSnapshot.exists) {
        return res.status(404).json({
          error: "Live room not found."
        });
      }

      const live = liveSnapshot.data();

      if (
        live.status !== "live" ||
        live.roomName !== roomName
      ) {
        return res.status(403).json({
          error: "This live room is not active."
        });
      }

      // 4. Only the host may publish
      if (role === "publisher" && live.hostUid !== uid) {
        return res.status(403).json({
          error: "Only the host can publish."
        });
      }

      // 5. Viewers can join only public live streams
      if (
        role === "viewer" &&
        live.visibility !== "public"
      ) {
        return res.status(403).json({
          error: "This live room is not public."
        });
      }

      // 6. Generate short-lived LiveKit token
      const token = new AccessToken(
        LIVEKIT_API_KEY.value(),
        LIVEKIT_API_SECRET.value(),
        {
          identity: uid,
          ttl: "10m"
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
        token: jwt,
        serverUrl: LIVEKIT_URL.value()
      });

    } catch (error) {
      console.error("AYNA LiveKit Token Error:", error);

      return res.status(500).json({
        error: "Unable to create call token."
      });
    }
  }
);
