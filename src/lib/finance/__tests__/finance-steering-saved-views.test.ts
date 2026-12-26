import { describe, expect, it } from "vitest";
import {
  financeSteeringSavedViewEnvelopeFromQuery,
  financeSteeringSingleViewQuerySignature,
  parseFinanceSteeringSavedViewPayload,
} from "../finance-steering-saved-views";
import { normalizeFinanceSteeringSingleViewQuery } from "../finance-steering-single-view-query";

describe("finance-steering-saved-views", () => {
  it("roundtrips envelope parse after normalize", () => {
    const q = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      preset: "custom",
      granularity: "week",
      customer: "aaaaaaaa-bbbb-4ccc-a456-eeeeeeeeeeee",
      status: "overdue",
      primaryMetric: "cash_out_executed",
      secondaryMetric: "none",
      compareMode: "period_vs_period",
      compareReference: "project",
      displayCurrencyMode: "document",
    });
    const env = financeSteeringSavedViewEnvelopeFromQuery(q);
    const again = parseFinanceSteeringSavedViewPayload(env);
    expect(again).not.toBeNull();
    expect(financeSteeringSingleViewQuerySignature(again!)).toBe(
      financeSteeringSingleViewQuerySignature(q)
    );
  });

  it("rejects wrong schema version", () => {
    expect(parseFinanceSteeringSavedViewPayload({ v: 2, query: {} })).toBeNull();
  });

  it("rejects invalid dates", () => {
    expect(
      parseFinanceSteeringSavedViewPayload({
        v: 1,
        query: { dateFrom: "nope", dateTo: "2026-01-31" },
      })
    ).toBeNull();
  });
});
