#!/usr/bin/env node
/**
 * Migriert einfache native <button>-Tags zu shadcn <Button>.
 * Konservative Heuristik — überspringt komplexe/mehrzeilige Buttons.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(Boolean)
  .filter((f) => existsSync(f) && !f.includes("/ui/button.tsx") && !f.includes("_backup/"));

const SKIP_FILES = new Set([
  "src/components/ui/sidebar.tsx",
  "src/components/ui/calendar.tsx",
]);

function ensureButtonImport(src) {
  if (/import \{[^}]*\bButton\b[^}]*\} from "@\/components\/ui\/button"/.test(src)) return src;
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
  const idx = lines.findIndex((l) => l.includes('from "@/components/ui/button"'));
  if (idx >= 0) {
    lines[idx] = lines[idx].replace(
      /import \{([^}]+)\}/,
      (_, syms) => {
        const parts = syms.split(",").map((s) => s.trim()).filter(Boolean);
        if (!parts.includes("Button")) parts.unshift("Button");
        return `import { ${parts.join(", ")} }`;
      },
    );
    return lines.join("\n");
  }
  lines.splice(insertAt, 0, 'import { Button } from "@/components/ui/button";');
  return lines.join("\n");
}

function inferVariant(className) {
  if (/destructive|text-red|bg-red|text-destructive/.test(className)) return "destructive";
  if (/bg-primary|btn-primary|company-primary|text-white/.test(className)) return "default";
  if (/ghost|bg-transparent|hover:bg-muted/.test(className)) return "ghost";
  if (/underline|text-primary/.test(className)) return "link";
  return "outline";
}

function inferSize(className) {
  if (/text-xs|h-6|px-2\b/.test(className)) return "xs";
  if (/icon-sm|size-7|h-7\b/.test(className)) return "sm";
  if (/h-9\b|px-4 py-3/.test(className)) return "default";
  return "sm";
}

let updatedFiles = 0;
let convertedButtons = 0;

for (const file of files) {
  if (SKIP_FILES.has(file)) continue;
  let src = readFileSync(file, "utf8");
  if (!/<button[\s>]/.test(src)) continue;
  const original = src;

  // buttonClasses({ ... }}) → Button with same props
  src = src.replace(
    /<button(\s+type="(button|submit|reset)")?\s+className=\{buttonClasses\((\{[^}]+\})\)\}([^>]*?)>([\s\S]*?)<\/button>/g,
    (match, typeAttr, typeVal, variantObj, rest, inner) => {
      if (inner.includes("\n") && inner.length > 120) return match;
      const type = typeVal ? ` type="${typeVal}"` : ' type="button"';
      convertedButtons++;
      return `<Button${type} className={buttonClasses(${variantObj})}${rest}>${inner}</Button>`;
    },
  );

  // Single-line buttons only
  src = src.replace(
    /<button(\s+type="(button|submit|reset)")?\s+className="([^"]*)"([^>]*?)>([\s\S]*?)<\/button>/g,
    (match, typeAttr, typeVal, className, rest, inner) => {
      if (match.includes("\n") && inner.includes("\n")) return match;
      if (/asChild|PopoverTrigger|DialogClose|AlertDialog/.test(rest)) return match;
      if (inner.length > 120) return match;
      const type = typeVal ? ` type="${typeVal}"` : ' type="button"';
      const variant = inferVariant(className);
      const size = inferSize(className);
      convertedButtons++;
      return `<Button${type} variant="${variant}" size="${size}"${rest}>${inner}</Button>`;
    },
  );

  if (src !== original && /<Button/.test(src)) {
    src = ensureButtonImport(src);
    writeFileSync(file, src);
    updatedFiles++;
    console.log("buttons:", file);
  }
}

console.log(JSON.stringify({ updatedFiles, convertedButtons }, null, 2));
