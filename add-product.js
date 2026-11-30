import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, push, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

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

const addProductForm = document.getElementById("addProductForm");
const productNameInput = document.getElementById("productName");
const productPriceInput = document.getElementById("productPrice");
const productCategorySelect = document.getElementById("productCategory");
const productDescInput = document.getElementById("productDesc");
const productListGrid = document.getElementById("productListGrid");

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
    showToast("Top of AYNA MARKET");
  });
}

if (closeWinBtn) {
  closeWinBtn.addEventListener("click", () => {
    closeDrawer();
    showToast("AYNA MARKET Active");
  });
}

function renderProducts(items) {
  if (!productListGrid) return;
  productListGrid.innerHTML = "";

  if (!items.length) {
    productListGrid.innerHTML = `
      <div class="two-line-box">
        <span class="box-emoji">🛍</span>
        <span class="line-one">কোনো পণ্য নেই</span>
        <span class="line-two">নতুন পণ্য যোগ করুন</span>
      </div>
    `;
    return;
  }

  items.forEach((p) => {
    const emoji = (p.category || "🛍").split(" ")[0];
    const card = document.createElement("div");
    card.className = "two-line-box";
    card.innerHTML = `
      <span class="box-emoji">${emoji}</span>
      <span class="line-one">${p.name}</span>
      <span class="line-two">${p.price}</span>
    `;
    productListGrid.appendChild(card);
  });
}

if (addProductForm) {
  addProductForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = productNameInput ? productNameInput.value.trim() : "";
    const price = productPriceInput ? productPriceInput.value.trim() : "";
    const category = productCategorySelect ? productCategorySelect.value : "🛍 পণ্য";
    const desc = productDescInput ? productDescInput.value.trim() : "";

    if (!name || !price) {
      showToast("পণ্যের নাম ও মূল্য দিন");
      return;
    }

    try {
      await push(ref(db, "products"), {
        name,
        price,
        category,
        desc,
        sellerUid: auth.currentUser ? auth.currentUser.uid : "guest",
        createdAt: Date.now()
      });
      addProductForm.reset();
      showToast("নতুন পণ্য প্রকাশ হয়েছে");
    } catch (err) {
      showToast("ত্রুটি: " + err.message);
    }
  });
}

onValue(ref(db, "products"), (snapshot) => {
  const val = snapshot.val();
  const list = val ? Object.values(val).reverse() : [];
  renderProducts(list);
});

onAuthStateChanged(auth, (user) => {
  if (syncStatus) {
    syncStatus.textContent = user
      ? "🟢 Connected to AYNA BOOK Cloud"
      : "AYNA MARKET Ready";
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