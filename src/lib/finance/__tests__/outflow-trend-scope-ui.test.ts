import { describe, expect, it } from "vitest";
import { OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS } from "@/lib/finance/finance-outflow-time-series-foundation";
import { trendOutflowScopeGapFoundationDetailI18nKey } from "@/lib/finance/outflow-trend-scope-ui";

describe("trendOutflowScopeGapFoundationDetailI18nKey", () => {
  it("maps the non-run payments scope reason to the FTOG1 i18n key", () => {
    expect(
      trendOutflowScopeGapFoundationDetailI18nKey(
        OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS
      )
    ).toBe("finance.trendComparison.outflowSeries.scopeGapFoundation");
  });
});
