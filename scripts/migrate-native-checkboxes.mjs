#!/usr/bin/env node
/**
 * Migriert kontrollierte native Checkboxen zu shadcn Checkbox.
 * Form-GET-Checkboxen (name + defaultChecked ohne onChange) behalten native input mit DS-Klassen.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const SKIP_PATH = /\/company\//;

function ensureImport(src) {
  if (src.includes('from "@/components/ui/checkbox"')) return src;
  const lines = src.split("\n");
  let insertAt = 0;
  if (lines[0]?.match(/^["']use client["']/)) insertAt = 1;
  while (insertAt < lines.length && lines[insertAt].startsWith("import ")) insertAt++;
  lines.splice(insertAt, 0, 'import { Checkbox } from "@/components/ui/checkbox";');
  return lines.join("\n");
}

function needsUseClient(src) {
  return !src.startsWith('"use client"') && !src.startsWith("'use client'");
}

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(Boolean)
  .filter((f) => existsSync(f) && !SKIP_PATH.test(f) && !f.includes("/ui/checkbox.tsx"));

let controlled = 0;
let formNative = 0;

for (const file of files) {
  if (!/type="checkbox"/.test(readFileSync(file, "utf8"))) continue;
  let src = readFileSync(file, "utf8");
  const original = src;

  // Controlled: checked + onChange
  src = src.replace(
    /<input([^>]*?)type="checkbox"([^>]*?)checked=\{([^}]+)\}([^>]*?)onChange=\{\(([^)]*)\)\s*=>\s*([^}]+)\}([^>]*?)\/?>/g,
    (match, a, b, checked, c, eParam, body, d) => {
      if (/name=/.test(match) && !/onChange/.test(match)) return match;
      controlled++;
      const rest = `${a}${b}${c}${d}`.replace(/\s*className="[^"]*"/, "");
      const checkedBody = body.trim();
      let onCheckedChange = checkedBody;
      if (eParam.includes("e") && checkedBody.includes("e.target.checked")) {
        onCheckedChange = checkedBody.replace(/e\.target\.checked/g, "Boolean(checked)");
      } else if (checkedBody.includes(".checked")) {
        onCheckedChange = checkedBody.replace(
          new RegExp(`${eParam.trim().split(".")[0] || "e"}\\.target\\.checked`, "g"),
          "Boolean(checked)",
        );
      }
      return `<Checkbox checked={${checked.trim()}} onCheckedChange={(checked) => ${onCheckedChange}}${rest} />`;
    },
  );

  // Form-native checkboxes: unify styling
  src = src.replace(
    /<input type="checkbox"([^>]*?)className="rounded"([^>]*?)\/?>/g,
    (_m, before, after) => {
      formNative++;
      return `<input type="checkbox"${before}className="size-4 rounded border border-input"${after} />`;
    },
  );

  src = src.replace(
    /<input type="checkbox"([^>]*?)\/>/g,
    (match, attrs) => {
      if (/className=/.test(attrs)) return match;
      if (!/name=/.test(attrs)) return match;
      formNative++;
      return `<input type="checkbox"${attrs} className="size-4 rounded border border-input" />`;
    },
  );

  if (src !== original) {
    if (/<Checkbox[\s>]/.test(src) && !original.includes('from "@/components/ui/checkbox"')) {
      if (needsUseClient(src)) {
        src = `"use client";\n\n${src}`;
      }
      src = ensureImport(src);
    }
    writeFileSync(file, src);
    console.log("checkbox:", file);
  }
}

console.log(JSON.stringify({ controlled, formNative }, null, 2));
