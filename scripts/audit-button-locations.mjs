#!/usr/bin/env node
/**
 * Listet rohe (uneinheitliche) Button-Fundstellen mit Datei:Zeile + Typ.
 * Optionales Argument filtert auf ein Modul (Teilstring des Modulnamens).
 * Reine Lese-Analyse.
 *
 * Lauf:  node scripts/audit-button-locations.mjs Dokumente
 */
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const filterArg = (process.argv[2] || "").toLowerCase();

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter((f) => f && !/ \d+\.tsx$/.test(f) && existsSync(f));

function moduleOf(path) {
  if (path.includes("/dashboard/finance/")) return "Finanzen";
  if (path.includes("/dashboard/projects/")) return "Projekte";
  if (path.includes("/dashboard/hr/")) return "HR / Personal";
  if (path.includes("/dashboard/planning/")) return "Planung";
  if (path.includes("/documents")) return "Dokumente";
  if (path.includes("/company/") || path.includes("/settings/")) return "Einstellungen / Unternehmen";
  if (path.includes("/support/")) return "Support";
  if (path.includes("/components/")) return "Shared Components";
  if (path.includes("/dashboard/")) return "Self-Service / Dashboard";
  return "Sonstige";
}

const PATTERNS = [
  ["primary", /(?:bg-(?:blue|indigo|sky)-(?:500|600|700)|bg-black)(?![\w/-])/],
  ["semantic", /bg-(?:green|red|emerald|amber|orange|rose)-(?:500|600|700)(?![\w/-])/],
  ["secondary", /rounded(?:-md)?\s+border[^"'`]*hover:bg-(?:gray|slate)-(?:50|100)/],
];

let count = 0;
for (const file of files) {
  const mod = moduleOf(file);
  if (filterArg && !mod.toLowerCase().includes(filterArg)) continue;
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    for (const [type, re] of PATTERNS) {
      if (re.test(line)) {
        count += 1;
        console.log(`${file}:${i + 1} [${type}] ${line.trim().slice(0, 120)}`);
        break;
      }
    }
  });
}
console.log(`\n${count} Fundstelle(n)${filterArg ? ` (Filter: ${filterArg})` : ""}.`);
