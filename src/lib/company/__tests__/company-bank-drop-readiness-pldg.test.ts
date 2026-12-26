/**
 * PLDG-07: Tests für Drop-Readiness, Go/No-Go und DROP-Schutz.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";
import {
  evaluateDropReadiness,
  DROP_READINESS_CHECK_IDS,
} from "../company-bank-drop-readiness";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "../../../..");

describe("PLDG-07: Readiness = blocked bei produktivem Legacy-Read-Verstoß", () => {
  it("evaluateDropReadiness liefert blocked wenn fileContentByPath produktiven Legacy-Read enthält", () => {
    const map = new Map<string, string>();
    map.set(join(root, "src/app/(main)/company/profile/actions.ts"), "const x = tenant_settings.bank_iban;");
    const result = evaluateDropReadiness({
      reviewsOpenCount: 0,
      tenantsWithoutPrimaryCount: 0,
      hasLegacyRuntimeUsage: false,
      hasBootstrapDependencyBlockingDrop: false,
      hasInactivePrimaryConflict: false,
      orphanBankAccountCount: 0,
      fileContentByPath: map,
    });
    expect(result.status).toBe("blocked");
    const legacyCheck = result.checks.find((c) => c.id === DROP_READINESS_CHECK_IDS.legacy_runtime_usage);
    expect(legacyCheck?.passed).toBe(false);
  });

  it("evaluateDropReadiness liefert go wenn keine produktive Legacy-Nutzung", () => {
    const defaultsPath = join(root, "src", "lib", "company", "defaults.ts");
    const effPath = join(root, "src", "lib", "company", "effective-context.ts");
    const map = new Map<string, string>();
    if (existsSync(defaultsPath)) map.set(defaultsPath, readFileSync(defaultsPath, "utf8"));
    if (existsSync(effPath)) map.set(effPath, readFileSync(effPath, "utf8"));
    const result = evaluateDropReadiness({
      reviewsOpenCount: 0,
      tenantsWithoutPrimaryCount: 0,
      hasLegacyRuntimeUsage: false,
      hasBootstrapDependencyBlockingDrop: false,
      hasInactivePrimaryConflict: false,
      orphanBankAccountCount: 0,
      fileContentByPath: map.size > 0 ? map : undefined,
    });
    const legacyCheck = result.checks.find((c) => c.id === DROP_READINESS_CHECK_IDS.legacy_runtime_usage);
    expect(legacyCheck?.passed).toBe(true);
  });
});

describe("PLDG-07: Readiness = warning bei offenen Reviews", () => {
  it("evaluateDropReadiness liefert warning wenn reviewsOpenCount > 0", () => {
    const result = evaluateDropReadiness({
      reviewsOpenCount: 3,
      tenantsWithoutPrimaryCount: 0,
      hasLegacyRuntimeUsage: false,
      hasBootstrapDependencyBlockingDrop: false,
      hasInactivePrimaryConflict: false,
      orphanBankAccountCount: 0,
    });
    expect(result.status).toBe("warning");
    expect(result.counts.reviewsOpen).toBe(3);
  });
});

describe("PLDG-07: Readiness = blocked bei Bootstrap-Drop-Abhängigkeit", () => {
  it("evaluateDropReadiness liefert blocked wenn hasBootstrapDependencyBlockingDrop", () => {
    const result = evaluateDropReadiness({
      reviewsOpenCount: 0,
      tenantsWithoutPrimaryCount: 0,
      hasLegacyRuntimeUsage: false,
      hasBootstrapDependencyBlockingDrop: true,
      hasInactivePrimaryConflict: false,
      orphanBankAccountCount: 0,
    });
    expect(result.status).toBe("blocked");
  });
});

describe("PLDG-07: Readiness = go nur bei vollständig sauberem Zustand", () => {
  it("evaluateDropReadiness liefert go wenn alle Checks bestanden", () => {
    const result = evaluateDropReadiness({
      reviewsOpenCount: 0,
      tenantsWithoutPrimaryCount: 0,
      hasLegacyRuntimeUsage: false,
      hasBootstrapDependencyBlockingDrop: false,
      hasInactivePrimaryConflict: false,
      orphanBankAccountCount: 0,
    });
    expect(result.status).toBe("go");
    expect(result.checks.every((c) => c.passed)).toBe(true);
  });
});

describe("PLDG-07: Stabile Check-IDs und deterministische Summary", () => {
  it("Result enthält alle Check-IDs", () => {
    const result = evaluateDropReadiness({
      reviewsOpenCount: 0,
      tenantsWithoutPrimaryCount: 0,
      hasLegacyRuntimeUsage: false,
      hasBootstrapDependencyBlockingDrop: false,
      hasInactivePrimaryConflict: false,
      orphanBankAccountCount: 0,
    });
    const ids = result.checks.map((c) => c.id);
    expect(ids).toContain(DROP_READINESS_CHECK_IDS.reviews_open);
    expect(ids).toContain(DROP_READINESS_CHECK_IDS.legacy_runtime_usage);
    expect(ids).toContain(DROP_READINESS_CHECK_IDS.bootstrap_dependency_open);
    expect(ids).toContain(DROP_READINESS_CHECK_IDS.missing_company_primary);
    expect(ids).toContain(DROP_READINESS_CHECK_IDS.inactive_primary_conflict);
    expect(ids).toContain(DROP_READINESS_CHECK_IDS.orphan_bank_accounts);
  });

  it("Summary enthält Status-Keyword", () => {
    const result = evaluateDropReadiness({
      reviewsOpenCount: 0,
      tenantsWithoutPrimaryCount: 0,
      hasLegacyRuntimeUsage: false,
      hasBootstrapDependencyBlockingDrop: false,
      hasInactivePrimaryConflict: false,
      orphanBankAccountCount: 0,
    });
    expect(["go", "warning", "blocked"]).toContain(result.status);
    expect(result.summary.toLowerCase()).toMatch(/go|warning|blocked/);
  });
});

describe("PLDG-07: Audit-Script erkennt unerlaubte Legacy-Nutzung", () => {
  it("effective-context.ts nutzt nicht tenant_settings.bank_*", () => {
    const path = join(root, "src/lib/company/effective-context.ts");
    const src = existsSync(path) ? readFileSync(path, "utf8") : "";
    expect(src).not.toMatch(/tenant_settings\.(bank_iban|bank_bic|bank_name)/);
  });
});

describe("PLDG-07: Review-Status-Migration Idempotenz", () => {
  it("Migration 20260326120000 nutzt ADD COLUMN IF NOT EXISTS und idempotente CONSTRAINT", () => {
    // Seit dem Schema-Squash liegt die Migration im Archiv (Inhalt steckt in der Baseline).
    const filename = "20260326120000_company_bank_migration_review_lifecycle.sql";
    const migrationPath = [
      join(root, "database", "migrations", filename),
      join(root, "database", "migrations_archive", filename),
    ].find((candidate) => existsSync(candidate));
    expect(migrationPath, filename).toBeDefined();
    const sql = readFileSync(migrationPath as string, "utf8");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS");
    expect(sql).toContain("DROP CONSTRAINT IF EXISTS");
    expect(sql).toContain("accepted_legacy_empty");
    expect(sql).toContain("resolved_migrated");
  });
});
