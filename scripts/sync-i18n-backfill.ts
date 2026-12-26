/**
 * Deep-merge missing i18n keys into locale files.
 * Usage: npx tsx scripts/sync-i18n-backfill.ts [--dry-run] [--locale fr]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const LOCALES = ["de", "en", "fr", "es", "it", "nl", "pl", "ru"] as const;
const TARGETS = ["en", "fr", "es", "it", "nl", "pl", "ru"] as const;

type Node = string | number | boolean | null | { [k: string]: Node };

function isPlainObject(v: unknown): v is Record<string, Node> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function flattenStrings(obj: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isPlainObject(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else if (isPlainObject(v)) Object.assign(out, flattenStrings(v, key));
  }
  return out;
}

function setByPath(obj: Record<string, Node>, path: string, value: string) {
  const parts = path.split(".");
  let cur: Record<string, Node> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    const next = cur[p];
    if (!isPlainObject(next)) cur[p] = {};
    cur = cur[p] as Record<string, Node>;
  }
  cur[parts[parts.length - 1]!] = value;
}

function escapeString(s: string): string {
  return JSON.stringify(s);
}

function serialize(obj: Node, indent = 0): string {
  const pad = "  ".repeat(indent);
  const padInner = "  ".repeat(indent + 1);
  if (typeof obj === "string") return escapeString(obj);
  if (typeof obj === "number" || typeof obj === "boolean") return String(obj);
  if (!isPlainObject(obj)) return "null";
  const lines: string[] = ["{"];
  for (const [k, v] of Object.entries(obj)) {
    const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : escapeString(k);
    lines.push(`${padInner}${key}: ${serialize(v, indent + 1)},`);
  }
  lines.push(`${pad}}`);
  return lines.join("\n");
}

async function loadLocale(loc: string): Promise<Record<string, Node>> {
  const mod = await import(`../src/i18n/messages/${loc}.ts`);
  return mod.default as Record<string, Node>;
}

function loadOverlay(loc: string): Record<string, string> | null {
  const p = resolve(ROOT, `tmp/i18n-backfill/overlays/${loc}.json`);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as Record<string, string>;
}

const EXTRA: Record<string, Record<string, string>> = {
  de: { "common.createdAt": "Erstellt am" },
  en: {
    "common.createdAt": "Created at",
    "firstRun.sequencePrefixTerms.offNl": "Offerte (Netherlands)",
    "firstRun.sequencePrefixTerms.ordIt": "Order (Italy)",
    "firstRun.sequencePrefixTerms.ordNl": "Order (Netherlands)",
    "firstRun.sequencePrefixTerms.facEs": "Factura (Spain)",
    "projects.siteLog.entries.important_factors": "Important factors",
    "projects.siteLog.entries.unforeseen_factors": "Unforeseen factors",
  },
  fr: { "common.createdAt": "Créé le" },
  es: { "common.createdAt": "Creado el" },
  it: { "common.createdAt": "Creato il" },
  nl: { "common.createdAt": "Aangemaakt op" },
  pl: { "common.createdAt": "Utworzono" },
  ru: { "common.createdAt": "Создано" },
};

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const onlyLocale = process.argv.find((a) => a.startsWith("--locale="))?.split("=")[1];

  const de = await loadLocale("de");
  const en = await loadLocale("en");
  const deFlat = flattenStrings(de);
  const enFlat = flattenStrings(en);

  const locales = onlyLocale ? [onlyLocale] : [...TARGETS];

  for (const loc of locales) {
    if (!TARGETS.includes(loc as (typeof TARGETS)[number])) continue;
    const target = structuredClone(await loadLocale(loc));
    const targetFlat = flattenStrings(target);
    const overlay = loadOverlay(loc);
    const extra = EXTRA[loc] ?? {};

    let added = 0;
    for (const key of Object.keys(deFlat)) {
      if (key in targetFlat) continue;
      let value: string | undefined;
      if (key in extra) value = extra[key];
      else if (overlay?.[key]) value = overlay[key];
      else if (loc === "en") value = deFlat[key]; // fallback for en gaps: translate manually via EXTRA
      else if (key in enFlat) value = enFlat[key]; // interim until overlay exists
      else value = deFlat[key];

      if (!value) continue;
      setByPath(target, key, value);
      added++;
    }

    for (const [key, value] of Object.entries(extra)) {
      if (!(key in targetFlat)) {
        setByPath(target, key, value);
        added++;
      }
    }

    const out = `const ${loc} = ${serialize(target)};\n\nexport default ${loc};\n`;
    const outPath = resolve(ROOT, `src/i18n/messages/${loc}.ts`);
    console.log(`${loc}: +${added} keys${overlay ? " (overlay)" : " (en/de fallback)"}`);
    if (!dryRun) writeFileSync(outPath, out, "utf8");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
