/**
 * Primär-Demotion: SQL-Filter pro Scope (keine stillen Cross-Scope-Updates).
 * Statische Absicherung der Server-Action-Implementierung.
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

const __dirname = dirname(fileURLToPath(import.meta.url));
const bankingActionsPath = join(__dirname, "../../../app/(main)/company/banking/actions.ts");

describe("saveCompanyBankAccount / setPrimaryForScope demotion filters", () => {
  const src = readFileSync(bankingActionsPath, "utf8");

  it("demoteCompanyPrimaries: nur company-weit (legal_entity und location null)", () => {
    expect(src).toContain("async function demoteCompanyPrimaries");
    const start = src.indexOf("async function demoteCompanyPrimaries");
    const slice = src.slice(start, start + 550);
    expect(slice).toMatch(/is\("legal_entity_id", null\)/);
    expect(slice).toMatch(/is\("location_id", null\)/);
  });

  it("demoteLegalEntityPrimaries: nur gleiche legal_entity_id und location null", () => {
    expect(src).toContain("async function demoteLegalEntityPrimaries");
    const start = src.indexOf("async function demoteLegalEntityPrimaries");
    const slice = src.slice(start, start + 550);
    expect(slice).toMatch(/\.eq\("legal_entity_id", legalEntityId\)/);
    expect(slice).toMatch(/is\("location_id", null\)/);
  });

  it("demoteLocationPrimaries: nur gleiche location_id", () => {
    expect(src).toContain("async function demoteLocationPrimaries");
    const start = src.indexOf("async function demoteLocationPrimaries");
    const slice = src.slice(start, start + 400);
    expect(slice).toMatch(/\.eq\("location_id", locationId\)/);
  });
});
