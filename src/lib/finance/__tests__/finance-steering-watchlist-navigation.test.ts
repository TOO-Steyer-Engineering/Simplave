import { describe, expect, it } from "vitest";
import {
  appendFinanceSteeringA9WatchlistHint,
  buildFinanceSteeringWatchlistHref,
  readFinanceSteeringA9WatchlistId,
  FINANCE_STEERING_A9_WL_PARAM,
} from "../finance-steering-watchlist-navigation";
import { normalizeFinanceSteeringSingleViewQuery } from "../finance-steering-single-view-query";

describe("finance-steering-watchlist-navigation (A9)", () => {
  const query = normalizeFinanceSteeringSingleViewQuery({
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

  it("buildFinanceSteeringWatchlistHref includes a9_wl param", () => {
    const href = buildFinanceSteeringWatchlistHref(query, "11111111-1111-4111-8111-111111111111");
    expect(href).toContain(`${FINANCE_STEERING_A9_WL_PARAM}=11111111-1111-4111-8111-111111111111`);
    expect(href).toContain("from=2026-01-01");
  });

  it("readFinanceSteeringA9WatchlistId reads param", () => {
    expect(
      readFinanceSteeringA9WatchlistId({
        a9_wl: "22222222-2222-4222-8222-222222222222",
      })
    ).toBe("22222222-2222-4222-8222-222222222222");
  });

  it("appendFinanceSteeringA9WatchlistHint sets param when id present", () => {
    const p = new URLSearchParams("from=2026-01-01");
    appendFinanceSteeringA9WatchlistHint(p, "33333333-3333-4333-8333-333333333333");
    expect(p.get(FINANCE_STEERING_A9_WL_PARAM)).toBe("33333333-3333-4333-8333-333333333333");
  });

  it("appendFinanceSteeringA9WatchlistHint no-ops for empty id", () => {
    const p = new URLSearchParams("from=2026-01-01");
    appendFinanceSteeringA9WatchlistHint(p, "  ");
    expect(p.has(FINANCE_STEERING_A9_WL_PARAM)).toBe(false);
  });
});
