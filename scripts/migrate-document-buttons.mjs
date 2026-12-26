#!/usr/bin/env node
/**
 * Einmaliges Codemod (Modul Dokumente): rohe Slate-Sekundär-Buttons in den
 * DocumentOperations-Panels auf das Design-System (buttonClasses secondary/sm)
 * vereinheitlichen. Ergänzt den Import bei Bedarf.
 *
 * Lauf:  node scripts/migrate-document-buttons.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync(
  'git ls-files "src/components/documents/*.tsx" "src/components/documents/**/*.tsx" "src/app/(main)/dashboard/documents/*.tsx" "src/app/(main)/dashboard/documents/**/*.tsx"',
  { encoding: "utf8" },
)
  .trim()
  .split("\n")
  .filter((f) => f && !/ \d+\.tsx$/.test(f) && existsSync(f));

// className="…rounded border border-slate-300/400 …hover:bg-slate-50/100…"
const BTN_RE =
  /className="[^"]*\brounded\b[^"]*\bborder-slate-[34]00\b[^"]*hover:bg-slate-(?:50|100)[^"]*"/g;
const REPLACEMENT = 'className={buttonClasses({ variant: "secondary", size: "sm" })}';
const IMPORT_LINE = 'import { buttonClasses } from "@/components/ui/Button";';

let changedFiles = 0;
let totalHits = 0;

for (const file of files) {
  let content = readFileSync(file, "utf8");
  const hits = (content.match(BTN_RE) || []).length;
  if (hits === 0) continue;
  content = content.replace(BTN_RE, REPLACEMENT);
  if (!content.includes(IMPORT_LINE)) {
    // Nach dem letzten Top-Level-Import einfügen.
    const importMatches = [...content.matchAll(/^import .*$/gm)];
    if (importMatches.length > 0) {
      const last = importMatches[importMatches.length - 1];
      const idx = last.index + last[0].length;
      content = content.slice(0, idx) + "\n" + IMPORT_LINE + content.slice(idx);
    } else {
      content = IMPORT_LINE + "\n" + content;
    }
  }
  writeFileSync(file, content);
  changedFiles += 1;
  totalHits += hits;
  console.log(`  ${file}: ${hits}`);
}

console.log(`\nDokumente-Button-Codemod: ${totalHits} Ersetzung(en) in ${changedFiles} Datei(en).`);
