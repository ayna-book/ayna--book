import fs from "node:fs";
import path from "node:path";

const root = process.argv[2] || ".";
const out = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else {
      const stat = fs.statSync(full);
      out.push({ path: full.replace(/\\/g, "/"), bytes: stat.size });
    }
  }
}

walk(root);
fs.writeFileSync("repo-index.json", JSON.stringify({ generatedAt: new Date().toISOString(), count: out.length, files: out }, null, 2));
console.log(`Indexed ${out.length} files -> repo-index.json`);