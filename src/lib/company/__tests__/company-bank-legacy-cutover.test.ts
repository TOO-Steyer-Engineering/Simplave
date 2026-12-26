/**
 * LGR-06: Tests für Legacy Field Removal Cutover.
 * - Profile/Legal Entities nutzen keine Legacy-Bank mehr
 * - Resolver/Defaults nur company_bank_accounts
 */

import { describe, it, expect } from "vitest";

describe("LGR: profile actions no legacy bank", () => {
  it("profile actions does not select bank_* from tenant_settings", async () => {
    const { readFileSync } = await import("node:fs");
    const { join, dirname } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(__dirname, "../../../app/(main)/company/profile/actions.ts"), "utf8");
    const match = src.match(/\.from\s*\(\s*["']tenant_settings["']\s*\)[\s\S]*?\.select\s*\(\s*["']([^"']+)["']\s*\)/);
    expect(match).toBeTruthy();
    expect(match![1]).not.toMatch(/bank_(?:iban|bic|name)/);
  });

  it("profile actions does not use buildProfileDefaultBankSummary", async () => {
    const { readFileSync } = await import("node:fs");
    const { join, dirname } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(__dirname, "../../../app/(main)/company/profile/actions.ts"), "utf8");
    expect(src).not.toContain("buildProfileDefaultBankSummary");
  });
});

describe("LGR: legal entities no legacy bank inputs", () => {
  it("CompanyLegalEntitiesClient has no bank_iban/bank_bic/bank_name input elements", async () => {
    const { readFileSync } = await import("node:fs");
    const { join, dirname } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(
      join(__dirname, "../../../app/(main)/company/legal-entities/CompanyLegalEntitiesClient.tsx"),
      "utf8"
    );
    expect(src).not.toContain('name="bank_iban"');
    expect(src).not.toContain('name="bank_bic"');
    expect(src).not.toContain('name="bank_name"');
  });
});
