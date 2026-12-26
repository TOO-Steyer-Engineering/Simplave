import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATION = path.join(
  process.cwd(),
  "database/migrations/20260906120000_e_invoice_eu_notices_and_en16931_fields.sql",
);

describe("e-invoice EN16931 schema migration", () => {
  it("adds buyer_reference, unit_code, tax_category_code and artifact columns", () => {
    const sql = readFileSync(MIGRATION, "utf8");
    expect(sql).toContain("ALTER TABLE public.finance_invoices");
    expect(sql).toContain("buyer_reference");
    expect(sql).toContain("e_invoice_storage_path");
    expect(sql).toContain("e_invoice_format");
    expect(sql).toContain("ALTER TABLE public.finance_invoice_items");
    expect(sql).toContain("unit_code");
    expect(sql).toContain("tax_category_code");
    expect(sql).toContain("ALTER TABLE public.finance_customers");
    expect(sql).toContain("electronic_address");
    expect(sql).toContain("DEFAULT 'C62'");
  });
});
