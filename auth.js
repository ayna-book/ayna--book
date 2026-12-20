// auth.js — AYNA BOOK Authentication, Account Linking & Session Guard

const AUTH_STORAGE_KEY = "ayna_auth_session_v1";
const LINKS_STORAGE_KEY = "ayna_linked_accounts_v1";

export class AynaAuthManager {
  constructor({ auth = null, db = null, onAuthChange = null } = {}) {
    this.auth = auth;
    this.db = db;
    this.onAuthChange = onAuthChange;
    this.currentUser = null;
    this.listeners = new Set();
    this._unsubscribeFirebase = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.getSessionSnapshot());
    return () => this.listeners.delete(fn);
  }

  _emit() {
    const snap = this.getSessionSnapshot();
    this.onAuthChange?.(snap);
    for (const fn of this.listeners) {
      try {
        fn(snap);
      } catch (err) {
        console.error("Auth listener error:", err);
      }
    }
  }

  getSessionSnapshot() {
    const u = this.currentUser;
    return {
      authenticated: Boolean(u),
      isAnonymous: Boolean(u?.isAnonymous),
      uid: u?.uid || null,
      email: u?.email || "",
      displayName: u?.displayName || u?.email || "AYNA BOOK",
      providerIds: Array.isArray(u?.providerData)
        ? u.providerData.map((p) => p?.providerId).filter(Boolean)
        : [],
      updatedAt: Date.now()
    };
  }

  _persistLocalSnapshot(snap) {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(snap));
    } catch (_) {}
  }

  _readLocalSnapshot() {
    try {
      return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null");
    } catch (_) {
      return null;
    }
  }

  async init({
    onAuthStateChanged,
    signInAnonymously,
    dbRef,
    onValue
  } = {}) {
    const cached = this._readLocalSnapshot();
    if (cached && !this.currentUser) {
      this._emit();
    }

    if (!this.auth || typeof onAuthStateChanged !== "function") {
      this._emit();
      return this.getSessionSnapshot();
    }

    if (this._unsubscribeFirebase) {
      this._unsubscribeFirebase();
    }

    this._unsubscribeFirebase = onAuthStateChanged(this.auth, async (user) => {
      this.currentUser = user || null;
      const snap = this.getSessionSnapshot();
      this._persistLocalSnapshot(snap);
      this._emit();

      if (!user && typeof signInAnonymously === "function") {
        try {
          await signInAnonymously(this.auth);
        } catch (err) {
          console.warn("Anonymous fallback skipped:", err?.message || err);
        }
      }

      if (user && !user.isAnonymous && this.db && dbRef && onValue) {
        try {
          onValue(dbRef(this.db, `users/${user.uid}/profile`), (snapshot) => {
            const val = snapshot.val();
            if (val?.locale) {
              localStorage.setItem("ayna_locale", val.locale);
            }
          });
        } catch (_) {}
      }
    });

    return this.getSessionSnapshot();
  }

  async loginEmail(email, password, { signInWithEmailAndPassword, set, dbRef }) {
    const cleanEmail = String(email || "").trim();
    if (!cleanEmail || !password) {
      throw new Error("ইমেইল ও পাসওয়ার্ড আবশ্যক।");
    }
    if (!this.auth || typeof signInWithEmailAndPassword !== "function") {
      throw new Error("Firebase Auth সক্রিয় নয়।");
    }
    const cred = await signInWithEmailAndPassword(this.auth, cleanEmail, password);
    this.currentUser = cred.user;
    await this._syncUserPresence(cred.user, { set, dbRef });
    this._persistLocalSnapshot(this.getSessionSnapshot());
    this._emit();
    return cred.user;
  }

  async registerEmail(email, password, { createUserWithEmailAndPassword, set, dbRef }) {
    const cleanEmail = String(email || "").trim();
    if (!cleanEmail || String(password || "").length < 6) {
      throw new Error("বৈধ ইমেইল এবং কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।");
    }
    if (!this.auth || typeof createUserWithEmailAndPassword !== "function") {
      throw new Error("Firebase Auth সক্রিয় নয়।");
    }
    const cred = await createUserWithEmailAndPassword(this.auth, cleanEmail, password);
    this.currentUser = cred.user;
    await this._syncUserPresence(cred.user, { set, dbRef });
    this._persistLocalSnapshot(this.getSessionSnapshot());
    this._emit();
    return cred.user;
  }

  async logout({ signOut, signInAnonymously } = {}) {
    if (this.auth && typeof signOut === "function") {
      await signOut(this.auth);
    }
    this.currentUser = null;
    this._persistLocalSnapshot(this.getSessionSnapshot());
    this._emit();

    if (this.auth && typeof signInAnonymously === "function") {
      try {
        await signInAnonymously(this.auth);
      } catch (_) {}
    }
  }

  async refreshIdToken(forceRefresh = false) {
    if (!this.currentUser || typeof this.currentUser.getIdToken !== "function") {
      return null;
    }
    return this.currentUser.getIdToken(forceRefresh);
  }

  async _syncUserPresence(user, { set, dbRef } = {}) {
    if (!user || !this.db || typeof set !== "function" || typeof dbRef !== "function") {
      return;
    }
    try {
      await set(dbRef(this.db, `users/${user.uid}/profile`), {
        uid: user.uid,
        email: user.email || "",
        isAnonymous: Boolean(user.isAnonymous),
        locale: localStorage.getItem("ayna_locale") || "bn-BD",
        lastSeenAt: Date.now()
      });
    } catch (_) {}
  }

  // Account-to-account linking (local + optional RTDB)
  getLinkedAccounts() {
    try {
      return JSON.parse(localStorage.getItem(LINKS_STORAGE_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  async linkAccount(handle, { push, dbRef } = {}) {
    const cleanHandle = String(handle || "").trim().toLowerCase();
    if (!cleanHandle || !cleanHandle.includes("@")) {
      throw new Error("বৈধ হ্যান্ডেল বা ইমেইল দিন (যেমন: user@ayna.local)।");
    }

    const existing = this.getLinkedAccounts();
    const record = {
      handle: cleanHandle,
      linkedBy: this.currentUser?.email || this.currentUser?.uid || "local_user",
      status: this.currentUser && !this.currentUser.isAnonymous ? "LINKED_SYNCED" : "LINKED_LOCAL",
      linkedAt: Date.now()
    };

    const next = [record, ...existing.filter((x) => x.handle !== cleanHandle)];
    localStorage.setItem(LINKS_STORAGE_KEY, JSON.stringify(next));

    if (this.currentUser && this.db && typeof push === "function" && typeof dbRef === "function") {
      try {
        await push(dbRef(this.db, `links/${this.currentUser.uid}`), record);
      } catch (_) {}
    }

    return next;
  }

  requireAuthenticatedUser() {
    if (!this.currentUser || this.currentUser.isAnonymous) {
      return { ok: false, reason: "GUEST_OR_ANONYMOUS" };
    }
    return { ok: true, user: this.currentUser };
  }

  destroy() {
    if (this._unsubscribeFirebase) {
      this._unsubscribeFirebase();
      this._unsubscribeFirebase = null;
    }
    this.listeners.clear();
  }
}