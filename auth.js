const AUTH_KEYS = {
  USERS: "ayna_users_v1",
  SESSION: "ayna_session_v1"
};

let currentMode = "login";

function loadUsers() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEYS.USERS) || "[]");
  } catch {
    return [];
  }
}

function saveUsers(users) {
  localStorage.setItem(AUTH_KEYS.USERS, JSON.stringify(users));
}

function setSession(user) {
  localStorage.setItem(
    AUTH_KEYS.SESSION,
    JSON.stringify({
      name: user.name,
      email: user.email,
      loggedInAt: new Date().toISOString()
    })
  );
}

function showAuthMessage(text, type = "success") {
  const box = document.getElementById("authMessage");
  if (!box) return;
  box.className = `alert ${type === "error" ? "alert-error" : "alert-success"}`;
  box.textContent = text;
}

function switchMode(mode) {
  currentMode = mode;
  const isSignup = mode === "signup";

  document.getElementById("tabLogin")?.classList.toggle("active", !isSignup);
  document.getElementById("tabSignup")?.classList.toggle("active", isSignup);

  const nameField = document.getElementById("nameField");
  const nameInput = document.getElementById("authName");
  if (nameField) nameField.hidden = !isSignup;
  if (nameInput) nameInput.required = isSignup;

  const submitBtn = document.getElementById("authSubmitBtn");
  if (submitBtn) submitBtn.textContent = isSignup ? "অ্যাকাউন্ট তৈরি করুন" : "লগইন করুন";

  const msg = document.getElementById("authMessage");
  if (msg) {
    msg.className = "";
    msg.textContent = "";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("tabLogin")?.addEventListener("click", () => switchMode("login"));
  document.getElementById("tabSignup")?.addEventListener("click", () => switchMode("signup"));

  const authForm = document.getElementById("authForm");
  if (authForm) {
    authForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("authName")?.value.trim() || "";
      const email = document.getElementById("authEmail")?.value.trim().toLowerCase() || "";
      const password = document.getElementById("authPassword")?.value || "";

      if (!email || password.length < 6) {
        showAuthMessage("সঠিক ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।", "error");
        return;
      }

      const users = loadUsers();

      if (currentMode === "signup") {
        const exists = users.some((u) => u.email === email);
        if (exists) {
          showAuthMessage("এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।", "error");
          return;
        }
        const newUser = {
          name: name || email.split("@")[0],
          email,
          password
        };
        users.push(newUser);
        saveUsers(users);
        setSession(newUser);
        showAuthMessage("অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে! হোমে নেওয়া হচ্ছে...");
        setTimeout(() => {
          window.location.href = "./index.html";
        }, 700);
      } else {
        const found = users.find((u) => u.email === email && u.password === password);
        if (!found) {
          showAuthMessage("ইমেইল বা পাসওয়ার্ড সঠিক নয়।", "error");
          return;
        }
        setSession(found);
        showAuthMessage("লগইন সফল হয়েছে! হোমে নেওয়া হচ্ছে...");
        setTimeout(() => {
          window.location.href = "./index.html";
        }, 700);
      }
    });
  }

  document.getElementById("resetDemoBtn")?.addEventListener("click", () => {
    const email = document.getElementById("authEmail")?.value.trim();
    if (!email) {
      showAuthMessage("রিসেট রিকোয়েস্টের আগে ইমেইল বক্সে আপনার ইমেইল লিখুন।", "error");
      return;
    }
    showAuthMessage(`${email} ঠিকানায় পাসওয়ার্ড রিসেট নির্দেশনা পাঠানো হয়েছে (লোকাল মোড)।`);
  });
});