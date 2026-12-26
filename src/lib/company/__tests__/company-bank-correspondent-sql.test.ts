import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260909160000_company_bank_account_correspondents.sql"),
  "utf8",
);

describe("company_bank_account_correspondents migration", () => {
  it("legt Kindtabelle mit Unique pro Währung und Cascade an", () => {
    expect(sql).toContain("CREATE TABLE IF NOT EXISTS public.company_bank_account_correspondents");
    expect(sql).toContain("REFERENCES public.company_bank_accounts(id) ON DELETE CASCADE");
    expect(sql).toContain("UNIQUE (bank_account_id, currency_code)");
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).not.toContain("normalizeAndValidateIban");
  });
});
