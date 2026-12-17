const PASSKEY_USERS_KEY = "ayna_passkeys_v1";
const SESSION_STORAGE_KEY = "ayna_session_v1";

function isPasskeySupported() {
  return Boolean(
    window.PublicKeyCredential &&
      typeof navigator.credentials?.create === "function" &&
      typeof navigator.credentials?.get === "function"
  );
}

function randomBytes(length = 32) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function bytesToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function base64UrlToBytes(base64url) {
  const padded = base64url.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(base64url.length / 4) * 4, "=");
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function loadPasskeyRecords() {
  try {
    return JSON.parse(localStorage.getItem(PASSKEY_USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function savePasskeyRecords(list) {
  try {
    localStorage.setItem(PASSKEY_USERS_KEY, JSON.stringify(list));
  } catch (_) {}
}

function writePasskeyStatus(msg, isError = false) {
  const el = document.getElementById("authStatus");
  if (!el) return;
  el.className = `status-box ${isError ? "err" : "ok"}`;
  el.textContent = msg;
}

function updateProfileUI(name, email) {
  const nameEl = document.getElementById("profileNameDisplay");
  const emailEl = document.getElementById("profileEmailDisplay");
  if (nameEl) nameEl.textContent = name;
  if (emailEl) emailEl.textContent = email;
}

export async function registerPasskey(emailInput) {
  if (!isPasskeySupported()) {
    writePasskeyStatus("❌ এই ব্রাউজার বা ডিভাইসে Passkey (WebAuthn) সমর্থিত নয়।", true);
    return null;
  }

  const email = (emailInput || "").trim().toLowerCase();
  if (!email) {
    writePasskeyStatus("❌ Passkey রেজিস্টার করতে আগে ইমেইল/জিমেইল লিখুন।", true);
    return null;
  }

  try {
    const userId = randomBytes(16);
    const rpId = window.location.hostname || "localhost";

    const credential = await navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32),
        rp: { name: "AYNA BOOK", id: rpId },
        user: {
          id: userId,
          name: email,
          displayName: email.split("@")[0]
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "preferred"
        },
        timeout: 60000
      }
    });

    if (!credential) {
      writePasskeyStatus("❌ Passkey তৈরি বাতিল করা হয়েছে।", true);
      return null;
    }

    const credId = bytesToBase64Url(credential.rawId);
    const records = loadPasskeyRecords().filter((r) => r.email !== email);
    const record = {
      email,
      name: email.split("@")[0],
      credId,
      createdAt: new Date().toISOString()
    };
    records.push(record);
    savePasskeyRecords(records);

    const sessionData = {
      uid: "passkey-" + credId.slice(0, 12),
      name: record.name,
      email: record.email,
      provider: "passkey",
      at: new Date().toISOString()
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionData));
    updateProfileUI(record.name, record.email);
    writePasskeyStatus(`✅ ${email} এর জন্য Passkey সফলভাবে যুক্ত ও লগইন হয়েছে!`, false);
    return sessionData;
  } catch (err) {
    writePasskeyStatus(`❌ Passkey রেজিস্ট্রেশনে সমস্যা: ${err?.message || "বাতিল বা অনুমোদন হয়নি"}`, true);
    return null;
  }
}

export async function loginWithPasskey(emailInput = "") {
  if (!isPasskeySupported()) {
    writePasskeyStatus("❌ এই ব্রাউজার বা ডিভাইসে Passkey (WebAuthn) সমর্থিত নয়।", true);
    return null;
  }

  const cleanEmail = (emailInput || "").trim().toLowerCase();
  const records = loadPasskeyRecords();
  const target = cleanEmail ? records.find((r) => r.email === cleanEmail) : records[records.length - 1];

  try {
    const allowCredentials = target?.credId
      ? [{ type: "public-key", id: base64UrlToBytes(target.credId) }]
      : [];

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        rpId: window.location.hostname || "localhost",
        allowCredentials,
        userVerification: "preferred",
        timeout: 60000
      }
    });

    if (!assertion) {
      writePasskeyStatus("❌ Passkey যাচাই সম্পন্ন হয়নি।", true);
      return null;
    }

    const matched =
      records.find((r) => r.credId === bytesToBase64Url(assertion.rawId)) ||
      target || {
        email: cleanEmail || "passkey-user@aynbook.local",
        name: (cleanEmail || "Passkey User").split("@")[0]
      };

    const sessionData = {
      uid: "passkey-" + bytesToBase64Url(assertion.rawId).slice(0, 12),
      name: matched.name,
      email: matched.email,
      provider: "passkey",
      at: new Date().toISOString()
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionData));
    updateProfileUI(matched.name, matched.email);
    writePasskeyStatus(`✅ Passkey দিয়ে লগইন সফল! স্বাগতম ${matched.name}।`, false);
    return sessionData;
  } catch (err) {
    writePasskeyStatus(`❌ Passkey লগইন ব্যর্থ: ${err?.message || "বাতিল বা পাওয়া যায়নি"}`, true);
    return null;
  }
}