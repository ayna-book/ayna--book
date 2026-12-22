// ayna-audit-bridge.js — Consolidated post overflow menu & modular diagnostics

export class AynaPostOverflowMenu {
  constructor() {
    this.activePostId = null;
  }

  toggle(postId) {
    this.activePostId = this.activePostId === postId ? null : postId;
    return this.activePostId;
  }

  close() {
    this.activePostId = null;
  }

  isOpen(postId) {
    return this.activePostId === postId;
  }
}

export function buildModuleAuditReport(context = {}) {
  const mods = context.mods || {};
  const modules = Object.fromEntries(
    Object.entries(mods).map(([name, mod]) => [name, Boolean(mod)])
  );

  return {
    generatedAt: new Date().toISOString(),
    online: typeof navigator !== "undefined" ? Boolean(navigator.onLine) : false,
    postCount: Number(context.postCount ?? 0),
    marketCount: Number(context.marketCount ?? 0),
    hasNativeClockBridge:
      typeof window !== "undefined" ? Boolean(window.AynaClockBridge) : false,
    modules
  };
}