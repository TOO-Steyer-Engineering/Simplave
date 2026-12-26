import { describe, expect, it } from "vitest";
import {
  buildFinanceSteeringWatchlistQuerySummaryLines,
  formatFinanceSteeringWatchlistQuerySummaryCompact,
  pickWatchlistQuerySummaryCompactLines,
  renderFinanceSteeringWatchlistQuerySummaryLine,
} from "../finance-steering-watchlist-query-summary";
import { normalizeFinanceSteeringSingleViewQuery } from "../finance-steering-single-view-query";

const t = (key: string, params?: Record<string, string>) =>
  params && Object.keys(params).length ? `${key}|${JSON.stringify(params)}` : key;

const baseQuery = normalizeFinanceSteeringSingleViewQuery({
  dateFrom: "2026-01-01",
  dateTo: "2026-03-31",
  preset: "90d",
  granularity: "month",
  customer: "cust-1",
  status: "overdue",
  primaryMetric: "cash_in",
  secondaryMetric: "open_receivables",
  compareMode: "period_vs_period",
  compareReference: "global",
  displayCurrencyMode: "tenant_default",
});

describe("finance-steering-watchlist-query-summary (A9)", () => {
  it("builds full summary lines for a normalized query", () => {
    const lines = buildFinanceSteeringWatchlistQuerySummaryLines(baseQuery, {
      customerName: "Acme GmbH",
    });
    expect(lines.some((l) => l.i18nKey.endsWith("periodPreset"))).toBe(true);
    expect(lines.some((l) => l.i18nKey.endsWith("customerNamed") && l.params?.name === "Acme GmbH")).toBe(
      true
    );
    expect(lines.some((l) => l.i18nKey.endsWith("status"))).toBe(true);
    expect(lines.some((l) => l.i18nKey.endsWith("compareMode"))).toBe(true);
  });

  it("returns invalid line for null query", () => {
    const lines = buildFinanceSteeringWatchlistQuerySummaryLines(null);
    expect(lines).toHaveLength(1);
    expect(lines[0].i18nKey).toContain("invalidQuery");
  });

  it("renders nested preset and metric keys", () => {
    const line = buildFinanceSteeringWatchlistQuerySummaryLines(baseQuery)[0];
    const rendered = renderFinanceSteeringWatchlistQuerySummaryLine(line, t);
    expect(rendered).toContain("periodPreset");
    expect(rendered).toContain("finance.steeringSingleView.filters.preset90");
  });

  it("formats compact summary with separator", () => {
    const compact = formatFinanceSteeringWatchlistQuerySummaryCompact(
      baseQuery,
      t,
      { customerName: "Acme" }
    );
    expect(compact).toContain("finance.steeringA9.watchlistQuerySummary.compactSeparator");
    expect(compact.length).toBeGreaterThan(10);
  });

  it("pickWatchlistQuerySummaryCompactLines limits output", () => {
    const lines = buildFinanceSteeringWatchlistQuerySummaryLines(baseQuery);
    expect(pickWatchlistQuerySummaryCompactLines(lines, 2)).toHaveLength(2);
  });
});
