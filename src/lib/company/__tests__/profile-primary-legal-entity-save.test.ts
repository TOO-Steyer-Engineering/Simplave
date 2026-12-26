import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const __dirname = dirname(fileURLToPath(import.meta.url));

describe("saveCompanyProfile identity write-through (static)", () => {
  const src = readFileSync(join(__dirname, "../../../app/(main)/company/profile/actions.ts"), "utf8");

  it("writes name, legal form, and HQ address onto the primary legal entity", () => {
    expect(src).toContain("buildPrimaryLegalEntityPersistRow");
    expect(src).toContain("resolveLegalFormFields");
    expect(src).toContain("legal_entity_name");
    expect(src).toContain("persistRow");
    expect(src).not.toMatch(/country_code:\s*companyProfile\.default_language/);
  });
});
