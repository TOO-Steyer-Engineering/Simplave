/**
 * A9 — Proactive steering: documented, testable alert rules on canonical steering sources only.
 * No silent FX, no reinterpretation of blocked comparisons or mixed-currency states.
 */

import { Routes } from "@/lib/routes";
import type { PaymentInflowWindowAggregate } from "./finance-currency-aggregation";
import type { FinanceSteeringSingleViewSnapshot } from "./finance-steering-single-view-snapshot";
import { serializeFinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";
import type { DunningEligibleSummary, OpenItemsAggregates } from "./open-items-service";

/** Stable ids for tests, docs, and governance. */
export const FINANCE_STEERING_ALERT_RULE_IDS = {
  OVERDUE_OPEN_ITEMS: "a9_overdue_open_items",
  OPEN_RECEIVABLES_MIXED_OVERVIEW: "a9_open_receivables_mixed_overview",
  CASH_IN_MIXED_OVERVIEW: "a9_cash_in_mixed_overview",
  DUNNING_QUEUE: "a9_dunning_eligible_queue",
  OUTFLOW_EXCEEDS_CASH_IN_WINDOW: "a9_outflow_exceeds_cash_in_window_unified",
  COMPARISON_BLOCKED: "a9_comparison_blocked_steering",
  CURRENCY_MIXED_CASH_IN_STEERING: "a9_currency_mixed_cash_in_steering",
  CURRENCY_MIXED_OPEN_REC_STEERING: "a9_currency_mixed_open_rec_steering",
  DOCUMENT_DISPLAY_MODE_STEERING: "a9_document_display_mode_steering",
  FORECAST_RISK_STEERING: "a9_project_forecast_risk_steering",
  OUTFLOW_SERIES_LIMITATION_STEERING: "a9_outflow_series_currency_steering",
} as const;

export type FinanceSteeringAlertSeverity = "info" | "attention" | "critical";

export type FinanceSteeringProactiveSignal = {
  readonly ruleId: string;
  readonly severity: FinanceSteeringAlertSeverity;
  readonly titleKey: string;
  readonly bodyKey: string;
  readonly bodyParams?: Record<string, string>;
  readonly trustLineKeys: readonly string[];
  readonly actionHref?: string;
  readonly actionLabelKey?: string;
};

export type FinanceSteeringOverviewAlertInput = {
  openItemsAgg: OpenItemsAggregates;
  cashInWindow: PaymentInflowWindowAggregate;
  dunningEligible: DunningEligibleSummary;
  executedOutflowSumMinor: number;
  executedOutflowCurrencyCode: string;
  executedOutflowRowCount: number;
  steeringHandoffHref: string;
  openItemsOverdueHref: string;
  dunningWorklistHref: string;
};

function bodyKeyForCount(count: number, oneKey: string, manyKey: string): string {
  return count === 1 ? oneKey : manyKey;
}

function steeringHrefFromSnapshot(snapshot: FinanceSteeringSingleViewSnapshot): string {
  const p = serializeFinanceSteeringSingleViewQuery(snapshot.effectiveFilters);
  return `${Routes.finance.steering}?${p.toString()}`;
}

function openItemsHrefFromSnapshot(snapshot: FinanceSteeringSingleViewSnapshot): string {
  const q = snapshot.effectiveFilters;
  const p = new URLSearchParams();
  if (q.customer) p.set("customer", q.customer);
  if (q.status) p.set("status", q.status);
  const s = p.toString();
  return s ? `${Routes.finance.openItems}?${s}` : Routes.finance.openItems;
}

function openItemsOverdueHrefFromSnapshot(snapshot: FinanceSteeringSingleViewSnapshot): string {
  const q = snapshot.effectiveFilters;
  const p = new URLSearchParams();
  p.set("overdue", "1");
  if (q.customer) p.set("customer", q.customer);
  return `${Routes.finance.openItems}?${p.toString()}`;
}

const K = {
  overdueTitle: "finance.steeringA9.signal.overdue.title",
  overdueBody: "finance.steeringA9.signal.overdue.body",
  overdueBodyOne: "finance.steeringA9.signal.overdue.bodyOne",
  openMixedTitle: "finance.steeringA9.signal.openReceivablesMixed.title",
  openMixedBody: "finance.steeringA9.signal.openReceivablesMixed.body",
  cashMixedTitle: "finance.steeringA9.signal.cashInMixed.title",
  cashMixedBody: "finance.steeringA9.signal.cashInMixed.body",
  dunningTitle: "finance.steeringA9.signal.dunning.title",
  dunningBody: "finance.steeringA9.signal.dunning.body",
  dunningBodyOne: "finance.steeringA9.signal.dunning.bodyOne",
  outflowGtCashTitle: "finance.steeringA9.signal.outflowExceedsCashIn.title",
  outflowGtCashBody: "finance.steeringA9.signal.outflowExceedsCashIn.body",
  blockedTitle: "finance.steeringA9.signal.comparisonBlocked.title",
  blockedBody: "finance.steeringA9.signal.comparisonBlocked.body",
  docModeTitle: "finance.steeringA9.signal.documentDisplayMode.title",
  docModeBody: "finance.steeringA9.signal.documentDisplayMode.body",
  forecastTitle: "finance.steeringA9.signal.forecastRisk.title",
  forecastBody: "finance.steeringA9.signal.forecastRisk.body",
  outflowCurTitle: "finance.steeringA9.signal.outflowCurrencyLimitation.title",
  outflowCurBody: "finance.steeringA9.signal.outflowCurrencyLimitation.body",
  trustOverdue: "finance.steeringA9.trust.ruleOverdue",
  trustOpenMixed: "finance.steeringA9.trust.ruleOpenReceivablesMixed",
  trustCashMixed: "finance.steeringA9.trust.ruleCashInMixed",
  trustDunning: "finance.steeringA9.trust.ruleDunningEligible",
  trustOutflowGtCash: "finance.steeringA9.trust.ruleOutflowGtCashInUnified",
  trustBlocked: "finance.steeringA9.trust.ruleComparisonBlocked",
  trustDocMode: "finance.steeringA9.trust.ruleDocumentDisplayMode",
  trustForecast: "finance.steeringA9.trust.ruleForecastRisk",
  trustOutflowSeries: "finance.steeringA9.trust.ruleOutflowSeriesMixed",
  actionSteering: "finance.steeringA9.action.openSteering",
  actionOpenOverdue: "finance.steeringA9.action.openOverdueWorklist",
  actionDunning: "finance.steeringA9.action.openDunningWorklist",
  actionOpenItems: "finance.steeringA9.action.openOpenItems",
  actionReviewCompare: "finance.steeringA9.action.reviewComparison",
} as const;

export function sortFinanceSteeringProactiveSignals(
  signals: readonly FinanceSteeringProactiveSignal[]
): FinanceSteeringProactiveSignal[] {
  const rank = (s: FinanceSteeringAlertSeverity) =>
    s === "critical" ? 0 : s === "attention" ? 1 : 2;
  return [...signals].sort((a, b) => {
    const ra = rank(a.severity);
    const rb = rank(b.severity);
    if (ra !== rb) return ra - rb;
    return a.ruleId.localeCompare(b.ruleId);
  });
}

export function evaluateFinanceSteeringAlertsForOverview(
  input: FinanceSteeringOverviewAlertInput
): FinanceSteeringProactiveSignal[] {
  const out: FinanceSteeringProactiveSignal[] = [];

  if (input.openItemsAgg.overdueCount > 0) {
    out.push({
      ruleId: FINANCE_STEERING_ALERT_RULE_IDS.OVERDUE_OPEN_ITEMS,
      severity: "critical",
      titleKey: K.overdueTitle,
      bodyKey: bodyKeyForCount(input.openItemsAgg.overdueCount, K.overdueBodyOne, K.overdueBody),
      bodyParams: { count: String(input.openItemsAgg.overdueCount) },
      trustLineKeys: [K.trustOverdue],
      actionHref: input.openItemsOverdueHref,
      actionLabelKey: K.actionOpenOverdue,
    });
  }

  if (input.openItemsAgg.valuationMode === "mixed_without_total") {
    out.push({
      ruleId: FINANCE_STEERING_ALERT_RULE_IDS.OPEN_RECEIVABLES_MIXED_OVERVIEW,
      severity: "attention",
      titleKey: K.openMixedTitle,
      bodyKey: K.openMixedBody,
      trustLineKeys: [K.trustOpenMixed],
      actionHref: input.steeringHandoffHref,
      actionLabelKey: K.actionSteering,
    });
  }

  if (input.cashInWindow.valuationMode === "mixed_without_total") {
    out.push({
      ruleId: FINANCE_STEERING_ALERT_RULE_IDS.CASH_IN_MIXED_OVERVIEW,
      severity: "attention",
      titleKey: K.cashMixedTitle,
      bodyKey: K.cashMixedBody,
      trustLineKeys: [K.trustCashMixed],
      actionHref: input.steeringHandoffHref,
      actionLabelKey: K.actionSteering,
    });
  }

  if (input.dunningEligible.eligibleCount > 0) {
    out.push({
      ruleId: FINANCE_STEERING_ALERT_RULE_IDS.DUNNING_QUEUE,
      severity: "attention",
      titleKey: K.dunningTitle,
      bodyKey: bodyKeyForCount(input.dunningEligible.eligibleCount, K.dunningBodyOne, K.dunningBody),
      bodyParams: { count: String(input.dunningEligible.eligibleCount) },
      trustLineKeys: [K.trustDunning],
      actionHref: input.dunningWorklistHref,
      actionLabelKey: K.actionDunning,
    });
  }

  const cashUnified =
    input.cashInWindow.unifiedTotalMinor != null && input.cashInWindow.unifiedTotalCurrencyCode != null;
  if (
    cashUnified &&
    input.executedOutflowRowCount > 0 &&
    input.cashInWindow.unifiedTotalCurrencyCode === input.executedOutflowCurrencyCode &&
    input.executedOutflowSumMinor > (input.cashInWindow.unifiedTotalMinor ?? 0)
  ) {
    out.push({
      ruleId: FINANCE_STEERING_ALERT_RULE_IDS.OUTFLOW_EXCEEDS_CASH_IN_WINDOW,
      severity: "attention",
      titleKey: K.outflowGtCashTitle,
      bodyKey: K.outflowGtCashBody,
      trustLineKeys: [K.trustOutflowGtCash],
      actionHref: input.steeringHandoffHref,
      actionLabelKey: K.actionSteering,
    });
  }

  return sortFinanceSteeringProactiveSignals(out);
}

export function evaluateFinanceSteeringAlertsForSnapshot(
  snapshot: FinanceSteeringSingleViewSnapshot
): FinanceSteeringProactiveSignal[] {
  const out: FinanceSteeringProactiveSignal[] = [];
  const steeringHref = steeringHrefFromSnapshot(snapshot);
  const openHref = openItemsHrefFromSnapshot(snapshot);
  const openOverdueHref = openItemsOverdueHrefFromSnapshot(snapshot);

  const comparisonBlockedKeys = new Set<string>();
  for (const n of snapshot.currencyNoticeState) {
    if (n.kind === "comparison_blocked") {
      if (comparisonBlockedKeys.has(n.messageKey)) continue;
      comparisonBlockedKeys.add(n.messageKey);
      out.push({
        ruleId: `${FINANCE_STEERING_ALERT_RULE_IDS.COMPARISON_BLOCKED}:${n.messageKey}`,
        severity: "attention",
        titleKey: K.blockedTitle,
        bodyKey: K.blockedBody,
        trustLineKeys: [K.trustBlocked, n.messageKey],
        actionHref: steeringHref,
        actionLabelKey: K.actionReviewCompare,
      });
    }
  }

  for (const n of snapshot.currencyNoticeState) {
    if (n.kind === "cash_in_mixed_window") {
      out.push({
        ruleId: FINANCE_STEERING_ALERT_RULE_IDS.CURRENCY_MIXED_CASH_IN_STEERING,
        severity: "attention",
        titleKey: K.cashMixedTitle,
        bodyKey: K.cashMixedBody,
        trustLineKeys: [K.trustCashMixed, n.messageKey],
        actionHref: steeringHref,
        actionLabelKey: K.actionSteering,
      });
    }
    if (n.kind === "open_receivables_mixed_window") {
      out.push({
        ruleId: FINANCE_STEERING_ALERT_RULE_IDS.CURRENCY_MIXED_OPEN_REC_STEERING,
        severity: "attention",
        titleKey: K.openMixedTitle,
        bodyKey: K.openMixedBody,
        trustLineKeys: [K.trustOpenMixed, n.messageKey],
        actionHref: openHref,
        actionLabelKey: K.actionOpenItems,
      });
    }
    if (n.kind === "outflow_series" && n.mixedCurrencyInWindow) {
      out.push({
        ruleId: FINANCE_STEERING_ALERT_RULE_IDS.OUTFLOW_SERIES_LIMITATION_STEERING,
        severity: "info",
        titleKey: K.outflowCurTitle,
        bodyKey: K.outflowCurBody,
        trustLineKeys: [K.trustOutflowSeries, n.messageKey],
        actionHref: steeringHref,
        actionLabelKey: K.actionSteering,
      });
    }
  }

  if (snapshot.effectiveFilters.displayCurrencyMode === "document") {
    out.push({
      ruleId: FINANCE_STEERING_ALERT_RULE_IDS.DOCUMENT_DISPLAY_MODE_STEERING,
      severity: "info",
      titleKey: K.docModeTitle,
      bodyKey: K.docModeBody,
      trustLineKeys: [K.trustDocMode],
      actionHref: steeringHref,
      actionLabelKey: K.actionSteering,
    });
  }

  const projectId = snapshot.effectiveFilters.project;
  if (projectId) {
    const fc = snapshot.moduleSnapshots.find((m) => m.id === "project_monetary_forecast");
    if (fc && (fc.state === "limited" || fc.state === "unavailable")) {
      out.push({
        ruleId: FINANCE_STEERING_ALERT_RULE_IDS.FORECAST_RISK_STEERING,
        severity: "attention",
        titleKey: K.forecastTitle,
        bodyKey: K.forecastBody,
        trustLineKeys: [K.trustForecast, fc.reasonKey],
        actionHref: steeringHref,
        actionLabelKey: K.actionSteering,
      });
    }
  }

  const openMod = snapshot.moduleSnapshots.find((m) => m.id === "open_receivables");
  if (openMod && openMod.state === "ok" && openMod.overdueCount > 0) {
    out.push({
      ruleId: FINANCE_STEERING_ALERT_RULE_IDS.OVERDUE_OPEN_ITEMS,
      severity: "critical",
      titleKey: K.overdueTitle,
      bodyKey: bodyKeyForCount(openMod.overdueCount, K.overdueBodyOne, K.overdueBody),
      bodyParams: { count: String(openMod.overdueCount) },
      trustLineKeys: [K.trustOverdue],
      actionHref: openOverdueHref,
      actionLabelKey: K.actionOpenOverdue,
    });
  }

  return sortFinanceSteeringProactiveSignals(out);
}
