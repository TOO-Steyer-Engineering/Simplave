#!/usr/bin/env node
/**
 * UI-Consistency-Guard (Design-System).
 *
 * Verhindert NEUE Drift weg vom einheitlichen Design-System. Prüft nur
 * HINZUGEFÜGTE Zeilen (git diff) in src/**.tsx — der Altbestand enthält noch
 * Legacy-Rohfarben und wird modulweise migriert, daher kein repo-weiter Fail.
 *
 * Verbote (mit kanonischer Alternative):
 *  - Off-Brand-Primärfüllungen  bg-blue/indigo-600/700        → <Button variant="primary"> / btn-primary
 *  - bg-black (kein /Opacity-Overlay)                          → btn-primary
 *  - Solide Semantik + text-white  bg-green/red/amber-600/700  → ui-btn-success / -destructive / -warning
 *  - Rohe Karte  bg-white dark:bg-gray-900                     → <Surface> / ui-card / ui-section
 *  - Native temporal inputs  type="date|month|time|datetime-local" → DatePicker / MonthPicker / TimePicker / DateTimePicker
 *  - Native select (außer ui/native-select)                    → <NativeSelect> / <Select>
 *  - Legacy Input-Oberfläche  border-gray-300 + bg-white       → <Input>
 *  - Roher Button-Tag                                          → <Button>
 *
 * Lokal:  node scripts/check-ui-consistency.mjs            (Diff gegen Basis)
 *         node scripts/check-ui-consistency.mjs --all      (ganzen Baum scannen, nur Report)
 * CI:     BASE_REF=origin/main node scripts/check-ui-consistency.mjs
 */

import { execSync } from "node:child_process";

const RULES = [
  {
    id: "off-brand-primary",
    re: /\bbg-(?:blue|indigo)-(?:600|700)\b/,
    hint: "Off-Brand-Primärfarbe → <Button variant=\"default\"> verwenden.",
  },
  {
    id: "bg-black-button",
    re: /\bbg-black\b(?!\s*\/)(?![\w/-])/,
    hint: "bg-black für Aktionen → <Button variant=\"default\">. (Overlays bg-black/40 sind erlaubt.)",
  },
  {
    id: "solid-semantic",
    re: /\bbg-(?:green|emerald|red|rose|amber|yellow)-(?:600|700)\b(?=[^"'`]*\btext-white\b)/,
    hint: "Solide Status-Buttons → <Button variant=\"success|destructive|warning\">.",
  },
  {
    id: "raw-card",
    re: /\bbg-white\s+dark:bg-gray-900\b/,
    hint: "Rohe Karte → CardShell / ui-card / ui-section.",
  },
  {
    id: "native-temporal-input",
    re: /type="(?:date|month|time|datetime-local)"/,
    hint: "Native Datums-/Zeit-Eingabe → DatePicker, MonthPicker, TimePicker oder DateTimePicker.",
  },
  {
    id: "native-select",
    re: /<select[\s>]/,
    hint: "Native <select> → <NativeSelect> oder <Select>.",
  },
  {
    id: "legacy-native-input",
    re: /<input[\s>][^"'`\n]*className="[^"]*(?:border-gray-300|bg-white dark:bg-gray-900|ui-input)/,
    hint: "Legacy Input-Oberfläche → <Input> aus @/components/ui/input.",
  },
  {
    id: "raw-button-tag",
    re: /<button[\s>]/,
    hint: "Roher <button> → <Button variant=\"…\"> aus @/components/ui/button.",
  },
];

function sh(cmd) {
  return execSync(cmd, { encoding: "utf8" }).trim();
}

function resolveBaseRef() {
  if (process.env.BASE_REF) return process.env.BASE_REF;
  for (const ref of ["origin/main", "origin/master", "main", "master"]) {
    try {
      sh(`git rev-parse --verify --quiet ${ref}`);
      return ref;
    } catch {
      /* try next */
    }
  }
  return "HEAD~1";
}

/** @returns {Map<string, Set<number>>} file → set of added line numbers */
function addedLinesByFile(baseRef) {
  let mergeBase = baseRef;
  try {
    mergeBase = sh(`git merge-base ${baseRef} HEAD`);
  } catch {
    /* fall back to baseRef directly */
  }
  const diff = sh(
    `git diff --unified=0 --no-color ${mergeBase} -- "src/**/*.tsx" "src/**/*.jsx"`,
  );
  const result = new Map();
  let currentFile = null;
  let newLineNo = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ b/")) {
      currentFile = line.slice(6);
      result.set(currentFile, new Set());
      continue;
    }
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      newLineNo = parseInt(hunk[1], 10);
      continue;
    }
    if (line.startsWith("+") && !line.startsWith("+++")) {
      if (currentFile) result.get(currentFile).add(newLineNo);
      newLineNo += 1;
    } else if (!line.startsWith("-")) {
      newLineNo += 1;
    }
  }
  return result;
}

function lineContent(file, lineNo) {
  try {
    const out = sh(`git show HEAD:"${file}"`);
    return out.split("\n")[lineNo - 1] ?? "";
  } catch {
    return "";
  }
}

function scanLine(text, file) {
  if (file.includes("/company/")) return [];
  if (file.includes("/components/ui/")) return [];
  if (file.includes("_backup/")) return [];
  return RULES.filter((r) => r.re.test(text));
}

function main() {
  const scanAll = process.argv.includes("--all");
  const violations = [];

  if (scanAll) {
    const files = sh(`git ls-files "src/**/*.tsx" "src/**/*.jsx"`).split("\n");
    for (const file of files) {
      if (!file || / \d+\.tsx$/.test(file)) continue;
      const content = sh(`git show HEAD:"${file}"`).split("\n");
      content.forEach((text, i) => {
        for (const rule of scanLine(text, file)) {
          violations.push({ file, line: i + 1, rule, text: text.trim() });
        }
      });
    }
  } else {
    const baseRef = resolveBaseRef();
    const map = addedLinesByFile(baseRef);
    for (const [file, lines] of map) {
      if (/ \d+\.tsx$/.test(file)) continue; // " 2.tsx"-Backups ignorieren
      for (const lineNo of lines) {
        const text = lineContent(file, lineNo);
        for (const rule of scanLine(text, file)) {
          violations.push({ file, line: lineNo, rule, text: text.trim() });
        }
      }
    }
  }

  if (violations.length === 0) {
    console.log("UI-Consistency-Guard: keine neuen Verstöße gefunden.");
    return;
  }

  console.error(
    `\nUI-Consistency-Guard: ${violations.length} Verstoß/Verstöße gegen das Design-System:\n`,
  );
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}  [${v.rule.id}]`);
    console.error(`    ${v.text}`);
    console.error(`    → ${v.rule.hint}\n`);
  }
  console.error(
    "Siehe docs/internal/THEME_DESIGN_SYSTEM.md und src/components/ui/{Button,Surface}.tsx.",
  );
  if (!scanAll) process.exit(1);
}

main();
