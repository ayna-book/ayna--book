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
  let statusEl = $("authStatus");
  if (!statusEl) {
    const card = document.querySelector(".auth-card") || document.body;
    statusEl = document.createElement("div");
    statusEl.id = "authStatus";
    statusEl.style.marginTop = "12px";
    statusEl.style.fontWeight = "600";
    card.appendChild(statusEl);
  }
  statusEl.textContent = msg;
  statusEl.style.color = isError ? "#ff6b81" : "#22c55e";
}

function friendlyFirebaseError(err) {
  const code = err?.code || "";
  switch (code) {
    case "auth/email-already-in-use":
      return "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।";
    case "auth/invalid-email":
      return "ইমেইল ঠিকানা সঠিক নয়।";
    case "auth/weak-password":
      return "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।";
    case "auth/user-not-found":
    case "auth/invalid-credential":
    case "auth/wrong-password":
      return "ইমেইল বা পাসওয়ার্ড ভুল হয়েছে। আবার চেষ্টা করুন।";
    case "auth/network-request-failed":
      return "ইন্টারনেট সংযোগে সমস্যা হচ্ছে।";
    case "auth/too-many-requests":
      return "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";
    default:
      return err?.message || "অথেনটিকেশনে সমস্যা হয়েছে।";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = $("loginForm");
  const signupForm = $("signupForm");
  const forgotForm = $("forgotForm");

  const cfg = getFirebaseConfig();
  let auth = null;
  let db = null;

  if (hasValidConfig(cfg)) {
    const app = getApps().length ? getApp() : initializeApp(cfg);
    auth = getAuth(app);
    db = getFirestore(app);
  } else {
    showAuthMessage("⚠️ Firebase Config সেট করা নেই। firebase-config.js পরীক্ষা করুন।", true);
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = ($("loginEmail")?.value || "").trim();
      const password = $("loginPass")?.value || "";

      if (!email || !password) {
        showAuthMessage("❌ ইমেইল এবং পাসওয়ার্ড দিন।", true);
        return;
      }

      if (!auth) {
        showAuthMessage("❌ Firebase Auth সক্রিয় নয়। কনফিগ যোগ করুন।", true);
        return;
      }

      showAuthMessage("🔄 লগইন হচ্ছে...");
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const user = cred.user;
        localStorage.setItem(
          "ayna_session_v1",
          JSON.stringify({
            uid: user.uid,
            name: user.displayName || user.email?.split("@")[0] || "ইউজার",
            email: user.email || email,
            loggedInAt: new Date().toISOString()
          })
        );
        if ($("profileNameDisplay")) $("profileNameDisplay").textContent = user.displayName || "AYNA BOOK User";
        if ($("profileEmailDisplay")) $("profileEmailDisplay").textContent = user.email || email;
        showAuthMessage(`✅ স্বাগতম ${user.displayName || user.email}! লগইন সফল হয়েছে।`, false);
      } catch (err) {
        showAuthMessage("❌ " + friendlyFirebaseError(err), true);
      }
    });
  }

  if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fullName = ($("regName")?.value || "").trim() || "AYNA BOOK User";
      const email = ($("regEmail")?.value || "").trim();
      const phone = ($("regPhone")?.value || "").trim();
      const password = $("regPass")?.value || "";
      const rePassword = $("regRePass")?.value || "";

      if (!email || password.length < 6) {
        showAuthMessage("❌ সঠিক ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।", true);
        return;
      }
      if (rePassword && password !== rePassword) {
        showAuthMessage("❌ পাসওয়ার্ড দুটি মিলছে না।", true);
        return;
      }
      if (!auth) {
        showAuthMessage("❌ Firebase Auth সক্রিয় নয়। কনফিগ যোগ করুন।", true);
        return;
      }

      showAuthMessage("🔄 অ্যাকাউন্ট তৈরি হচ্ছে...");
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (cred.user && fullName) {
          await updateProfile(cred.user, { displayName: fullName });
        }
        if (db && cred.user) {
          try {
            await setDoc(
              doc(db, "users", cred.user.uid),
              {
                uid: cred.user.uid,
                displayName: fullName,
                email: cred.user.email || email,
                phone,
                createdAt: serverTimestamp()
              },
              { merge: true }
            );
          } catch (_) {}
        }
        showAuthMessage(`✅ অ্যাকাউন্ট তৈরি হয়েছে: ${cred.user.email}`, false);
      } catch (err) {
        showAuthMessage("❌ " + friendlyFirebaseError(err), true);
      }
    });
  }

  if (forgotForm) {
    forgotForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = ($("forgotEmail")?.value || "").trim();
      if (!email) {
        showAuthMessage("❌ রিসেট লিংক পাঠাতে ইমেইল দিন।", true);
        return;
      }
      if (!auth) {
        showAuthMessage("❌ Firebase Auth সক্রিয় নয়। কনফিগ যোগ করুন।", true);
        return;
      }
      showAuthMessage("🔄 রিসেট ইমেইল পাঠানো হচ্ছে...");
      try {
        await sendPasswordResetEmail(auth, email);
        showAuthMessage("✅ পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে। ইনবক্স/স্প্যাম চেক করুন।", false);
      } catch (err) {
        showAuthMessage("❌ " + friendlyFirebaseError(err), true);
      }
    });
  }

  if (auth) {
    onAuthStateChanged(auth, (user) => {
      if (user) {
        if ($("profileNameDisplay")) $("profileNameDisplay").textContent = user.displayName || "AYNA BOOK User";
        if ($("profileEmailDisplay")) $("profileEmailDisplay").textContent = user.email || "";
      }
    });
  }
});