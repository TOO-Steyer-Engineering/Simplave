/**
 * A9 — Human-readable summary of a Finance Steering Single-View query for watchlists.
 * Uses the same normalized query contract as saved views (no second semantics).
 */

import type { FinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";
import { normalizeFinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";

export type FinanceSteeringWatchlistQuerySummaryLine = {
  i18nKey: string;
  params?: Record<string, string>;
};

export type FinanceSteeringWatchlistQueryContextLabels = {
  customerName?: string | null;
  projectName?: string | null;
};

const PRESET_KEYS: Record<string, string> = {
  "30d": "finance.steeringSingleView.filters.preset30",
  "90d": "finance.steeringSingleView.filters.preset90",
  "12m": "finance.steeringSingleView.filters.preset12m",
  ytd: "finance.steeringSingleView.filters.presetYtd",
};

const STATUS_KEYS: Record<string, string> = {
  open: "financeOpenItems.statusOpen",
  partial: "financeOpenItems.statusPartial",
  overdue: "financeOpenItems.statusOverdue",
};

/** Build ordered summary lines for preview chips and modals. */
export function buildFinanceSteeringWatchlistQuerySummaryLines(
  query: FinanceSteeringSingleViewQuery | null | undefined,
  labels?: FinanceSteeringWatchlistQueryContextLabels
): FinanceSteeringWatchlistQuerySummaryLine[] {
  if (!query) {
    return [{ i18nKey: "finance.steeringA9.watchlistQuerySummary.invalidQuery" }];
  }

  const q = normalizeFinanceSteeringSingleViewQuery(query);
  const lines: FinanceSteeringWatchlistQuerySummaryLine[] = [];

  if (q.preset !== "custom" && PRESET_KEYS[q.preset]) {
    lines.push({
      i18nKey: "finance.steeringA9.watchlistQuerySummary.periodPreset",
      params: { presetKey: PRESET_KEYS[q.preset] },
    });
  } else {
    lines.push({
      i18nKey: "finance.steeringA9.watchlistQuerySummary.periodCustom",
      params: { from: q.dateFrom, to: q.dateTo },
    });
  }

  lines.push({
    i18nKey: "finance.steeringA9.watchlistQuerySummary.grain",
    params: {
      grainKey:
        q.granularity === "week"
          ? "finance.steeringSingleView.filters.grainWeek"
          : "finance.steeringSingleView.filters.grainMonth",
    },
  });

  if (q.customer) {
    lines.push({
      i18nKey: "finance.steeringA9.watchlistQuerySummary.customerNamed",
      params: { name: labels?.customerName?.trim() || q.customer },
    });
  } else {
    lines.push({ i18nKey: "finance.steeringA9.watchlistQuerySummary.customerAll" });
  }

  if (q.project) {
    lines.push({
      i18nKey: "finance.steeringA9.watchlistQuerySummary.projectNamed",
      params: { name: labels?.projectName?.trim() || q.project },
    });
  }

  if (q.status) {
    const statusKey = STATUS_KEYS[q.status];
    if (statusKey) {
      lines.push({
        i18nKey: "finance.steeringA9.watchlistQuerySummary.status",
        params: { statusKey },
      });
    }
  }

  lines.push({
    i18nKey: "finance.steeringA9.watchlistQuerySummary.primaryMetric",
    params: {
      metricKey:
        q.primaryMetric === "cash_out_executed"
          ? "finance.steeringSingleView.filters.primaryOutflow"
          : "finance.steeringSingleView.filters.primaryCashIn",
    },
  });

  if (q.secondaryMetric !== "none") {
    const secondaryKeys: Record<string, string> = {
      open_receivables: "finance.steeringSingleView.filters.secondaryOpenRec",
      cash_in: "finance.steeringSingleView.filters.secondaryCashIn",
      cash_out_executed: "finance.steeringSingleView.filters.secondaryOutflow",
    };
    const metricKey = secondaryKeys[q.secondaryMetric];
    if (metricKey) {
      lines.push({
        i18nKey: "finance.steeringA9.watchlistQuerySummary.secondaryMetric",
        params: { metricKey },
      });
    }
  }

  if (q.compareMode !== "none") {
    const compareKeys: Record<string, string> = {
      metric_vs_metric: "finance.steeringSingleView.filters.compareMetric",
      reference_a_vs_b: "finance.steeringSingleView.filters.compareReferencePair",
      period_vs_period: "finance.steeringSingleView.filters.comparePeriod",
    };
    const compareKey = compareKeys[q.compareMode];
    if (compareKey) {
      lines.push({
        i18nKey: "finance.steeringA9.watchlistQuerySummary.compareMode",
        params: { compareKey },
      });
    }
  }

  if (q.displayCurrencyMode === "document") {
    lines.push({ i18nKey: "finance.steeringA9.watchlistQuerySummary.displayDocument" });
  }

  return lines;
}

/** Compact one-liner keys for chips (period · customer · primary). */
export function pickWatchlistQuerySummaryCompactLines(
  lines: readonly FinanceSteeringWatchlistQuerySummaryLine[],
  max = 3
): FinanceSteeringWatchlistQuerySummaryLine[] {
  const priority = [
    "finance.steeringA9.watchlistQuerySummary.periodPreset",
    "finance.steeringA9.watchlistQuerySummary.periodCustom",
    "finance.steeringA9.watchlistQuerySummary.customerNamed",
    "finance.steeringA9.watchlistQuerySummary.customerAll",
    "finance.steeringA9.watchlistQuerySummary.projectNamed",
    "finance.steeringA9.watchlistQuerySummary.status",
    "finance.steeringA9.watchlistQuerySummary.primaryMetric",
  ];
  const picked: FinanceSteeringWatchlistQuerySummaryLine[] = [];
  for (const key of priority) {
    const line = lines.find((l) => l.i18nKey === key);
    if (line) picked.push(line);
    if (picked.length >= max) break;
  }
  if (picked.length === 0 && lines.length > 0) {
    return lines.slice(0, max);
  }
  return picked;
}

export type WatchlistSummaryTranslator = (
  key: string,
  params?: Record<string, string>
) => string;

/** Resolve nested i18n keys in summary line params (presetKey, grainKey, …). */
export function renderFinanceSteeringWatchlistQuerySummaryLine(
  line: FinanceSteeringWatchlistQuerySummaryLine,
  t: WatchlistSummaryTranslator
): string {
  const params = { ...line.params };
  if (params.presetKey) {
    params.preset = t(params.presetKey);
    delete params.presetKey;
  }
  if (params.grainKey) {
    params.grain = t(params.grainKey);
    delete params.grainKey;
  }
  if (params.statusKey) {
    params.status = t(params.statusKey);
    delete params.statusKey;
  }
  if (params.metricKey) {
    params.metric = t(params.metricKey);
    delete params.metricKey;
  }
  if (params.compareKey) {
    params.compare = t(params.compareKey);
    delete params.compareKey;
  }
  return t(line.i18nKey, params);
}

export function formatFinanceSteeringWatchlistQuerySummaryCompact(
  query: FinanceSteeringSingleViewQuery | null | undefined,
  t: WatchlistSummaryTranslator,
  labels?: FinanceSteeringWatchlistQueryContextLabels
): string {
  const lines = pickWatchlistQuerySummaryCompactLines(
    buildFinanceSteeringWatchlistQuerySummaryLines(query, labels)
  );
  const sep = t("finance.steeringA9.watchlistQuerySummary.compactSeparator");
  return lines.map((line) => renderFinanceSteeringWatchlistQuerySummaryLine(line, t)).join(sep);
}
