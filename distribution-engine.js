
/* =====================================================
   AYNA BOOK — DISTRIBUTION ENGINE
   Purpose: Request secure server-side post distribution
   Firebase SDK: 13.5.0
===================================================== */

import { getFunctions, httpsCallable }
  from "https://www.gstatic.com/firebasejs/13.5.0/firebase-functions.js";

export function createAynaDistributionEngine({
  app,
  auth
}) {
  if (!app || !auth) {
    throw new Error("Firebase app and auth are required.");
  }

  const functions = getFunctions(app);
  const requestDistribution =
    httpsCallable(functions, "requestPostDistribution");

  function requireUser() {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("Please log in first.");
    }

    return user;
  }

  async function distributePost(postId) {
    const user = requireUser();

    if (
      typeof postId !== "string" ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(postId)
    ) {
      throw new Error("Invalid post ID.");
    }

    const result = await requestDistribution({
      postId
    });

    return {
      success: true,
      requestedBy: user.uid,
      postId,
      result: result.data
    };
  }

  return Object.freeze({
    distributePost
  });
}
