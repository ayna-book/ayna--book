import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const IGNORE = new Set(["node_modules", ".git", "build", "dist"]);
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else {
      const rel = "./" + path.relative(ROOT, full).replace(/\\/g, "/");
      files.push({ path: rel, ext: path.extname(entry.name).toLowerCase() });
    }
  }
}

walk(ROOT);
fs.writeFileSync(
  path.join(ROOT, "modules-manifest.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), count: files.length, files }, null, 2)
);
console.log(`Manifest ready: ${files.length} files`);