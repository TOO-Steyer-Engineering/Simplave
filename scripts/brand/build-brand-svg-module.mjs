// Erzeugt src/components/brand/brand-svgs.generated.ts aus den Logo-Dateien in public/.
// Aufruf nach jeder Änderung an einer Logo-SVG: node scripts/brand/build-brand-svg-module.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const files = {
  MARK_SVG: "simplave-mark.svg",
  MARK_LIGHT_SVG: "simplave-mark-light.svg",
  WORDMARK_SVG: "simplave-logo.svg",
  WORDMARK_LIGHT_SVG: "simplave-logo-light.svg",
};
const lines = [
  "// Automatisch erzeugt von scripts/brand/build-brand-svg-module.mjs – nicht von Hand ändern.",
  "",
];
for (const [name, file] of Object.entries(files)) {
  const svg = readFileSync(join(root, "public", file), "utf8").trim();
  lines.push(`/** public/${file} */`, `export const ${name} = ${JSON.stringify(svg)};`, "");
}
writeFileSync(join(root, "src/components/brand/brand-svgs.generated.ts"), lines.join("\n"));
console.log("brand-svgs.generated.ts geschrieben");
