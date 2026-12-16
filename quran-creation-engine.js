
/* =====================================================
   AYNA BOOK — QURAN CREATION ENGINE
   File: quran-creation-engine.js
   Subject: Creation of Universe, Earth & Humanity
   Language: Bengali
   Source: The Holy Quran
===================================================== */

const QURAN_CREATION_DATA = [

  {
    id: "universe",
    title: "মহাবিশ্ব, আসমান ও জমিনের সৃষ্টি",
    description:
      "আল্লাহ আসমানসমূহ, জমিন এবং এ দুটির মধ্যবর্তী সবকিছু সৃষ্টি করেছেন।",

    verses: [
      {
        surah: 7,
        ayah: "54",
        reference: "সূরা আল-আ'রাফ ৭:৫৪",
        meaning:
          "আল্লাহ আসমানসমূহ ও জমিন ছয় দিনে সৃষ্টি করেছেন।",
        url: "https://quran.com/7/54"
      },
      {
        surah: 32,
        ayah: "4",
        reference: "সূরা আস-সাজদাহ ৩২:৪",
        meaning:
          "আল্লাহ আসমান, জমিন এবং এ দুটির মধ্যবর্তী সবকিছু ছয় দিনে সৃষ্টি করেছেন।",
        url: "https://quran.com/32/4"
      },
      {
        surah: 41,
        ayah: "9-12",
        reference: "সূরা ফুসসিলাত ৪১:৯-১২",
        meaning:
          "জমিন, তার মধ্যে নির্ধারিত ব্যবস্থা এবং আসমানসমূহের সৃষ্টি সম্পর্কে বর্ণনা রয়েছে।",
        url: "https://quran.com/41/9-12"
      }
    ]
  },

  {
    id: "earth-life",
    title: "পানি ও জীবনের সৃষ্টি",
    description:
      "জীবনের সঙ্গে পানির সম্পর্ক সম্পর্কে কোরআনের বক্তব্য।",

    verses: [
      {
        surah: 21,
        ayah: "30",
        reference: "সূরা আল-আম্বিয়া ২১:৩০",
        meaning:
          "আল্লাহ পানি থেকে প্রত্যেক জীবন্ত বস্তু সৃষ্টি করেছেন।",
        url: "https://quran.com/21/30"
      },
      {
        surah: 24,
        ayah: "45",
        reference: "সূরা আন-নূর ২৪:৪৫",
        meaning:
          "আল্লাহ প্রত্যেক প্রাণীকে পানি থেকে সৃষ্টি করেছেন।",
        url: "https://quran.com/24/45"
      }
    ]
  },

  {
    id: "adam",
    title: "আদম (আ.)-এর সৃষ্টি",
    description:
      "প্রথম মানব আদম (আ.)-এর সৃষ্টি সম্পর্কে কোরআনের আয়াত।",

    verses: [
      {
        surah: 3,
        ayah: "59",
        reference: "সূরা আলে ইমরান ৩:৫৯",
        meaning:
          "আদম (আ.)-কে মাটি থেকে সৃষ্টি করার বিষয়টি বর্ণিত হয়েছে।",
        url: "https://quran.com/3/59"
      },
      {
        surah: 15,
        ayah: "26",
        reference: "সূরা আল-হিজর ১৫:২৬",
        meaning:
          "মানুষকে শুকনো ঠনঠনে মাটি ও পরিবর্তিত কাদা থেকে সৃষ্টি করার কথা বলা হয়েছে।",
        url: "https://quran.com/15/26"
      },
      {
        surah: 38,
        ayah: "71-72",
        reference: "সূরা সোয়াদ ৩৮:৭১-৭২",
        meaning:
          "আদম (আ.)-কে মাটি থেকে সৃষ্টি, আকৃতি প্রদান এবং তাঁর মধ্যে রূহ সঞ্চারের কথা এসেছে।",
        url: "https://quran.com/38/71-72"
      }
    ]
  },

  {
    id: "human-development",
    title: "মানুষের সৃষ্টি ও বিকাশ",
    description:
      "মানুষের বংশধর এবং মাতৃগর্ভে বিকাশের পর্যায় সম্পর্কে আয়াত।",

    verses: [
      {
        surah: 23,
        ayah: "12-14",
        reference: "সূরা আল-মুমিনুন ২৩:১২-১৪",
        meaning:
          "মানুষের সৃষ্টি, শুক্রবিন্দু, আলাকাহ, মুদগাহ, অস্থি ও মাংসের পর্যায় বর্ণিত হয়েছে।",
        url: "https://quran.com/23/12-14"
      },
      {
        surah: 32,
        ayah: "7-9",
        reference: "সূরা আস-সাজদাহ ৩২:৭-৯",
        meaning:
          "মানুষের প্রাথমিক সৃষ্টি, বংশধর এবং শ্রবণ, দৃষ্টি ও অন্তরের নিয়ামতের কথা বলা হয়েছে।",
        url: "https://quran.com/32/7-9"
      }
    ]
  },

  {
    id: "humanity",
    title: "মানবজাতির সৃষ্টি ও পরিচয়",
    description:
      "মানুষের একক উৎস, পারস্পরিক পরিচয় এবং মর্যাদা।",

    verses: [
      {
        surah: 4,
        ayah: "1",
        reference: "সূরা আন-নিসা ৪:১",
        meaning:
          "মানুষকে এক প্রাণ থেকে সৃষ্টি এবং সেখান থেকে তার জোড়া ও বহু নারী-পুরুষ বিস্তারের কথা বলা হয়েছে।",
        url: "https://quran.com/4/1"
      },
      {
        surah: 49,
        ayah: "13",
        reference: "সূরা আল-হুজুরাত ৪৯:১৩",
        meaning:
          "মানুষকে বিভিন্ন জাতি ও গোত্রে বিভক্ত করা হয়েছে, যাতে তারা পরস্পর পরিচিত হতে পারে। আল্লাহর কাছে মর্যাদার ভিত্তি তাকওয়া।",
        url: "https://quran.com/49/13"
      }
    ]
  },

  {
    id: "human-purpose",
    title: "মানুষের দায়িত্ব ও উদ্দেশ্য",
    description:
      "মানুষের দায়িত্ব, পরীক্ষা এবং ইবাদতের উদ্দেশ্য।",

    verses: [
      {
        surah: 2,
        ayah: "30",
        reference: "সূরা আল-বাকারা ২:৩০",
        meaning:
          "পৃথিবীতে খলিফা বা প্রতিনিধি স্থাপনের বিষয়ে আল্লাহ ফেরেশতাদের সঙ্গে আলোচনা করেছেন।",
        url: "https://quran.com/2/30"
      },
      {
        surah: 51,
        ayah: "56",
        reference: "সূরা আয-যারিয়াত ৫১:৫৬",
        meaning:
          "জিন ও মানুষকে আল্লাহর ইবাদতের জন্য সৃষ্টি করা হয়েছে।",
        url: "https://quran.com/51/56"
      }
    ]
  }

];

/* =====================================================
   ENGINE
===================================================== */

export class QuranCreationEngine {

  constructor(options = {}) {
    this.language = options.language || "bn";
    this.data = QURAN_CREATION_DATA;
  }

  getAllTopics() {
    return this.data.map(topic => ({
      id: topic.id,
      title: topic.title,
      description: topic.description,
      verseCount: topic.verses.length
    }));
  }

  getTopic(id) {
    return this.data.find(topic => topic.id === id) || null;
  }

  getAllVerses() {
    return this.data.flatMap(topic =>
      topic.verses.map(verse => ({
        ...verse,
        topicId: topic.id,
        topicTitle: topic.title
      }))
    );
  }

  search(keyword) {
    const query = String(keyword || "")
      .trim()
      .toLowerCase();

    if (!query) return [];

    return this.getAllVerses().filter(verse =>
      [
        verse.reference,
        verse.meaning,
        verse.topicTitle
      ].some(value =>
        value.toLowerCase().includes(query)
      )
    );
  }

  getVerseCount() {
    return this.getAllVerses().length;
  }

  getTopicCount() {
    return this.data.length;
  }

  getSourceInformation() {
    return {
      name: "Al-Quran",
      language: "Arabic",
      explanationLanguage: "Bengali",
      explanationType: "সংক্ষিপ্ত ভাবার্থ",
      source: "https://quran.com/",
      verifiedReferences: true
    };
  }

  render(container) {
    if (!container) {
      throw new Error("Quran content container not found.");
    }

    container.replaceChildren();

    this.data.forEach(topic => {

      const section = document.createElement("section");
      section.className = "quran-topic";

      const heading = document.createElement("h2");
      heading.textContent = topic.title;

      const description = document.createElement("p");
      description.textContent = topic.description;

      section.append(heading, description);

      topic.verses.forEach(verse => {

        const article = document.createElement("article");
        article.className = "quran-verse";

        const title = document.createElement("h3");
        title.textContent = verse.reference;

        const meaning = document.createElement("p");
        meaning.textContent = verse.meaning;

        const link = document.createElement("a");
        link.href = verse.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "কোরআনের আয়াত পড়ুন ↗";

        article.append(title, meaning, link);
        section.append(article);
      });

      container.append(section);
    });

    return container;
  }

}

/* =====================================================
   DEFAULT ENGINE INSTANCE
===================================================== */

export const quranCreation =
  new QuranCreationEngine();

export default quranCreation;

/* END AYNA QURAN CREATION ENGINE */
