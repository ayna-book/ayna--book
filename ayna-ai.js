/* =====================================================
   AYNA BOOK — SMART AI ASSISTANT MODULE
   FILE: ayna-ai.js (অথবা app.js-এ যুক্ত করুন)
   ===================================================== */

export const AYNA_AI = {
  // লাইভ AI API ব্যবহার করতে চাইলে এখানে আপনার সার্ভার/প্রক্সি এন্ডপয়েন্ট দিন
  apiEndpoint: "",

  // ব্যবহারকারীর প্রশ্ন অনুযায়ী উত্তর তৈরি
  async ask(prompt) {
    const cleanPrompt = String(prompt || "").trim();
    if (!cleanPrompt) {
      return "অনুগ্রহ করে আপনার প্রশ্নটি লিখুন।";
    }

    // ১. যদি লাইভ API এন্ডপয়েন্ট সেট করা থাকে, তবে সেটি কল করবে
    if (this.apiEndpoint) {
      try {
        const res = await fetch(this.apiEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: cleanPrompt })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.reply) return data.reply;
        }
      } catch (err) {
        console.warn("AYNA AI API fallback:", err);
      }
    }

    // ২. বিল্ট-ইন স্মার্ট ফলব্যাক রেসপন্স (API ছাড়াই কাজ করবে)
    const lower = cleanPrompt.toLowerCase();

    if (lower.includes("পোস্ট") || lower.includes("post")) {
      return (
        "✨ প্রস্তাবিত পোস্ট:\n\n" +
        "মানুষের পাশে দাঁড়ানোই প্রকৃত মানবতা। আসুন জ্ঞান, সহমর্মিতা ও ভালোবাসা ছড়িয়ে দিই—আয়না বুকের প্রতিটি পাতা হোক আলোর পথচলা! 🌟📚\n" +
        "#AynaBook #Humanity #Inspiration"
      );
    }

    if (lower.includes("কৃষি") || lower.includes("ফসল") || lower.includes("আবহাওয়া")) {
      return (
        "🌱 কৃষি পরামর্শ:\n" +
        "• সকাল বা বিকেলে সেচ দিন যাতে বাষ্পীভবন কম হয়।\n" +
        "• জৈব সার ব্যবহারে মাটির উর্বরতা দীর্ঘদিন ভালো থাকে।\n" +
        "• পোকামাকড় দমনে নিয়মিত পাতার নিচ পর্যবেক্ষণ করুন।"
      );
    }

    if (lower.includes("ইংরেজি") || lower.includes("শিক্ষা") || lower.includes("study")) {
      return (
        "📘 ইংরেজি অনুশীলন টিপস:\n" +
        "• প্রতিদিন ৫টি নতুন শব্দ শিখে সেগুলো দিয়ে বাক্য তৈরি করুন।\n" +
        "• আয়নার সামনে দাঁড়িয়ে ২ মিনিট ইংরেজিতে কথা বলার চেষ্টা করুন।\n" +
        "• ছোট অনুচ্ছেদ পড়ে নিজে বাংলা থেকে ইংরেজিতে অনুবাদ করুন।"
      );
    }

    if (lower.includes("জন্মদিন") || lower.includes("birthday")) {
      return "🎉 শুভ জন্মদিন আয়না বুক! মানবতার কল্যাণে আপনাদের পথচলা আরও উজ্জ্বল ও সমৃদ্ধ হোক।";
    }

    return `🤖 AYNA AI: আপনার বার্তাটি পেয়েছি — "${cleanPrompt}"। আপনি চাইলে আমাকে পোস্ট লিখতে, কৃষি পরামর্শ দিতে বা শিক্ষা বিষয়ে সাহায্য করতে বলতে পারেন।`;
  },

  // চ্যাট বাবল যোগ করার হেল্পার
  appendMessage(container, text, role = "ai") {
    if (!container) return;
    const bubble = document.createElement("div");
    bubble.className = role === "user" ? "chat-message mine" : "chat-message";
    bubble.textContent = text;
    bubble.style.whiteSpace = "pre-line";
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
  },

  // UI ইভেন্টগুলো যুক্ত করা
  init() {
    window.AYNA_AI = this;

    const aiForm = document.getElementById("aiForm");
    const aiPrompt = document.getElementById("aiPrompt");
    const aiConversation = document.getElementById("aiConversation");
    const aiPostAssist = document.getElementById("aiPostAssist");
    const postText = document.getElementById("postText");
    const postStatus = document.getElementById("postStatus");

    // কুইক প্রম্পট বাটন
    document.querySelectorAll("[data-ai-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (aiPrompt) {
          aiPrompt.value = btn.dataset.aiPrompt || "";
          aiPrompt.focus();
        }
      });
    });

    // AI চ্যাট ফর্ম সাবমিট
    if (aiForm && aiPrompt && aiConversation) {
      aiForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const prompt = aiPrompt.value.trim();
        if (!prompt) return;

        this.appendMessage(aiConversation, prompt, "user");
        aiPrompt.value = "";

        const thinking = document.createElement("div");
        thinking.className = "chat-message";
        thinking.textContent = "AYNA AI চিন্তা করছে...";
        aiConversation.appendChild(thinking);
        aiConversation.scrollTop = aiConversation.scrollHeight;

        const reply = await this.ask(prompt);
        thinking.textContent = reply;
        thinking.style.whiteSpace = "pre-line";
        aiConversation.scrollTop = aiConversation.scrollHeight;
      });
    }

    // হোম ফিডের "AI Assist" বাটন
    if (aiPostAssist && postText) {
      aiPostAssist.addEventListener("click", async () => {
        const seed = postText.value.trim() || "আয়না বুকের জন্য একটি পোস্ট";
        if (postStatus) postStatus.textContent = "✨ AYNA AI পোস্ট তৈরি করছে...";
        const suggestion = await this.ask(seed);
        postText.value = suggestion;
        postText.focus();
        if (postStatus) postStatus.textContent = "✨ পোস্ট তৈরি হয়েছে! চাইলে এডিট করে Publish করুন।";
      });
    }
  }
};

// DOM লোড হলে স্বয়ংক্রিয়ভাবে চালু হবে
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => AYNA_AI.init());
} else {
  AYNA_AI.init();
}