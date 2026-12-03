
/*
 AYNA BOOK AI Gateway

 AI API Key কখনো Browser JavaScript-এ রাখবেন না।
 Backend endpoint: /api/ai
*/

const AI_ENDPOINT = "/api/ai";

export async function askAI(action, input) {

  const allowedActions = [
    "improve",
    "correct",
    "caption",
    "expand",
    "summarize",
    "hashtags",
    "translate"
  ];

  if (!allowedActions.includes(action)) {
    throw new Error("অসমর্থিত AI Action");
  }

  const response = await fetch(AI_ENDPOINT, {
    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    credentials: "same-origin",

    body: JSON.stringify({
      action,
      input: String(input || "").slice(0, 12000)
    })
  });

  let data = {};

  try {
    data = await response.json();
  } catch {
    throw new Error("AI সার্ভারের উত্তর সঠিক নয়।");
  }

  if (!response.ok) {
    throw new Error(
      data.error || `AI Server Error: ${response.status}`
    );
  }

  if (
    typeof data.output !== "string" ||
    !data.output.trim()
  ) {
    throw new Error("AI ফলাফল পাওয়া যায়নি।");
  }

  return data.output;
}
