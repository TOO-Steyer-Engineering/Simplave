#!/usr/bin/env node
/**
 * FCL-01: Repo-only check that expected finance/sequence-related migration files exist.
 * Does NOT connect to a remote DB – use `npm run db:install-pending` on the target for applied state.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const migrationsDir = path.join(repoRoot, "database", "migrations");

const REQUIRED_FILES = [
  "20260208000400_core_0004_number_sequences.sql",
  "20260318200000_number_sequences_expand_types_rls_runtime.sql",
  "20260322200000_finance_dunning_delivery_rls_finance_role.sql",
];

let failed = false;
for (const name of REQUIRED_FILES) {
  const full = path.join(migrationsDir, name);
  if (!fs.existsSync(full)) {
    console.error(`[verify] MISSING migration file: ${name}`);
    failed = true;
  } else {
    console.log(`[verify] OK ${name}`);
  }
}

if (failed) {
  console.error("\n[verify] Fix missing files or update REQUIRED_FILES in this script.");
  process.exit(1);
}

console.log("\n[verify] All expected finance-sequence migration files are present in the repo.");
console.log(
  "[verify] Next: on target DB check migration history in the app or run `npm run db:install-pending` — see docs/company/FCL_FINANCE_SEQUENCES_CLOSURE_VERIFICATION_PROFORMA.md",
);
