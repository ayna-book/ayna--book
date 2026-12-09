* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: #04060b;
  color: #f5f7fa;
  font-family: system-ui, -apple-system, sans-serif;
  font-size: 15px;
  line-height: 1.5;
}

.container {
  max-width: 1100px;
  margin: 0 auto;
  padding: 16px;
}

.panel {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(212, 175, 55, 0.35);
  border-radius: 10px;
  padding: 16px;
  margin-bottom: 14px;
}

h1, h2, p, span, div, button, textarea {
  font-size: 18px;
}

p, .slogan, .tech-meta {
  font-size: 15px;
}

.nav-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.gold-btn {
  background: linear-gradient(135deg, #d4af37, #f3d26f, #b8860b);
  color: #04060b;
  border: none;
  border-radius: 8px;
  padding: 10px 14px;
  font-weight: 700;
  font-size: 18px;
  cursor: pointer;
}

.gold-btn.active {
  outline: 2px solid #ffffff;
}

.ai-square-btn {
  width: 64px;
  height: 64px;
  aspect-ratio: 1 / 1;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
}

textarea {
  width: 100%;
  min-height: 90px;
  background: #0c101a;
  color: #ffffff;
  border: 1px solid rgba(212, 175, 55, 0.4);
  border-radius: 8px;
  padding: 10px;
  font-size: 18px;
  margin-bottom: 10px;
}

.page {
  display: none;
}

.page.active {
  display: block;
}

.tech-grid, .quick-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.tech-item-btn {
  background: #0d121d;
  color: #f3d26f;
  border: 1px solid rgba(212, 175, 55, 0.4);
  border-radius: 6px;
  padding: 10px;
  text-align: left;
  font-size: 15px;
  cursor: pointer;
}

.ai-box {
  margin-top: 12px;
  padding: 12px;
  background: #0b0f19;
  border-left: 3px solid #d4af37;
  border-radius: 6px;
  font-size: 18px;
}