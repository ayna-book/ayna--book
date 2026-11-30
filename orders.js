import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getDatabase(app);

const menuButton = document.getElementById("menuButton");
const closeMenu = document.getElementById("closeMenu");
const drawer = document.getElementById("drawer");
const drawerBackdrop = document.getElementById("drawerBackdrop");
const logoutBtn = document.getElementById("logout");
const syncStatus = document.getElementById("syncStatus");
const yearEl = document.getElementById("year");
const toastEl = document.getElementById("toast");
const minBtn = document.getElementById("minBtn");
const closeWinBtn = document.getElementById("closeWinBtn");

const trackOrderInput = document.getElementById("trackOrderInput");
const trackOrderBtn = document.getElementById("trackOrderBtn");
const ordersGrid = document.getElementById("ordersGrid");

let allOrders = [];

if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.style.display = "block";
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastEl.style.display = "none";
  }, 2800);
}

function openDrawer(e) {
  if (e) e.preventDefault();
  if (drawer) drawer.classList.add("open");
  if (drawerBackdrop) drawerBackdrop.classList.add("open");
}

function closeDrawer() {
  if (drawer) drawer.classList.remove("open");
  if (drawerBackdrop) drawerBackdrop.classList.remove("open");
}

if (menuButton) menuButton.addEventListener("click", openDrawer);
if (closeMenu) closeMenu.addEventListener("click", closeDrawer);
if (drawerBackdrop) drawerBackdrop.addEventListener("click", closeDrawer);

if (minBtn) {
  minBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast("Top of Orders");
  });
}

if (closeWinBtn) {
  closeWinBtn.addEventListener("click", () => {
    closeDrawer();
    showToast("AYNA BOOK Orders Active");
  });
}

function renderOrders(list) {
  if (!ordersGrid) return;
  ordersGrid.innerHTML = "";

  if (!list.length) {
    ordersGrid.innerHTML = `
      <div class="two-line-box">
        <span class="box-emoji">📦</span>
        <span class="line-one">কোনো অর্ডার নেই</span>
        <span class="line-two">NO ORDERS YET</span>
      </div>
    `;
    return;
  }

  list.forEach((order) => {
    const card = document.createElement("div");
    card.className = "two-line-box";
    card.innerHTML = `
      <span class="box-emoji">📦</span>
      <span class="line-one">${order.itemName || order.id}</span>
      <span class="line-two">${order.status || "PROCESSING"}</span>
    `;
    ordersGrid.appendChild(card);
  });
}

if (trackOrderBtn) {
  trackOrderBtn.addEventListener("click", () => {
    const q = trackOrderInput ? trackOrderInput.value.trim().toLowerCase() : "";
    if (!q) {
      renderOrders(allOrders);
      return;
    }
    const filtered = allOrders.filter(
      (o) =>
        String(o.id || "").toLowerCase().includes(q) ||
        String(o.itemName || "").toLowerCase().includes(q)
    );
    renderOrders(filtered);
    showToast(filtered.length ? `${filtered.length}টি অর্ডার পাওয়া গেছে` : "অর্ডার পাওয়া যায়নি");
  });
}

onValue(ref(db, "orders"), (snapshot) => {
  const val = snapshot.val();
  allOrders = val
    ? Object.entries(val).map(([id, data]) => ({ id, ...data })).reverse()
    : [];
  renderOrders(allOrders);
});

onAuthStateChanged(auth, (user) => {
  if (syncStatus) {
    syncStatus.textContent = user
      ? "🟢 Connected to AYNA BOOK Cloud"
      : "AYNA BOOK Orders Ready";
  }
});

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      await signOut(auth);
      showToast("Logged out successfully");
      closeDrawer();
      setTimeout(() => {
        window.location.href = "index.html";
      }, 900);
    } catch (error) {
      showToast("Logout error: " + error.message);
    }
  });
}