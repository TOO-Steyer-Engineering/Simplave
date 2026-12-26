import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  evaluateFinanceSteeringAlertsForOverview,
  evaluateFinanceSteeringAlertsForSnapshot,
  FINANCE_STEERING_ALERT_RULE_IDS,
  type FinanceSteeringOverviewAlertInput,
} from "../finance-steering-alert-rules";
import type { FinanceSteeringSingleViewSnapshot } from "../finance-steering-single-view-snapshot";

const overviewBase: FinanceSteeringOverviewAlertInput = {
  openItemsAgg: {
    openCount: 0,
    overdueCount: 0,
    sumOpenCents: 0,
    sumOverdueCents: 0,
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
  steeringHandoffHref: "/finance/steering",
  openItemsOverdueHref: "/finance/open-items?overdue=1",
  dunningWorklistHref: "/finance/open-items?dunning=1",
};

describe("finance-steering-alert-rules contract (A9b)", () => {
  it("exports only a9_-prefixed stable rule ids", () => {
    for (const v of Object.values(FINANCE_STEERING_ALERT_RULE_IDS)) {
      expect(v).toMatch(/^a9_/);
    }
  });

  it("overview signals use finance.steeringA9.signal title/body keys and steeringA9.trust trust lines", () => {
    const scenarios: Array<{ name: string; input: FinanceSteeringOverviewAlertInput }> = [
      {
        name: "overdue",
        input: {
          ...overviewBase,
          openItemsAgg: { ...overviewBase.openItemsAgg, overdueCount: 1 },
        },
      },
      {
        name: "open_receivables_mixed",
        input: {
          ...overviewBase,
          openItemsAgg: { ...overviewBase.openItemsAgg, valuationMode: "mixed_without_total" },
        },
      },
      {
        name: "cash_in_mixed",
        input: {
          ...overviewBase,
          cashInWindow: { ...overviewBase.cashInWindow, valuationMode: "mixed_without_total" },
        },
      },
      {
        name: "dunning",
        input: {
          ...overviewBase,
          dunningEligible: { ...overviewBase.dunningEligible, eligibleCount: 1 },
        },
      },
      {
        name: "outflow_gt_cash",
        input: {
          ...overviewBase,
          cashInWindow: {
            valuationMode: "per_currency_split",
            unifiedTotalMinor: 100,
            unifiedTotalCurrencyCode: "EUR",
            byCurrency: [],
            paymentCount: 1,
          },
          executedOutflowSumMinor: 200,
          executedOutflowCurrencyCode: "EUR",
          executedOutflowRowCount: 1,
        },
      },
    ];

    for (const { name, input } of scenarios) {
      const signals = evaluateFinanceSteeringAlertsForOverview(input);
      expect(signals.length, name).toBeGreaterThan(0);
      for (const s of signals) {
        expect(s.titleKey, name).toMatch(/^finance\.steeringA9\.signal\.[^.]+\.title$/);
        expect(s.bodyKey, name).toMatch(/^finance\.steeringA9\.signal\.[^.]+\.body(One)?$/);
        for (const tk of s.trustLineKeys) {
          expect(tk, name).toMatch(/^finance\.steeringA9\.trust\./);
        }
      }
    }
  });

  it("does not emit outflow vs cash-in when unified cash-in and outflow currencies differ (no silent cross-currency)", () => {
    const signals = evaluateFinanceSteeringAlertsForOverview({
      ...overviewBase,
      cashInWindow: {
        valuationMode: "per_currency_split",
        unifiedTotalMinor: 100,
        unifiedTotalCurrencyCode: "EUR",
        byCurrency: [],
        paymentCount: 1,
      },
      executedOutflowSumMinor: 500,
      executedOutflowCurrencyCode: "USD",
      executedOutflowRowCount: 1,
    });
    expect(
      signals.some((s) => s.ruleId === FINANCE_STEERING_ALERT_RULE_IDS.OUTFLOW_EXCEEDS_CASH_IN_WINDOW)
    ).toBe(false);
  });

  it("snapshot signals use steeringA9 signal title/body keys and include at least one steeringA9 trust line", () => {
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
        displayCurrencyMode: "document",
      },
      displayCurrencyCode: "EUR",
      currencyNoticeState: [{ kind: "tenant_display", currencyCode: "EUR" }],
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
    expect(signals.length).toBeGreaterThan(0);
    for (const s of signals) {
      expect(s.titleKey).toMatch(/^finance\.steeringA9\.signal\.[^.]+\.title$/);
      expect(s.bodyKey).toMatch(/^finance\.steeringA9\.signal\.[^.]+\.body(One)?$/);
      expect(s.trustLineKeys.some((tk) => tk.startsWith("finance.steeringA9.trust."))).toBe(true);
    }
  });

  it("alert rules module does not introduce getTenantCurrencyCode (regional contract)", () => {
    const dir = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(dir, "../finance-steering-alert-rules.ts"), "utf8");
    expect(src.includes("getTenantCurrencyCode")).toBe(false);
  });
});
