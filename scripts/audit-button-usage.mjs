#!/usr/bin/env node
/**
 * Analyse: Welche Button-Typen nutzt jedes Modul?
 * Zählt pro Modul kanonische (Design-System) vs. rohe (uneinheitliche) Buttons.
 * Reine Lese-Analyse, kein Schreibzugriff. Ausgabe: JSON nach stdout.
 */
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

const files = execSync('git ls-files "src/**/*.tsx"', { encoding: "utf8" })
  .trim()
  .split("\n")
  .filter((f) => f && !/ \d+\.tsx$/.test(f) && existsSync(f));

function moduleOf(path) {
  if (path.includes("/dashboard/finance/")) return "Finanzen";
  if (path.includes("/dashboard/projects/")) return "Projekte";
  if (path.includes("/dashboard/hr/")) return "HR / Personal";
  if (path.includes("/dashboard/planning/")) return "Planung";
  if (path.includes("/documents")) return "Dokumente";
  if (path.includes("/company/") || path.includes("/settings/")) return "Einstellungen / Unternehmen";
  if (path.includes("/support/")) return "Support";
  if (path.includes("/components/")) return "Shared Components";
  if (path.includes("/dashboard/")) return "Self-Service / Dashboard";
  return "Sonstige";
}

const PATTERNS = {
  // kanonisch (Design-System) – bekommt automatisch den einheitlichen Look
  primaryCanonical: /btn-primary/g,
  secondaryCanonical: /ui-btn-secondary/g,
  semanticCanonical: /ui-btn-(?:destructive|success|warning|ghost)/g,
  buttonComponent: /<Button[\s/>]/g,
  buttonClasses: /buttonClasses\(/g,
  // roh / uneinheitlich – muss noch migriert werden.
  // Negativer Lookahead schließt Overlays (bg-black/30) und getönte
  // Status-Badges (bg-emerald-500/15) aus – das sind keine Buttons.
  rawPrimary: /(?:bg-(?:blue|indigo|sky)-(?:500|600|700)|bg-black)(?![\w/-])/g,
  rawSemantic: /bg-(?:green|red|emerald|amber|orange|rose)-(?:500|600|700)(?![\w/-])/g,
  rawSecondary: /rounded(?:-md)?\s+border[^"'`]*hover:bg-(?:gray|slate)-(?:50|100)/g,
};

const mods = {};
function ensure(m) {
  if (!mods[m]) {
    mods[m] = {
      files: 0,
      primaryCanonical: 0,
      secondaryCanonical: 0,
      semanticCanonical: 0,
      buttonComponent: 0,
      buttonClasses: 0,
      rawPrimary: 0,
      rawSemantic: 0,
      rawSecondary: 0,
      buttonTags: 0,
    };
  }
  return mods[m];
}

for (const file of files) {
  const src = readFileSync(file, "utf8");
  const m = ensure(moduleOf(file));
  m.files += 1;
  m.buttonTags += (src.match(/<button[\s>]/g) || []).length;
  for (const [key, re] of Object.entries(PATTERNS)) {
    m.buttonCounts;
    const hits = (src.match(re) || []).length;
    m[key] += hits;
  }
}

const result = Object.entries(mods)
  .map(([name, v]) => {
    const canonical =
      v.primaryCanonical +
      v.secondaryCanonical +
      v.semanticCanonical +
      v.buttonComponent +
      v.buttonClasses;
    const raw = v.rawPrimary + v.rawSemantic + v.rawSecondary;
    const total = canonical + raw;
    return {
      name,
      ...v,
      canonical,
      raw,
      total,
      consistencyPct: total === 0 ? 100 : Math.round((canonical / total) * 100),
    };
  })
  .sort((a, b) => b.total - a.total);

console.log(JSON.stringify(result, null, 2));
