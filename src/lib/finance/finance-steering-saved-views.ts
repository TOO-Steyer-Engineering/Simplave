/**
 * A5 — Saved views for Finance Steering Single-View: canonical query envelope only.
 *
 * Persisted payload is `{ v: 1, query: FinanceSteeringSingleViewQuery }` — no second query semantics.
 * Not stored: KPI/snapshot outputs, server-only projection, module collapse flags (none in A2 contract),
 * tenant regional defaults resolved values, role-derived visibility.
 */

import type { ReceivablesStatus } from "./open-items-service";
import type { SteeringGranularity, SteeringPreset } from "./finance-steering";
import type {
  FinanceSteeringSingleViewCompareMode,
  FinanceSteeringSingleViewCompareReference,
  FinanceSteeringSingleViewDisplayCurrencyMode,
  FinanceSteeringSingleViewPrimaryMetric,
  FinanceSteeringSingleViewQuery,
  FinanceSteeringSingleViewSecondaryMetric,
} from "./finance-steering-single-view-query";
import {
  FINANCE_STEERING_SINGLE_VIEW_DEFAULTS,
  normalizeFinanceSteeringSingleViewQuery,
} from "./finance-steering-single-view-query";

export const FINANCE_STEERING_SAVED_VIEW_SCHEMA_VERSION = 1 as const;

export type FinanceSteeringSavedViewStoredV1 = {
  v: typeof FINANCE_STEERING_SAVED_VIEW_SCHEMA_VERSION;
  query: FinanceSteeringSingleViewQuery;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isDateIso(x: unknown): x is string {
  return typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
}

function parseUuidOptionalField(x: unknown): string | undefined {
  if (x === undefined || x === null || x === "") return undefined;
  if (typeof x !== "string") return undefined;
  const t = x.trim();
  return UUID_RE.test(t) ? t : undefined;
}

function parsePreset(x: unknown): SteeringPreset | "custom" | undefined {
  if (x === "30d" || x === "90d" || x === "12m" || x === "ytd" || x === "custom") return x;
  return undefined;
}

function parseGranularity(x: unknown): SteeringGranularity | undefined {
  if (x === "week" || x === "month") return x;
  return undefined;
}

function parseStatus(x: unknown): ReceivablesStatus | undefined {
  if (x === undefined || x === null || x === "") return undefined;
  if (x === "open" || x === "partial" || x === "overdue") return x;
  return undefined;
}

function parsePrimaryMetric(x: unknown): FinanceSteeringSingleViewPrimaryMetric | undefined {
  if (x === "cash_in" || x === "cash_out_executed") return x;
  return undefined;
}

function parseSecondaryMetric(x: unknown): FinanceSteeringSingleViewSecondaryMetric | undefined {
  if (x === "none" || x === "open_receivables" || x === "cash_in" || x === "cash_out_executed") return x;
  return undefined;
}

function parseCompareMode(x: unknown): FinanceSteeringSingleViewCompareMode | undefined {
  if (
    x === "none" ||
    x === "metric_vs_metric" ||
    x === "reference_a_vs_b" ||
    x === "period_vs_period"
  ) {
    return x;
  }
  return undefined;
}

function parseCompareReference(x: unknown): FinanceSteeringSingleViewCompareReference | undefined {
  if (x === "global" || x === "customer" || x === "project") return x;
  return undefined;
}

function parseDisplayCurrencyMode(x: unknown): FinanceSteeringSingleViewDisplayCurrencyMode | undefined {
  if (x === "tenant_default" || x === "document") return x;
  return undefined;
}

/**
 * Parse DB JSON into a normalized query; returns null if the envelope is invalid.
 */
export function parseFinanceSteeringSavedViewPayload(raw: unknown): FinanceSteeringSingleViewQuery | null {
  if (!raw || typeof raw !== "object") return null;
  const root = raw as Record<string, unknown>;
  if (root.v !== FINANCE_STEERING_SAVED_VIEW_SCHEMA_VERSION) return null;
  const qin = root.query;
  if (!qin || typeof qin !== "object") return null;
  const q = qin as Record<string, unknown>;

  if (!isDateIso(q.dateFrom) || !isDateIso(q.dateTo)) return null;

  const preset = parsePreset(q.preset) ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.preset;
  const granularity = parseGranularity(q.granularity) ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.granularity;
  const primaryMetric =
    parsePrimaryMetric(q.primaryMetric) ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.primaryMetric;
  const secondaryMetric =
    parseSecondaryMetric(q.secondaryMetric) ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.secondaryMetric;
  const compareMode = parseCompareMode(q.compareMode) ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.compareMode;
  const compareReference =
    parseCompareReference(q.compareReference) ?? FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.compareReference;
  const displayCurrencyMode =
    parseDisplayCurrencyMode(q.displayCurrencyMode) ??
    FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.displayCurrencyMode;

  return normalizeFinanceSteeringSingleViewQuery({
    dateFrom: q.dateFrom,
    dateTo: q.dateTo,
    preset,
    granularity,
    company: parseUuidOptionalField(q.company),
    project: parseUuidOptionalField(q.project),
    customer: parseUuidOptionalField(q.customer),
    status: parseStatus(q.status),
    primaryMetric,
    secondaryMetric,
    compareMode,
    compareReference,
    displayCurrencyMode,
  });
}

export function financeSteeringSavedViewEnvelopeFromQuery(
  query: FinanceSteeringSingleViewQuery
): FinanceSteeringSavedViewStoredV1 {
  return {
    v: FINANCE_STEERING_SAVED_VIEW_SCHEMA_VERSION,
    query: normalizeFinanceSteeringSingleViewQuery(query),
  };
}

/** Stable signature for “applied context” UX (sessionStorage), not a security boundary. */
export function financeSteeringSingleViewQuerySignature(query: FinanceSteeringSingleViewQuery): string {
  const n = normalizeFinanceSteeringSingleViewQuery(query);
  return JSON.stringify({
    dateFrom: n.dateFrom,
    dateTo: n.dateTo,
    preset: n.preset,
    granularity: n.granularity,
    company: n.company ?? null,
    project: n.project ?? null,
    customer: n.customer ?? null,
    status: n.status ?? null,
    primaryMetric: n.primaryMetric,
    secondaryMetric: n.secondaryMetric,
    compareMode: n.compareMode,
    compareReference: n.compareReference,
    displayCurrencyMode: n.displayCurrencyMode,
  });
}

export type FinanceSteeringSavedViewRowDTO = {
  id: string;
  name: string;
  updatedAt: string;
  /** Canonical query signature after parsing stored payload; empty if payload invalid. */
  querySignature: string;
  /** A8 — apply aggregates (personal views; not a second query truth). */
  usageApplyCount: number;
  usageLastAppliedAt: string | null;
};
