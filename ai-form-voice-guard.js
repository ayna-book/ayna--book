// ai-form-voice-guard.js
// AYNA BOOK — AI Voice Form Guard (Photo, Gmail, Phone, Password, Re-Password Show/Hide)

(() => {
  const $ = (id) => document.getElementById(id);

  let lastSpoken = "";
  let lastSpokenAt = 0;

  function ensureMessageNode(inputEl, msgId) {
    if (!inputEl) return null;
    let node = $(msgId);
    if (!node) {
      node = document.createElement("div");
      node.id = msgId;
      node.setAttribute("role", "status");
      node.setAttribute("aria-live", "polite");
      node.style.cssText = "font-size:13px;color:#38f2ff;margin-top:4px;min-height:18px;";
      const container = inputEl.closest(".password-wrap") || inputEl;
      container.insertAdjacentElement("afterend", node);
    }
    return node;
  }

  function speakBanglaError(text, force = false) {
    if (!text) return;
    const statusBox = $("authStatus") || $("aiVoiceStatus");
    if (statusBox) {
      statusBox.textContent = "🤖 AI: " + text;
    }

    if (!("speechSynthesis" in window)) return;

    const now = Date.now();
    if (!force && text === lastSpoken && now - lastSpokenAt < 4500) {
      return;
    }

    lastSpoken = text;
    lastSpokenAt = now;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utter.lang = "bn-BD";
      utter.rate = 0.96;

      const voices = window.speechSynthesis.getVoices();
      const bnVoice = voices.find((v) => /^bn/i.test(v.lang));
      if (bnVoice) {
        utter.voice = bnVoice;
      }

      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  // ১. ছবি যাচাই ও প্রিভিউ
  function validatePhoto(speakOnError = false) {
    const input = $("regPhoto");
    const msgEl = ensureMessageNode(input, "aiPhotoFeedback");
    if (!input) return { valid: true };

    const file = input.files?.[0];
    if (!file) {
      if (msgEl) msgEl.textContent = "";
      return { valid: true };
    }

    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      const err = "ছবির ফরম্যাট ভুল হয়েছে। শুধু PNG, JPG অথবা WEBP ছবি দিন।";
      if (msgEl) msgEl.textContent = "❌ " + err;
      if (speakOnError) speakBanglaError(err);
      return { valid: false, error: err };
    }

    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      const err = "ছবির সাইজ ৫ মেগাবাইটের বেশি হয়ে গেছে। অনুগ্রহ করে ছোট ছবি দিন।";
      if (msgEl) msgEl.textContent = "❌ " + err;
      if (speakOnError) speakBanglaError(err);
      return { valid: false, error: err };
    }

    const preview = $("regAvatarPreview");
    if (preview) {
      const reader = new FileReader();
      reader.onload = () => {
        preview.src = reader.result;
        preview.classList.remove("hidden");
        preview.style.display = "block";
      };
      reader.readAsDataURL(file);
    }

    if (msgEl) msgEl.textContent = "✅ ছবি ঠিক আছে।";
    return { valid: true };
  }

  // ২. জিমেইল যাচাই
  function validateEmail(speakOnError = false) {
    const input = $("regEmail");
    const msgEl = ensureMessageNode(input, "aiEmailFeedback");
    if (!input) return { valid: true };

    const value = input.value.trim();
    if (!value) {
      if (msgEl) msgEl.textContent = "";
      return { valid: false, error: "আপনি জিমেইল বা ইমেইল ঠিকানা লেখেননি।" };
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(value)) {
      const err = "জিমেইল ঠিকানা সঠিক নয়। সঠিক ইমেইল ঠিকানা লিখুন।";
      if (msgEl) msgEl.textContent = "❌ " + err;
      if (speakOnError) speakBanglaError(err);
      return { valid: false, error: err };
    }

    const domain = value.split("@")[1].toLowerCase();
    const commonTypos = ["gmil.com", "gmial.com", "gmai.com", "gnail.com", "yaho.com"];
    if (commonTypos.includes(domain)) {
      const err = `ইমেইল ডোমেইনে বানান ভুল মনে হচ্ছে। ${domain} এর বদলে সঠিক ঠিকানা যাচাই করুন।`;
      if (msgEl) msgEl.textContent = "⚠️ " + err;
      if (speakOnError) speakBanglaError(err);
      return { valid: false, error: err };
    }

    if (msgEl) msgEl.textContent = "✅ জিমেইল ঠিকানা ঠিক আছে।";
    return { valid: true };
  }

  // ৩. ফোন নম্বর যাচাই
  function validatePhone(speakOnError = false) {
    const input = $("regPhone");
    const msgEl = ensureMessageNode(input, "aiPhoneFeedback");
    if (!input) return { valid: true };

    const raw = input.value.trim();
    const digits = raw.replace(/\D/g, "");

    if (!raw) {
      if (msgEl) msgEl.textContent = "";
      return { valid: false, error: "আপনি ফোন নম্বর লেখেননি।" };
    }

    if (digits.length < 10 || digits.length > 15) {
      const err = "ফোন নম্বর সঠিক নয়। সঠিক সংখ্যার মোবাইল নম্বর লিখুন।";
      if (msgEl) msgEl.textContent = "❌ " + err;
      if (speakOnError) speakBanglaError(err);
      return { valid: false, error: err };
    }

    if (raw.startsWith("+880") || digits.startsWith("880") || digits.startsWith("01")) {
      const bdNumber = digits.startsWith("880") ? "0" + digits.slice(3) : digits;
      if (bdNumber.length !== 11 || !/^01[3-9]\d{8}$/.test(bdNumber)) {
        const err = "বাংলাদেশের মোবাইল নম্বর সঠিক নয়। ১১ সংখ্যার সঠিক নম্বর লিখুন।";
        if (msgEl) msgEl.textContent = "❌ " + err;
        if (speakOnError) speakBanglaError(err);
        return { valid: false, error: err };
      }
    }

    if (msgEl) msgEl.textContent = "✅ ফোন নম্বর ঠিক আছে।";
    return { valid: true };
  }

  // ৪. পাসওয়ার্ড যাচাই
  function validatePassword(speakOnError = false) {
    const input = $("regPass");
    const msgEl = ensureMessageNode(input, "aiPassFeedback");
    if (!input) return { valid: true };

    const pass = input.value;
    if (!pass) {
      if (msgEl) msgEl.textContent = "";
      return { valid: false, error: "আপনি পাসওয়ার্ড লেখেননি।" };
    }

    if (pass.length < 6) {
      const err = `পাসওয়ার্ড খুব ছোট হয়েছে। এখন ${pass.length} অক্ষর আছে, কমপক্ষে ৬ অক্ষর দিন।`;
      if (msgEl) msgEl.textContent = "❌ " + err;
      if (speakOnError) speakBanglaError(err);
      return { valid: false, error: err };
    }

    if (msgEl) msgEl.textContent = "✅ পাসওয়ার্ড ঠিক আছে।";
    return { valid: true };
  }

  // ৫. রি-পাসওয়ার্ড মিলিয়ে দেখা
  function validateRePassword(speakOnError = false) {
    const passInput = $("regPass");
    const rePassInput = $("regRePass");
    const msgEl = ensureMessageNode(rePassInput, "aiRePassFeedback");
    if (!passInput || !rePassInput) return { valid: true };

    const pass = passInput.value;
    const rePass = rePassInput.value;

    if (!rePass) {
      if (msgEl) msgEl.textContent = "";
      return { valid: false, error: "আপনি রি-পাসওয়ার্ড লেখেননি।" };
    }

    if (pass !== rePass) {
      const err = "পাসওয়ার্ড এবং রি-পাসওয়ার্ড মিলছে না। আবার সঠিক পাসওয়ার্ড লিখুন।";
      if (msgEl) msgEl.textContent = "❌ " + err;
      if (speakOnError) speakBanglaError(err);
      return { valid: false, error: err };
    }

    if (msgEl) msgEl.textContent = "✅ রি-পাসওয়ার্ড মিলে গেছে।";
    return { valid: true };
  }

  // ৫. পাসওয়ার্ড ও রি-পাসওয়ার্ড দেখা / লুকানো
  function setupPasswordVisibilityToggles() {
    const buttons = document.querySelectorAll("[data-toggle-pass]");
    buttons.forEach((btn) => {
      if (btn.dataset.aiToggleBound) return;
      btn.dataset.aiToggleBound = "true";

      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-toggle-pass");
        const input = $(targetId);
        if (!input) return;

        const isHidden = input.type === "password";
        input.type = isHidden ? "text" : "password";
        btn.textContent = isHidden ? "🙈" : "👁️";

        const label = targetId === "regRePass" ? "রি-পাসওয়ার্ড" : "পাসওয়ার্ড";
        speakBanglaError(isHidden ? `${label} দেখানো হচ্ছে` : `${label} লুকানো হয়েছে`, true);
      });
    });
  }

  function bindEvents() {
    setupPasswordVisibilityToggles();

    $("regPhoto")?.addEventListener("change", () => validatePhoto(true));

    $("regEmail")?.addEventListener("input", () => validateEmail(false));
    $("regEmail")?.addEventListener("blur", () => validateEmail(true));

    $("regPhone")?.addEventListener("input", () => validatePhone(false));
    $("regPhone")?.addEventListener("blur", () => validatePhone(true));

    $("regPass")?.addEventListener("input", () => {
      validatePassword(false);
      if ($("regRePass")?.value) validateRePassword(false);
    });
    $("regPass")?.addEventListener("blur", () => validatePassword(true));

    $("regRePass")?.addEventListener("input", () => validateRePassword(false));
    $("regRePass")?.addEventListener("blur", () => validateRePassword(true));

    const form = $("signupForm") || $("aiSmartSignupForm");
    if (form && !form.dataset.aiGuardBound) {
      form.dataset.aiGuardBound = "true";
      form.addEventListener(
        "submit",
        (event) => {
          const results = [
            validatePhoto(false),
            validateEmail(false),
            validatePhone(false),
            validatePassword(false),
            validateRePassword(false)
          ];

          const firstInvalid = results.find((item) => !item.valid);
          if (firstInvalid) {
            event.preventDefault();
            event.stopImmediatePropagation();
            speakBanglaError(firstInvalid.error, true);
          }
        },
        true
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEvents);
  } else {
    bindEvents();
  }
})();