
import {
  getFunctions,
  httpsCallable
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

import {
  ref,
  onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import { app, db } from "./firebase.js";

const functions = getFunctions(app, "asia-southeast1");

const submitCall = httpsCallable(functions, "submitNews");
const reviewCall = httpsCallable(functions, "reviewNews");
const reportCall = httpsCallable(functions, "reportNews");

// খবর জমা
export async function submitNewsForReview(news) {
  const result = await submitCall({
    title: news.title,
    summary: news.summary,
    sourceUrl: news.sourceUrl,
    country: news.country,
    language: news.language,
    category: news.category
  });

  return result.data;
}

// Admin-এর সিদ্ধান্ত
export async function reviewNewsItem(data) {
  const result = await reviewCall(data);
  return result.data;
}

// খবর Report
export async function reportNewsItem(id, reason) {
  const result = await reportCall({
    id,
    reason
  });

  return result.data;
}

// শুধু প্রকাশিত খবর দেখানো
export function watchPublishedNews(callback, onError = console.error) {
  return onValue(
    ref(db, "newsPublished"),

    snapshot => {
      const news = [];

      snapshot.forEach(child => {
        const item = child.val();

        if (item && item.status === "published") {
          news.push({
            id: child.key,
            ...item
          });
        }
      });

      news.sort(
        (a, b) =>
          (b.reviewedAt || b.createdAt || 0) -
          (a.reviewedAt || a.createdAt || 0)
      );

      callback(news);
    },

    onError
  );
}
