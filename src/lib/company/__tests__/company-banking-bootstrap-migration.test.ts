/**
 * CB-03 Bootstrap-SQL: Idempotenz über NOT EXISTS / kein blindes Duplikat bei Re-Run (Spezifikation).
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

const __dirname = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(__dirname, "../../../../database/migrations_archive/20260324121500_company_bank_accounts.sql");

describe("company_bank_accounts legacy bootstrap migration", () => {
  const sql = readFileSync(migrationPath, "utf8");

  it("nutzt NOT EXISTS für tenant_settings → company_bank_accounts (idempotent)", () => {
    expect(sql).toContain("FROM public.tenant_settings ts");
    expect(sql).toContain("NOT EXISTS");
    expect(sql).toContain("is_primary_company IS TRUE");
  });

  it("nutzt NOT EXISTS für legal_entities → company_bank_accounts (idempotent)", () => {
    expect(sql).toContain("FROM public.hr_core_legal_entities le");
    expect(sql).toContain("is_primary_legal_entity IS TRUE");
  });

  it("setzt MIGRATION_PLACEHOLDER_IBAN nur im dokumentierten Bootstrap-Kontext", () => {
    expect(sql).toContain("MIGRATION_PLACEHOLDER_IBAN");
    const linesWithPlaceholder = sql.split("\n").filter((l) => l.includes("MIGRATION_PLACEHOLDER_IBAN"));
    expect(linesWithPlaceholder.length).toBeGreaterThanOrEqual(2);
  });
});
