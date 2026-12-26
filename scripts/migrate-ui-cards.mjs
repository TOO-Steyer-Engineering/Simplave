#!/usr/bin/env node
/**
 * Ersetzt `<div className="ui-card…">` durch `<CardShell>` (shadcn Card-Hülle).
 * Paart schließende Tags per Tiefe — nur ui-card-Root-Divs.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const SKIP = new Set(["src/components/ui/app-table.tsx", "src/lib/ui/card-shell.tsx"]);

function ensureImport(src) {
  if (src.includes('from "@/lib/ui/card-shell"')) return src;
  const lines = src.split("\n");
  let insertAt = 0;
  if (lines[0]?.match(/^["']use client["']/)) insertAt = 1;
  while (insertAt < lines.length && lines[insertAt].startsWith("import ")) insertAt++;
  lines.splice(insertAt, 0, 'import { CardShell } from "@/lib/ui/card-shell";');
  return lines.join("\n");
}

function migrateUiCard(src) {
  const openRe = /<div(\s+className="ui-card([^"]*)")(\s[^>]*)?>/g;
  if (!openRe.test(src)) return src;

  let out = "";
  let i = 0;
  const stack = [];
  openRe.lastIndex = 0;

  while (i < src.length) {
    const slice = src.slice(i);
    const openMatch = slice.match(/^<div(\s+className="ui-card([^"]*)")(\s[^>]*)?>/);
    const closeMatch = slice.match(/^<\/div>/);
    const cardShellClose = slice.match(/^<\/CardShell>/);

    if (openMatch) {
      const extra = openMatch[2].trim();
      const other = openMatch[3] ?? "";
      const cls = extra ? ` className="${extra}"` : "";
      out += `<CardShell${cls}${other}>`;
      stack.push("CardShell");
      i += openMatch[0].length;
      continue;
    }

    if (closeMatch && stack.length > 0 && stack[stack.length - 1] === "CardShell") {
      stack.pop();
      out += "</CardShell>";
      i += closeMatch[0].length;
      continue;
    }

    if (cardShellClose) {
      out += cardShellClose[0];
      i += cardShellClose[0].length;
      continue;
    }

    const genericOpen = slice.match(/^<div[\s>]/);
    if (genericOpen) {
      stack.push("div");
      out += genericOpen[0];
      i += genericOpen[0].length;
      continue;
    }

    if (closeMatch) {
      if (stack.length > 0) stack.pop();
      out += closeMatch[0];
      i += closeMatch[0].length;
      continue;
    }

    out += src[i];
    i += 1;
  }

  return out;
}

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(Boolean)
  .filter((f) => existsSync(f) && !SKIP.has(f));

let updated = 0;

for (const file of files) {
  let src = readFileSync(file, "utf8");
  if (!/\bclassName="ui-card/.test(src)) continue;
  const next = migrateUiCard(src);
  if (next === src) continue;
  const withImport = ensureImport(next);
  writeFileSync(file, withImport);
  updated++;
  console.log("card:", file);
}

console.log(JSON.stringify({ updated }, null, 2));
