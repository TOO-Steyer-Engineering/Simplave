import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(process.cwd(), "src/app/(main)/company/banking/CompanyBankingClient.tsx"), "utf8");

describe("Bank-Dialog Korrespondenz", () => {
  it("hat Abschnitt und speichert correspondents", () => {
    expect(src).toContain("company.banking.correspondent.section");
    expect(src).toContain("company.banking.correspondent.linked");
    expect(src).toContain("correspondents:");
    expect(src).toContain("account_number");
    expect(src).toContain("adjustHistoricalReferences");
  });
});
