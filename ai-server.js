
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

const db = getFirestore();
const OPENAI_API_KEY = defineSecret("OPENAI_API_KEY");

exports.aynaAiReply = onCall(
  {
    region: "us-central1",
    secrets: [OPENAI_API_KEY],
    timeoutSeconds: 60,
    memory: "256MiB"
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        "unauthenticated",
        "AI ব্যবহার করতে আগে লগইন করুন।"
      );
    }

    if (request.auth.token.email_verified !== true) {
      throw new HttpsError(
        "failed-precondition",
        "আগে আপনার ইমেইল ভেরিফাই করুন।"
      );
    }

    const message = String(request.data?.message || "").trim();

    if (!message) {
      throw new HttpsError("invalid-argument", "আপনার প্রশ্ন লিখুন।");
    }

    if (message.length > 5000) {
      throw new HttpsError(
        "invalid-argument",
        "প্রশ্ন সর্বোচ্চ ৫০০০ অক্ষরের হতে পারবে।"
      );
    }

    // প্রতি ব্যবহারকারীর জন্য দিনে সর্বোচ্চ ৪০টি AI অনুরোধ
    const uid = request.auth.uid;
    const today = new Date().toISOString().slice(0, 10);
    const usageRef = db.collection("ai_usage").doc(uid);

    await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(usageRef);
      const data = snapshot.exists ? snapshot.data() : {};
      const count = data.day === today ? (data.count || 0) : 0;

      if (count >= 40) {
        throw new HttpsError(
          "resource-exhausted",
          "আজকের AI ব্যবহারের সীমা শেষ হয়েছে।"
        );
      }

      transaction.set(
        usageRef,
        {
          day: today,
          count: count + 1,
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
    });

    try {
      const apiResponse = await fetch(
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${OPENAI_API_KEY.value()}`
          },
          body: JSON.stringify({
            model: "gpt-6.2-astra",
            instructions:
              "You are AYNA BOOK AI assistant. Help users safely and accurately. " +
              "Reply in Bengali when the user writes Bengali. Reply in the user's language. " +
              "Do not invent facts. Keep answers clear and useful.",
            input: message,
            max_output_tokens: 1000
          })
        }
      );

      const result = await apiResponse.json();

      if (!apiResponse.ok) {
        console.error("OpenAI API error:", result);
        throw new Error("AI provider request failed");
      }

      const answer = String(result.output_text || "").trim();

      if (!answer) {
        throw new Error("AI returned an empty response");
      }

      return {
        success: true,
        answer,
        model: "gpt-6.2-astra"
      };
    } catch (error) {
      console.error("AYNA AI error:", error);

      throw new HttpsError(
        "internal",
        "এই মুহূর্তে AI উত্তর দিতে পারছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।"
      );
    }
  }
);
