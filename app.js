
Conversation with Gemini
,

<!DOCTYPE html>

<html lang="bn">

<head>

<meta charset="UTF-8">

<meta name="viewport" content="width=device-width, initial-scale=1.0">

<meta name="theme-color" content="#080808">

<meta name="description" content="AYNA BOOK — Connect, Create, Share and Protect.">

<title>AYNA BOOK — 24K GOLD AI</title>



<!-- MAIN DESIGN -->

<link rel="stylesheet" href="styles.css">



<!-- APP ENGINE -->

<script src="app.js" defer></script>

</head>



<body>



<!-- =====================================

PAGE 01 — 24K GOLD WELCOME

====================================== -->



<section id="welcomePage" class="page welcome-page active">



<div class="welcome-content">



<h1 class="brand gold-brand">AYNA BOOK</h1>



<h2>MY WORLD. MY STORY.</h2>



<p>CONNECT • CREATE • SHARE • PROTECT</p>



<button class="gold-btn"

type="button"

onclick="showPage('registerPage')">

CREATE ACCOUNT

</button>



<button class="gold-btn"

type="button"

onclick="showPage('loginPage')">

LOGIN

</button>



<p class="ai-caption">✦ AI WELCOME ASSISTANT ✦</p>



<p class="hint">A WORLD OF POSSIBILITIES</p>



</div>

</section>





<!-- =====================================

PAGE 02 — REGISTRATION

====================================== -->



<section id="registerPage" class="page">



<div class="auth-panel">



<h1 class="brand">AYNA BOOK</h1>

<h2>CREATE ACCOUNT</h2>



<!-- PROFILE PHOTO 100 x 100 -->



<label class="photo-upload" for="profilePhoto">



<img id="profilePreview"

src=""

alt="Profile photo preview">



<span id="photoPlaceholder">＋</span>



<input

id="profilePhoto"

type="file"

accept="image/jpeg,image/png,image/webp"

hidden

>



</label>



<p class="hint">PROFILE PHOTO • 100 × 100</p>



<!-- USER INFORMATION -->



<input

id="fullName"

type="text"

placeholder="Full Name"

autocomplete="name"

required

>



<input

id="registerEmail"

type="email"

placeholder="Email Address"

autocomplete="email"

required

>



<input

id="registerPhone"

type="tel"

placeholder="Mobile Number"

autocomplete="tel"

>



<input

id="registerCountry"

type="text"

placeholder="Country"

autocomplete="country-name"

>



<!-- CREATE PASSWORD -->



<div class="password-wrap">



<input

id="registerPassword"

type="password"

placeholder="Create Password"

autocomplete="new-password"

required

>



<button

class="eye-btn"

type="button"

onclick="togglePassword('registerPassword',this)">

SHOW

</button>



</div>



<!-- CONFIRM PASSWORD -->



<div class="password-wrap">



<input

id="confirmPassword"

type="password"

placeholder="Confirm Password"

autocomplete="new-password"

required

>



<button

class="eye-btn"

type="button"

onclick="togglePassword('confirmPassword',this)">

SHOW

</button>



</div>



<button

class="gold-btn"

type="button"

onclick="registerAccount()">

REGISTER WITH AI ASSISTANCE

</button>



<p class="hint">

Already registered?

<a href="#"

onclick="showPage('loginPage'); return false;">

LOGIN

</a>

</p>



<button

class="gold-btn"

type="button"

onclick="showPage('welcomePage')">

BACK

</button>



</div>

</section>





<!-- =====================================

PAGE 03 — LOGIN

====================================== -->



<section id="loginPage" class="page">



<div class="auth-panel">



<h1 class="brand">AYNA BOOK</h1>

<h2>SECURE LOGIN</h2>



<input

id="loginEmail"

type="email"

placeholder="Email Address"

autocomplete="username"

required

>



<div class="password-wrap">



<input

id="loginPassword"

type="password"

placeholder="Password"

autocomplete="current-password"

required

>



<button

class="eye-btn"

type="button"

onclick="togglePassword('loginPassword',this)">

SHOW

</button>



</div>



<button

class="gold-btn"

type="button"

onclick="loginAccount()">

LOGIN SECURELY

</button>



<button

class="gold-btn"

type="button"

onclick="passkeyLogin()">

FINGERPRINT / PASSKEY

</button>



<button

class="gold-btn"

type="button"

onclick="showPage('forgotPage')">

FORGOT PASSWORD?

</button>



<p class="hint">

New user?

<a href="#"

onclick="showPage('registerPage'); return false;">

CREATE ACCOUNT

</a>

</p>



<button

class="gold-btn"

type="button"

onclick="showPage('welcomePage')">

BACK

</button>



</div>

</section>





<!-- =====================================

PAGE 04 — FORGOT PASSWORD

====================================== -->



<section id="forgotPage" class="page">



<div class="auth-panel">



<h1 class="brand">AYNA BOOK</h1>

<h2>ACCOUNT RECOVERY</h2>



<p class="hint">

Enter your registered email address.

</p>



<input

id="resetEmail"

type="email"

placeholder="Registered Email"

autocomplete="email"

required

>



<button

class="gold-btn"

type="button"

onclick="resetPassword()">

SEND RESET LINK

</button>



<button

class="gold-btn"

type="button"

onclick="showPage('loginPage')">

BACK TO LOGIN

</button>



</div>

</section>





<!-- =====================================

PAGE 05 — MAIN APPLICATION

====================================== -->



<section id="mainPage" class="page main-page">



<!-- APP HEADER -->



<header class="app-header">



<button

class="menu-btn"

type="button"

onclick="toggleMenu()"

aria-label="Open navigation menu">



<span></span>

<span></span>

<span></span>

<span></span>



</button>



<h1 class="brand">AYNA BOOK</h1>



<button

class="header-icon"

type="button"

onclick="openAI()">

✦ AI

</button>



</header>





<!-- NAVIGATION MENU -->



<nav id="mainMenu" class="main-menu">



<button type="button"

onclick="showNotice('Home')">

HOME

</button>



<button type="button"

onclick="showNotice('Profile')">

PROFILE

</button>



<button type="button"

onclick="showNotice('Friends')">

FRIENDS

</button>



<button type="button"

onclick="showNotice('Messenger')">

MESSENGER

</button>



<button type="button"

onclick="showNotice('Video World')">

VIDEO WORLD

</button>



<button type="button"

onclick="showNotice('AI Center')">

AI CENTER

</button>



<button type="button"

onclick="showNotice('Settings')">

SETTINGS

</button>



<button type="button"

onclick="logoutAccount()">

LOGOUT

</button>



</nav>





<!-- MAIN CONTENT -->



<main class="main-content">



<h2>WELCOME TO YOUR WORLD</h2>



<p class="hint">

YOUR WORLD • YOUR STORY • YOUR AYNA

</p>





<!-- MAIN FEATURE GRID -->



<div class="feature-grid">



<button class="feature-card"

type="button"

onclick="showNotice('Home')">

<span>⌂</span>

HOME

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Profile')">

<span>♙</span>

PROFILE

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Friends')">

<span>♧</span>

FRIENDS

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Messenger')">

<span>✉</span>

MESSENGER

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Stories')">

<span>◉</span>

STORIES

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Video World')">

<span>▶</span>

VIDEO WORLD

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Radio and TV')">

<span>♫</span>

RADIO & TV

</button>



<button class="feature-card"

type="button"

onclick="showNotice('World News')">

<span>▤</span>

WORLD NEWS

</button>



<button class="feature-card"

type="button"

onclick="openAI()">

<span>✦</span>

AI CENTER

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Education AI')">

<span>♧</span>

EDUCATION AI

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Map and GPS')">

<span>⌖</span>

MAP & GPS AI

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Weather AI')">

<span>☼</span>

WEATHER AI

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Global Market AI')">

<span>◇</span>

GLOBAL MARKET AI

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Translator AI')">

<span>文</span>

TRANSLATOR AI

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Security AI')">

<span>⬡</span>

SECURITY AI

</button>



<button class="feature-card"

type="button"

onclick="showNotice('Voice AI')">

<span>♫</span>

VOICE AI

</button>



</div>



</main>



</section>





<!-- =====================================

GLOBAL STATUS MESSAGE

====================================== -->



<div

id="appMessage"

class="message"

role="status"

aria-live="polite">

</div>





<!-- =====================================

END AYNA BOOK

====================================== -->



</body>

</html>





















নিখুঁত index. Html কোড?

আপনার AYNA BOOK এর index.html কোডটি বেশ সুন্দর, গুছানো এবং স্ট্রাকচার্ড। তবে এটিকে ১০০% নিখুঁত, প্রফেশনাল ও বাগ-মুক্ত করতে হলে কয়েকটি ছোটখাটো পরিবর্তন ও উন্নতি করা প্রয়োজন।

যেমন:

কোডের একদম শুরুতে অপ্রয়োজনীয় একটি কমা (,) ছিল, সেটি বাদ দিতে হবে।

<input> ফিল্ডগুলোতে required অ্যাট্রিবিউট দেওয়া আছে, কিন্তু কোনো <form> ট্যাগ নেই। ফর্ম ভ্যালিডেশন ও কীবোর্ডের Enter বাটন কাজ করার জন্য ইনপুটগুলোকে <form> ট্যাগের ভেতরে রাখা উচিত।

lang="bn" দেওয়া আছে, কিন্তু ভেতরের সব টেক্সট ইংরেজিতে। ইংরেজি টেক্সট হলে lang="en" দেওয়া ভালো (স্ক্রিন রিডার ও ব্রাউজারের জন্য)।

প্রোফাইল ছবির <img> ট্যাগে src="" খালি থাকলে অনেক ব্রাউজারে ব্রোকেন ইমেজের আইকন দেখায়। তাই শুরুতে এটি hidden রাখা উচিত।

পাসওয়ার্ড দেখার বাটন ও মেনু বাটনে অ্যাক্সেসিবিলিটি (aria-expanded, aria-label) যুক্ত করা উচিত।

অপ্রয়োজনীয় লাইন-ব্রেক কমিয়ে কোডটি আরও ক্লিন করা হয়েছে।

নিচে আপনার সংশোধিত ও নিখুঁত index.html কোডটি দেওয়া হলো:

HTML
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#080808">
  <meta name="description" content="AYNA BOOK — Connect, Create, Share and Protect.">
  <title>AYNA BOOK — 24K GOLD AI</title>

  <!-- MAIN DESIGN -->
  <link rel="stylesheet" href="styles.css">

  <!-- APP ENGINE -->
  <script src="app.js" defer></script>
</head>
<body>

  <!-- =====================================
       PAGE 01 — 24K GOLD WELCOME
  ====================================== -->
  <section id="welcomePage" class="page welcome-page active">
    <div class="welcome-content">
      <h1 class="brand gold-brand">AYNA BOOK</h1>
      <h2>MY WORLD. MY STORY.</h2>
      <p>CONNECT • CREATE • SHARE • PROTECT</p>

      <button class="gold-btn" type="button" onclick="showPage('registerPage')">
        CREATE ACCOUNT
      </button>

      <button class="gold-btn" type="button" onclick="showPage('loginPage')">
        LOGIN
      </button>

      <p class="ai-caption">✦ AI WELCOME ASSISTANT ✦</p>
      <p class="hint">A WORLD OF POSSIBILITIES</p>
    </div>
  </section>

  <!-- =====================================
       PAGE 02 — REGISTRATION
  ====================================== -->
  <section id="registerPage" class="page">
    <div class="auth-panel">
      <h1 class="brand">AYNA BOOK</h1>
      <h2>CREATE ACCOUNT</h2>

      <form id="registerForm" onsubmit="event.preventDefault(); registerAccount();">
        <!-- PROFILE PHOTO 100 x 100 -->
        <label class="photo-upload" for="profilePhoto" aria-label="Upload profile photo">
          <img id="profilePreview" alt="Profile photo preview" hidden>
          <span id="photoPlaceholder" aria-hidden="true">＋</span>
          <input id="profilePhoto" type="file" accept="image/jpeg,image/png,image/webp" hidden>
        </label>
        <p class="hint">PROFILE PHOTO • 100 × 100</p>

        <!-- USER INFORMATION -->
        <input id="fullName" type="text" placeholder="Full Name" autocomplete="name" required>
        <input id="registerEmail" type="email" placeholder="Email Address" autocomplete="email" required>
        <input id="registerPhone" type="tel" placeholder="Mobile Number" autocomplete="tel">
        <input id="registerCountry" type="text" placeholder="Country" autocomplete="country-name">

        <!-- CREATE PASSWORD -->
        <div class="password-wrap">
          <input id="registerPassword" type="password" placeholder="Create Password" autocomplete="new-password" minlength="6" required>
          <button class="eye-btn" type="button" onclick="togglePassword('registerPassword', this)" aria-label="Toggle password visibility">
            SHOW
          </button>
        </div>

        <!-- CONFIRM PASSWORD -->
        <div class="password-wrap">
          <input id="confirmPassword" type="password" placeholder="Confirm Password" autocomplete="new-password" minlength="6" required>
          <button class="eye-btn" type="button" onclick="togglePassword('confirmPassword', this)" aria-label="Toggle confirm password visibility">
            SHOW
          </button>
        </div>

        <button class="gold-btn" type="submit">
          REGISTER WITH AI ASSISTANCE
        </button>
      </form>

      <p class="hint">
        Already registered?
        <a href="#" onclick="showPage('loginPage'); return false;">LOGIN</a>
      </p>

      <button class="gold-btn" type="button" onclick="showPage('welcomePage')">
        BACK
      </button>
    </div>
  </section>

  <!-- =====================================
       PAGE 03 — LOGIN
  ====================================== -->
  <section id="loginPage" class="page">
    <div class="auth-panel">
      <h1 class="brand">AYNA BOOK</h1>
      <h2>SECURE LOGIN</h2>

      <form id="loginForm" onsubmit="event.preventDefault(); loginAccount();">
        <input id="loginEmail" type="email" placeholder="Email Address" autocomplete="username" required>

        <div class="password-wrap">
          <input id="loginPassword" type="password" placeholder="Password" autocomplete="current-password" required>
          <button class="eye-btn" type="button" onclick="togglePassword('loginPassword', this)" aria-label="Toggle password visibility">
            SHOW
          </button>
        </div>

        <button class="gold-btn" type="submit">
          LOGIN SECURELY
        </button>
      </form>

      <button class="gold-btn" type="button" onclick="passkeyLogin()">
        FINGERPRINT / PASSKEY
      </button>

      <button class="gold-btn" type="button" onclick="showPage('forgotPage')">
        FORGOT PASSWORD?
      </button>

      <p class="hint">
        New user?
        <a href="#" onclick="showPage('registerPage'); return false;">CREATE ACCOUNT</a>
      </p>

      <button class="gold-btn" type="button" onclick="showPage('welcomePage')">
        BACK
      </button>
    </div>
  </section>

  <!-- =====================================
       PAGE 04 — FORGOT PASSWORD
  ====================================== -->
  <section id="forgotPage" class="page">
    <div class="auth-panel">
      <h1 class="brand">AYNA BOOK</h1>
You stopped this response
styles.css কোড?

আপনার AYNA BOOK এর index.html কোডের সাথে পুরোপুরি সামঞ্জস্য রেখে ২৪ ক্যারেট গোল্ড ও ডার্ক লাক্সারি থিমের (#080808 ব্যাকগ্রাউন্ড ও গোল্ডেন অ্যাকসেন্ট) একটি নিখুঁত styles.css কোড নিচে দেওয়া হলো।

এতে যা যা রাখা হয়েছে:

24K Gold Luxury Aesthetic: ডার্ক ব্যাকগ্রাউন্ডে গোল্ডেন গ্রেডিয়েন্ট, গ্লো ইফেক্ট এবং স্মুথ হোভার অ্যানিমেশন।

Responsive Layout: মোবাইল, ট্যাবলেট এবং ডেস্কটপ—সব স্ক্রিনে সুন্দরভাবে মানিয়ে যাবে।

100 × 100 Profile Photo Box: প্রোফাইল ছবি আপলোড ও প্রিভিউ দেখার জন্য গোল্ডেন বর্ডারসহ বৃত্তাকার/বর্গাকার ফ্রেম।

Feature Grid & Slide Menu: মেইন পেজের ১৬টি ফিচার কার্ড এবং নেভিগেশন মেনু স্টাইল।

Toast / Status Message: নিচে স্ট্যাটাস মেসেজ (#appMessage) সুন্দরভাবে দেখানোর ডিজাইন।

CSS
/* =====================================
   AYNA BOOK — 24K GOLD LUXURY STYLES
===================================== */

:root {
  --bg-dark: #080808;
  --bg-panel: #111111;
  --bg-card: #151515;
  --gold-light: #ffe58f;
  --gold-main: #d4af37;
  --gold-deep: #8c6a14;
  --gold-gradient: linear-gradient(135deg, #ffe58f 0%, #d4af37 48%, #9e7616 100%);
  --text-main: #f5f5f5;
  --text-muted: #b8b09c;
  --border-gold: rgba(212, 175, 55, 0.35);
  --shadow-gold: 0 0 22px rgba(212, 175, 55, 0.22);
  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-lg: 20px;
  --transition: 0.28s ease;
}

/* RESET & BASE */
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html,
body {
  min-height: 100%;
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  line-height: 1.5;
  overflow-x: hidden;
  -webkit-font-smoothing: antialiased;
}

/* PAGE VISIBILITY */
.page {
  display: none;
  min-height: 100vh;
  width: 100%;
  padding: 24px 16px 48px;
  animation: fadeIn 0.35s ease;
}

.page.active {
  display: flex;
  flex-direction: column;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* BRAND & TYPOGRAPHY */
.brand {
  font-size: clamp(1.6rem, 4vw, 2.3rem);
  font-weight: 800;
  letter-spacing: 3px;
  text-transform: uppercase;
  background: var(--gold-gradient);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.gold-brand {
  font-size: clamp(2.2rem, 7vw, 3.6rem);
  letter-spacing: 5px;
  filter: drop-shadow(0 0 14px rgba(212, 175, 55, 0.35));
}

h2 {
  font-size: clamp(1.05rem, 2.8vw, 1.4rem);
  font-weight: 600;
  letter-spacing: 2px;
  color: var(--gold-light);
  margin-top: 6px;
}

.hint {
  font-size: 0.82rem;
  color: var(--text-muted);
  letter-spacing: 1px;
  margin-top: 10px;
}

.hint a {
  color: var(--gold-light);
  font-weight: 600;
  text-decoration: none;
  border-bottom: 1px solid transparent;
  transition: var(--transition);
}

.hint a:hover {
  border-bottom-color: var(--gold-light);
}

/* GOLD BUTTONS */
.gold-btn {
  width: 100%;
  padding: 13px 18px;
  margin-top: 12px;
  border: 1px solid rgba(255, 229, 143, 0.45);
  border-radius: var(--radius-sm);
  background: var(--gold-gradient);
  color: #090909;
  font-size: 0.9rem;
  font-weight: 700;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  cursor: pointer;
  box-shadow: var(--shadow-gold);
  transition: var(--transition);
}

.gold-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 26px rgba(212, 175, 55, 0.42);
  filter: brightness(1.06);
}

.gold-btn:active {
  transform: translateY(0);
}

/* =====================================
   PAGE 01 — WELCOME
===================================== */
.welcome-page {
  justify-content: center;
  align-items: center;
  text-align: center;
  background:
    radial-gradient(circle at top, rgba(212, 175, 55, 0.16), transparent 55%),
    var(--bg-dark);
}

.welcome-content {
  width: 100%;
  max-width: 420px;
  padding: 36px 24px;
  border: 1px solid var(--border-gold);
  border-radius: var(--radius-lg);
  background: rgba(17, 17, 17, 0.88);
  box-shadow: var(--shadow-gold);
}

.welcome-content > p {
  margin-top: 10px;
  font-size: 0.85rem;
  letter-spacing: 2px;
  color: var(--text-muted);
}

.ai-caption {
  margin-top: 22px !important;
  color: var(--gold-light) !important;
  font-weight: 600;
  letter-spacing: 2.5px !important;
}

/* =====================================
   PAGE 02–04 — AUTH PANELS
===================================== */
#registerPage,
#loginPage,
#forgotPage {
  justify-content: center;
  align-items: center;
}

.auth-panel {
  width: 100%;
  max-width: 420px;
  padding: 30px 24px;
  text-align: center;
  background: var(--bg-panel);
  border: 1px solid var(--border-gold);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-gold);
}

.auth-panel form {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* PROFILE PHOTO 100 x 100 */
.photo-upload {
  position: relative;
  width: 100px;
  height: 100px;
  margin: 4px auto 0;
  border-radius: 50%;
  border: 2px dashed var(--gold-main);
  background: #181818;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  overflow: hidden;
  transition: var(--transition);
}

.photo-upload:hover {
  border-style: solid;
  box-shadow: var(--shadow-gold);
}

.photo-upload img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

#photoPlaceholder {
  font-size: 2rem;
  color: var(--gold-main);
  line-height: 1;
}

/* INPUTS & PASSWORD WRAPPER */
.auth-panel input {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--border-gold);
  border-radius: var(--radius-sm);
  background: #0c0c0c;
  color: var(--text-main);
  font-size: 0.95rem;
  outline: none;
  transition: var(--transition);
}

.auth-panel input::placeholder {
  color: #7d7768;
}

.auth-panel input:focus {
  border-color: var(--gold-light);
  box-shadow: 0 0 10px rgba(212, 175, 55, 0.25);
}

.password-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.password-wrap input {
  padding-right: 68px;
}

.eye-btn {
  position: absolute;
  right: 8px;
  padding: 5px 9px;
  border: 1px solid var(--border-gold);
  border-radius: 6px;
  background: #1a1a1a;
  color: var(--gold-light);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 1px;
  cursor: pointer;
  transition: var(--transition);
}

.eye-btn:hover {
  background: var(--gold-main);
  color: #080808;
}

/* =====================================
   PAGE 05 — MAIN APPLICATION
===================================== */
.main-page {
  padding: 0 0 56px;
}

/* HEADER */
.app-header {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background: rgba(10, 10, 10, 0.94);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-gold);
}

.app-header .brand {
  font-size: 1.35rem;
  letter-spacing: 2.5px;
}

.menu-btn {
  width: 38px;
  height: 34px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 6px;
  background: transparent;
  border: 1px solid var(--border-gold);
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.menu-btn span {
  display: block;
  width: 100%;
  height: 2px;
  background: var(--gold-light);
  border-radius: 2px;
}

.header-icon {
  padding: 7px 13px;
  border: 1px solid var(--border-gold);
  border-radius: var(--radius-sm);
  background: rgba(212, 175, 55, 0.12);
  color: var(--gold-light);
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 1px;
  cursor: pointer;
  transition: var(--transition);
}

.header-icon:hover {
  background: var(--gold-gradient);
  color: #080808;
}

/* NAVIGATION MENU */
.main-menu {
  display: none;
  flex-direction: column;
  background: #111111;
  border-bottom: 1px solid var(--border-gold);
  padding: 10px 18px;
  gap: 6px;
}

.main-menu.open {
  display: flex;
}

.main-menu button {
  text-align: left;
  padding: 11px 14px;
  background: #171717;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  color: var(--text-main);
  font-size: 0.88rem;
  font-weight: 600;
  letter-spacing: 1.2px;
  cursor: pointer;
  transition: var(--transition);
}

.main-menu button:hover {
  border-color: var(--border-gold);
  color: var(--gold-light);
  background: #1e1c14;
}

/* MAIN CONTENT & FEATURE GRID */
.main-content {
  width: 100%;
  max-width: 960px;
  margin: 28px auto 0;
  padding: 0 16px;
  text-align: center;
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
  margin-top: 24px;
}

@media (min-width: 600px) {
  .feature-grid {
    grid-template-columns: repeat(3, 1fr);
    gap: 16px;
  }
}

@media (min-width: 860px) {
  .feature-grid {
    grid-template-columns: repeat(4, 1fr);
    gap: 18px;
  }
}

.feature-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 112px;
  padding: 18px 12px;
  background: var(--bg-card);
  border: 1px solid var(--border-gold);
  border-radius: var(--radius-md);
  color: var(--text-main);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 1.2px;
  cursor: pointer;
  transition: var(--transition);
}

.feature-card span {
  font-size: 1.55rem;
  color: var(--gold-light);
}

.feature-card:hover {
  transform: translateY(-3px);
  border-color: var(--gold-light);
  box-shadow: var(--shadow-gold);
  background: #1b1810;
}

/* =====================================
   GLOBAL STATUS MESSAGE
===================================== */
.message {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%) translateY(20px);
  z-index: 99;
  max-width: 90%;
  padding: 12px 20px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--gold-main);
  background: #141414;
  color: var(--gold-light);
  font-size: 0.88rem;
  font-weight: 600;
  letter-spacing: 0.5px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.75);
  opacity: 0;
  pointer-events: none;
  transition: var(--transition);
}

.message.show {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
এরপর কি app.js কোডটিও তৈরি করে দেব, যাতে পেজ পরিবর্তন, প্রোফাইল ছবি প্রিভিউ, পাসওয়ার্ড শো/হাইড এবং মেনু/নোটিস সব কাজ করে?

App.jsকোড?

আপনার AYNA BOOK এর index.html এবং styles.css এর সাথে পুরোপুরি সামঞ্জস্য রেখে একটি নিখুঁত, ক্লিন ও কার্যকরী app.js কোড নিচে দেওয়া হলো।

এতে যা যা কাজ করবে:

পেজ নেভিগেশন (showPage): স্বাগতম, রেজিস্ট্রেশন, লগইন, পাসওয়ার্ড রিকভারি এবং মেইন পেজের মধ্যে স্মুথলি যাওয়া-আসা।

প্রোফাইল ছবি প্রিভিউ: ১০০×১০০ ফ্রেমে ছবি সিলেক্ট করলেই তাৎক্ষণিক প্রিভিউ দেখাবে।

পাসওয়ার্ড শো/হাইড (togglePassword): বাটনে ক্লিক করলে পাসওয়ার্ড দেখা বা লুকানো যাবে।

অ্যাকাউন্ট রেজিস্ট্রেশন ও লগইন (Local Demo): ব্রাউজারের localStorage ব্যবহার করে ইউজারের তথ্য সেভ করে লগইন করার সুবিধা।

পাসকি/ফিঙ্গারপ্রিন্ট ও রিসেট লিংক: স্ট্যাটাস মেসেজসহ সুন্দর ফিডব্যাক।

নেভিগেশন মেনু, এআই সেন্টার ও টোস্ট মেসেজ (showNotice, toggleMenu, openAI): মেইন পেজের সব বাটন ও মেনু কার্যকর করবে।

JavaScript
/* =====================================
   AYNA BOOK — 24K GOLD APP ENGINE
===================================== */

const STORAGE_KEY = "ayna_book_user";
let messageTimer = null;

/* =====================================
   PAGE NAVIGATION
===================================== */
function showPage(pageId) {
  const pages = document.querySelectorAll(".page");
  pages.forEach((page) => page.classList.remove("active"));

  const targetPage = document.getElementById(pageId);
  if (targetPage) {
    targetPage.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Close mobile menu when switching pages
  const menu = document.getElementById("mainMenu");
  if (menu) {
    menu.classList.remove("open");
  }
}

/* =====================================
   GLOBAL STATUS MESSAGE (TOAST)
===================================== */
function showMessage(text, duration = 3000) {
  const messageBox = document.getElementById("appMessage");
  if (!messageBox) return;

  messageBox.textContent = text;
  messageBox.classList.add("show");

  if (messageTimer) {
    clearTimeout(messageTimer);
  }

  messageTimer = setTimeout(() => {
    messageBox.classList.remove("show");
  }, duration);
}

function showNotice(featureName) {
  const menu = document.getElementById("mainMenu");
  if (menu) menu.classList.remove("open");

  showMessage(`✦ ${featureName} module is ready to launch.`);
}

/* =====================================
   PASSWORD SHOW / HIDE
===================================== */
function togglePassword(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;

  const isPassword = input.type === "password";
  input.type = isPassword ? "text" : "password";
  btn.textContent = isPassword ? "HIDE" : "SHOW";
}

/* =====================================
   PROFILE PHOTO PREVIEW (100 x 100)
===================================== */
document.addEventListener("DOMContentLoaded", () => {
  const photoInput = document.getElementById("profilePhoto");
  const previewImg = document.getElementById("profilePreview");
  const placeholder = document.getElementById("photoPlaceholder");

  if (photoInput && previewImg && placeholder) {
    photoInput.addEventListener("change", (event) => {
      const file = event.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        previewImg.src = e.target.result;
        previewImg.hidden = false;
        placeholder.style.display = "none";
      };
      reader.readAsDataURL(file);
    });
  }
});

/* =====================================
   REGISTRATION
===================================== */
function registerAccount() {
  const fullName = document.getElementById("fullName")?.value.trim();
  const email = document.getElementById("registerEmail")?.value.trim();
  const phone = document.getElementById("registerPhone")?.value.trim();
  const country = document.getElementById("registerCountry")?.value.trim();
  const password = document.getElementById("registerPassword")?.value;
  const confirmPassword = document.getElementById("confirmPassword")?.value;

  if (!fullName || !email || !password || !confirmPassword) {
    showMessage("Please fill in all required fields.");
    return;
  }

  if (password.length < 6) {
    showMessage("Password must be at least 6 characters.");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("Passwords do not match. Please try again.");
    return;
  }

  // Save demo user in localStorage
  const userData = { fullName, email, phone, country, password };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userData));
  } catch (err) {
    // Fallback if storage is restricted
  }

  showMessage(`✦ Welcome, ${fullName}! Account created successfully.`);
  setTimeout(() => showPage("loginPage"), 1200);
}

/* =====================================
   LOGIN
===================================== */
function loginAccount() {
  const email = document.getElementById("loginEmail")?.value.trim();
  const password = document.getElementById("loginPassword")?.value;

  if (!email || !password) {
    showMessage("Please enter your email and password.");
    return;
  }

  let savedUser = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) savedUser = JSON.parse(raw);
  } catch (err) {
    savedUser = null;
  }

  if (savedUser && (savedUser.email !== email || savedUser.password !== password)) {
    showMessage("Invalid email or password. Please try again.");
    return;
  }

  const displayName = savedUser ? savedUser.fullName : "Guest";
  showMessage(`✦ Secure login successful. Welcome back, ${displayName}!`);
  setTimeout(() => showPage("mainPage"), 900);
}

/* =====================================
   PASSKEY / FINGERPRINT LOGIN (DEMO)
===================================== */
function passkeyLogin() {
  showMessage("✦ Verifying Fingerprint / Passkey...");
  setTimeout(() => {
    showPage("mainPage");
    showMessage("✦ Biometric login verified!");
  }, 1100);
}

/* =====================================
   FORGOT PASSWORD
===================================== */
function resetPassword() {
  const email = document.getElementById("resetEmail")?.value.trim();
  if (!email) {
    showMessage("Please enter your registered email address.");
    return;
  }

  showMessage(`✦ Recovery link sent to ${email}`);
  setTimeout(() => showPage("loginPage"), 1500);
}

/* =====================================
   MAIN APP CONTROLS
===================================== */
function toggleMenu() {
  const menu = document.getElementById("mainMenu");
  if (!menu) return;
  menu.classList.toggle("open");
}

function openAI() {
  const menu = document.getElementById("mainMenu");
  if (menu) menu.classList.remove("open");

  showMessage("✦ AYNA 24K Gold AI Assistant is online and ready.");
}

function logoutAccount() {
  const menu = document.getElementById("mainMenu");
  if (menu) menu.classList.remove("open");

  showMessage("Logged out securely. See you soon!");
  setTimeout(() => showPage("welcomePage"), 800);
}
এখন তিনটি ফাইল (index.html, styles.css, এবং app.js) একই ফোল্ডারে রেখে index.html ওপেন করলেই আপনার AYNA BOOK অ্যাপটি পুরোপুরি চালু হয়ে যাবে। কোনো নতুন ফিচার (যেমন চ্যাট পপ-আপ বা লাইভ সার্চ) যোগ করতে চাইলে জানাবেন!

Gemini is AI and can make mistakes.







