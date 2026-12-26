#!/usr/bin/env node
/**
 * Generisches Codemod: rohe Sekundär-/Zeilen-Buttons auf das Design-System
 * normalisieren – token-chirurgisch (nur Button-Look ersetzen, Layout-Klassen
 * wie mt-*, w-full, basis-full bleiben erhalten).
 *
 * Gate (nur echte Buttons/Links): className enthält rounded + border +
 * hover:bg-(gray|slate)-(50|100) + ein px-2/2.5/3/4.
 * Größe: text-xs => kompakt (tokenisiert), sonst => kanonisch sekundär (md).
 *
 * Lauf:  node scripts/migrate-button-look.mjs "<glob1>" "<glob2>" ...
 *   z.B. node scripts/migrate-button-look.mjs \
 *        "src/app/(main)/dashboard/finance/*.tsx" \
 *        "src/app/(main)/dashboard/finance/**\/*.tsx"
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const MD_SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-md whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-focus-ring)] disabled:opacity-50 disabled:pointer-events-none ui-btn-secondary px-4 text-sm";
const COMPACT =
  "rounded border border-[var(--shell-border-strong)] px-2 py-1 text-xs hover:bg-[var(--shell-muted-bg)]";

const STRIP_EXACT = new Set([
  "rounded", "rounded-md", "border", "bg-white", "font-medium",
  "h-9", "h-8", "w-fit", "inline-flex", "inline-block", "items-center",
  "justify-center", "gap-2", "transition-colors", "whitespace-nowrap",
  "text-sm", "text-xs", "px-2", "px-2.5", "px-3", "px-4",
  "py-0.5", "py-1", "py-1.5", "py-2", "disabled:opacity-50",
]);
const STRIP_PREFIX = [
  "border-gray-", "dark:border-gray-", "bg-gray-", "dark:bg-gray-",
  "text-gray-", "dark:text-gray-", "hover:bg-gray-", "dark:hover:bg-gray-",
  "border-slate-", "dark:border-slate-", "bg-slate-", "dark:bg-slate-",
  "text-slate-", "dark:text-slate-", "hover:bg-slate-", "dark:hover:bg-slate-",
];

function isStrip(tok) {
  if (STRIP_EXACT.has(tok)) return true;
  return STRIP_PREFIX.some((p) => tok.startsWith(p));
}

function qualifies(tokens) {
  const has = (t) => tokens.includes(t);
  const rounded = has("rounded") || has("rounded-md");
  const border = has("border");
  const hover = ["hover:bg-gray-50", "hover:bg-gray-100", "hover:bg-slate-50", "hover:bg-slate-100"].some(has);
  const px = ["px-2", "px-2.5", "px-3", "px-4"].some(has);
  return rounded && border && hover && px;
}

const globs = process.argv.slice(2);
if (globs.length === 0) {
  console.error("Bitte mindestens ein Glob angeben.");
  process.exit(1);
}

const files = execSync(`git ls-files ${globs.map((g) => `"${g}"`).join(" ")}`, { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter((f) => f && !/ \d+\.tsx$/.test(f) && existsSync(f));

let changedFiles = 0;
let totalHits = 0;

for (const file of files) {
  const src = readFileSync(file, "utf8");
  let hits = 0;
  const out = src.replace(/className="([^"]*)"/g, (full, classList) => {
    const tokens = classList.split(/\s+/).filter(Boolean);
    if (!qualifies(tokens)) return full;
    const compact = tokens.includes("text-xs");
    const keep = tokens.filter((t) => !isStrip(t));
    const base = compact ? COMPACT : MD_SECONDARY;
    hits += 1;
    return `className="${[base, ...keep].join(" ").trim()}"`;
  });
  if (hits > 0) {
    writeFileSync(file, out);
    changedFiles += 1;
    totalHits += hits;
    console.log(`  ${file}: ${hits}`);
  }
}

console.log(`\nButton-Look-Codemod: ${totalHits} Ersetzung(en) in ${changedFiles} Datei(en).`);
