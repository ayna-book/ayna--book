// scripts/build-index-3000.mjs — Builds repo-index.json & REPO_INDEX.md from real modules

import fs from "node:fs";
import path from "node:path";

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const IGNORE = new Set(["node_modules", ".git", "build", ".gradle", "dist", ".idea"]);
const EXTS = new Set([".kt", ".kts", ".js", ".mjs", ".html", ".css", ".json", ".xml"]);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (EXTS.has(path.extname(e.name).toLowerCase())) out.push(p);
  }
  return out;
}

const files = walk(ROOT);
const modules = files.map((file) => {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const raw = fs.readFileSync(file, "utf8");
  const lines = raw.split(/\r?\n/);
  const symbols = [...raw.matchAll(/\b(?:class|function|fun)\s+([A-Za-z0-9_]+)/g)].map((m) => m[1]);
  return {
    path: rel,
    lineCount: lines.length,
    symbols: [...new Set(symbols)].slice(0, 40),
    lineMap: lines.map((line, idx) => ({ line: idx + 1, preview: line.trim().slice(0, 120) }))
  };
});

fs.writeFileSync(
  path.join(ROOT, "repo-index.json"),
  JSON.stringify({ project: "AYNA BOOK", generatedAt: new Date().toISOString(), modules }, null, 2)
);

const md = [
  "# AYNA BOOK Module Index",
  `Files: ${modules.length}`,
  ...modules.map((m) => `- \`${m.path}\` (${m.lineCount} lines) — ${m.symbols.join(", ") || "config"}`)
];
fs.writeFileSync(path.join(ROOT, "REPO_INDEX.md"), md.join("\n"));
console.log(`Wrote repo-index.json and REPO_INDEX.md for ${modules.length} files.`);