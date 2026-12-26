/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";

describe("party-fields settings", () => {
  it("registers route and page without finance_plus gate for party fields", () => {
    expect(Routes.settings.modules.finance.partyFields).toBe(
      "/settings/modules/finance/party-fields",
    );
    const page = readFileSync(
      new URL("../page.tsx", import.meta.url),
      "utf8",
    );
    expect(page).not.toContain("requireAddonAccess");
    expect(page).not.toContain("hasFinancePlus");
    expect(page).toContain("PartyFieldsSettingsClient");
  });

  it("actions allow vendors module without finance_plus import", () => {
    const actions = readFileSync(new URL("../actions.ts", import.meta.url), "utf8");
    expect(actions).toContain('"vendors"');
    expect(actions).not.toContain("requireAddonAccess");
  });
});
