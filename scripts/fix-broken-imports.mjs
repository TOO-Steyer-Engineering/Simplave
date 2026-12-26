#!/usr/bin/env node
/** Repariert fehlerhaft eingefügte Imports mitten in import-Blöcken (idempotent, mehrfach). */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter((f) => existsSync(f));

let fixed = 0;

for (const file of files) {
  let src = readFileSync(file, "utf8");
  let changed = false;
  let prev;
  do {
    prev = src;
    src = src.replace(
      /import \{\nimport \{ ([^}]+) \} from "([^"]+)";\n/g,
      'import { $1 } from "$2";\nimport {\n',
    );
    if (src !== prev) changed = true;
  } while (src !== prev);

  if (changed) {
    writeFileSync(file, src);
    fixed++;
    console.log("fixed-import:", file);
  }
}

console.log({ fixed });
