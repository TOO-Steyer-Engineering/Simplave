#!/usr/bin/env node
/**
 * Migration: Karten/Sections → ui-section / ui-section-muted (Profil-Referenz).
 * Ausführen: node scripts/migrate-ui-sections.mjs
 */
import fs from "node:fs";
import path from "node:path";

function* walkTsx(dir) {
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) {
      if (name.name === "node_modules") continue;
      yield* walkTsx(p);
    } else if (p.endsWith(".tsx") || p.endsWith(".ts")) {
      yield p;
    }
  }
}

/** Längere Muster zuerst */
const REPLACEMENTS = [
  [
    "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 space-y-5 shadow-sm",
    "ui-section p-5 space-y-5",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-900",
    "ui-section",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900",
    "ui-section p-5",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900",
    "ui-section p-4",
  ],
  [
    "rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900",
    "ui-section",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:bg-[var(--shell-card-bg)]",
    "ui-section",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-6 shadow-sm",
    "ui-section",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-4 shadow-sm",
    "ui-section p-4",
  ],
  ["rounded-xl border bg-white dark:bg-gray-900 p-6", "ui-section"],
  ["rounded-xl border bg-white dark:bg-gray-900 p-5", "ui-section p-5"],
  ["rounded-xl border bg-white dark:bg-gray-900 p-4", "ui-section p-4"],
  ["rounded-xl border bg-white dark:bg-gray-900 p-6 space-y-4", "ui-section space-y-4"],
  [
    "block rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800",
    "ui-section ui-card-hover block p-4 transition-colors",
  ],
  [
    "block rounded-xl border border-gray-200 bg-white p-3 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-900 dark:hover:bg-gray-800",
    "ui-section ui-card-hover block p-3 transition-colors",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-4 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800",
    "ui-section ui-card-hover p-4",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-4 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800 block",
    "ui-section ui-card-hover p-4 block",
  ],
  [
    "rounded-xl border border-gray-200 bg-gray-50 p-6",
    "ui-section-muted",
  ],
  [
    "rounded-xl border border-gray-200 bg-gray-50/80 p-4 dark:border-gray-700 dark:bg-gray-900/50",
    "ui-section-muted p-4",
  ],
  [
    "rounded-xl border border-gray-200 bg-gray-50/80 px-3 py-2 dark:border-gray-700 dark:bg-gray-900/40",
    "ui-section-muted px-3 py-2",
  ],
  ["overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900", "overflow-x-auto ui-section"],
  [
    "rounded-xl border border-gray-200 bg-white dark:border-gray-900 dark:bg-gray-900 p-4",
    "ui-section p-4",
  ],
  ["mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm", "ui-input mt-1"],
  ["w-full rounded-md border border-gray-300 px-3 py-2 text-sm", "ui-input"],
  ["rounded-xl border bg-white dark:bg-gray-900 overflow-hidden", "ui-section overflow-hidden"],
  ["rounded-xl border bg-white dark:bg-gray-900 overflow-x-auto", "ui-section overflow-x-auto"],
  ["rounded-xl border bg-white dark:bg-gray-900 p-8 text-center", "ui-section p-8 text-center"],
  [
    "rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 p-6 animate-pulse",
    "ui-section animate-pulse",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900",
    "ui-section p-3",
  ],
  [
    "flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900 sm:flex-row sm:flex-wrap sm:items-end",
    "ui-section flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-end",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-900",
    "ui-section p-8 text-center",
  ],
  [
    "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 shadow-sm space-y-3",
    "ui-section p-5 space-y-3",
  ],
  [
    "space-y-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900",
    "ui-section space-y-3 p-4",
  ],
  [
    "rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 overflow-hidden",
    "ui-section overflow-hidden",
  ],
  [
    "overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-gray-900",
    "ui-section overflow-hidden border-slate-200 dark:border-slate-700",
  ],
  [
    "rounded-xl border border-emerald-200/80 bg-white p-4 dark:border-emerald-900/40 dark:bg-gray-900",
    "ui-section border-emerald-200/80 p-4 dark:border-emerald-900/40",
  ],
  [
    "rounded-xl border border-teal-200/80 bg-white p-4 dark:border-teal-900/40 dark:bg-gray-900",
    "ui-section border-teal-200/80 p-4 dark:border-teal-900/40",
  ],
  [
    "rounded-xl border-2 border-teal-200/90 bg-white p-4 dark:border-teal-900/50 dark:bg-gray-900",
    "ui-section border-2 border-teal-200/90 p-4 dark:border-teal-900/50",
  ],
  [
    "rounded-xl border border-dashed border-blue-200 dark:border-blue-900/50 bg-white dark:bg-gray-900 p-4 space-y-2",
    "ui-section border-dashed border-blue-200 p-4 space-y-2 dark:border-blue-900/50",
  ],
  [
    "rounded-xl border border-dashed border-emerald-200 dark:border-emerald-900/50 bg-white dark:bg-gray-900 p-4 space-y-2",
    "ui-section border-dashed border-emerald-200 p-4 space-y-2 dark:border-emerald-900/50",
  ],
  [
    "rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 p-4 space-y-2",
    "ui-section border-dashed border-gray-300 p-4 space-y-2 dark:border-gray-600",
  ],
  [
    "rounded-xl border border-gray-200 bg-gray-50/80 p-4 dark:border-gray-700 dark:bg-gray-900/40",
    "ui-section-muted p-4",
  ],
  [
    "rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900",
    "ui-section p-5",
  ],
];

const root = path.join(process.cwd(), "src");
let files = 0;
let changed = 0;
for (const file of walkTsx(root)) {
  let s = fs.readFileSync(file, "utf8");
  const orig = s;
  for (const [from, to] of REPLACEMENTS) {
    s = s.split(from).join(to);
  }
  if (s !== orig) {
    fs.writeFileSync(file, s);
    changed++;
  }
  files++;
}
console.log(`Scanned ${files} files, updated ${changed}.`);
