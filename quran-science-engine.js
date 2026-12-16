
/* =========================================================
   AYNA BOOK — QURAN & SCIENCE RESEARCH ENGINE
   File: quran-science-engine.js
   Language: Bengali
   Purpose: Quranic verses + scientific comparison
   Important: Compatibility is NOT proof of scientific miracle.
========================================================= */

const QURAN_SCIENCE_DATA = [

  {
    id: "universe",
    title: "মহাবিশ্ব ও আসমান-জমিনের সৃষ্টি",
    category: "জ্যোতির্বিজ্ঞান",
    quran: [
      {
        reference: "সূরা আল-আ'রাফ ৭:৫৪",
        url: "https://quran.com/7/54",
        meaning: "আল্লাহ আসমানসমূহ ও জমিন ছয় দিনে সৃষ্টি করেছেন।"
      },
      {
        reference: "সূরা ফুসসিলাত ৪১:৯-১২",
        url: "https://quran.com/41/9-12",
        meaning: "জমিন ও আসমানসমূহের সৃষ্টি সম্পর্কে বর্ণনা রয়েছে।"
      }
    ],
    science: {
      field: "মহাকাশবিজ্ঞান ও মহাবিশ্বতত্ত্ব",
      established:
        "আধুনিক মহাকাশবিজ্ঞান পর্যবেক্ষণের মাধ্যমে মহাবিশ্বের সম্প্রসারণ এবং প্রাচীন উত্তপ্ত-ঘন অবস্থার পক্ষে শক্তিশালী প্রমাণ পেয়েছে।",
      comparison:
        "কিছু গবেষক কোরআনের সৃষ্টি-সংক্রান্ত আয়াতের সঙ্গে মহাবিশ্বের উৎপত্তি নিয়ে বৈজ্ঞানিক আলোচনার তুলনা করেন।",
      caution:
        "কোরআনের 'ছয় দিন' বা সৃষ্টি-বর্ণনাকে সরাসরি আধুনিক মহাবিশ্বতত্ত্বের নির্দিষ্ট সময়পরিমাপের সমান বলা যায় না।"
    },
    assessment: "ব্যাখ্যাগত তুলনা; সরাসরি বৈজ্ঞানিক প্রমাণ নয়।"
  },

  {
    id: "water-life",
    title: "পানি ও জীবনের সম্পর্ক",
    category: "জীববিজ্ঞান",
    quran: [
      {
        reference: "সূরা আল-আম্বিয়া ২১:৩০",
        url: "https://quran.com/21/30",
        meaning: "জীবন্ত সবকিছুকে পানি থেকে সৃষ্টি করার কথা বলা হয়েছে।"
      },
      {
        reference: "সূরা আন-নূর ২৪:৪৫",
        url: "https://quran.com/24/45",
        meaning: "প্রত্যেক প্রাণীকে পানি থেকে সৃষ্টির কথা উল্লেখ রয়েছে।"
      }
    ],
    science: {
      field: "জীববিজ্ঞান ও প্রাণরসায়ন",
      established:
        "পৃথিবীতে পরিচিত জীবনের জন্য পানি অত্যন্ত গুরুত্বপূর্ণ। জীবকোষের বহু রাসায়নিক প্রক্রিয়া পানিনির্ভর।",
      comparison:
        "পানির সঙ্গে জীবনের সম্পর্ক বিষয়ে কোরআনের বক্তব্যের সঙ্গে জীববিজ্ঞানের একটি গুরুত্বপূর্ণ মিল আলোচিত হয়।",
      caution:
        "জীববিজ্ঞানের তথ্য দিয়ে আয়াতের প্রতিটি ধর্মীয় বা সৃষ্টিতাত্ত্বিক অর্থ নির্ধারণ করা যায় না।"
    },
    assessment: "বৈজ্ঞানিকভাবে সমর্থিত সাধারণ সম্পর্ক; ধর্মীয় ব্যাখ্যা পৃথক।"
  },

  {
    id: "embryology",
    title: "মানুষের ভ্রূণবিকাশ",
    category: "চিকিৎসাবিজ্ঞান",
    quran: [
      {
        reference: "সূরা আল-মুমিনুন ২৩:১২-১৪",
        url: "https://quran.com/23/12-14",
        meaning: "মানুষের সৃষ্টির বিভিন্ন পর্যায়ের বর্ণনা রয়েছে।"
      },
      {
        reference: "সূরা আল-হাজ্জ ২২:৫",
        url: "https://quran.com/22/5",
        meaning: "মানুষের মাতৃগর্ভে বিকাশের কয়েকটি পর্যায়ের উল্লেখ রয়েছে।"
      }
    ],
    science: {
      field: "ভ্রূণবিদ্যা",
      established:
        "আধুনিক ভ্রূণবিদ্যায় নিষেক, কোষবিভাজন, ভ্রূণের বৃদ্ধি, অঙ্গ-প্রত্যঙ্গের বিকাশ এবং গর্ভকালীন পরিবর্তন পর্যবেক্ষণ করা হয়।",
      comparison:
        "কোরআনের ভ্রূণবিকাশের বর্ণনার সঙ্গে আধুনিক ভ্রূণবিদ্যার পর্যায়গুলো তুলনা করা হয়।",
      caution:
        "কোরআনের শব্দগুলোর অনুবাদ ও প্রাচীন তাফসিরের ব্যাখ্যা নিয়ে আলোচনা রয়েছে। এগুলোকে আধুনিক চিকিৎসাবিজ্ঞানের নির্দিষ্ট পরিভাষার সঙ্গে একেবারে অভিন্ন বলা ঠিক নয়।"
    },
    assessment: "আলোচনাযোগ্য তুলনা; নির্দিষ্ট চিকিৎসাবৈজ্ঞানিক মডেলের সরাসরি প্রমাণ নয়।"
  },

  {
    id: "mountains",
    title: "পাহাড় ও পৃথিবীর ভূপ্রকৃতি",
    category: "ভূবিজ্ঞান",
    quran: [
      {
        reference: "সূরা আন-নাবা ৭৮:৬-৭",
        url: "https://quran.com/78/6-7",
        meaning: "পাহাড়কে পেরেকের সঙ্গে তুলনা করা হয়েছে।"
      },
      {
        reference: "সূরা আল-আম্বিয়া ২১:৩১",
        url: "https://quran.com/21/31",
        meaning: "পৃথিবীতে পর্বত স্থাপন এবং পথ তৈরির কথা বলা হয়েছে।"
      }
    ],
    science: {
      field: "ভূতত্ত্ব ও প্লেট টেকটনিক্স",
      established:
        "পাহাড় গঠনের সঙ্গে ভূত্বকের চলাচল, সংঘর্ষ, ভাঁজ, আগ্নেয়ক্রিয়া এবং অন্যান্য ভূতাত্ত্বিক প্রক্রিয়ার সম্পর্ক রয়েছে।",
      comparison:
        "কিছু ব্যাখ্যায় পাহাড়ের গঠন ও ভূগর্ভস্থ বিস্তারের সঙ্গে আয়াতের তুলনা করা হয়।",
      caution:
        "পাহাড় পৃথিবীর ভূমিকম্প বন্ধ করে দেয় বা সম্পূর্ণ স্থিতিশীল করে—এমন দাবি আধুনিক ভূবিজ্ঞানের সাধারণ সিদ্ধান্ত নয়।"
    },
    assessment: "ভূতাত্ত্বিক তুলনা; আয়াতের অর্থ নিয়ে ব্যাখ্যাগত আলোচনা রয়েছে।"
  },

  {
    id: "human-origin",
    title: "মানবজাতির একক উৎস",
    category: "মানবজীবন ও সমাজ",
    quran: [
      {
        reference: "সূরা আন-নিসা ৪:১",
        url: "https://quran.com/4/1",
        meaning: "মানুষকে এক প্রাণ থেকে সৃষ্টি এবং তার থেকে জোড়া সৃষ্টির কথা বলা হয়েছে।"
      },
      {
        reference: "সূরা আল-হুজুরাত ৪৯:১৩",
        url: "https://quran.com/49/13",
        meaning: "মানুষকে বিভিন্ন জাতি ও গোত্রে বিভক্ত করার উদ্দেশ্য পারস্পরিক পরিচয়।"
      }
    ],
    science: {
      field: "মানববিবর্তন ও জিনতত্ত্ব",
      established:
        "মানব জিনতত্ত্ব ও জীবাশ্ম গবেষণা আধুনিক মানুষের আফ্রিকান উৎস এবং মানুষের জনসংখ্যার ইতিহাস নিয়ে প্রমাণ সরবরাহ করে।",
      comparison:
        "মানবজাতির সম্পর্ক, বংশপরম্পরা এবং সাধারণ পূর্বপুরুষ নিয়ে ধর্মীয় ও বৈজ্ঞানিক আলোচনার ক্ষেত্র রয়েছে।",
      caution:
        "একক মানব-উৎসের ধর্মীয় বক্তব্য এবং আধুনিক জনসংখ্যা-জিনতত্ত্বের ধারণা একই ধরনের প্রশ্নের উত্তর দেয় না।"
    },
    assessment: "ধর্মীয় বক্তব্য ও বৈজ্ঞানিক মানব-ইতিহাসকে পৃথকভাবে ব্যাখ্যা করতে হবে।"
  },

  {
    id: "day-night",
    title: "দিন-রাত ও মহাজাগতিক নিয়ম",
    category: "জ্যোতির্বিজ্ঞান",
    quran: [
      {
        reference: "সূরা আল-আম্বিয়া ২১:৩৩",
        url: "https://quran.com/21/33",
        meaning: "রাত, দিন, সূর্য ও চাঁদের চলাচলের কথা বলা হয়েছে।"
      },
      {
        reference: "সূরা ইয়াসিন ৩৬:৩৮-৪০",
        url: "https://quran.com/36/38-40",
        meaning: "সূর্য, চাঁদ এবং তাদের নির্ধারিত গতিপথের কথা বলা হয়েছে।"
      }
    ],
    science: {
      field: "জ্যোতির্বিজ্ঞান",
      established:
        "পৃথিবীর আবর্তনের কারণে দিন-রাত হয়। পৃথিবী সূর্যকে প্রদক্ষিণ করে এবং চাঁদ পৃথিবীকে প্রদক্ষিণ করে।",
      comparison:
        "মহাজাগতিক বস্তুগুলোর নিয়মিত চলাচল নিয়ে কোরআনের আয়াতের সঙ্গে জ্যোতির্বিজ্ঞানের তুলনা করা হয়।",
      caution:
        "আয়াতের ভাষাকে আধুনিক কক্ষপথের গাণিতিক সমীকরণ হিসেবে উপস্থাপন করা উচিত নয়।"
    },
    assessment: "প্রাকৃতিক পর্যবেক্ষণের সঙ্গে তুলনাযোগ্য; ব্যাখ্যা সতর্কতার সঙ্গে করতে হবে।"
  },

  {
    id: "human-purpose",
    title: "মানুষের দায়িত্ব ও নৈতিকতা",
    category: "নৈতিকতা ও দর্শন",
    quran: [
      {
        reference: "সূরা আল-বাকারা ২:৩০",
        url: "https://quran.com/2/30",
        meaning: "পৃথিবীতে খলিফা বা প্রতিনিধি স্থাপনের কথা এসেছে।"
      },
      {
        reference: "সূরা আয-যারিয়াত ৫১:৫৬",
        url: "https://quran.com/51/56",
        meaning: "জিন ও মানুষকে আল্লাহর ইবাদতের জন্য সৃষ্টি করা হয়েছে।"
      }
    ],
    science: {
      field: "নৈতিক দর্শন ও সামাজিক বিজ্ঞান",
      established:
        "বিজ্ঞান মানুষের আচরণ, সমাজ, সহযোগিতা, পরিবেশের ওপর প্রভাব এবং মানবকল্যাণ নিয়ে গবেষণা করে।",
      comparison:
        "মানুষের দায়িত্ব, পৃথিবীর যত্ন এবং নৈতিক আচরণ নিয়ে ধর্মীয় ও সামাজিক আলোচনার মিল রয়েছে।",
      caution:
        "ইবাদত, স্রষ্টার উদ্দেশ্য এবং নৈতিক দায়িত্ব ধর্মতাত্ত্বিক ও দার্শনিক প্রশ্ন; পরীক্ষাগারে সরাসরি মাপা যায় না।"
    },
    assessment: "মূলত ধর্মীয় ও নৈতিক আলোচনা; পরীক্ষাগারভিত্তিক বৈজ্ঞানিক সিদ্ধান্ত নয়।"
  }

];


/* =========================================================
   QURAN SCIENCE ENGINE CLASS
========================================================= */

export class QuranScienceEngine {

  constructor(options = {}) {
    this.language = options.language || "bn";
    this.data = QURAN_SCIENCE_DATA;
    this.version = "1.0.0";
  }

  getAllTopics() {
    return this.data.map(item => ({
      id: item.id,
      title: item.title,
      category: item.category,
      verseCount: item.quran.length,
      assessment: item.assessment
    }));
  }

  getTopic(id) {
    return this.data.find(item => item.id === id) || null;
  }

  getAllVerses() {
    return this.data.flatMap(topic =>
      topic.quran.map(verse => ({
        ...verse,
        topicId: topic.id,
        topicTitle: topic.title
      }))
    );
  }

  getScienceInformation(id) {
    const topic = this.getTopic(id);

    if (!topic) return null;

    return {
      topic: topic.title,
      category: topic.category,
      science: topic.science,
      assessment: topic.assessment
    };
  }

  search(keyword) {
    const query = String(keyword || "")
      .trim()
      .toLowerCase();

    if (!query) return [];

    return this.data.filter(topic => {

      const text = [
        topic.title,
        topic.category,
        topic.assessment,
        topic.science.field,
        topic.science.established,
        topic.science.comparison,
        topic.science.caution,
        ...topic.quran.map(v =>
          v.reference + " " + v.meaning
        )
      ].join(" ").toLowerCase();

      return text.includes(query);
    });
  }

  getStatistics() {
    return {
      topicCount: this.data.length,
      verseCount: this.getAllVerses().length,
      language: this.language,
      version: this.version
    };
  }

  render(container) {
    if (!container) {
      throw new Error("Quran Science container not found.");
    }

    container.replaceChildren();

    this.data.forEach(topic => {

      const section = document.createElement("section");
      section.className = "quran-science-topic";

      const heading = document.createElement("h2");
      heading.textContent = topic.title;

      const category = document.createElement("p");
      category.textContent = "বিষয়: " + topic.category;

      const assessment = document.createElement("p");
      assessment.textContent =
        "মূল্যায়ন: " + topic.assessment;

      section.append(heading, category);

      const quranHeading = document.createElement("h3");
      quranHeading.textContent = "কোরআনের আয়াত";
      section.append(quranHeading);

      topic.quran.forEach(verse => {

        const article = document.createElement("article");
        article.className = "quran-science-verse";

        const reference = document.createElement("strong");
        reference.textContent = verse.reference;

        const meaning = document.createElement("p");
        meaning.textContent = verse.meaning;

        const link = document.createElement("a");
        link.href = verse.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "আয়াত পড়ুন ↗";

        article.append(reference, meaning, link);
        section.append(article);
      });

      const scienceHeading = document.createElement("h3");
      scienceHeading.textContent = "বিজ্ঞানের বক্তব্য";

      section.append(scienceHeading);

      const field = document.createElement("p");
      field.textContent =
        "বিজ্ঞানের শাখা: " + topic.science.field;

      const established = document.createElement("p");
      established.textContent =
        "প্রতিষ্ঠিত তথ্য: " + topic.science.established;

      const comparison = document.createElement("p");
      comparison.textContent =
        "তুলনামূলক আলোচনা: " + topic.science.comparison;

      const caution = document.createElement("p");
      caution.textContent =
        "সতর্কতা: " + topic.science.caution;

      section.append(
        field,
        established,
        comparison,
        caution,
        assessment
      );

      container.append(section);
    });

    return container;
  }

}


/* =========================================================
   DEFAULT INSTANCE
========================================================= */

export const quranScience =
  new QuranScienceEngine();

export default quranScience;

/* END AYNA QURAN SCIENCE ENGINE */
