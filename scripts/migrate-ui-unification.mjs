#!/usr/bin/env node
/**
 * UI-Vereinheitlichung: Legacy-Links, native textareas (außerhalb /company/), rohe Buttons.
 * Einmaliges Migrations-Skript — idempotent wo möglich.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(Boolean)
  .filter((f) => existsSync(f));

const LINK_REPLACEMENTS = [
  [
    /className="([^"]*\b)text-blue-600 hover:underline dark:text-blue-400([^"]*)"/g,
    'className="$1ui-link$2"',
  ],
  [
    /className="text-blue-600 hover:underline dark:text-blue-400"/g,
    'className="ui-link"',
  ],
  [
    /className=\{`([^`]*)\btext-blue-600 hover:underline dark:text-blue-400([^`]*)`\}/g,
    'className={`$1ui-link$2`}',
  ],
  [
    /className=\{cn\(([^)]*)["']text-blue-600 hover:underline dark:text-blue-400["']([^)]*)\)\}/g,
    'className={cn($1"ui-link"$2)}',
  ],
  [
    /className="([^"]*\b)text-blue-600([^"]*\b)hover:underline([^"]*)"/g,
    'className="$1ui-link$2$3"',
  ],
];

const COMPANY_PATH = /\/company\//;

function ensureImport(src, importLine, symbol) {
  if (src.includes(symbol) && src.includes(importLine.split('"')[1])) return src;
  if (src.includes(importLine)) return src;
  const useClient = src.startsWith('"use client"') || src.startsWith("'use client'");
  const lines = src.split("\n");
  let insertAt = 0;
  if (useClient) insertAt = 1;
  while (insertAt < lines.length && lines[insertAt].startsWith("import ")) insertAt++;
  lines.splice(insertAt, 0, importLine);
  return lines.join("\n");
}

let linkFiles = 0;
let textareaFiles = 0;
let buttonFiles = 0;

for (const file of files) {
  if (file.includes("_backup/") || file.includes("/ui/textarea.tsx")) continue;
  let src = readFileSync(file, "utf8");
  const original = src;

  for (const [re, repl] of LINK_REPLACEMENTS) {
    src = src.replace(re, repl);
  }

  // Native textarea → Textarea (outside company module)
  if (!COMPANY_PATH.test(file) && /<textarea[\s>]/.test(src) && !src.includes('from "@/components/ui/textarea"')) {
    src = src.replace(/<textarea/g, "<Textarea");
    src = src.replace(/<\/textarea>/g, "</Textarea>");
    src = ensureImport(src, 'import { Textarea } from "@/components/ui/textarea";', "Textarea");
  }

  // Simple raw secondary buttons → Button (conservative pattern)
  const rawBtnRe =
    /<button(\s+type="button")?\s+className="rounded(?:-md|-lg)? border(?: border-border)? px-3 py-2(?: text-sm)? hover:bg-gray-50(?: dark:hover:bg-gray-800)?"([^>]*)>([\s\S]*?)<\/button>/g;
  if (rawBtnRe.test(src) && !src.includes('from "@/components/ui/button"')) {
    src = src.replace(rawBtnRe, '<Button type="button" variant="outline" size="sm"$2>$3</Button>');
    src = ensureImport(src, 'import { Button } from "@/components/ui/button";', "Button");
  }

  if (src !== original) {
    writeFileSync(file, src);
    if (src !== original && LINK_REPLACEMENTS.some(([re]) => re.test(original))) linkFiles++;
    if (/<Textarea/.test(src) && !/<Textarea/.test(original)) textareaFiles++;
    if (/<Button/.test(src) && !/<Button/.test(original)) buttonFiles++;
    console.log("updated:", file);
  }
}

console.log(JSON.stringify({ linkFiles, textareaFiles, buttonFiles, scanned: files.length }, null, 2));
