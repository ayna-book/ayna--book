
/**
 * AYNA BOOK - WORLD NEWS API
 * File: api/world-news.js
 *
 * Hosting: Vercel Serverless Function
 * Required Environment Variable: GNEWS_API_KEY
 */

const GNEWS_API = "https://gnews.io/api/v4";

const ALLOWED_CATEGORIES = [
  "world",
  "nation",
  "business",
  "technology",
  "sports",
  "entertainment",
  "science",
  "health",
  "general"
];

const ALLOWED_COUNTRIES = new Set([
  "bd", "in", "pk", "us", "gb", "ca", "au",
  "cn", "jp", "kr", "de", "fr", "it", "es",
  "ru", "sa", "ae", "tr", "br", "za", "ng",
  "sg", "my", "id", "nz"
]);

const ALLOWED_LANGUAGES = new Set([
  "bn", "en", "hi", "ar", "zh", "fr",
  "de", "es", "ja", "ru", "pt", "tr"
]);

function sendJSON(res, status, data) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.json(data);
}

function cleanText(value, maxLength = 200) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function safeHttpURL(value) {
  if (typeof value !== "string") return "";

  try {
    const url = new URL(value);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }
  } catch {
    return "";
  }

  return "";
}

function normalizeArticle(article) {
  return {
    title: cleanText(article.title, 500),
    description: cleanText(article.description, 2000),
    image: safeHttpURL(article.image),
    url: safeHttpURL(article.url),
    source: {
      name: cleanText(article.source?.name, 150)
    },
    publishedAt: article.publishedAt || null
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJSON(res, 405, {
      error: "শুধুমাত্র GET অনুরোধ গ্রহণযোগ্য।"
    });
  }

  const apiKey = process.env.GNEWS_API_KEY;

  if (!apiKey) {
    return sendJSON(res, 500, {
      error: "সার্ভারে GNews API Key সেট করা হয়নি।"
    });
  }

  const category = cleanText(req.query.category || "world", 30).toLowerCase();
  const country = cleanText(req.query.country || "", 2).toLowerCase();
  const language = cleanText(req.query.language || "", 2).toLowerCase();
  const searchQuery = cleanText(req.query.q || "", 150);

  if (!ALLOWED_CATEGORIES.includes(category)) {
    return sendJSON(res, 400, {
      error: "সঠিক সংবাদ বিভাগ নির্বাচন করুন।"
    });
  }

  if (country && !ALLOWED_COUNTRIES.has(country)) {
    return sendJSON(res, 400, {
      error: "এই দেশের কোড বর্তমানে অনুমোদিত নয়।"
    });
  }

  if (language && !ALLOWED_LANGUAGES.has(language)) {
    return sendJSON(res, 400, {
      error: "এই ভাষা বর্তমানে অনুমোদিত নয়।"
    });
  }

  try {
    const endpoint = searchQuery
      ? `${GNEWS_API}/search`
      : `${GNEWS_API}/top-headlines`;

    const params = new URLSearchParams({
      apikey: apiKey,
      max: "10"
    });

    if (searchQuery) {
      params.set("q", searchQuery);
      params.set("sortby", "publishedAt");
    } else {
      params.set("category", category);
    }

    if (country) params.set("country", country);
    if (language) params.set("lang", language);

    const apiResponse = await fetch(
      `${endpoint}?${params.toString()}`,
      {
        method: "GET",
        headers: {
          "Accept": "application/json"
        },
        signal: AbortSignal.timeout(12000)
      }
    );

    const data = await apiResponse.json().catch(() => ({}));

    if (!apiResponse.ok) {
      console.error("GNews API error:", apiResponse.status, data);

      if (apiResponse.status === 401 || apiResponse.status === 403) {
        return sendJSON(res, 502, {
          error: "সংবাদ API অনুমতি দেয়নি। API Key ও প্ল্যান পরীক্ষা করুন।"
        });
      }

      if (apiResponse.status === 429) {
        return sendJSON(res, 503, {
          error: "সংবাদ API-এর অনুরোধ সীমা শেষ হয়েছে। পরে চেষ্টা করুন।"
        });
      }

      return sendJSON(res, 502, {
        error: "সংবাদ সরবরাহকারী থেকে তথ্য পাওয়া যায়নি।"
      });
    }

    const articles = Array.isArray(data.articles)
      ? data.articles.map(normalizeArticle).filter(article => article.title && article.url)
      : [];

    return sendJSON(res, 200, {
      success: true,
      category,
      country: country || null,
      language: language || null,
      totalArticles: articles.length,
      articles
    });

  } catch (error) {
    console.error("World News API failure:", error);

    return sendJSON(res, 500, {
      error: "সংবাদ সার্ভারে সমস্যা হয়েছে। পরে আবার চেষ্টা করুন।"
    });
  }
};
