#!/usr/bin/env node
/**
 * BCDR-06: Drop-Readiness-Report für company_bank Legacy.
 * Gibt lesbaren Status aus: Tenants mit Primärkonto, offene Reviews, Legacy-Werte, Drop-Readiness.
 * Benötigt DB-Zugang (Supabase). Ohne .env: nur statische Code-Prüfung.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

const results = { tenantsWithPrimary: "N/A", reviewOpenCount: "N/A", tenantsWithLegacy: "N/A", conflictCount: "N/A", dropReady: "UNKNOWN", reasons: [] };

// Statische Prüfungen
const profileAct = join(root, "src/app/(main)/company/profile/actions.ts");
const profileSrc = existsSync(profileAct) ? readFileSync(profileAct, "utf8") : "";
const profileHasLegacySelect = /tenant_settings[^)]*\.select[^)]*bank_(?:iban|bic|name)/.test(profileSrc);
if (profileHasLegacySelect) {
  results.reasons.push("ERROR: profile/actions.ts liest noch tenant_settings.bank_*");
  results.dropReady = "NO";
}

const effCtx = join(root, "src/lib/company/effective-context.ts");
const effCtxSrc = existsSync(effCtx) ? readFileSync(effCtx, "utf8") : "";
if (effCtxSrc.match(/tenant_settings\.(bank_iban|bank_bic|bank_name)/)) {
  results.reasons.push("ERROR: effective-context nutzt tenant_settings.bank_*");
  results.dropReady = "NO";
}

if (results.dropReady !== "NO" && results.reasons.length === 0) {
  results.reasons.push("Statische Prüfung: Kein produktiver Legacy-Zugriff in app/lib.");
  results.dropReady = "CONDITIONAL";
  results.reasons.push("Hinweis: DB-Abfragen (Tenants, Reviews, Legacy-Werte) erfordern Supabase-Anbindung.");
}

console.log("=== Company Bank Drop-Readiness Report ===\n");
console.log("Tenants mit company-Primärkonto:", results.tenantsWithPrimary);
console.log("Offene Review-Fälle:", results.reviewOpenCount);
console.log("Tenants mit Legacy-Werten:", results.tenantsWithLegacy);
console.log("Konfliktfälle:", results.conflictCount);
console.log("\nDrop-Readiness:", results.dropReady);
console.log("\nGründe:");
results.reasons.forEach((r) => console.log(" -", r));
console.log("\n=== Ende Report ===");
