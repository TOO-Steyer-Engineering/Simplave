#!/usr/bin/env node
/**
 * Migriert native <input> (Text) und <select> zu shadcn Input / NativeSelect.
 * Überspringt /company/* (eigener Pass), Checkbox/Radio/File/Hidden.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const SKIP_PATH = /\/company\//;
const SKIP_FILES = new Set([
  "src/components/ui/input.tsx",
  "src/components/ui/native-select.tsx",
  "src/components/ui/checkbox.tsx",
  "src/components/ui/password-input.tsx",
  "src/components/ui/textarea.tsx",
]);

const LEGACY_FIELD_CLASS =
  /(?:\s|^)(?:rounded(?:-md|-lg)?|border(?:\s+border-(?:gray-\d+|border|input))?|bg-white\s+dark:bg-gray-900|dark:border-gray-\d+|px-\d+|py-\d+|text-sm|text-base)(?:\s|$)/g;

function simplifyFieldClass(className) {
  if (!className) return "";
  let next = className.replace(LEGACY_FIELD_CLASS, " ").replace(/\s+/g, " ").trim();
  if (!next) return "";
  return ` className="${next}"`;
}

function ensureImport(src, importLine, symbol) {
  if (src.includes(symbol) && src.includes(importLine.split('"')[1])) return src;
  if (src.includes(importLine)) return src;
  const lines = src.split("\n");
  let insertAt = 0;
  if (lines[0]?.match(/^["']use client["']/)) insertAt = 1;
  let i = insertAt;
  while (i < lines.length) {
    if (lines[i].startsWith("import ")) {
      while (i < lines.length && !lines[i].includes(";")) i++;
      i++;
      insertAt = i;
      continue;
    }
    break;
  }
  lines.splice(insertAt, 0, importLine);
  return lines.join("\n");
}

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(Boolean)
  .filter((f) => existsSync(f) && !SKIP_PATH.test(f) && !SKIP_FILES.has(f));

let inputFiles = 0;
let selectFiles = 0;
let datePickerFiles = 0;

for (const file of files) {
  let src = readFileSync(file, "utf8");
  const original = src;

  // DatePicker / Input legacy surface classes
  src = src.replace(
    /className="([^"]*\b)(?:rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2(?: text-sm)?)([^"]*)"/g,
    (_, before, after) => {
      datePickerFiles++;
      const rest = `${before}${after}`.replace(/\s+/g, " ").trim();
      return rest ? `className="${rest}"` : 'className="mt-1 h-9 w-full"';
    },
  );

  // className="ui-input" on native inputs → Input (outside company)
  src = src.replace(
    /<input(\s[^>]*?)className="ui-input"([^>]*?)\/?>/g,
    (match, before, after) => {
      if (/type="(?:checkbox|radio|file|hidden)"/.test(before + after)) return match;
      return `<Input${before}${after} />`.replace("<Input ", "<Input ");
    },
  );

  // Native text-like inputs with legacy gray/white classes or generic bordered fields
  src = src.replace(/<input(\s[^>]*?)\/>/g, (match, attrs) => {
    if (/type="(?:checkbox|radio|file|hidden|button|submit|reset)"/.test(attrs)) return match;
    const hasLegacy =
      /className="[^"]*(?:bg-white dark:bg-gray-900|border-gray-300|ui-input|rounded(?:-md|-lg)? border)/.test(
        attrs,
      );
    if (!hasLegacy) return match;
    const classMatch = attrs.match(/className="([^"]*)"/);
    const newClass = classMatch ? simplifyFieldClass(classMatch[1]) : "";
    let nextAttrs = attrs.replace(/\s*className="[^"]*"/, newClass);
    if (!/className=/.test(nextAttrs) && newClass) nextAttrs += newClass;
    return `<Input${nextAttrs} />`;
  });

  src = src.replace(/<input(\s[^>]*?)>([\s\S]*?)<\/input>/g, (match, attrs, inner) => {
    if (inner.trim()) return match;
    if (/type="(?:checkbox|radio|file|hidden|button|submit|reset)"/.test(attrs)) return match;
    if (!/className="[^"]*(?:bg-white dark:bg-gray-900|border-gray-300|ui-input)/.test(attrs)) {
      return match;
    }
    const classMatch = attrs.match(/className="([^"]*)"/);
    const newClass = classMatch ? simplifyFieldClass(classMatch[1]) : "";
    let nextAttrs = attrs.replace(/\s*className="[^"]*"/, newClass);
    return `<Input${nextAttrs} />`;
  });

  // Native select → NativeSelect
  if (/<select[\s>]/.test(src)) {
    src = src.replace(/<select/g, "<NativeSelect");
    src = src.replace(/<\/select>/g, "</NativeSelect>");
    // Strip legacy select classes
    src = src.replace(
      /(<NativeSelect[^>]*?)className="([^"]*)"/g,
      (_, prefix, cls) => {
        const simplified = cls
          .replace(
            /(?:^|\s)(?:rounded-md|rounded-lg|border(?:\s+border-gray-\d+|\s+border-border)?|bg-white\s+dark:bg-gray-900|dark:border-gray-\d+|px-\d+|text-sm)(?:\s|$)/g,
            " ",
          )
          .replace(/\s+/g, " ")
          .trim();
        return `${prefix}className="${simplified || "mt-1 h-9 w-full"}"`;
      },
    );
  }

  if (src !== original) {
    if (/<Input[\s>]/.test(src) && !original.includes('from "@/components/ui/input"')) {
      src = ensureImport(src, 'import { Input } from "@/components/ui/input";', "Input");
      inputFiles++;
    }
    if (/<NativeSelect[\s>]/.test(src) && !original.includes('from "@/components/ui/native-select"')) {
      src = ensureImport(
        src,
        'import { NativeSelect } from "@/components/ui/native-select";',
        "NativeSelect",
      );
      selectFiles++;
    }
    writeFileSync(file, src);
    console.log("updated:", file);
  }
}

console.log(JSON.stringify({ inputFiles, selectFiles, datePickerFiles, scanned: files.length }, null, 2));
