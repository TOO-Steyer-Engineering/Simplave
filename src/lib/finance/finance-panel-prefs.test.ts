import { describe, expect, it } from "vitest";
import {
  FINANCE_PANEL_IDS,
  getFinancePanelOpen,
  parseFinancePanelPrefs,
  setFinancePanelOpen,
} from "./finance-panel-prefs";

describe("finance-panel-prefs", () => {
  it("parseFinancePanelPrefs returns empty envelope for invalid input", () => {
    expect(parseFinancePanelPrefs(null)).toEqual({ v: 1, panels: {} });
    expect(parseFinancePanelPrefs({ v: 2 })).toEqual({ v: 1, panels: {} });
  });

  it("parseFinancePanelPrefs keeps known panel ids with boolean open", () => {
    const raw = {
      v: 1,
      panels: {
        [FINANCE_PANEL_IDS.overviewProactive]: { open: false },
        [FINANCE_PANEL_IDS.overviewAttention]: { open: true },
        unknown_panel: { open: true },
      },
    };
    expect(parseFinancePanelPrefs(raw)).toEqual({
      v: 1,
      panels: {
        [FINANCE_PANEL_IDS.overviewProactive]: { open: false },
        [FINANCE_PANEL_IDS.overviewAttention]: { open: true },
      },
    });
  });

  it("setFinancePanelOpen merges without dropping other panels", () => {
    const base = parseFinancePanelPrefs({
      v: 1,
      panels: { [FINANCE_PANEL_IDS.steeringProactive]: { open: true } },
    });
    const next = setFinancePanelOpen(base, FINANCE_PANEL_IDS.steeringAttention, false);
    expect(getFinancePanelOpen(next, FINANCE_PANEL_IDS.steeringProactive)).toBe(true);
    expect(getFinancePanelOpen(next, FINANCE_PANEL_IDS.steeringAttention)).toBe(false);
  });
});
