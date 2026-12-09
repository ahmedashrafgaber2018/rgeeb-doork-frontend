#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const SRC = resolve(ROOT, "src");

const PHYSICAL = /(?<![\w-])(?:-?(?:ml|mr|pl|pr)-|(?:left|right)-)[\w./[\]%-]+/g;
const VARIANT_PREFIX = /(?:^|[\s"'`{(])(?:[\w-]+:)*(?:rtl|ltr):$/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      walk(full, out);
    } else if (/\.(tsx?|jsx?|css)$/.test(name)) {
      out.push(full);
    }
  }
  return out;
}

const files = walk(SRC);
const violations = [];

for (const file of files) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, idx) => {
    if (/^\s*(\/\/|\*|\/\*|import\b)/.test(line)) return;
    let m;
    PHYSICAL.lastIndex = 0;
    while ((m = PHYSICAL.exec(line)) !== null) {
      const before = line.slice(0, m.index);
      if (VARIANT_PREFIX.test(before)) continue;
      if (/^(?:left|right)-1\/2$/.test(m[0]) && /-translate-x-1\/2/.test(line)) continue;
      violations.push(`${relative(ROOT, file)}:${idx + 1}: ${m[0]}`);
    }
  });
}

if (violations.length > 0) {
  console.error(`rtl:check failed (${violations.length} physical utilities):\n  ${violations.join("\n  ")}`);
  process.exit(1);
}
console.log(`rtl:check passed (${files.length} files).`);
