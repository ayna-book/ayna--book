// auth-firebase.js
// AYNA BOOK — Real Firebase Authentication (Login, Create Account, Reset Password)

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (id) => document.getElementById(id);

function getFirebaseConfig() {
  return window.AYNA_FIREBASE_CONFIG || window.firebaseConfig || null;
}

function hasValidConfig(cfg) {
  return Boolean(
    cfg &&
    cfg.apiKey &&
    !String(cfg.apiKey).startsWith("YOUR_") &&
    cfg.projectId &&
    !String(cfg.projectId).startsWith("YOUR_")
  );
}

function showAuthMessage(msg, isError = false) {
  const statusEl = $("authStatus");
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.style.color = isError ? "#ff6b81" : "#ffe875";
}

function speakBn(text) {
  if (!text || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "bn-BD";
    u.rate = 0.96;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}

function friendlyFirebaseError(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/email-already-in-use":
      return "এই জিমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।";
    case "auth/invalid-email":
      return "জিমেইল বা ইমেইল ঠিকানা সঠিক নয়।";
    case "auth/weak-password":
      return "পাসওয়ার্ড খুব দুর্বল। কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।";
    case "auth/user-not-found":
    case "auth/invalid-credential":
      return "ইমেইল বা পাসওয়ার্ড ভুল হয়েছে। আবার চেষ্টা করুন।";
    case "auth/wrong-password":
      return "পাসওয়ার্ড ভুল হয়েছে।";
    case "auth/network-request-failed":
      return "ইন্টারনেট সংযোগে সমস্যা হচ্ছে। নেটওয়ার্ক পরীক্ষা করুন।";
    case "auth/too-many-requests":
      return "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";
    default:
      return err?.message || "Firebase Authentication ত্রুটি হয়েছে।";
  }
}

(() => {
  const cfg = getFirebaseConfig();

  if (!hasValidConfig(cfg)) {
    const missingMsg =
      "⚠️ Firebase Config পাওয়া যায়নি বা `YOUR_FIREBASE_API_KEY` বসানো আছে। `firebase-config.js`-এ আপনার আসল Firebase কনফিগারেশন দিন।";
    showAuthMessage(missingMsg, true);
    return;
  }

  const app = getApps().length ? getApp() : initializeApp(cfg);
  const auth = getAuth(app);
  const db = getFirestore(app);

  // ১. লগইন ফর্ম হ্যান্ডলার
  const loginForm = $("loginForm");
  if (loginForm && !loginForm.dataset.fbLoginBound) {
    loginForm.dataset.fbLoginBound = "true";
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = ($("loginEmail")?.value || "").trim();
      const password = $("loginPass")?.value || "";

      if (!email || !password) {
        const m = "জিমেইল এবং পাসওয়ার্ড দিন।";
        showAuthMessage("❌ " + m, true);
        speakBn(m);
        return;
      }

      showAuthMessage("🔄 লগইন হচ্ছে...");
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const user = cred.user;
        const okMsg = `✅ স্বাগতম ${user.displayName || user.email}! লগইন সফল হয়েছে।`;
        showAuthMessage(okMsg, false);
        speakBn("লগইন সফল হয়েছে।");

        if ($("profileNameDisplay")) {
          $("profileNameDisplay").textContent = user.displayName || "AYNA BOOK User";
        }
        if ($("profileEmailDisplay")) {
          $("profileEmailDisplay").textContent = user.email || email;
        }
      } catch (err) {
        const msg = friendlyFirebaseError(err);
        showAuthMessage("❌ " + msg, true);
        speakBn(msg);
      }
    });
  }

  // ২. নতুন অ্যাকাউন্ট তৈরি ফর্ম হ্যান্ডলার
  const signupForm = $("signupForm");
  if (signupForm && !signupForm.dataset.fbSignupBound) {
    signupForm.dataset.fbSignupBound = "true";
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const fullName = ($("regName")?.value || "").trim() || "AYNA BOOK User";
      const email = ($("regEmail")?.value || "").trim();
      const phone = ($("regPhone")?.value || "").trim();
      const password = $("regPass")?.value || "";
      const rePassword = $("regRePass")?.value || "";

      if (!email) {
        const m = "জিমেইল ঠিকানা লিখুন।";
        showAuthMessage("❌ " + m, true);
        speakBn(m);
        return;
      }
      if (password.length < 6) {
        const m = "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।";
        showAuthMessage("❌ " + m, true);
        speakBn(m);
        return;
      }
      if (rePassword && password !== rePassword) {
        const m = "পাসওয়ার্ড ও রি-পাসওয়ার্ড মিলছে না।";
        showAuthMessage("❌ " + m, true);
        speakBn(m);
        return;
      }

      showAuthMessage("🔄 নতুন অ্যাকাউন্ট তৈরি হচ্ছে...");
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const user = cred.user;

        await updateProfile(user, { displayName: fullName });

        try {
          await setDoc(doc(db, "users", user.uid), {
            uid: user.uid,
            displayName: fullName,
            email: user.email || email,
            phone,
            createdAt: serverTimestamp()
          }, { merge: true });
        } catch (_) {}

        const okMsg = `✅ অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে! (${user.email})`;
        showAuthMessage(okMsg, false);
        speakBn("আপনার অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।");

        if ($("profileNameDisplay")) $("profileNameDisplay").textContent = fullName;
        if ($("profileEmailDisplay")) $("profileEmailDisplay").textContent = user.email || email;
      } catch (err) {
        const msg = friendlyFirebaseError(err);
        showAuthMessage("❌ " + msg, true);
        speakBn(msg);
      }
    });
  }

  // ৩. পাসওয়ার্ড রিসেট ফর্ম হ্যান্ডলার
  const forgotForm = $("forgotForm");
  if (forgotForm && !forgotForm.dataset.fbForgotBound) {
    forgotForm.dataset.fbForgotBound = "true";
    forgotForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = ($("forgotEmail")?.value || "").trim();
      if (!email) {
        showAuthMessage("❌ রিসেট লিংক পাঠাতে জিমেইল দিন।", true);
        return;
      }
      showAuthMessage("🔄 রিসেট ইমেইল পাঠানো হচ্ছে...");
      try {
        await sendPasswordResetEmail(auth, email);
        const msg = "✅ পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে। আপনার ইনবক্স বা স্প্যাম চেক করুন।";
        showAuthMessage(msg, false);
        speakBn("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
      } catch (err) {
        const msg = friendlyFirebaseError(err);
        showAuthMessage("❌ " + msg, true);
        speakBn(msg);
      }
    });
  }

  // ৪. বর্তমান লগইন অবস্থা পর্যবেক্ষণ
  onAuthStateChanged(auth, (user) => {
    if (user) {
      if ($("profileNameDisplay")) {
        $("profileNameDisplay").textContent = user.displayName || "AYNA BOOK User";
      }
      if ($("profileEmailDisplay")) {
        $("profileEmailDisplay").textContent = user.email || "";
      }
      showAuthMessage(`🔐 লগইন অবস্থায় আছেন: ${user.email || user.uid}`, false);
    }
  });
})();