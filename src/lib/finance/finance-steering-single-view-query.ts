/**
 * A2 — Kanonischer URL-/Page-Query für die Finance-Steering Single-View.
 * Eine einzige Contract-Form für Routing, Server-Loader und künftige Saved Views.
 *
 * Nicht unterstützte Dimensionen (`company` ohne Backend-Anbindung) bleiben im Typ,
 * werden normalisiert dokumentiert und UI-seitig abgesichert ausgeblendet oder deaktiviert.
 */

import type { ApLiabilitiesSteeringQuery } from "./ap-liabilities-steering-query";
import type { ReceivablesStatus } from "./open-items-service";
import type { FinanceSteeringQuery, SteeringGranularity, SteeringPreset } from "./finance-steering";
import {
  defaultSteeringDateRange,
  enumerateSteeringBuckets,
  steeringRangeFromPreset,
} from "./finance-steering";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VALID_GRAIN = new Set<string>(["week", "month"]);
const VALID_REC: Set<string> = new Set(["open", "partial", "overdue", ""]);

/** V1: Primärtrend — Cash-In oder ausgeführter Outflow (keine Vermischung im Chart). */
export type FinanceSteeringSingleViewPrimaryMetric = "cash_in" | "cash_out_executed";

export type FinanceSteeringSingleViewSecondaryMetric =
  | "none"
  | "open_receivables"
  | "cash_in"
  | "cash_out_executed";

/**
 * Vergleichsmodus — A4: `period_vs_period` und `metric_vs_metric` werden im Snapshot aufgelöst;
 * unzulässige Kombinationen liefern einen expliziten Blocked-State (keine stille Näherung).
 */
export type FinanceSteeringSingleViewCompareMode =
  | "none"
  | "metric_vs_metric"
  | "reference_a_vs_b"
  | "period_vs_period";

export type FinanceSteeringSingleViewCompareReference = "global" | "customer" | "project";

/** `tenant_default` = EffectiveRegionalSettings; `document` = Zeilenwährung wo die Quelle sie trägt (kein stiller FX). */
export type FinanceSteeringSingleViewDisplayCurrencyMode = "tenant_default" | "document";

/**
 * Kanonischer Page-Query (alle Felder aus A2-01).
 * Stabile Defaults: siehe `normalizeFinanceSteeringSingleViewQuery`.
 */
export type FinanceSteeringSingleViewQuery = {
  dateFrom: string;
  dateTo: string;
  /** `custom` wenn explizit from/to gesetzt ohne Preset. */
  preset: SteeringPreset | "custom";
  granularity: SteeringGranularity;
  /** Gesellschaft — V1: noch nicht an Loader angebunden; nur Serialisierung/Contract. */
  company?: string;
  /** Projekt — Steuerung Project-Finance-Modul (monetärer Stunden-Forecast). */
  project?: string;
  customer?: string;
  /**
   * V1: entspricht Receivables-Status (Open-Items-Semantik), nicht Zahlungsstatus.
   * Zahlungsstatus für Cash-In bleibt `succeeded` wie Trend-Hub (siehe `toFinanceSteeringQuery`).
   */
  status?: ReceivablesStatus;
  primaryMetric: FinanceSteeringSingleViewPrimaryMetric;
  secondaryMetric: FinanceSteeringSingleViewSecondaryMetric;
  compareMode: FinanceSteeringSingleViewCompareMode;
  compareReference: FinanceSteeringSingleViewCompareReference;
  displayCurrencyMode: FinanceSteeringSingleViewDisplayCurrencyMode;
};

export const FINANCE_STEERING_SINGLE_VIEW_DEFAULTS = {
  preset: "90d" as const,
  granularity: "month" as SteeringGranularity,
  primaryMetric: "cash_in" as FinanceSteeringSingleViewPrimaryMetric,
  secondaryMetric: "none" as FinanceSteeringSingleViewSecondaryMetric,
  compareMode: "none" as FinanceSteeringSingleViewCompareMode,
  compareReference: "global" as FinanceSteeringSingleViewCompareReference,
  displayCurrencyMode: "tenant_default" as FinanceSteeringSingleViewDisplayCurrencyMode,
};

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

function parseUuidOptional(raw: string): string | undefined {
  const t = raw.trim();
  return UUID_RE.test(t) ? t : undefined;
}

function parseReceivablesStatus(raw: string): ReceivablesStatus | undefined {
  const t = raw.trim();
  if (!t || t === "all") return undefined;
  return VALID_REC.has(t) && t !== "" ? (t as ReceivablesStatus) : undefined;
}

function isDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

/**
 * Parse aus Next `searchParams` (Record).
 */
export function parseFinanceSteeringSingleViewQuery(
  sp: Record<string, string | string[] | undefined>
): FinanceSteeringSingleViewQuery {
  const presetRaw = getSingle(sp, "preset").trim();
  const fromIn = getSingle(sp, "from").slice(0, 10);
  const toIn = getSingle(sp, "to").slice(0, 10);
  const explicitDates = Boolean(fromIn && toIn && isDate(fromIn) && isDate(toIn));

  let dateFrom: string;
  let dateTo: string;
  if (explicitDates) {
    dateFrom = fromIn;
    dateTo = toIn;
    if (dateFrom > dateTo) {
      const x = dateFrom;
      dateFrom = dateTo;
      dateTo = x;
    }
  } else if (
    presetRaw === "30d" ||
    presetRaw === "90d" ||
    presetRaw === "12m" ||
    presetRaw === "ytd"
  ) {
    const r = steeringRangeFromPreset(presetRaw as SteeringPreset);
    dateFrom = r.from;
    dateTo = r.to;
  } else {
    const r = defaultSteeringDateRange();
    dateFrom = r.from;
    dateTo = r.to;
  }

  const preset: SteeringPreset | "custom" = explicitDates
    ? "custom"
    : presetRaw === "30d" || presetRaw === "90d" || presetRaw === "12m" || presetRaw === "ytd"
      ? (presetRaw as SteeringPreset)
      : FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.preset;

  const grainRaw = getSingle(sp, "grain").trim();
  const granularity = VALID_GRAIN.has(grainRaw)
    ? (grainRaw as SteeringGranularity)
    : FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.granularity;

  const company = parseUuidOptional(getSingle(sp, "company"));
  const project = parseUuidOptional(getSingle(sp, "project"));
  const customer = parseUuidOptional(getSingle(sp, "customer"));
  const status = parseReceivablesStatus(getSingle(sp, "status"));

  const pmRaw = getSingle(sp, "primary_metric").trim();
  const primaryMetric: FinanceSteeringSingleViewPrimaryMetric =
    pmRaw === "cash_out_executed" ? "cash_out_executed" : FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.primaryMetric;

  const smRaw = getSingle(sp, "secondary_metric").trim();
  const secondaryMetric: FinanceSteeringSingleViewSecondaryMetric =
    smRaw === "open_receivables" || smRaw === "cash_in" || smRaw === "cash_out_executed"
      ? smRaw
      : FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.secondaryMetric;

  const cmRaw = getSingle(sp, "compare_mode").trim();
  const compareMode: FinanceSteeringSingleViewCompareMode =
    cmRaw === "metric_vs_metric" ||
    cmRaw === "reference_a_vs_b" ||
    cmRaw === "period_vs_period"
      ? cmRaw
      : FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.compareMode;

  const crRaw = getSingle(sp, "compare_reference").trim();
  const compareReference: FinanceSteeringSingleViewCompareReference =
    crRaw === "customer" || crRaw === "project" ? crRaw : FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.compareReference;

  const dcmRaw = getSingle(sp, "display_currency_mode").trim();
  const displayCurrencyMode: FinanceSteeringSingleViewDisplayCurrencyMode =
    dcmRaw === "document" ? "document" : FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.displayCurrencyMode;

  return normalizeFinanceSteeringSingleViewQuery({
    dateFrom,
    dateTo,
    preset,
    granularity,
    company,
    project,
    customer,
    status,
    primaryMetric,
    secondaryMetric,
    compareMode,
    compareReference,
    displayCurrencyMode,
  });
}

/**
 * Explizite Normalisierung und stabile Defaults.
 */
/** Vorperioden-Fenster: gleiche Kalenderlänge (inkl. Endpunkte), unmittelbar vor `dateFrom`. */
export function computePriorPeriodWindow(
  dateFrom: string,
  dateTo: string
): { from: string; to: string } | null {
  if (!isDate(dateFrom) || !isDate(dateTo)) return null;
  const fromMs = Date.parse(`${dateFrom}T00:00:00.000Z`);
  const toMs = Date.parse(`${dateTo}T00:00:00.000Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) return null;
  const spanDays = Math.round((toMs - fromMs) / 86400000) + 1;
  if (spanDays < 1) return null;
  const priorToMs = fromMs - 86400000;
  const priorFromMs = priorToMs - (spanDays - 1) * 86400000;
  return {
    from: new Date(priorFromMs).toISOString().slice(0, 10),
    to: new Date(priorToMs).toISOString().slice(0, 10),
  };
}

/** A4 — erlaubte Chart-Vergleiche; URL-Query bleibt unverändert, Blocked-Keys für i18n. */
export type ResolvedFinanceSteeringSingleViewComparison = {
  /** Sekundärmetrik nach Kollaps (gleich Primär → none). */
  effectiveSecondary: FinanceSteeringSingleViewSecondaryMetric;
  chartCompareMode: "none" | "metric_vs_metric" | "period_vs_period";
  /** Query-Regel-Verletzung (vor Datenladung). */
  blockedReasonKey?: string;
  priorWindow?: { from: string; to: string };
};

const BLOCK = {
  referencePair: "finance.steeringSingleView.compare.blocked.referencePairNotYetSupported",
  periodVsSecondary: "finance.steeringSingleView.compare.blocked.periodVsSecondaryExclusive",
  invalidRange: "finance.steeringSingleView.compare.blocked.invalidDateRange",
  bucketMismatch: "finance.steeringSingleView.compare.blocked.periodBucketMismatch",
  metricNeedsSecondary: "finance.steeringSingleView.compare.blocked.metricVsNeedsSecondary",
  metricVsOpenRec: "finance.steeringSingleView.compare.blocked.metricVsOpenReceivablesUnsupported",
} as const;

export function resolveFinanceSteeringSingleViewComparison(
  q: FinanceSteeringSingleViewQuery
): ResolvedFinanceSteeringSingleViewComparison {
  const n = normalizeFinanceSteeringSingleViewQuery(q);
  let sec = n.secondaryMetric;
  if (sec !== "none" && sec === n.primaryMetric) {
    sec = "none";
  }

  if (n.compareMode === "reference_a_vs_b") {
    return {
      effectiveSecondary: sec,
      chartCompareMode: "none",
      blockedReasonKey: BLOCK.referencePair,
    };
  }

  if (n.compareMode === "none") {
    return { effectiveSecondary: sec, chartCompareMode: "none" };
  }

  if (n.compareMode === "period_vs_period") {
    if (n.secondaryMetric !== "none" && n.secondaryMetric !== n.primaryMetric) {
      return {
        effectiveSecondary: sec,
        chartCompareMode: "none",
        blockedReasonKey: BLOCK.periodVsSecondary,
      };
    }
    const prior = computePriorPeriodWindow(n.dateFrom, n.dateTo);
    if (!prior) {
      return {
        effectiveSecondary: sec,
        chartCompareMode: "none",
        blockedReasonKey: BLOCK.invalidRange,
      };
    }
    const kCurr = enumerateSteeringBuckets(n.dateFrom, n.dateTo, n.granularity);
    const kPrior = enumerateSteeringBuckets(prior.from, prior.to, n.granularity);
    if (kCurr.length !== kPrior.length) {
      return {
        effectiveSecondary: sec,
        chartCompareMode: "none",
        blockedReasonKey: BLOCK.bucketMismatch,
      };
    }
    return {
      effectiveSecondary: "none",
      chartCompareMode: "period_vs_period",
      priorWindow: prior,
    };
  }

  if (n.compareMode === "metric_vs_metric") {
    if (sec === "none") {
      return {
        effectiveSecondary: sec,
        chartCompareMode: "none",
        blockedReasonKey: BLOCK.metricNeedsSecondary,
      };
    }
    if (sec === "open_receivables") {
      return {
        effectiveSecondary: sec,
        chartCompareMode: "none",
        blockedReasonKey: BLOCK.metricVsOpenRec,
      };
    }
    return {
      effectiveSecondary: sec,
      chartCompareMode: "metric_vs_metric",
    };
  }

  return { effectiveSecondary: sec, chartCompareMode: "none" };
}

export function normalizeFinanceSteeringSingleViewQuery(
  q: FinanceSteeringSingleViewQuery
): FinanceSteeringSingleViewQuery {
  let { dateFrom, dateTo } = q;
  if (dateFrom > dateTo) {
    const t = dateFrom;
    dateFrom = dateTo;
    dateTo = t;
  }
  return {
    dateFrom,
    dateTo,
    preset: q.preset ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.preset,
    granularity: q.granularity ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.granularity,
    company: q.company,
    project: q.project,
    customer: q.customer,
    status: q.status,
    primaryMetric: q.primaryMetric ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.primaryMetric,
    secondaryMetric: q.secondaryMetric ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.secondaryMetric,
    compareMode: q.compareMode ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.compareMode,
    compareReference: q.compareReference ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.compareReference,
    displayCurrencyMode:
      q.displayCurrencyMode ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.displayCurrencyMode,
  };
}

/** Bewegungs-/Trend-Loader (Cash-In, Outflow-Zeitreihe). */
export function singleViewQueryToFinanceSteeringQuery(q: FinanceSteeringSingleViewQuery): FinanceSteeringQuery {
  const n = normalizeFinanceSteeringSingleViewQuery(q);
  return {
    from: n.dateFrom,
    to: n.dateTo,
    granularity: n.granularity,
    customerId: n.customer,
    receivablesStatus: n.status,
    paymentStatus: "succeeded",
  };
}

/** AP-/Outflow-Fenster — `company` mappt auf `legalEntityId` (V1: UUID-Filter, keine neue Wahrheit). */
export function singleViewQueryToApLiabilitiesSteeringQuery(
  q: FinanceSteeringSingleViewQuery
): ApLiabilitiesSteeringQuery {
  const n = normalizeFinanceSteeringSingleViewQuery(q);
  return {
    asOf: n.dateTo,
    processFrom: n.dateFrom,
    processTo: n.dateTo,
    legalEntityId: n.company,
  };
}

/** Serialisierung für Links und Formulare. */
export function serializeFinanceSteeringSingleViewQuery(q: FinanceSteeringSingleViewQuery): URLSearchParams {
  const n = normalizeFinanceSteeringSingleViewQuery(q);
  const p = new URLSearchParams();
  p.set("from", n.dateFrom);
  p.set("to", n.dateTo);
  if (n.preset !== "custom") p.set("preset", n.preset);
  if (n.granularity !== FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.granularity) p.set("grain", n.granularity);
  if (n.company) p.set("company", n.company);
  if (n.project) p.set("project", n.project);
  if (n.customer) p.set("customer", n.customer);
  if (n.status) p.set("status", n.status);
  if (n.primaryMetric !== FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.primaryMetric) {
    p.set("primary_metric", n.primaryMetric);
  }
  if (n.secondaryMetric !== FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.secondaryMetric) {
    p.set("secondary_metric", n.secondaryMetric);
  }
  if (n.compareMode !== FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.compareMode) {
    p.set("compare_mode", n.compareMode);
  }
  if (n.compareReference !== FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.compareReference) {
    p.set("compare_reference", n.compareReference);
  }
  if (n.displayCurrencyMode !== FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.displayCurrencyMode) {
    p.set("display_currency_mode", n.displayCurrencyMode);
  }
  return p;
}
