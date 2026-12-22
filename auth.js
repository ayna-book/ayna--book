import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  updateEmail,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  reload
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

const PROFILE_KEY = "ayna_profile_v16";
const SESSION_META_KEY = "ayna_auth_session_meta_v16";
const AUTH_AUDIT_KEY = "ayna_auth_audit_log_v16";
const MAX_AVATAR_DATA_URL_CHARS = 380000;

export const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffe066"/>
          <stop offset="100%" stop-color="#9e6b00"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="60" fill="#10172a"/>
      <circle cx="60" cy="44" r="20" fill="url(#g)"/>
      <path d="M22 104c6-24 22-34 38-34s32 10 38 34" fill="url(#g)"/>
    </svg>`
  );

function nowIso() {
  return new Date().toISOString();
}

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function appendAudit(entry) {
  try {
    const prev = safeJsonParse(localStorage.getItem(AUTH_AUDIT_KEY), []);
    const next = [{ at: nowIso(), ...entry }, ...prev].slice(0, 40);
    localStorage.setItem(AUTH_AUDIT_KEY, JSON.stringify(next));
  } catch (_) {}
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

export function formatAuthError(err) {
  const code = String(err?.code || err?.message || "");
  if (code.includes("password-mismatch")) return "পাসওয়ার্ড ও রি-পাসওয়ার্ড মিলছে না।";
  if (code.includes("invalid-email")) return "ইমেইল ঠিকানা সঠিক নয় (যেমন: name@example.com দিন)।";
  if (code.includes("weak-password")) return "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।";
  if (code.includes("email-already-in-use")) return "এই ইমেইলে আগেই অ্যাকাউন্ট আছে। Login চাপুন।";
  if (code.includes("too-many-requests")) return "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";
  if (code.includes("network-request-failed")) return "নেটওয়ার্ক সংযোগ নেই বা ব্লক হয়েছে।";
  if (code.includes("requires-recent-login")) return "নিরাপত্তার জন্য পুনরায় Login করে চেষ্টা করুন।";
  if (
    code.includes("invalid-credential") ||
    code.includes("wrong-password") ||
    code.includes("user-not-found") ||
    code.includes("invalid-login-credentials")
  ) {
    return "ইমেইল বা পাসওয়ার্ড মিলছে না।";
  }
  return err?.message || "Authentication ব্যর্থ হয়েছে।";
}

export async function compressAvatarFile(file, maxSize = 240, quality = 0.78) {
  if (!file) return DEFAULT_AVATAR;

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("avatar/read-failed"));
    reader.readAsDataURL(file);
  });

  if (!dataUrl.startsWith("data:image/")) return DEFAULT_AVATAR;
  if (typeof document === "undefined") {
    return dataUrl.slice(0, MAX_AVATAR_DATA_URL_CHARS);
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("avatar/decode-failed"));
      el.src = dataUrl;
    });

    const scale = Math.min(1, maxSize / Math.max(img.width || maxSize, img.height || maxSize));
    const width = Math.max(64, Math.round((img.width || maxSize) * scale));
    const height = Math.max(64, Math.round((img.height || maxSize) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl.slice(0, MAX_AVATAR_DATA_URL_CHARS);

    ctx.drawImage(img, 0, 0, width, height);
    const compressed = canvas.toDataURL("image/jpeg", quality);
    return compressed.length <= MAX_AVATAR_DATA_URL_CHARS ? compressed : DEFAULT_AVATAR;
  } catch {
    return dataUrl.length <= MAX_AVATAR_DATA_URL_CHARS ? dataUrl : DEFAULT_AVATAR;
  }
}

export function initAuthController(app, onState) {
  const auth = getAuth(app);
  let manualSignOut = false;
  let anonRetryTimer = null;
  const listeners = new Set();
  if (typeof onState === "function") listeners.add(onState);

  const notifyAll = (user) => {
    for (const fn of listeners) {
      try {
        fn(user);
      } catch (_) {}
    }
  };

  const readProfile = () => {
    const parsed = safeJsonParse(localStorage.getItem(PROFILE_KEY), null);
    return {
      name: String(parsed?.name || "").trim(),
      phone: String(parsed?.phone || "").trim(),
      bio: String(parsed?.bio || "").trim(),
      avatar: String(parsed?.avatar || DEFAULT_AVATAR),
      updatedAt: Number(parsed?.updatedAt || 0)
    };
  };

  const writeProfileLocal = (profile) => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch (_) {
      const compact = { ...profile, avatar: DEFAULT_AVATAR };
      try {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(compact));
      } catch (_) {}
    }
  };

  const saveProfile = async ({ name, phone, bio, avatar } = {}) => {
    const prev = readProfile();
    const next = {
      name: name !== undefined ? String(name).trim() : prev.name,
      phone: phone !== undefined ? String(phone).trim() : prev.phone,
      bio: bio !== undefined ? String(bio).trim() : prev.bio,
      avatar:
        avatar && String(avatar).length <= MAX_AVATAR_DATA_URL_CHARS
          ? String(avatar)
          : prev.avatar || DEFAULT_AVATAR,
      updatedAt: Date.now()
    };

    writeProfileLocal(next);
    appendAudit({ action: "profile_save", hasName: Boolean(next.name), hasPhone: Boolean(next.phone) });

    if (auth.currentUser) {
      const patch = {};
      if (next.name) patch.displayName = next.name;
      if (next.avatar && next.avatar.startsWith("http")) patch.photoURL = next.avatar;
      if (Object.keys(patch).length) {
        await updateProfile(auth.currentUser, patch).catch(() => {});
      }
    }
    notifyAll(auth.currentUser);
    return next;
  };

  const persistSessionMeta = (user) => {
    try {
      const meta = user
        ? {
            uid: user.uid,
            email: user.email || "",
            isAnonymous: Boolean(user.isAnonymous),
            emailVerified: Boolean(user.emailVerified),
            lastSeenAt: nowIso()
          }
        : { uid: null, isAnonymous: false, lastSeenAt: nowIso() };
      localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
    } catch (_) {}
  };

  const ensureAnonymousSession = async () => {
    if (auth.currentUser || manualSignOut) return auth.currentUser;
    try {
      const cred = await signInAnonymously(auth);
      appendAudit({ action: "anon_signin_ok", uid: cred.user.uid });
      return cred.user;
    } catch (err) {
      appendAudit({ action: "anon_signin_fail", code: err?.code || err?.message });
      clearTimeout(anonRetryTimer);
      anonRetryTimer = setTimeout(() => {
        if (!auth.currentUser && !manualSignOut) {
          signInAnonymously(auth).catch(() => {});
        }
      }, 6000);
      return null;
    }
  };

  const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
    persistSessionMeta(user);
    notifyAll(user);
    if (!user && !manualSignOut) {
      ensureAnonymousSession();
    }
  });

  const register = async ({ email, password, confirmPassword, name, phone, bio, avatar, avatarFile } = {}) => {
    const cleanEmail = String(email || "").trim();
    const pass = String(password || "");
    const confirm = confirmPassword !== undefined ? String(confirmPassword) : pass;

    if (!isValidEmail(cleanEmail)) throw new Error("auth/invalid-email");
    if (pass.length < 6) throw new Error("auth/weak-password");
    if (pass !== confirm) throw new Error("auth/password-mismatch");

    manualSignOut = false;
    const resolvedAvatar = avatarFile ? await compressAvatarFile(avatarFile) : avatar || readProfile().avatar;
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
    const displayName = String(name || "").trim() || cleanEmail.split("@")[0];

    await updateProfile(cred.user, { displayName }).catch(() => {});
    await saveProfile({ name: displayName, phone, bio, avatar: resolvedAvatar });
    appendAudit({ action: "register_ok", uid: cred.user.uid, email: cleanEmail });
    return cred.user;
  };

  const login = async (email, password) => {
    const cleanEmail = String(email || "").trim();
    const pass = String(password || "");
    if (!isValidEmail(cleanEmail)) throw new Error("auth/invalid-email");
    if (pass.length < 6) throw new Error("auth/weak-password");

    manualSignOut = false;
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, pass);
    const prev = readProfile();
    if (!prev.name) {
      await saveProfile({ name: cred.user.displayName || cleanEmail.split("@")[0] });
    }
    appendAudit({ action: "login_ok", uid: cred.user.uid, email: cleanEmail });
    return cred.user;
  };

  const resetPassword = async (email) => {
    const cleanEmail = String(email || "").trim();
    if (!isValidEmail(cleanEmail)) throw new Error("auth/invalid-email");
    await sendPasswordResetEmail(auth, cleanEmail);
    appendAudit({ action: "password_reset_sent", email: cleanEmail });
    return true;
  };

  const reauthenticate = async (currentPassword) => {
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error("auth/user-not-found");
    const credential = EmailAuthProvider.credential(user.email, String(currentPassword || ""));
    await reauthenticateWithCredential(user, credential);
    appendAudit({ action: "reauth_ok", uid: user.uid });
    return true;
  };

  const changePassword = async (currentPassword, nextPassword) => {
    const user = auth.currentUser;
    if (!user) throw new Error("auth/user-not-found");
    if (String(nextPassword || "").length < 6) throw new Error("auth/weak-password");
    if (currentPassword) await reauthenticate(currentPassword);
    await updatePassword(user, String(nextPassword));
    appendAudit({ action: "password_changed", uid: user.uid });
    return true;
  };

  const changeEmail = async (currentPassword, nextEmail) => {
    const user = auth.currentUser;
    const cleanEmail = String(nextEmail || "").trim();
    if (!user) throw new Error("auth/user-not-found");
    if (!isValidEmail(cleanEmail)) throw new Error("auth/invalid-email");
    if (currentPassword) await reauthenticate(currentPassword);
    await updateEmail(user, cleanEmail);
    appendAudit({ action: "email_changed", uid: user.uid, email: cleanEmail });
    return true;
  };

  const refreshUser = async () => {
    if (!auth.currentUser) return null;
    await reload(auth.currentUser).catch(() => {});
    persistSessionMeta(auth.currentUser);
    notifyAll(auth.currentUser);
    return auth.currentUser;
  };

  const getIdToken = async (forceRefresh = false) => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken(forceRefresh);
  };

  const logout = async () => {
    manualSignOut = true;
    clearTimeout(anonRetryTimer);
    await signOut(auth);
    appendAudit({ action: "logout_ok" });
  };

  const getAuditLog = () => safeJsonParse(localStorage.getItem(AUTH_AUDIT_KEY), []);

  const subscribe = (fn) => {
    listeners.add(fn);
    if (auth.currentUser !== undefined) {
      try {
        fn(auth.currentUser);
      } catch (_) {}
    }
    return () => listeners.delete(fn);
  };

  const destroy = () => {
    clearTimeout(anonRetryTimer);
    unsubscribeAuth();
    listeners.clear();
  };

  return {
    auth,
    readProfile,
    saveProfile,
    compressAvatarFile,
    ensureAnonymousSession,
    register,
    login,
    resetPassword,
    reauthenticate,
    changePassword,
    changeEmail,
    refreshUser,
    getIdToken,
    logout,
    getAuditLog,
    subscribe,
    destroy
  };
}