// officer-module.js — AYNA BOOK Verification & Source-Integrity Officer Module

export class AynaOfficerModule {
  constructor({ rules = {} } = {}) {
    this.rules = {
      requireVerifiedFeedForLiveBadge: true,
      blockUnverifiedConflictAlerts: true,
      requireAuthUidForThreads: true,
      ...rules
    };
    this.auditLog = [];
  }

  verifyTelemetrySource({ key, url, hasCache, isVerifiedSource = false }) {
    const cleanUrl = String(url || "").trim();
    let state = "NO_FEED_CONNECTED";

    if (cleanUrl && isVerifiedSource) {
      state = "LIVE";
    } else if (hasCache) {
      state = "CACHED_SNAPSHOT";
    }

    const entry = {
      ts: new Date().toISOString(),
      module: "telemetry",
      key,
      state,
      allowedLiveBadge: state === "LIVE"
    };
    this._record(entry);
    return entry;
  }

  verifyAlertPayload(alert = {}) {
    const type = String(alert.type || "").toUpperCase();
    const source = String(alert.source || "").trim();
    const isConflict = type.includes("CONFLICT") || type.includes("WAR") || type.includes("MISSILE");

    const approved = !isConflict || (Boolean(source) && source !== "unverified_radar");
    const entry = {
      ts: new Date().toISOString(),
      module: "alerts",
      type,
      source: source || "missing",
      approved,
      reason: approved ? "VERIFIED_ADVISORY" : "BLOCKED_UNVERIFIED_CONFLICT_CLAIM"
    };
    this._record(entry);
    return entry;
  }

  verifyRtdbWrite({ path, authUid, isAnonymous }) {
    const needsUid = path.startsWith("threads/") || path.startsWith("calls/") || path.startsWith("friends/");
    const validUid = Boolean(authUid) && authUid !== "local_guest" && !isAnonymous;
    const allowed = !needsUid || validUid;

    const entry = {
      ts: new Date().toISOString(),
      module: "rtdb_guard",
      path,
      allowed
    };
    this._record(entry);
    return entry;
  }

  _record(entry) {
    this.auditLog.unshift(entry);
    if (this.auditLog.length > 500) this.auditLog.length = 500;
  }

  exportReport() {
    return {
      generatedAt: new Date().toISOString(),
      rules: this.rules,
      totalEntries: this.auditLog.length,
      entries: this.auditLog
    };
  }
}