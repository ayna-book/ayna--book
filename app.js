
/* =====================================================
   AYNA BOOK
   FILE: app.js
   VERSION: 1.0
   ===================================================== */

const STORAGE_KEY = "ayna_book_posts_v1";

// 1. PAGE NAVIGATION

const pages = document.querySelectorAll(".page");
const navButtons = document.querySelectorAll(".nav-btn");

function openPage(pageId) {
  const target = document.getElementById(pageId);

  if (!target) return;

  pages.forEach(page => {
    page.classList.remove("active");
  });

  target.classList.add("active");

  navButtons.forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

navButtons.forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

// 2. MENU BUTTON

const menuBtn = document.getElementById("menuBtn");

if (menuBtn) {
  menuBtn.addEventListener("click", () => {
    const choices = [
      ["হোম", "home"],
      ["এক্সপ্লোর", "explore"],
      ["কমিউনিটি", "community"],
      ["মেসেঞ্জার", "messenger"],
      ["ভিডিও", "video"],
      ["মার্কেট", "market"],
      ["নিউজ", "news"],
      ["AYNA AI", "ai"],
      ["প্রোফাইল", "profile"],
      ["Technology Hub", "technology"]
    ];

    const selected = prompt(
      "কোন পেজে যেতে চান?\n\n" +
      choices.map((item, index) =>
        `${index + 1}. ${item[0]}`
      ).join("\n") +
      "\n\nনম্বর লিখুন:"
    );

    const index = Number(selected) - 1;

    if (index >= 0 && index < choices.length) {
      openPage(choices[index][1]);
    }
  });
}

// 3. POST STORAGE

function getPosts() {
  try {
    return JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );
  } catch (error) {
    console.error("Post loading error:", error);
    return [];
  }
}

function savePosts(posts) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(posts)
    );
    return true;
  } catch (error) {
    console.error("Post saving error:", error);
    alert("পোস্ট সংরক্ষণ করা যায়নি।");
    return false;
  }
}

// 4. CREATE POST

const postText = document.getElementById("postText");
const publishBtn = document.getElementById("publishBtn");
const feed = document.getElementById("feed");

if (publishBtn) {
  publishBtn.addEventListener("click", () => {
    createPost();
  });
}

function createPost() {
  const text = postText?.value.trim();

  if (!text) {
    alert("পোস্ট লেখার জন্য কিছু লিখুন।");
    return;
  }

  const post = {
    id: Date.now(),
    text: text,
    author: "AYNA BOOK User",
    createdAt: new Date().toISOString()
  };

  const posts = getPosts();

  posts.unshift(post);

  if (!savePosts(posts)) return;

  postText.value = "";

  renderPosts();

  openPage("home");
}

// 5. DISPLAY POSTS

function renderPosts() {
  if (!feed) return;

  const posts = getPosts();

  feed.innerHTML = "";

  if (posts.length === 0) {
    feed.innerHTML = `
      <div class="empty-feed">
        <p>এখনো কোনো পোস্ট নেই।</p>
      </div>
    `;
    return;
  }

  posts.forEach(post => {
    const card = document.createElement("article");

    card.style.cssText = `
      background:#111827;
      border:1px solid #263247;
      border-radius:14px;
      padding:15px;
      margin-bottom:14px;
    `;

    const header = document.createElement("div");
    header.style.cssText = `
      display:flex;
      align-items:center;
      gap:10px;
      margin-bottom:12px;
    `;

    const avatar = document.createElement("div");
    avatar.textContent = "A";
    avatar.style.cssText = `
      width:38px;
      height:38px;
      border-radius:50%;
      background:#d6b65c;
      color:#111;
      display:grid;
      place-items:center;
      font-weight:bold;
    `;

    const author = document.createElement("strong");
    author.textContent = post.author;

    header.append(avatar, author);

    const content = document.createElement("p");
    content.textContent = post.text;
    content.style.cssText = `
      color:white;
      white-space:pre-wrap;
      line-height:1.7;
      margin-bottom:13px;
    `;

    const actions = document.createElement("div");
    actions.style.cssText = `
      display:flex;
      justify-content:space-around;
      border-top:1px solid #263247;
      padding-top:12px;
      color:#c5cedb;
      font-size:13px;
    `;

    ["♡ লাইক", "💬 কমেন্ট", "☺ রিয়েক্ট", "↗ শেয়ার"].forEach(label => {
      const button = document.createElement("button");
      button.textContent = label;
      button.type = "button";
      button.style.cssText = `
        color:inherit;
        background:transparent;
        border:0;
        cursor:pointer;
        font-size:inherit;
      `;
      actions.appendChild(button);
    });

    card.append(header, content, actions);
    feed.appendChild(card);
  });
}

// 6. LOCAL MEDIA PREVIEW

const mediaInputs = document.querySelectorAll(
  '.media-option input[type="file"]'
);

mediaInputs.forEach(input => {
  input.addEventListener("change", () => {
    const file = input.files?.[0];

    if (!file) return;

    const maxSize = 20 * 1024 * 1024;

    if (file.size > maxSize) {
      alert("প্রিভিউয়ের জন্য ফাইলটি ২০ MB-এর মধ্যে রাখুন।");
      input.value = "";
      return;
    }

    const previewUrl = URL.createObjectURL(file);

    const preview = document.createElement("div");
    preview.style.cssText = `
      margin-top:12px;
      padding:10px;
      background:#172033;
      border-radius:10px;
    `;

    if (file.type.startsWith("image/")) {
      const image = document.createElement("img");
      image.src = previewUrl;
      image.alt = "নির্বাচিত ছবি";
      image.style.cssText = `
        width:100%;
        max-height:350px;
        object-fit:contain;
        border-radius:8px;
      `;
      preview.appendChild(image);

    } else if (file.type.startsWith("video/")) {
      const video = document.createElement("video");
      video.src = previewUrl;
      video.controls = true;
      video.playsInline = true;
      video.style.width = "100%";
      preview.appendChild(video);

    } else if (file.type.startsWith("audio/")) {
      const audio = document.createElement("audio");
      audio.src = previewUrl;
      audio.controls = true;
      audio.style.width = "100%";
      preview.appendChild(audio);

    } else {
      alert("এই ফাইলের ধরন সমর্থিত নয়।");
      URL.revokeObjectURL(previewUrl);
      return;
    }

    const oldPreview = document.getElementById("mediaPreview");

    if (oldPreview) {
      oldPreview.remove();
    }

    preview.id = "mediaPreview";
    document.querySelector(".composer")?.appendChild(preview);
  });
});

// 7. PROFILE NAME

const profileName = document.getElementById("profileName");

const savedName = localStorage.getItem("ayna_profile_name");

if (profileName) {
  profileName.textContent = savedName || "অতিথি ব্যবহারকারী";
}

// 8. INITIALIZE APP

renderPosts();
openPage("home");

console.log("AYNA BOOK app initialized.");
