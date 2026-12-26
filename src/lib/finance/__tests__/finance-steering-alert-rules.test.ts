import { describe, expect, it } from "vitest";
import {
  evaluateFinanceSteeringAlertsForOverview,
  evaluateFinanceSteeringAlertsForSnapshot,
  FINANCE_STEERING_ALERT_RULE_IDS,
  sortFinanceSteeringProactiveSignals,
} from "../finance-steering-alert-rules";
import type { FinanceSteeringSingleViewSnapshot } from "../finance-steering-single-view-snapshot";

describe("finance-steering-alert-rules (A9)", () => {
  it("sortFinanceSteeringProactiveSignals orders critical before info", () => {
    const sorted = sortFinanceSteeringProactiveSignals([
      {
        ruleId: "z",
        severity: "info",
        titleKey: "t",
        bodyKey: "b",
        trustLineKeys: [],
      },
      {
        ruleId: "a",
        severity: "critical",
        titleKey: "t",
        bodyKey: "b",
        trustLineKeys: [],
      },
    ]);
    expect(sorted[0].severity).toBe("critical");
  });

  it("evaluateFinanceSteeringAlertsForOverview uses distinct action hrefs for overdue vs dunning", () => {
    const signals = evaluateFinanceSteeringAlertsForOverview({
      openItemsAgg: {
        openCount: 5,
        overdueCount: 2,
        sumOpenCents: 100,
        sumOverdueCents: 50,
        byCurrency: [],
        valuationMode: "per_currency_split",
      },
      cashInWindow: {
        valuationMode: "per_currency_split",
        unifiedTotalMinor: null,
        unifiedTotalCurrencyCode: null,
        byCurrency: [],
        paymentCount: 0,
      },
      dunningEligible: {
        eligibleCount: 3,
        valuationMode: "per_currency_split",
        unifiedSumMinor: null,
        unifiedCurrencyCode: null,
        byCurrency: [],
      },
      executedOutflowSumMinor: 0,
      executedOutflowCurrencyCode: "EUR",
      executedOutflowRowCount: 0,
      steeringHandoffHref: "/dashboard/finance/steering",
      openItemsOverdueHref: "/dashboard/finance/open-items?overdue=1",
      dunningWorklistHref: "/dashboard/finance/finance-core-dunning",
    });
    const overdue = signals.find((s) => s.ruleId === FINANCE_STEERING_ALERT_RULE_IDS.OVERDUE_OPEN_ITEMS);
    const dunning = signals.find((s) => s.ruleId === FINANCE_STEERING_ALERT_RULE_IDS.DUNNING_QUEUE);
    expect(overdue?.actionHref).toBe("/dashboard/finance/open-items?overdue=1");
    expect(dunning?.actionHref).toBe("/dashboard/finance/finance-core-dunning");
    expect(overdue?.actionHref).not.toBe(dunning?.actionHref);
  });

  it("evaluateFinanceSteeringAlertsForOverview emits overdue when overdueCount > 0", () => {
    const signals = evaluateFinanceSteeringAlertsForOverview({
      openItemsAgg: {
        openCount: 3,
        overdueCount: 2,
        sumOpenCents: 100,
        sumOverdueCents: 50,
        byCurrency: [],
        valuationMode: "per_currency_split",
      },
      cashInWindow: {
        valuationMode: "per_currency_split",
        unifiedTotalMinor: null,
        unifiedTotalCurrencyCode: null,
        byCurrency: [],
        paymentCount: 0,
      },
      dunningEligible: {
        eligibleCount: 0,
        valuationMode: "per_currency_split",
        unifiedSumMinor: null,
        unifiedCurrencyCode: null,
        byCurrency: [],
      },
      executedOutflowSumMinor: 0,
      executedOutflowCurrencyCode: "EUR",
      executedOutflowRowCount: 0,
      steeringHandoffHref: "/dashboard/finance/steering",
      openItemsOverdueHref: "/dashboard/finance/open-items?overdue=1",
      dunningWorklistHref: "/dashboard/finance/open-items?dunning=1",
    });
    expect(signals.some((s) => s.ruleId === FINANCE_STEERING_ALERT_RULE_IDS.OVERDUE_OPEN_ITEMS)).toBe(true);
  });

  it("evaluateFinanceSteeringAlertsForSnapshot reads comparison_blocked from currency notices", () => {
    const snapshot = {
      effectiveFilters: {
        dateFrom: "2026-01-01",
        dateTo: "2026-01-31",
        preset: "custom",
        granularity: "month",
        primaryMetric: "cash_in",
        secondaryMetric: "none",
        compareMode: "none",
        compareReference: "global",
        displayCurrencyMode: "tenant_default",
      },
      displayCurrencyCode: "EUR",
      currencyNoticeState: [
        { kind: "tenant_display", currencyCode: "EUR" },
        {
          kind: "comparison_blocked",
          messageKey: "finance.steeringSingleView.compare.blocked.invalidDateRange",
        },
      ],
      kpiCards: [],
      primaryTrend: {
        kind: "cash_in",
        buckets: [],
        granularity: "month",
        trendDisplayCurrencyCode: "EUR",
        cashInWindow: {
          valuationMode: "per_currency_split",
          unifiedTotalMinor: null,
          unifiedTotalCurrencyCode: null,
          byCurrency: [],
          paymentCount: 0,
        },
        sourceHintId: "finance_payments_paid_at",
      },
      trendComparison: { mode: "none" },
      moduleSnapshots: [],
      sourceHints: [],
      cashInWindowAggregate: {
        valuationMode: "per_currency_split",
        unifiedTotalMinor: null,
        unifiedTotalCurrencyCode: null,
        byCurrency: [],
        paymentCount: 0,
      },
    } as unknown as FinanceSteeringSingleViewSnapshot;

    const signals = evaluateFinanceSteeringAlertsForSnapshot(snapshot);
    expect(signals.some((s) => s.ruleId.startsWith(FINANCE_STEERING_ALERT_RULE_IDS.COMPARISON_BLOCKED))).toBe(
      true
    );
  });
});
