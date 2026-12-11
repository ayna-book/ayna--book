
/* =====================================
   AYNA BOOK — GLOBAL SUPER APP
   FILE: style.css
   BLACK • WHITE • GOLD • 3D
===================================== */

:root {
  --black: #080D18;
  --panel: #101827;
  --gold: #D4AF37;
  --gold-light: #FFF1A6;
  --gold-dark: #76530D;
  --white: #FFFFFF;
}

/* RESET */

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
  -webkit-text-size-adjust: 100%;
}

body {
  background: var(--black);
  color: var(--white);
  font-family: Arial, sans-serif;
  min-height: 100vh;
  overflow-x: hidden;
}

/* HEADER */

header {
  width: 100%;
  min-height: 100px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px;
  background: var(--black);
  border-bottom: 2px solid var(--gold);
  position: sticky;
  top: 0;
  z-index: 100;
}

.brand {
  color: var(--white);
  font-size: clamp(28px, 8vw, 400px);
  font-weight: 900;
  line-height: 1.05;
  letter-spacing: -1px;
  overflow-wrap: anywhere;
}

/* 3D GOLD BUTTON */

.gold-button,
.menu-button {
  background: linear-gradient(
    145deg,
    #FFF1A6 0%,
    #E9C85B 20%,
    #D4AF37 48%,
    #A77B13 75%,
    #76530D 100%
  );

  color: var(--white);
  border: 2px solid var(--gold-light);
  border-radius: 8px;

  font-weight: 900;

  text-shadow:
    1px 1px 2px #76530D,
    2px 2px 3px #654500;

  box-shadow:
    inset 0 3px 4px rgba(255,255,255,.65),
    inset 0 -5px 5px rgba(80,50,0,.35),
    0 8px 0 var(--gold-dark),
    0 12px 18px rgba(0,0,0,.65);

  cursor: pointer;
  transition: transform .15s, box-shadow .15s;
  -webkit-tap-highlight-color: transparent;
}

.gold-button:hover,
.menu-button:hover {
  filter: brightness(1.12);
}

.gold-button:active,
.menu-button:active {
  transform: translateY(6px);
  box-shadow:
    inset 0 2px 4px rgba(255,255,255,.5),
    0 2px 0 var(--gold-dark);
}

/* MENU BUTTON */

.menu-button {
  width: 80px;
  height: 80px;
  min-width: 80px;
  font-size: 32px;
  display: flex;
  justify-content: center;
  align-items: center;
}

/* FOUR SQUARE BUTTONS */

.square-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  padding: 15px;
}

.square-button {
  width: 100%;
  aspect-ratio: 1 / 1;
  min-width: 0;
  font-size: clamp(10px, 2.5vw, 16px);
  padding: 5px;
  overflow-wrap: anywhere;
}

/* SETTINGS MENU */

.menu-panel {
  background: var(--panel);
  border: 2px solid var(--gold);
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0,0,0,.7);
}

.menu-panel button {
  background: var(--gold);
  color: var(--white);
  border: 2px solid var(--gold-light);
  border-radius: 5px;
  padding: 14px;
  font-size: 15px;
  font-weight: bold;
  width: 100%;
  margin-bottom: 8px;
}

/* APP TITLE */

.app-title {
  text-align: center;
  padding: 25px 10px;
}

.app-title h2 {
  color: var(--white);
  font-size: clamp(25px, 7vw, 70px);
  font-weight: 900;
}

.app-title p {
  color: var(--white);
  margin-top: 12px;
  font-size: 15px;
}

/* SECTION HEADINGS */

.section-title {
  text-align: center;
  color: var(--white);
  font-size: 23px;
  font-weight: 900;
  padding: 20px 10px;
}

/* POST OPTIONS */

.post-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  padding: 15px;
}

.post-option {
  width: 100%;
  min-height: 85px;
  font-size: 20px;
  padding: 15px;
}

/* POST AREA */

.post-area {
  background: var(--panel);
  border: 1px solid var(--gold);
  border-radius: 12px;
  padding: 15px;
  margin: 15px;
}

textarea {
  display: block;
  width: 100%;
  min-height: 150px;
  background: var(--black);
  color: var(--white);
  border: 2px solid var(--gold);
  border-radius: 8px;
  padding: 15px;
  font-size: 18px;
  outline: none;
}

textarea:focus {
  border-color: var(--gold-light);
  box-shadow: 0 0 12px rgba(212,175,55,.3);
}

textarea::placeholder {
  color: #FFFFFF;
  opacity: .7;
}

.media-input {
  display: block;
  width: 100%;
  margin: 15px 0;
  color: var(--white);
}

.post-status {
  color: var(--white);
  padding: 12px 0;
}

/* TEN PAGES — SWIPE */

.pages {
  display: flex;
  width: 100%;
  overflow-x: auto;
  overflow-y: hidden;

  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;

  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: var(--gold) var(--black);

  touch-action: pan-x pan-y;
}

.page {
  flex: 0 0 100%;
  width: 100%;
  min-height: 55vh;

  scroll-snap-align: start;
  scroll-snap-stop: always;

  padding: 20px 14px;

  border-top: 1px solid var(--gold);
}

.page h2 {
  color: var(--white);
  font-size: 25px;
  text-align: center;
  padding: 15px;
}

/* TECHNOLOGY GRID */

.feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.feature {
  width: 100%;
  min-height: 90px;
  padding: 12px;
  font-size: 15px;
  text-align: center;
}

/* PAGE NAVIGATION */

.page-controls {
  display: flex;
  justify-content: space-between;
  gap: 15px;
  padding: 15px;
}

.page-controls button {
  min-height: 55px;
  flex: 1;
  font-size: 15px;
}

/* VOICE BUTTON */

.voice-control {
  position: fixed;
  bottom: 18px;
  right: 18px;
  width: 65px;
  height: 65px;
  border-radius: 50%;
  font-size: 25px;
  z-index: 150;
}

/* FOOTER */

footer {
  text-align: center;
  padding: 30px 12px 100px;
  color: var(--white);
  border-top: 2px solid var(--gold);
  line-height: 2;
}

/* ACCESSIBILITY */

button:focus-visible {
  outline: 3px solid var(--white);
  outline-offset: 4px;
}

/* MOBILE */

@media (max-width: 600px) {

  header {
    min-height: 85px;
    padding: 10px;
  }

  .brand {
    font-size: clamp(24px, 7vw, 40px);
  }

  .menu-button {
    width: 80px;
    height: 80px;
  }

  .square-grid {
    gap: 7px;
    padding: 10px;
  }

  .feature-grid {
    gap: 10px;
  }

  .post-option {
    min-height: 80px;
    font-size: 17px;
  }
}

/* TABLET */

@media (min-width: 601px) and (max-width: 1024px) {

  .brand {
    font-size: clamp(40px, 7vw, 85px);
  }

  .feature-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

/* DESKTOP */

@media (min-width: 1025px) {

  body {
    max-width: 1600px;
    margin: auto;
  }

  .brand {
    font-size: clamp(60px, 8vw, 400px);
  }

  .feature-grid {
    grid-template-columns: repeat(4, 1fr);
  }

  .post-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* REDUCE MOTION */

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    transition: none !important;
  }
}
