/* =========================================================
   AYNA BOOK — SECURITY ENGINE
   Version: 1.0.0
   Firebase SDK: 13.5.0

   Features:
   1. Authentication checks
   2. User ownership validation
   3. Post ownership validation
   4. Input validation
   5. Media file validation
   6. Safe URL validation
   7. Client-side request throttling

   IMPORTANT:
   Client-side checks are not a replacement for
   Firebase Security Rules or trusted server validation.
========================================================= */

import { auth } from "./firebase.js";

/* =========================================================
   1. SECURITY CONFIGURATION
========================================================= */

const SECURITY_CONFIG = Object.freeze({
  version: "1.0.0",

  maxTextLength: 10000,
  maxNameLength: 80,

  imageMaxSize: 100 * 1024 * 1024,
  videoMaxSize: 2 * 1024 * 1024 * 1024,

  allowedImageTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif"
  ],

  allowedVideoTypes: [
    "video/mp4",
    "video/webm",
    "video/quicktime"
  ],

  allowedAudioTypes: [
    "audio/mpeg",
    "audio/mp4",
    "audio/webm",
    "audio/ogg",
    "audio/wav"
  ]
});

/* =========================================================
   2. ERROR HELPER
========================================================= */

function securityError(message, code = "SECURITY_ERROR") {
  const error = new Error(message);
  error.name = "AynaSecurityError";
  error.code = code;
  return error;
}

/* =========================================================
   3. AUTHENTICATION CHECK
========================================================= */

function requireAuthentication() {
  const user = auth.currentUser;

  if (!user) {
    throw securityError(
      "এই কাজের জন্য আগে লগইন করুন।",
      "AUTH_REQUIRED"
    );
  }

  if (!user.uid) {
    throw securityError(
      "ব্যবহারকারীর পরিচয় যাচাই করা যায়নি।",
      "INVALID_USER"
    );
  }

  return user;
}

/* =========================================================
   4. EMAIL VERIFICATION CHECK
========================================================= */

function requireVerifiedEmail() {
  const user = requireAuthentication();

  if (!user.emailVerified) {
    throw securityError(
      "এই কাজের আগে ইমেইল যাচাই সম্পন্ন করুন।",
      "EMAIL_NOT_VERIFIED"
    );
  }

  return user;
}

/* =========================================================
   5. UID VALIDATION
========================================================= */

function validateUID(uid) {
  if (typeof uid !== "string") {
    throw securityError(
      "UID অবশ্যই টেক্সট হতে হবে।",
      "INVALID_UID"
    );
  }

  const value = uid.trim();

  if (
    value.length < 1 ||
    value.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(value)
  ) {
    throw securityError(
      "UID সঠিক নয়।",
      "INVALID_UID"
    );
  }

  return value;
}

/* =========================================================
   6. USER OWNERSHIP CHECK
========================================================= */

function assertUserOwner(targetUID) {
  const user = requireAuthentication();

  const requestedUID = validateUID(targetUID);

  if (user.uid !== requestedUID) {
    throw securityError(
      "অন্য ব্যবহারকারীর অ্যাকাউন্ট পরিবর্তন করা যাবে না।",
      "OWNER_MISMATCH"
    );
  }

  return true;
}

/* =========================================================
   7. RESOURCE OWNERSHIP CHECK
========================================================= */

function assertResourceOwner(resource) {
  const user = requireAuthentication();

  if (
    !resource ||
    typeof resource !== "object"
  ) {
    throw securityError(
      "রিসোর্সের তথ্য পাওয়া যায়নি।",
      "INVALID_RESOURCE"
    );
  }

  const ownerUID =
    resource.authorUid ||
    resource.ownerUID ||
    resource.uid ||
    null;

  if (!ownerUID || ownerUID !== user.uid) {
    throw securityError(
      "এই রিসোর্সের মালিক আপনি নন।",
      "RESOURCE_OWNER_MISMATCH"
    );
  }

  return true;
}

/* =========================================================
   8. TEXT VALIDATION
========================================================= */

function validateText(value, options = {}) {
  const maxLength =
    options.maxLength || SECURITY_CONFIG.maxTextLength;

  const allowEmpty = options.allowEmpty === true;

  if (typeof value !== "string") {
    throw securityError(
      "লেখার ফরম্যাট সঠিক নয়।",
      "INVALID_TEXT"
    );
  }

  const text = value
    .replace(/\u0000/g, "")
    .trim();

  if (!allowEmpty && text.length === 0) {
    throw securityError(
      "লেখার ঘর খালি রাখা যাবে না।",
      "EMPTY_TEXT"
    );
  }

  if (text.length > maxLength) {
    throw securityError(
      `সর্বোচ্চ ${maxLength} অক্ষর লেখা যাবে।`,
      "TEXT_TOO_LONG"
    );
  }

  return text;
}

/* =========================================================
   9. DISPLAY NAME VALIDATION
========================================================= */

function validateDisplayName(name) {
  if (typeof name !== "string") {
    throw securityError(
      "নাম সঠিক নয়।",
      "INVALID_NAME"
    );
  }

  const value = name.trim();

  if (
    value.length < 1 ||
    value.length > SECURITY_CONFIG.maxNameLength
  ) {
    throw securityError(
      "নাম ১ থেকে ৮০ অক্ষরের মধ্যে হতে হবে।",
      "INVALID_NAME_LENGTH"
    );
  }

  if (/[\u0000-\u001F\u007F]/.test(value)) {
    throw securityError(
      "নামে অবৈধ কন্ট্রোল অক্ষর রয়েছে।",
      "INVALID_NAME"
    );
  }

  return value;
}

/* =========================================================
   10. POST DATA VALIDATION
========================================================= */

function validatePostPayload(payload) {
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    throw securityError(
      "পোস্টের তথ্য সঠিক নয়।",
      "INVALID_POST"
    );
  }

  const user = requireAuthentication();

  const authorUid = validateUID(payload.authorUid);

  if (authorUid !== user.uid) {
    throw securityError(
      "অন্যের পরিচয়ে পোস্ট করা যাবে না।",
      "POST_OWNER_MISMATCH"
    );
  }

  const text = validateText(
    payload.text ?? "",
    {
      maxLength: SECURITY_CONFIG.maxTextLength,
      allowEmpty: true
    }
  );

  const status = payload.status || "draft";

  if (!["draft", "published"].includes(status)) {
    throw securityError(
      "পোস্টের অবস্থা সঠিক নয়।",
      "INVALID_POST_STATUS"
    );
  }

  return Object.freeze({
    authorUid,
    text,
    status
  });
}

/* =========================================================
   11. IMAGE FILE VALIDATION
========================================================= */

function validateImageFile(file) {
  if (
    typeof File === "undefined" ||
    !(file instanceof File)
  ) {
    throw securityError(
      "সঠিক ছবি নির্বাচন করুন।",
      "INVALID_IMAGE"
    );
  }

  if (
    !SECURITY_CONFIG.allowedImageTypes.includes(file.type)
  ) {
    throw securityError(
      "এই ছবির ফরম্যাট অনুমোদিত নয়।",
      "IMAGE_TYPE_NOT_ALLOWED"
    );
  }

  if (
    file.size <= 0 ||
    file.size > SECURITY_CONFIG.imageMaxSize
  ) {
    throw securityError(
      "ছবির আকার ১০০ MB-এর মধ্যে হতে হবে।",
      "IMAGE_SIZE_INVALID"
    );
  }

  return true;
}

/* =========================================================
   12. VIDEO FILE VALIDATION
========================================================= */

function validateVideoFile(file) {
  if (
    typeof File === "undefined" ||
    !(file instanceof File)
  ) {
    throw securityError(
      "সঠিক ভিডিও নির্বাচন করুন।",
      "INVALID_VIDEO"
    );
  }

  if (
    !SECURITY_CONFIG.allowedVideoTypes.includes(file.type)
  ) {
    throw securityError(
      "এই ভিডিও ফরম্যাট অনুমোদিত নয়।",
      "VIDEO_TYPE_NOT_ALLOWED"
    );
  }

  if (
    file.size <= 0 ||
    file.size > SECURITY_CONFIG.videoMaxSize
  ) {
    throw securityError(
      "ভিডিওর আকার ২ GB-এর মধ্যে হতে হবে।",
      "VIDEO_SIZE_INVALID"
    );
  }

  return true;
}

/* =========================================================
   13. AUDIO FILE VALIDATION
========================================================= */

function validateAudioFile(file) {
  if (
    typeof File === "undefined" ||
    !(file instanceof File)
  ) {
    throw securityError(
      "সঠিক অডিও ফাইল নির্বাচন করুন।",
      "INVALID_AUDIO"
    );
  }

  if (
    !SECURITY_CONFIG.allowedAudioTypes.includes(file.type)
  ) {
    throw securityError(
      "এই অডিও ফরম্যাট অনুমোদিত নয়।",
      "AUDIO_TYPE_NOT_ALLOWED"
    );
  }

  if (
    file.size <= 0 ||
    file.size > 50 * 1024 * 1024
  ) {
    throw securityError(
      "অডিওর আকার ৫০ MB-এর মধ্যে হতে হবে।",
      "AUDIO_SIZE_INVALID"
    );
  }

  return true;
}

/* =========================================================
   14. SAFE URL VALIDATION
========================================================= */

function validateMediaURL(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw securityError(
      "মিডিয়ার URL সঠিক নয়।",
      "INVALID_MEDIA_URL"
    );
  }

  let url;

  try {
    url = new URL(value);
  } catch {
    throw securityError(
      "URL পড়া যাচ্ছে না।",
      "INVALID_MEDIA_URL"
    );
  }

  if (url.protocol !== "https:") {
    throw securityError(
      "শুধু HTTPS মিডিয়া URL অনুমোদিত।",
      "UNSAFE_MEDIA_PROTOCOL"
    );
  }

  return url.href;
}

/* =========================================================
   15. SAFE STORAGE PATH VALIDATION
========================================================= */

function validateStoragePath(path, ownerUID) {
  const user = requireAuthentication();

  const expectedUID = validateUID(ownerUID);

  if (user.uid !== expectedUID) {
    throw securityError(
      "অন্য ব্যবহারকারীর Storage ব্যবহার করা যাবে না।",
      "STORAGE_OWNER_MISMATCH"
    );
  }

  if (typeof path !== "string") {
    throw securityError(
      "Storage path সঠিক নয়।",
      "INVALID_STORAGE_PATH"
    );
  }

  const cleanPath = path.trim();

  if (
    cleanPath.includes("..") ||
    cleanPath.startsWith("/") ||
    cleanPath.includes("\\") ||
    cleanPath.includes("//")
  ) {
    throw securityError(
      "Storage path নিরাপদ নয়।",
      "UNSAFE_STORAGE_PATH"
    );
  }

  if (!cleanPath.startsWith(`media/${user.uid}/`)) {
    throw securityError(
      "Storage path আপনার অ্যাকাউন্টের নয়।",
      "STORAGE_PATH_OWNER_MISMATCH"
    );
  }

  return cleanPath;
}

/* =========================================================
   16. CLIENT-SIDE REQUEST THROTTLING
========================================================= */

/*
  এটি কেবল বর্তমান ব্রাউজারে প্রাথমিক নিয়ন্ত্রণ।
  প্রকৃত rate limit অবশ্যই Cloud Functions/Server-এ
  প্রয়োগ করতে হবে।
*/

const requestBuckets = new Map();

function checkRateLimit(
  action,
  options = {}
) {
  const user = requireAuthentication();

  if (
    typeof action !== "string" ||
    !/^[a-zA-Z0-9_-]{1,60}$/.test(action)
  ) {
    throw securityError(
      "Action নাম সঠিক নয়।",
      "INVALID_ACTION"
    );
  }

  const maxRequests = Number(options.maxRequests ?? 10);
  const windowMs = Number(options.windowMs ?? 60000);

  if (
    !Number.isInteger(maxRequests) ||
    maxRequests < 1 ||
    maxRequests > 1000 ||
    !Number.isFinite(windowMs) ||
    windowMs < 1000 ||
    windowMs > 3600000
  ) {
    throw securityError(
      "Rate limit configuration সঠিক নয়।",
      "INVALID_RATE_CONFIG"
    );
  }

  const key = `${user.uid}:${action}`;
  const now = Date.now();

  let bucket = requestBuckets.get(key);

  if (!bucket || now - bucket.startedAt >= windowMs) {
    bucket = {
      startedAt: now,
      count: 0
    };
  }

  if (bucket.count >= maxRequests) {
    throw securityError(
      "আপনি খুব দ্রুত অনুরোধ করছেন। কিছুক্ষণ অপেক্ষা করুন।",
      "RATE_LIMITED"
    );
  }

  bucket.count += 1;
  requestBuckets.set(key, bucket);

  return {
    allowed: true,
    remaining: maxRequests - bucket.count,
    resetAt: bucket.startedAt + windowMs
  };
}

/* =========================================================
   17. SAFE FILE NAME
========================================================= */

function safeFileName(name) {
  if (typeof name !== "string" || !name.trim()) {
    throw securityError(
      "ফাইলের নাম সঠিক নয়।",
      "INVALID_FILE_NAME"
    );
  }

  const cleanName = name
    .trim()
    .split(/[\\/]/)
    .pop()
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);

  if (
    !cleanName ||
    cleanName === "." ||
    cleanName === ".."
  ) {
    throw securityError(
      "নিরাপদ ফাইলের নাম তৈরি করা যায়নি।",
      "UNSAFE_FILE_NAME"
    );
  }

  return cleanName;
}

/* =========================================================
   18. SECURITY STATUS
========================================================= */

function getSecurityStatus() {
  const user = auth.currentUser;

  return Object.freeze({
    engine: "AYNA SECURITY ENGINE",
    version: SECURITY_CONFIG.version,
    authenticated: Boolean(user),
    uid: user?.uid || null,
    emailVerified: Boolean(user?.emailVerified),
    clientChecks: true,
    serverRulesRequired: true
  });
}

/* =========================================================
   19. CLEAR CLIENT RATE LIMIT DATA
========================================================= */

function clearClientRateLimits() {
  requestBuckets.clear();
  return true;
}

/* =========================================================
   20. PUBLIC SECURITY ENGINE
========================================================= */

export function createAynaSecurityEngine() {
  return Object.freeze({
    config: SECURITY_CONFIG,

    requireAuthentication,
    requireVerifiedEmail,

    validateUID,
    assertUserOwner,
    assertResourceOwner,

    validateText,
    validateDisplayName,
    validatePostPayload,

    validateImageFile,
    validateVideoFile,
    validateAudioFile,

    validateMediaURL,
    validateStoragePath,

    checkRateLimit,
    safeFileName,

    getStatus: getSecurityStatus,
    clearClientRateLimits
  });
}

/* =========================================================
   21. DEFAULT INSTANCE
========================================================= */

export const aynaSecurity =
  createAynaSecurityEngine();

/* =========================================================
   END — AYNA BOOK SECURITY ENGINE
========================================================= */