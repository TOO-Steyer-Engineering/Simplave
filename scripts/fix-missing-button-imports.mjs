#!/usr/bin/env node
/** Fügt Button-Import hinzu, wenn <Button ohne Import verwendet wird. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter(Boolean)
  .filter((f) => existsSync(f) && !f.includes("/ui/button.tsx"));

let fixed = 0;

for (const file of files) {
  let src = readFileSync(file, "utf8");
  if (!/<Button[\s>]/.test(src)) continue;
  if (/import \{[^}]*\bButton\b[^}]*\} from "@\/components\/ui\/button"/.test(src)) continue;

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

  const buttonImportIdx = lines.findIndex((l) =>
    l.includes('from "@/components/ui/button"'),
  );
  if (buttonImportIdx >= 0) {
    lines[buttonImportIdx] = lines[buttonImportIdx].replace(
      /import \{([^}]+)\} from "@\/components\/ui\/button"/,
      (_, syms) => {
        const parts = syms.split(",").map((s) => s.trim()).filter(Boolean);
        if (!parts.includes("Button")) parts.unshift("Button");
        return `import { ${parts.join(", ")} } from "@/components/ui/button"`;
      },
    );
  } else {
    lines.splice(insertAt, 0, 'import { Button } from "@/components/ui/button";');
  }

  writeFileSync(file, lines.join("\n"));
  fixed++;
  console.log("button-import:", file);
}

console.log({ fixed });
