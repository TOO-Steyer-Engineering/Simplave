#!/usr/bin/env node
/**
 * PLDG-04: Audit-Script für Drop-Readiness.
 * (1) Produktiver Legacy-Read => Exit 1
 * (2) Zulässige Migrations-/Dokumentations-Referenzen => OK
 * (3) Drop-Readiness nicht erreicht => Hinweis, nicht-failing
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

let exitCode = 0;

// (1) Produktiver Legacy-Read → sofort Exit 1
const PROHIBITED_PATHS = [
  "src/app/(main)/company/profile/actions.ts",
  "src/app/(main)/company/legal-entities/CompanyLegalEntitiesClient.tsx",
  "src/lib/company/defaults.ts",
  "src/lib/company/effective-context.ts",
  "src/lib/company/snapshot.ts",
  "src/lib/company/document-chain.ts",
];

const PROHIBITED_PATTERNS = [
  /tenant_settings[^)]*\.(bank_iban|bank_bic|bank_name)/,
  /\.from\s*\(\s*["']tenant_settings["']\s*\)[\s\S]*?\.select\s*\([^)]*bank_(?:iban|bic|name)/,
  /hr_core_legal_entities[^)]*\.(bank_iban|bank_bic|bank_name)/,
  /\.from\s*\(\s*["']hr_core_legal_entities["']\s*\)[\s\S]*?\.select\s*\([^)]*bank_(?:iban|bic|name)/,
];

function checkProhibitedLegacyRead() {
  for (const relPath of PROHIBITED_PATHS) {
    const fp = join(root, relPath);
    if (!existsSync(fp)) continue;
    const content = readFileSync(fp, "utf8");
    for (const pattern of PROHIBITED_PATTERNS) {
      if (pattern.test(content)) {
        console.error(`[FAIL] PLDG-04 (1): Produktiver Legacy-Read in ${relPath}`);
        return false;
      }
    }
  }
  return true;
}

// (2) Zulässige Referenzen (nur prüfen, dass Migrations sie haben)
const MIGRATION_ALLOWED = join(root, "database/migrations");
const migrationFiles = ["20260324121500_company_bank_accounts.sql", "20260325120000_company_bank_backfill_review.sql"];
function checkAllowedMigrationReferences() {
  for (const name of migrationFiles) {
    const fp = join(root, "database/migrations", name);
    if (existsSync(fp)) {
      const c = readFileSync(fp, "utf8");
      if (c.includes("tenant_settings") || c.includes("bank_iban") || c.includes("bank_bic") || c.includes("bank_name")) {
        console.log(`[OK] PLDG-04 (2): Migration ${name} enthält erlaubte Legacy-Referenz`);
      }
    }
  }
}

// (3) Drop-Readiness: statische Prüfung
function emitDropReadinessHint() {
  const legacyOk = checkProhibitedLegacyRead();
  if (!legacyOk) {
    exitCode = 1;
    return;
  }
  console.log("[OK] PLDG-04 (1): Kein produktiver Legacy-Read in app/lib");
  checkAllowedMigrationReferences();
  console.log("[INFO] PLDG-04 (3): Drop-Readiness statisch OK. DB-Checks (Reviews, Tenants) erfordern Supabase.");
  console.log("       Führe 'npm run report:company-banking-drop-readiness' für vollständigen Report aus.");
}

emitDropReadinessHint();
process.exit(exitCode);
