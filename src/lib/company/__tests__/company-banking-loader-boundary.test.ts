/**
 * /company/banking Loader: nur Company-Kontext, keine Fremd-Domänen-Bankdaten.
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

const __dirname = dirname(fileURLToPath(import.meta.url));
const bankingActionsPath = join(__dirname, "../../../app/(main)/company/banking/actions.ts");

describe("loadCompanyBankingData boundary (static)", () => {
  const src = readFileSync(bankingActionsPath, "utf8");

  it("lädt company_bank_accounts und Stammdaten-Hilfstabellen, keine Customer/Vendor/Employee-Banktabellen", () => {
    expect(src).toContain("company_bank_accounts");
    expect(src).toContain("listCompanyBankAccountsForTenant");
    expect(src).toContain('from("hr_core_legal_entities")');
    expect(src).toContain('from("locations")');
    expect(src).not.toMatch(/finance_customers/);
    expect(src).not.toMatch(/finance_vendors/);
    expect(src).not.toMatch(/employees\b/);
    expect(src).not.toMatch(/hr_core_employees/);
    expect(src).not.toMatch(/payroll/);
  });
});
