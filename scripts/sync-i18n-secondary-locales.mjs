/**
 * Fills missing leaf keys in fr/es/it/nl/pl/ru from en.ts (does not overwrite existing keys).
 * Usage: npx tsx scripts/sync-i18n-secondary-locales.mjs
 */
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const locales = ["fr", "es", "it", "nl", "pl", "ru"];

async function loadLocale(lang) {
  const mod = await import(pathToFileURL(path.join(ROOT, `src/i18n/messages/${lang}.ts`)).href);
  return mod.default;
}

function deepMergeMissing(target, source) {
  let added = 0;
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      if (!(key in target) || typeof target[key] !== "object" || target[key] === null) {
        target[key] = {};
        added++;
      }
      added += deepMergeMissing(target[key], value);
    } else if (!(key in target)) {
      target[key] = value;
      added++;
    }
  }
  return added;
}

function serializeKey(key) {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ? key : JSON.stringify(key);
}

function serializeValue(value, indent = 0) {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null) return "null";
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Unsupported value type: ${typeof value}`);
  }
  const pad = "  ".repeat(indent);
  const innerPad = "  ".repeat(indent + 1);
  const entries = Object.entries(value);
  if (entries.length === 0) return "{}";
  const lines = entries.map(
    ([key, val]) => `${innerPad}${serializeKey(key)}: ${serializeValue(val, indent + 1)},`,
  );
  return `{\n${lines.join("\n")}\n${pad}}`;
}

const en = await loadLocale("en");

for (const lang of locales) {
  const current = await loadLocale(lang);
  const before = JSON.stringify(current).length;
  const added = deepMergeMissing(current, en);
  const content = `const ${lang} = ${serializeValue(current, 0)};\n\nexport default ${lang};\n`;
  writeFileSync(path.join(ROOT, `src/i18n/messages/${lang}.ts`), content, "utf8");
  console.log(`${lang}: +${added} keys, file ${before} -> ${content.length} bytes`);
}
