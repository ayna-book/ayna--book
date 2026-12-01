
const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

initializeApp();

const OPENAI_API_KEY = defineSecret("OPENAI_API_KEY");

const ACTIONS = {
  improve: "Improve the writing while preserving its original meaning and language.",
  correct: "Correct spelling and grammar. Preserve the original language.",
  "bn-en": "Translate the text into natural English.",
  "en-bn": "Translate the text into natural Bengali.",
  caption: "Create an engaging social media caption based on the text.",
  expand: "Expand the writing with useful details while preserving its original meaning.",
  translate: "Translate the text into the requested target language."
};

exports.aiWriting = onRequest(
  {
    region: "asia-southeast1",
    cors: true,
    secrets: [OPENAI_API_KEY],
    timeoutSeconds: 120,
    memory: "256MiB"
  },
  async (req, res) => {
    try {
      if (req.method !== "POST") {
        return res.status(405).json({
          error: "Only POST requests are allowed."
        });
      }

      const authorization = req.headers.authorization || "";

      if (!authorization.startsWith("Bearer ")) {
        return res.status(401).json({
          error: "Please sign in first."
        });
      }

      const idToken = authorization.substring(7);
      await getAuth().verifyIdToken(idToken);

      const { action, text = "", targetLanguage = "" } = req.body || {};

      if (!ACTIONS[action]) {
        return res.status(400).json({
          error: "Unsupported AI action."
        });
      }

      if (typeof text !== "string" || text.length > 5000) {
        return res.status(400).json({
          error: "Text must be 5000 characters or less."
        });
      }

      if (action !== "caption" && !text.trim()) {
        return res.status(400).json({
          error: "Please enter some text."
        });
      }

      if (action === "translate") {
        if (
          typeof targetLanguage !== "string" ||
          !targetLanguage.trim() ||
          targetLanguage.length > 80
        ) {
          return res.status(400).json({
            error: "Please select a valid target language."
          });
        }
      }

      let instructions = ACTIONS[action];

      if (action === "translate") {
        instructions += ` Target language: ${targetLanguage}.`;
      }

      const apiKey = OPENAI_API_KEY.value();

      const response = await fetch(
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: "gpt-6.2-astra",
            instructions,
            input: text.trim() || "Write a general positive social media caption.",
            store: false
          })
        }
      );

      const result = await response.json();

      if (!response.ok) {
        console.error("OpenAI API error:", result);

        return res.status(502).json({
          error: "AI service could not process the request."
        });
      }

      const output = result.output_text;

      if (!output) {
        return res.status(502).json({
          error: "AI returned an empty response."
        });
      }

      return res.status(200).json({
        success: true,
        result: output
      });

    } catch (error) {
      console.error("AI Writing Error:", error);

      return res.status(500).json({
        error: "Something went wrong. Please try again."
      });
    }
  }
);
