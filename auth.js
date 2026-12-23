import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInAnonymously,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

export const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="64" fill="#0a0a0a"/>
      <circle cx="64" cy="48" r="22" fill="#f5c400"/>
      <path d="M24 114c6-22 24-34 40-34s34 12 40 34" fill="#b8860b"/>
    </svg>`
  );

const PROFILE_KEY = "ayna_auth_profile_v2";
const AVATAR_DB = "ayna_auth_avatar_db_v1";

const AvatarStore = {
  open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(AVATAR_DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("avatars");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },
  async save(dataUrl) {
    try {
      const db = await this.open();
      const tx = db.transaction("avatars", "readwrite");
      tx.objectStore("avatars").put(dataUrl, "current");
    } catch (_) {}
  },
  async load() {
    try {
      const db = await this.open();
      return await new Promise((resolve) => {
        const tx = db.transaction("avatars", "readonly");
        const req = tx.objectStore("avatars").get("current");
        req.onsuccess = () => resolve(req.result || "");
        req.onerror = () => resolve("");
      });
    } catch (_) {
      return "";
    }
  }
};

export function formatAuthError(err) {
  const code = err?.code || "";
  const map = {
    "auth/email-already-in-use": "এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করুন।",
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা দিন।",
    "auth/weak-password": "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "ভুল পাসওয়ার্ড দিয়েছেন।",
    "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড সঠিক নয়।",
    "auth/too-many-requests": "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগে সমস্যা আছে।"
  };
  return map[code] || err?.message || "অথেনটিকেশন ত্রুটি হয়েছে।";
}

export async function compressAvatarFile(file, maxSize = 256, quality = 0.78) {
  if (!file) return DEFAULT_AVATAR;
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((img.width || maxSize) * scale));
    canvas.height = Math.max(1, Math.round((img.height || maxSize) * scale));
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL("image/jpeg", quality);
    await AvatarStore.save(out);
    return out;
  } catch (_) {
    return DEFAULT_AVATAR;
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export function initAuthController(firebaseApp, onUserChange) {
  const auth = getAuth(firebaseApp);

  function readProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
      return {
        name: raw.name || "Member",
        phone: raw.phone || "",
        email: raw.email || "",
        avatar: raw.avatar || DEFAULT_AVATAR
      };
    } catch (_) {
      return { name: "Member", phone: "", email: "", avatar: DEFAULT_AVATAR };
    }
  }

  async function writeProfile(patch) {
    const next = { ...readProfile(), ...patch };
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({
        name: next.name,
        phone: next.phone,
        email: next.email,
        avatar: next.avatar && next.avatar.length < 180000 ? next.avatar : DEFAULT_AVATAR
      }));
    } catch (_) {}
    if (next.avatar) await AvatarStore.save(next.avatar);
    return next;
  }

  async function ensureAnonymousSession() {
    if (auth.currentUser) return auth.currentUser;
    try {
      const cred = await signInAnonymously(auth);
      return cred.user;
    } catch (_) {
      return null;
    }
  }

  async function register({ email, phone, password, confirmPassword, name, avatar }) {
    if (!email || !email.includes("@")) throw { code: "auth/invalid-email" };
    if (!password || password.length < 6) throw { code: "auth/weak-password" };
    if (confirmPassword !== undefined && password !== confirmPassword) {
      throw new Error("পাসওয়ার্ড ও রি-পাসওয়ার্ড মিলছে না।");
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const displayName = (name || email.split("@")[0] || "Member").trim();
    try {
      await updateProfile(cred.user, { displayName });
    } catch (_) {}
    await writeProfile({
      name: displayName,
      phone: phone || "",
      email,
      avatar: avatar || DEFAULT_AVATAR
    });
    return cred.user;
  }

  async function login(email, password) {
    if (!email || !password) throw { code: "auth/invalid-credential" };
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await writeProfile({
      email,
      name: cred.user.displayName || email.split("@")[0] || "Member"
    });
    return cred.user;
  }

  async function resetPassword(email) {
    if (!email || !email.includes("@")) throw { code: "auth/invalid-email" };
    await sendPasswordResetEmail(auth, email);
    return true;
  }

  async function logout() {
    await signOut(auth);
    return ensureAnonymousSession();
  }

  onAuthStateChanged(auth, async (user) => {
    const savedAvatar = await AvatarStore.load();
    if (savedAvatar) {
      const cur = readProfile();
      if (!cur.avatar || cur.avatar === DEFAULT_AVATAR) {
        try {
          localStorage.setItem(PROFILE_KEY, JSON.stringify({ ...cur, avatar: savedAvatar }));
        } catch (_) {}
      }
    }
    if (typeof onUserChange === "function") onUserChange(user);
  });

  return {
    auth,
    readProfile,
    writeProfile,
    compressAvatarFile,
    ensureAnonymousSession,
    register,
    login,
    resetPassword,
    logout
  };
}