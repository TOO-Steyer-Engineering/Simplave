import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC_ROOT = join(__dirname, "../../..");

const CANONICAL_SHELL = [
  "formDialogContentClass",
  "modalDialogContentClass",
  "formDialogNestedContentClass",
  "modalDialogViewContentClass",
  "financeViewDialogContentClass",
  "financePartyDialogContentClass",
  "timeTrackingPunchDialogContentClass",
];

const EXCEPTION_RELATIVE = new Set([
  "components/company/LetterheadHtmlPreviewDialog.tsx",
  "components/support/docs/SupportDocsHandbook.tsx",
  "components/ui/dialog.tsx",
]);

function walkTsx(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "vendor") continue;
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walkTsx(full));
    else if (name.endsWith(".tsx") && !name.includes(".test.")) out.push(full);
  }
  return out;
}

describe("DialogContent shells", () => {
  it("uses the canonical form or view shell class", () => {
    const violations: string[] = [];
    for (const file of walkTsx(SRC_ROOT)) {
      const rel = relative(SRC_ROOT, file).replaceAll("\\", "/");
      if (EXCEPTION_RELATIVE.has(rel)) continue;
      const src = readFileSync(file, "utf8");
      if (!src.includes("<DialogContent")) continue;
      const openings = src.match(/<DialogContent[\s\S]{0,500}?>/g) ?? [];
      for (const opening of openings) {
        const ok = CANONICAL_SHELL.some((token) => opening.includes(token));
        if (!ok) violations.push(`${rel}: ${opening.replace(/\s+/g, " ").slice(0, 160)}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
