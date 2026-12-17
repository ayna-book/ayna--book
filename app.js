const STORAGE_KEYS = {
  SESSION: "ayna_session_v1",
  POSTS: "ayna_posts_v1"
};

const defaultPosts = [
  {
    id: "welcome-1",
    author: "Ayna System",
    text: "স্বাগতম! আপনার Ayna Book অ্যাপের মূল ইন্টারফেস সক্রিয় হয়েছে।",
    createdAt: new Date().toISOString()
  }
];

function getSession() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION) || "null");
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.SESSION);
}

function getPosts() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.POSTS) || "null");
    return Array.isArray(saved) && saved.length ? saved : [...defaultPosts];
  } catch {
    return [...defaultPosts];
  }
}

function savePosts(posts) {
  localStorage.setItem(STORAGE_KEYS.POSTS, JSON.stringify(posts));
}

function updateNetworkBadge() {
  const badge = document.getElementById("netStatus");
  if (!badge) return;
  const online = navigator.onLine;
  badge.textContent = online ? "অনলাইন" : "অফলাইন";
  badge.classList.toggle("offline", !online);
}

function renderSessionUI() {
  const session = getSession();
  const authNavBtn = document.getElementById("authNavBtn");
  const activeUserBox = document.getElementById("activeUserBox");
  const activeUserName = document.getElementById("activeUserName");
  const activeUserEmail = document.getElementById("activeUserEmail");
  const logoutBtn = document.getElementById("logoutBtn");

  if (session && session.email) {
    if (authNavBtn) {
      authNavBtn.textContent = session.name || "অ্যাকাউন্ট";
      authNavBtn.href = "./profile.html";
    }
    if (activeUserBox) activeUserBox.hidden = false;
    if (activeUserName) activeUserName.textContent = session.name || "ইউজার";
    if (activeUserEmail) activeUserEmail.textContent = session.email;
  } else {
    if (activeUserBox) activeUserBox.hidden = true;
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      clearSession();
      window.location.reload();
    });
  }
}

function renderFeed() {
  const feedList = document.getElementById("feedList");
  if (!feedList) return;

  const posts = getPosts();
  feedList.innerHTML = posts
    .map((post) => {
      const dateStr = new Date(post.createdAt).toLocaleString("bn-BD");
      return `
        <article class="post-item">
          <div class="post-meta">
            <strong>${escapeHTML(post.author)}</strong>
            <span>${escapeHTML(dateStr)}</span>
          </div>
          <div>${escapeHTML(post.text)}</div>
        </article>
      `;
    })
    .join("");
}

function escapeHTML(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

document.addEventListener("DOMContentLoaded", () => {
  updateNetworkBadge();
  renderSessionUI();
  renderFeed();

  window.addEventListener("online", updateNetworkBadge);
  window.addEventListener("offline", updateNetworkBadge);

  const postForm = document.getElementById("postForm");
  if (postForm) {
    postForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("postInput");
      const text = input?.value.trim();
      if (!text) return;

      const session = getSession();
      const author = session?.name || session?.email || "অতিথি ইউজার";
      const posts = getPosts();

      posts.unshift({
        id: `post-${Date.now()}`,
        author,
        text,
        createdAt: new Date().toISOString()
      });

      savePosts(posts);
      input.value = "";
      renderFeed();
    });
  }

  const clearDemoBtn = document.getElementById("clearDemoBtn");
  if (clearDemoBtn) {
    clearDemoBtn.addEventListener("click", () => {
      savePosts([...defaultPosts]);
      renderFeed();
    });
  }
});