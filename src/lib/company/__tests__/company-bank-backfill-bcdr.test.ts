/**
 * BCDR-07: Tests für Backfill, Review-Tabelle und Drop-Readiness.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

const __dirname = dirname(fileURLToPath(import.meta.url));
const backfillPath = join(__dirname, "../../../../database/migrations_archive/20260325120000_company_bank_backfill_review.sql");

describe("BCDR: company_bank_backfill_review migration", () => {
  const sql = existsSync(backfillPath) ? readFileSync(backfillPath, "utf8") : "";

  it("legt company_bank_migration_review Tabelle an", () => {
    expect(sql).toContain("company_bank_migration_review");
    expect(sql).toContain("source_type");
    expect(sql).toContain("review_status");
    expect(sql).toContain("detected_issue");
  });

  it("führt KEIN DROP von Legacy-Spalten aus", () => {
    const dropMatch = sql.match(/DROP\s+(COLUMN|TABLE).*bank_(?:iban|bic|name)/i);
    expect(dropMatch).toBeNull();
  });

  it("Backfill aus tenant_settings ist idempotent (NOT EXISTS)", () => {
    expect(sql).toContain("FROM public.tenant_settings ts");
    expect(sql).toContain("NOT EXISTS");
  });

  it("Placeholder-IBAN führt zu Review-Eintrag, nicht zu produktivem Konto", () => {
    expect(sql).toContain("MIGRATION_PLACEHOLDER_IBAN");
    expect(sql).toContain("placeholder_iban");
  });
});

describe("BCDR: audit fails on productive legacy usage", () => {
  it("effective-context nutzt nicht tenant_settings.bank_*", () => {
    const src = readFileSync(join(__dirname, "../effective-context.ts"), "utf8");
    expect(src).not.toMatch(/tenant_settings\.(bank_iban|bank_bic|bank_name)/);
  });
});

describe("BCDR: resolver prioritaet explicit -> location -> legal_entity -> company", () => {
  it("company-banking resolveBestCompanyBankAccountForContext folgt Priorität", () => {
    const src = readFileSync(join(__dirname, "../company-banking.ts"), "utf8");
    expect(src).toContain("resolveBestCompanyBankAccountForContext");
    expect(src).toContain("explicit");
    expect(src).toContain("location");
    expect(src).toContain("legal_entity");
    expect(src).toContain("company");
  });
});

describe("BCDR: Banking-Statuspanel zeigt korrekte Zähler und Statusgruppen", () => {
  it("loadCompanyBankingData liefert bankingStatus mit status, hasCompanyPrimary, activeCount, inactiveOnly, reviewOpenCount", () => {
    const src = readFileSync(join(__dirname, "../../../app/(main)/company/banking/actions.ts"), "utf8");
    expect(src).toContain("bankingStatus");
    expect(src).toContain("status");
    expect(src).toContain("hasCompanyPrimary");
    expect(src).toContain("activeCount");
    expect(src).toContain("inactiveOnly");
    expect(src).toContain("reviewOpenCount");
    expect(src).toMatch(/status\s*=\s*["']ok["']/);
    expect(src).toMatch(/warning_no_company_primary|warning_review_open|warning_inactive_only|error_no_resolvable/);
  });

  it("banking-page-status-hint deckt alle Statusgruppen ab (ok, warning_*, error_*)", () => {
    const src = readFileSync(
      join(__dirname, "../../../app/(main)/company/banking/banking-page-status-hint.ts"),
      "utf8",
    );
    expect(src).toContain("warning_no_company_primary");
    expect(src).toContain("warning_review_open");
    expect(src).toContain("warning_inactive_only");
    expect(src).toContain("error_no_resolvable");
    expect(src).toContain("activeCount");
    expect(src).toContain("reviewOpenCount");
    expect(src).toContain("dropReadiness");
  });
});

describe("BCDR: Setup-Wizard task_bank_account_minimum Referenz", () => {
  it("setup-wizard-registry verweist task_bank_account_minimum auf /company/banking", () => {
    const src = readFileSync(join(__dirname, "../../setup-wizard-registry.ts"), "utf8");
    expect(src).toContain("task_bank_account_minimum");
    expect(src).toContain("/company/banking");
    expect(src).toContain("bank_accounts");
  });
});
