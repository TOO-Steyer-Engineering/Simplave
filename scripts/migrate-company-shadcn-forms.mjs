#!/usr/bin/env node
/**
 * Company-Modul: .ui-input / .ui-label → shadcn Input / Label (h-10 Referenz-Layout).
 */
import fs from "node:fs";
import path from "node:path";

function* walk(dir) {
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, name.name);
    if (name.isDirectory()) yield* walk(p);
    else if (p.endsWith(".tsx")) yield p;
  }
}

function ensureImport(src, importLine, symbol) {
  if (src.includes(symbol) && src.includes(importLine.split('"')[1])) return src;
  if (src.includes(importLine)) return src;
  const lines = src.split("\n");
  let insertAt = 0;
  if (lines[0]?.match(/^["']use client["']/)) insertAt = 1;
  while (insertAt < lines.length && lines[insertAt].startsWith("import ")) insertAt++;
  lines.splice(insertAt, 0, importLine);
  return lines.join("\n");
}

const root = path.join(process.cwd(), "src/app/(main)/company");
let changed = 0;
let inputs = 0;
let labels = 0;
let selects = 0;

for (const file of walk(root)) {
  let src = fs.readFileSync(file, "utf8");
  const original = src;

  src = src.replace(
    /<input(\s[^>]*?)className="ui-input"([^>]*?)\/?>/g,
    (match, before, after) => {
      if (/type="(?:checkbox|radio|file|hidden)"/.test(before + after)) return match;
      inputs++;
      return `<Input className="h-10"${before}${after} />`;
    },
  );

  src = src.replace(/<label(\s[^>]*?)className="ui-label(?:-sm)?"([^>]*?)>/g, (_m, before, after) => {
    labels++;
    return `<Label${before}className="block"${after}>`;
  });

  if (/<select[\s>]/.test(src)) {
    src = src.replace(/<select/g, "<NativeSelect");
    src = src.replace(/<\/select>/g, "</NativeSelect>");
    src = src.replace(
      /(<NativeSelect[^>]*?)className="ui-input"([^>]*?)>/g,
      () => {
        selects++;
        return `<NativeSelect className="h-10 w-full"$2>`;
      },
    );
    src = src.replace(/(<NativeSelect(?![^>]*className=)[^>]*?)>/g, () => {
      selects++;
      return `<NativeSelect className="h-10 w-full">`;
    });
  }

  if (src !== original) {
    if (/<Input[\s>]/.test(src)) {
      src = ensureImport(src, 'import { Input } from "@/components/ui/input";', "Input");
    }
    if (/<Label[\s>]/.test(src)) {
      src = ensureImport(src, 'import { Label } from "@/components/ui/label";', "Label");
    }
    if (/<NativeSelect[\s>]/.test(src)) {
      src = ensureImport(
        src,
        'import { NativeSelect } from "@/components/ui/native-select";',
        "NativeSelect",
      );
    }
    // Close tags
    src = src.replace(/<\/label>/g, "</Label>");
    fs.writeFileSync(file, src);
    changed++;
    console.log("company:", file);
  }
}

console.log(JSON.stringify({ changed, inputs, labels, selects }, null, 2));
