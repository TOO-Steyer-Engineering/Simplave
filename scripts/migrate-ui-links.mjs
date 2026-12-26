#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const REPLACEMENTS = [
  [/className="text-blue-600 underline hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"/g, 'className="ui-link"'],
  [/className="font-medium text-blue-600 underline hover:text-blue-800 dark:text-blue-400"/g, 'className="ui-link font-medium"'],
  [/className="text-blue-600 underline dark:text-blue-400"/g, 'className="ui-link"'],
  [/className="text-sm font-medium text-blue-600 underline dark:text-blue-400"/g, 'className="ui-link text-sm font-medium"'],
  [/className="mt-2 inline-block text-sm text-blue-600 dark:text-blue-400"/g, 'className="ui-link mt-2 inline-block text-sm"'],
  [/className="text-blue-600 underline hover:text-blue-800 dark:text-blue-400"/g, 'className="ui-link"'],
];

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" }).trim().split("\n").filter(Boolean);
let n = 0;
for (const f of files) {
  if (!existsSync(f)) continue;
  let s = readFileSync(f, "utf8");
  const o = s;
  for (const [re, rep] of REPLACEMENTS) s = s.replace(re, rep);
  if (s !== o) {
    writeFileSync(f, s);
    n++;
    console.log(f);
  }
}
console.log("link files:", n);
