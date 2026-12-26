#!/usr/bin/env node
/**
 * Einmaliges Codemod: häufige ROHE Sekundär-Button/Link-Klassen → kanonischer
 * Design-System-Stil (ui-btn-secondary + einheitliche Maße).
 *
 * Reine Stringersetzung innerhalb von className-Strings; längere/dark-Varianten
 * zuerst, damit keine verwaisten `dark:`-Reste bleiben. Bewusst nur EXAKTE,
 * eindeutige Muster (keine Fuzzy-Heuristik) → sicher, kein Build-Risiko.
 *
 * Lauf:  node scripts/migrate-secondary-buttons.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const MD =
  "ui-btn-secondary inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium disabled:opacity-50";
const SM =
  "ui-btn-secondary inline-flex h-8 items-center justify-center rounded-md px-3 text-sm font-medium disabled:opacity-50";

// Reihenfolge wichtig: spezifischere/dark-Varianten zuerst.
const REPLACEMENTS = [
  [
    "rounded border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-800 disabled:opacity-50",
    SM,
  ],
  [
    "rounded border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-800",
    SM,
  ],
  [
    "rounded border px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800",
    MD,
  ],
  [
    "rounded-md border px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800",
    MD,
  ],
  [
    "rounded border px-3 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-800",
    SM,
  ],
  [
    "rounded border px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800",
    SM,
  ],
  ["rounded border px-4 py-2 text-sm hover:bg-gray-50", MD],
  ["rounded-md border px-4 py-2 text-sm hover:bg-gray-50", MD],
  ["rounded border px-3 py-1.5 text-sm hover:bg-gray-50", SM],
  ["rounded border px-3 py-2 text-sm hover:bg-gray-50", SM],
];

const files = execSync('git ls-files "src/**/*.tsx" "src/**/*.jsx"', {
  encoding: "utf8",
})
  .trim()
  .split("\n")
  .filter((f) => f && !/ \d+\.tsx$/.test(f));

let changedFiles = 0;
let totalHits = 0;

for (const file of files) {
  if (!existsSync(file)) continue; // gelöschte, aber noch getrackte Pfade überspringen
  let content = readFileSync(file, "utf8");
  let hits = 0;
  for (const [from, to] of REPLACEMENTS) {
    while (content.includes(from)) {
      content = content.replace(from, to);
      hits += 1;
    }
  }
  if (hits > 0) {
    writeFileSync(file, content);
    changedFiles += 1;
    totalHits += hits;
    console.log(`  ${file}: ${hits}`);
  }
}

console.log(
  `\nSekundär-Button-Codemod: ${totalHits} Ersetzung(en) in ${changedFiles} Datei(en).`,
);
