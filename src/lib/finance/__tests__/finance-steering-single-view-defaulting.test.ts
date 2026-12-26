import { describe, expect, it } from "vitest";
import {
  buildOrgRecommendedRedirectSearchParams,
  buildSteeringSingleViewHandoffHref,
  FINANCE_STEERING_A7_ENTRY,
  FINANCE_STEERING_A7_ENTRY_PARAM,
  financeSteeringQueryToSingleViewQuery,
  hasExplicitSteeringSearchParams,
  pickApplicableRecommendedOrgQuery,
  readFinanceSteeringA7EntrySignal,
} from "../finance-steering-single-view-defaulting";
import type { FinanceSteeringQuery } from "../finance-steering";
import { normalizeFinanceSteeringSingleViewQuery } from "../finance-steering-single-view-query";

const validEnvelope = (q: ReturnType<typeof normalizeFinanceSteeringSingleViewQuery>) => ({
  v: 1 as const,
  query: q,
});

describe("finance-steering-single-view-defaulting (A7)", () => {
  it("hasExplicitSteeringSearchParams is false for empty canonical keys and a7_entry alone", () => {
    expect(hasExplicitSteeringSearchParams({})).toBe(false);
    expect(hasExplicitSteeringSearchParams({ [FINANCE_STEERING_A7_ENTRY_PARAM]: "x" })).toBe(false);
  });

  it("hasExplicitSteeringSearchParams is true when any canonical key is set", () => {
    expect(hasExplicitSteeringSearchParams({ from: "2026-01-01" })).toBe(true);
    expect(hasExplicitSteeringSearchParams({ preset: "30d" })).toBe(true);
  });

  it("readFinanceSteeringA7EntrySignal trims string or first array element", () => {
    expect(readFinanceSteeringA7EntrySignal({})).toBe("");
    expect(
      readFinanceSteeringA7EntrySignal({
        [FINANCE_STEERING_A7_ENTRY_PARAM]: "  dashboard_context  ",
      })
    ).toBe("dashboard_context");
    expect(
      readFinanceSteeringA7EntrySignal({ [FINANCE_STEERING_A7_ENTRY_PARAM]: ["org_recommended", "x"] })
    ).toBe("org_recommended");
  });

  it("financeSteeringQueryToSingleViewQuery maps window, grain, customer, status and forces cash-in / no compare", () => {
    const steering: FinanceSteeringQuery = {
      from: "2026-02-01",
      to: "2026-02-28",
      granularity: "week",
      customerId: "aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee",
      receivablesStatus: "overdue",
      paymentStatus: "succeeded",
    };
    const sv = financeSteeringQueryToSingleViewQuery(steering);
    expect(sv.dateFrom).toBe("2026-02-01");
    expect(sv.dateTo).toBe("2026-02-28");
    expect(sv.granularity).toBe("week");
    expect(sv.customer).toBe("aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee");
    expect(sv.status).toBe("overdue");
    expect(sv.primaryMetric).toBe("cash_in");
    expect(sv.secondaryMetric).toBe("none");
    expect(sv.compareMode).toBe("none");
  });

  it("buildSteeringSingleViewHandoffHref appends serialized query and a7_entry", () => {
    const steering: FinanceSteeringQuery = {
      from: "2026-01-01",
      to: "2026-01-31",
      granularity: "month",
      paymentStatus: "succeeded",
    };
    const href = buildSteeringSingleViewHandoffHref("/dashboard/finance/steering", steering, FINANCE_STEERING_A7_ENTRY.DASHBOARD_CONTEXT);
    expect(href.startsWith("/dashboard/finance/steering?")).toBe(true);
    const u = new URLSearchParams(href.split("?")[1] ?? "");
    expect(u.get(FINANCE_STEERING_A7_ENTRY_PARAM)).toBe(FINANCE_STEERING_A7_ENTRY.DASHBOARD_CONTEXT);
    expect(u.get("from")).toBe("2026-01-01");
    expect(u.get("to")).toBe("2026-01-31");
    // Default primary (cash_in) is omitted from serialized URL by contract.
    expect(u.get("primary_metric")).toBeNull();
  });

  it("pickApplicableRecommendedOrgQuery returns first valid recommended non-archived row", () => {
    const good = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      preset: "custom",
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const rows = [
      { query_payload: validEnvelope(good), is_archived: false, is_recommended: false },
      { query_payload: { v: 1, query: { bogus: true } }, is_archived: false, is_recommended: true },
      { query_payload: validEnvelope(good), is_archived: true, is_recommended: true },
      { query_payload: validEnvelope(good), is_archived: false, is_recommended: true },
    ];
    const picked = pickApplicableRecommendedOrgQuery(rows);
    expect(picked).not.toBeNull();
    expect(picked!.dateFrom).toBe(good.dateFrom);
  });

  it("pickApplicableRecommendedOrgQuery prefers newer usage_last_applied_at when multiple recommended are valid", () => {
    const qEarly = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-01-01",
      dateTo: "2026-01-31",
      preset: "custom",
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const qLate = normalizeFinanceSteeringSingleViewQuery({
      ...qEarly,
      dateFrom: "2026-06-01",
      dateTo: "2026-06-30",
    });
    const rows = [
      {
        query_payload: validEnvelope(qLate),
        is_archived: false,
        is_recommended: true,
        usage_apply_count: 99,
        usage_last_applied_at: "2026-01-01T00:00:00.000Z",
      },
      {
        query_payload: validEnvelope(qEarly),
        is_archived: false,
        is_recommended: true,
        usage_apply_count: 1,
        usage_last_applied_at: "2026-04-01T00:00:00.000Z",
      },
    ];
    const picked = pickApplicableRecommendedOrgQuery(rows);
    expect(picked).not.toBeNull();
    expect(picked!.dateFrom).toBe(qEarly.dateFrom);
  });

  it("buildOrgRecommendedRedirectSearchParams sets a7_entry=org_recommended", () => {
    const q = normalizeFinanceSteeringSingleViewQuery({
      dateFrom: "2026-03-01",
      dateTo: "2026-03-31",
      preset: "custom",
      granularity: "month",
      primaryMetric: "cash_in",
      secondaryMetric: "none",
      compareMode: "none",
      compareReference: "global",
      displayCurrencyMode: "tenant_default",
    });
    const p = buildOrgRecommendedRedirectSearchParams(q);
    expect(p.get(FINANCE_STEERING_A7_ENTRY_PARAM)).toBe(FINANCE_STEERING_A7_ENTRY.ORG_RECOMMENDED);
    expect(p.get("from")).toBe("2026-03-01");
  });
});
