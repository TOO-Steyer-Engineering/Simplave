#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" }).trim().split("\n");
let n = 0;

for (const f of files) {
  if (!existsSync(f)) continue;
  let s = readFileSync(f, "utf8");
  const o = s;

  // title={ {t(...)} <span...> } without fragment wrapper
  s = s.replace(
    /(<ShellPageTitle title=\{\s*\n?\s*)(\{t\([^}]+\)\}\s*<span[\s\S]*?<\/span>\s*)(\}\s*(?:description=|\/>))/g,
    (_, a, body, c) => `${a}<>${body.trim()}</>${c}`,
  );

  // description={ {t(...)} } without quotes
  s = s.replace(
    /description=\{\s*\n?\s*(\{t\([^}]+\)\})\s*\}/g,
    "description={$1}",
  );

  if (s !== o) {
    writeFileSync(f, s);
    n++;
    console.log(f);
  }
}
console.log("fixed:", n);
