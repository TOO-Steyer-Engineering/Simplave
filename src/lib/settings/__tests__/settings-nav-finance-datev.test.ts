import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import {
  SETTINGS_NAV_FINANCE_DATEV_ORDER,
  settingsFinanceDatevNavLabelKey,
} from "@/lib/settings/settings-nav";

describe("SETTINGS_NAV_FINANCE_DATEV_ORDER", () => {
  it("places DATEV FiBu, party fields and mail texts under Finance settings", () => {
    expect(Routes.settings.modules.finance.datev).toBe("/settings/modules/finance/datev");
    expect(Routes.settings.modules.finance.partyFields).toBe(
      "/settings/modules/finance/party-fields",
    );
    expect([...SETTINGS_NAV_FINANCE_DATEV_ORDER]).toEqual([
      Routes.settings.modules.finance.datev,
      Routes.settings.modules.finance.partyFields,
      Routes.settings.modules.finance.mailTexts,
      Routes.settings.modules.finance.documentTexts,
    ]);
    expect(settingsFinanceDatevNavLabelKey(Routes.settings.modules.finance.datev)).toBe(
      "settings.finance.datev.nav",
    );
    expect(settingsFinanceDatevNavLabelKey(Routes.settings.modules.finance.partyFields)).toBe(
      "nav.financePartyFields",
    );
  });
});
