#!/usr/bin/env node
/** Einmalige Bereinigung nur für src/app/(main)/company */
import fs from "node:fs";
import path from "node:path";

function* walk(dir) {
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) yield* walk(p);
    else if (p.endsWith(".tsx") || p.endsWith(".ts")) yield p;
  }
}

const REPLACEMENTS = [
  ["rounded-lg border px-3 py-2 text-sm", "ui-input"],
  ["w-full rounded-lg border px-3 py-2 text-sm", "ui-input"],
  ["w-full rounded border px-3 py-2", "ui-input"],
  ["rounded border px-3 py-2 text-sm", "ui-btn-secondary"],
  ["rounded border px-2 py-1 text-xs", "ui-btn-secondary text-xs px-2 py-1"],
  ["rounded border px-4 py-2 text-sm hover:bg-gray-100", "ui-btn-secondary"],
  ["ui-section p-4 dark:border-gray-700 dark:bg-gray-900", "ui-section p-4"],
  ["text-sm text-gray-600 dark:text-gray-400", "text-sm text-gray-500"],
  ["text-xs text-gray-500 dark:text-gray-400", "text-xs text-gray-500"],
  ["text-sm text-gray-600 mt-1", "text-sm text-gray-500 mt-1"],
];

const root = path.join(process.cwd(), "src/app/(main)/company");
let changed = 0;
for (const file of walk(root)) {
  let s = fs.readFileSync(file, "utf8");
  const orig = s;
  for (const [a, b] of REPLACEMENTS) s = s.split(a).join(b);
  if (s !== orig) {
    fs.writeFileSync(file, s);
    changed++;
  }
}
console.log(`Updated ${changed} files under company/`);
