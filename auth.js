import {
  getAuth, onAuthStateChanged, signInAnonymously,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

const PROFILE_KEY = "ayna_profile_v15";

export const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="48" fill="#1b2438"/><circle cx="48" cy="36" r="16" fill="#ffd700"/><path d="M20 82c4-18 18-26 28-26s24 8 28 26" fill="#ffd700"/></svg>`);

export function formatAuthError(err) {
  const code = String(err?.code || err?.message || "");
  if (code.includes("password-mismatch")) return "পাসওয়ার্ড ও রি-পাসওয়ার্ড মিলছে না।";
  if (code.includes("invalid-email")) return "ইমেইল ঠিকানা সঠিক নয় (যেমন: name@gmail.com দিন)।";
  if (code.includes("weak-password")) return "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।";
  if (code.includes("email-already-in-use")) return "এই ইমেইলে আগেই অ্যাকাউন্ট আছে। Login চাপুন।";
  if (code.includes("too-many-requests")) return "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return "ইমেইল বা পাসওয়ার্ড মিলছে না।";
  }
  return err?.message || "Authentication ব্যর্থ হয়েছে।";
}

export function initAuthController(app, onState) {
  const auth = getAuth(app);
  let manualSignOut = false;

  onAuthStateChanged(auth, (user) => {
    onState?.(user);
    if (!user && !manualSignOut) signInAnonymously(auth).catch(() => {});
  });

  const readProfile = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
      return {
        name: parsed?.name || "",
        phone: parsed?.phone || "",
        avatar: parsed?.avatar || DEFAULT_AVATAR
      };
    } catch {
      return { name: "", phone: "", avatar: DEFAULT_AVATAR };
    }
  };

  const saveProfile = async ({ name, phone, avatar }) => {
    const prev = readProfile();
    const next = {
      name: name !== undefined ? name : prev.name,
      phone: phone !== undefined ? phone : prev.phone,
      avatar: avatar || prev.avatar || DEFAULT_AVATAR
    };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    if (auth.currentUser && next.name) {
      await updateProfile(auth.currentUser, { displayName: next.name }).catch(() => {});
    }
    return next;
  };

  const register = async ({ email, password, confirmPassword, name, phone, avatar }) => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error("auth/invalid-email");
    if (password.length < 6) throw new Error("auth/weak-password");
    if (password !== confirmPassword) throw new Error("auth/password-mismatch");
    manualSignOut = false;
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await saveProfile({ name: name || email.split("@")[0], phone, avatar });
    return cred.user;
  };

  const login = async (email, password) => {
    manualSignOut = false;
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
  };

  const resetPassword = (email) => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return Promise.reject(new Error("auth/invalid-email"));
    }
    return sendPasswordResetEmail(auth, email);
  };

  const logout = async () => {
    manualSignOut = true;
    await signOut(auth);
  };

  return { auth, readProfile, saveProfile, register, login, resetPassword, logout };
}