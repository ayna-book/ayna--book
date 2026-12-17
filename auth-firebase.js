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
const SESSION_KEY = "ayna_session_v1";
const USERS_KEY = "ayna_registered_users_v1";

function getConfig() {
  return window.AYNA_FIREBASE_CONFIG || window.firebaseConfig || null;
}

function isValidConfig(cfg) {
  return Boolean(
    cfg &&
      cfg.apiKey &&
      !String(cfg.apiKey).startsWith("YOUR_") &&
      cfg.projectId &&
      !String(cfg.projectId).startsWith("YOUR_")
  );
}

function writeStatus(message, type = "normal") {
  let el = $("authStatus");
  if (!el) {
    el = document.createElement("div");
    el.id = "authStatus";
    (document.querySelector(".auth-box") || document.body).appendChild(el);
  }
  el.className = `status-box ${type === "err" ? "err" : type === "ok" ? "ok" : ""}`;
  el.textContent = message;
}

function paintUser(name, email) {
  if ($("profileNameDisplay")) $("profileNameDisplay").textContent = name || "অতিথি ইউজার";
  if ($("profileEmailDisplay")) $("profileEmailDisplay").textContent = email || "লগইন করা নেই";
}

function saveSession(data) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } catch (_) {}
}

function readUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveUsers(list) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(list));
  } catch (_) {}
}

function deriveNameFromEmail(email) {
  if (email === "mahbub.uk.cox@gmail.com") return "Mohammed Mahbub Alam";
  const prefix = (email || "").split("@")[0] || "AYNA BOOK User";
  return prefix;
}

function friendlyError(err) {
  const code = err?.code || "";
  if (code.includes("email-already-in-use")) return "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। লগইন করুন।";
  if (code.includes("invalid-email")) return "ইমেইল ঠিকানা সঠিক নয়।";
  if (code.includes("weak-password")) return "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।";
  if (
    code.includes("invalid-credential") ||
    code.includes("user-not-found") ||
    code.includes("wrong-password")
  ) {
    return "ইমেইল বা পাসওয়ার্ড সঠিক নয়।";
  }
  if (code.includes("network-request-failed")) return "ইন্টারনেট সংযোগে সমস্যা হচ্ছে।";
  return err?.message || "অথেনটিকেশনে সমস্যা হয়েছে।";
}

function bootAuth() {
  const cfg = getConfig();
  let auth = null;
  let db = null;

  if (isValidConfig(cfg)) {
    try {
      const app = getApps().length ? getApp() : initializeApp(cfg);
      auth = getAuth(app);
      db = getFirestore(app);
      writeStatus("Firebase Auth সক্রিয় আছে। লগইন বা রেজিস্ট্রেশন করুন।", "ok");
    } catch (_) {
      writeStatus("Firebase চালু করা যায়নি—লোকাল সেশন মোড সক্রিয় রয়েছে।", "normal");
    }
  } else {
    writeStatus("লোকাল অ্যাকাউন্ট মোড সক্রিয়। লগইন করলে সক্রিয় প্রোফাইলে নাম ও জিমেইল দেখাবে।", "normal");
  }

  // কেবল প্রকৃত সংরক্ষিত সেশন থাকলেই প্রোফাইল দেখাবে
  try {
    const existing = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (existing && existing.email) {
      paintUser(existing.name || deriveNameFromEmail(existing.email), existing.email);
    } else {
      paintUser("অতিথি ইউজার", "লগইন করা নেই");
    }
  } catch (_) {
    paintUser("অতিথি ইউজার", "লগইন করা নেই");
  }

  // লগইন সাবমিট
  const loginForm = $("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const email = ($("loginEmail")?.value || "").trim().toLowerCase();
      const password = $("loginPass")?.value || "";

      if (!email || !password) {
        writeStatus("❌ জিমেইল/ইমেইল এবং পাসওয়ার্ড লিখুন।", "err");
        return;
      }

      writeStatus("🔄 লগইন যাচাই করা হচ্ছে...", "normal");

      if (auth) {
        try {
          const cred = await signInWithEmailAndPassword(auth, email, password);
          const u = cred.user;
          const displayName = u.displayName || deriveNameFromEmail(email);
          saveSession({
            uid: u.uid,
            name: displayName,
            email: u.email || email,
            provider: "firebase",
            at: new Date().toISOString()
          });
          paintUser(displayName, u.email || email);
          writeStatus(`✅ লগইন সফল! স্বাগতম ${displayName} (${u.email || email})।`, "ok");
        } catch (err) {
          writeStatus("❌ " + friendlyError(err), "err");
        }
        return;
      }

      const users = readUsers();
      let matched = users.find((u) => u.email === email);
      if (!matched) {
        if (password.length < 6) {
          writeStatus("❌ পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।", "err");
          return;
        }
        matched = { name: deriveNameFromEmail(email), email, password };
        users.push(matched);
        saveUsers(users);
      } else if (matched.password !== password) {
        writeStatus("❌ পাসওয়ার্ড মিলছে না। আবার চেষ্টা করুন।", "err");
        return;
      }

      const finalName = matched.name || deriveNameFromEmail(email);
      saveSession({
        uid: "local-" + Date.now(),
        name: finalName,
        email: matched.email,
        provider: "local",
        at: new Date().toISOString()
      });
      paintUser(finalName, matched.email);
      writeStatus(`✅ লগইন সফল! স্বাগতম ${finalName} (${matched.email})।`, "ok");
    });
  }

  // রেজিস্ট্রেশন সাবমিট
  const signupForm = $("signupForm");
  if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const email = ($("regEmail")?.value || "").trim().toLowerCase();
      const fullName = ($("regName")?.value || "").trim() || deriveNameFromEmail(email);
      const phone = ($("regPhone")?.value || "").trim();
      const password = $("regPass")?.value || "";
      const rePass = $("regRePass")?.value || "";

      if (!email) {
        writeStatus("❌ সঠিক ইমেইল ঠিকানা লিখুন।", "err");
        return;
      }
      if (password.length < 6) {
        writeStatus("❌ পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।", "err");
        return;
      }
      if (rePass && password !== rePass) {
        writeStatus("❌ পাসওয়ার্ড দুটি মিলছে না।", "err");
        return;
      }

      writeStatus("🔄 নতুন অ্যাকাউন্ট তৈরি হচ্ছে...", "normal");

      if (auth) {
        try {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          const u = cred.user;
          await updateProfile(u, { displayName: fullName });
          if (db) {
            try {
              await setDoc(
                doc(db, "users", u.uid),
                {
                  uid: u.uid,
                  displayName: fullName,
                  email: u.email || email,
                  phone,
                  createdAt: serverTimestamp()
                },
                { merge: true }
              );
            } catch (_) {}
          }
          saveSession({
            uid: u.uid,
            name: fullName,
            email: u.email || email,
            provider: "firebase",
            at: new Date().toISOString()
          });
          paintUser(fullName, u.email || email);
          writeStatus(`✅ অ্যাকাউন্ট তৈরি হয়েছে: ${fullName} (${u.email || email})`, "ok");
        } catch (err) {
          writeStatus("❌ " + friendlyError(err), "err");
        }
        return;
      }

      const users = readUsers();
      const idx = users.findIndex((u) => u.email === email);
      const userObj = { name: fullName, email, phone, password };
      if (idx >= 0) users[idx] = userObj;
      else users.push(userObj);
      saveUsers(users);

      saveSession({
        uid: "local-" + Date.now(),
        name: fullName,
        email,
        provider: "local",
        at: new Date().toISOString()
      });
      paintUser(fullName, email);
      writeStatus(`✅ অ্যাকাউন্ট তৈরি হয়েছে: ${fullName} (${email})`, "ok");
    });
  }

  // পাসওয়ার্ড রিসেট সাবমিট
  const forgotForm = $("forgotForm");
  if (forgotForm) {
    forgotForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const email = ($("forgotEmail")?.value || "").trim().toLowerCase();
      if (!email) {
        writeStatus("❌ রিসেট লিংক পাঠাতে ইমেইল লিখুন।", "err");
        return;
      }

      if (auth) {
        writeStatus("🔄 রিসেট ইমেইল পাঠানো হচ্ছে...", "normal");
        try {
          await sendPasswordResetEmail(auth, email);
          writeStatus("✅ পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে। ইনবক্স/স্প্যাম চেক করুন।", "ok");
        } catch (err) {
          writeStatus("❌ " + friendlyError(err), "err");
        }
        return;
      }

      writeStatus(`✅ ${email} ঠিকানায় রিসেট নির্দেশনা তৈরি করা হয়েছে।`, "ok");
    });
  }

  if (auth) {
    onAuthStateChanged(auth, (user) => {
      if (user) {
        paintUser(user.displayName || deriveNameFromEmail(user.email), user.email || "");
      }
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootAuth);
} else {
  bootAuth();
}