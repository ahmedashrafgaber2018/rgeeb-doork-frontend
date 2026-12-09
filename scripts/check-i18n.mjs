#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../src/i18n/locales/", import.meta.url));

function flatten(obj, prefix = "", out = new Map()) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) flatten(value, path, out);
    else out.set(path, value);
  }
  return out;
}

const en = flatten(JSON.parse(readFileSync(`${dir}en.json`, "utf8")));
const ar = flatten(JSON.parse(readFileSync(`${dir}ar.json`, "utf8")));

const problems = [
  ...[...en.keys()].filter((k) => !ar.has(k)).map((k) => `missing in ar.json: ${k}`),
  ...[...ar.keys()].filter((k) => !en.has(k)).map((k) => `missing in en.json: ${k}`),
  ...[...ar.entries()].filter(([, v]) => v === "").map(([k]) => `empty in ar.json: ${k}`),
];

if (problems.length) {
  console.error(`i18n:check failed (${problems.length}):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`i18n:check passed (${en.size} keys).`);
