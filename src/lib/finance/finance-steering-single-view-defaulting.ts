/**
 * A7 — Steering single-view: defaulting precedence, entry signals, explicit URL detection.
 * Canonical query keys remain in `finance-steering-single-view-query`; `a7_entry` is a non-contract hint only.
 */

import type { FinanceSteeringQuery } from "./finance-steering";
import type { FinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";
import {
  FINANCE_STEERING_SINGLE_VIEW_DEFAULTS,
  normalizeFinanceSteeringSingleViewQuery,
  serializeFinanceSteeringSingleViewQuery,
} from "./finance-steering-single-view-query";
import { financeSteeringPresetQueryIsAllowedAtContractLevel } from "./finance-steering-saved-view-presets";
import { parseFinanceSteeringSavedViewPayload } from "./finance-steering-saved-views";

/** URL hint only; not part of the A2 query contract (ignored by `parseFinanceSteeringSingleViewQuery`). */
export const FINANCE_STEERING_A7_ENTRY_PARAM = "a7_entry" as const;

export const FINANCE_STEERING_A7_ENTRY = {
  ORG_RECOMMENDED: "org_recommended",
  DASHBOARD_CONTEXT: "dashboard_context",
} as const;

export type FinanceSteeringA7EntryValue =
  (typeof FINANCE_STEERING_A7_ENTRY)[keyof typeof FINANCE_STEERING_A7_ENTRY];

const CANONICAL_SINGLE_VIEW_KEYS = new Set<string>([
  "from",
  "to",
  "preset",
  "grain",
  "company",
  "project",
  "customer",
  "status",
  "primary_metric",
  "secondary_metric",
  "compare_mode",
  "compare_reference",
  "display_currency_mode",
]);

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

/**
 * True if the user supplied at least one A2-relevant search param (explicit URL beats defaulting).
 */
export function hasExplicitSteeringSearchParams(
  sp: Record<string, string | string[] | undefined>
): boolean {
  for (const key of CANONICAL_SINGLE_VIEW_KEYS) {
    const v = getSingle(sp, key).trim();
    if (v.length > 0) return true;
  }
  return false;
}

export function readFinanceSteeringA7EntrySignal(
  sp: Record<string, string | string[] | undefined>
): string {
  return getSingle(sp, FINANCE_STEERING_A7_ENTRY_PARAM).trim();
}

/**
 * Map dashboard movement-window filters to the single-view contract (cash-in primary, no compare).
 */
export function financeSteeringQueryToSingleViewQuery(steering: FinanceSteeringQuery): FinanceSteeringSingleViewQuery {
  return normalizeFinanceSteeringSingleViewQuery({
    dateFrom: steering.from,
    dateTo: steering.to,
    preset: "custom",
    granularity: steering.granularity,
    customer: steering.customerId,
    status: steering.receivablesStatus,
    primaryMetric: "cash_in",
    secondaryMetric: "none",
    compareMode: "none",
    compareReference: "global",
    displayCurrencyMode: FINANCE_STEERING_SINGLE_VIEW_DEFAULTS.displayCurrencyMode,
  });
}

export function buildSteeringSingleViewHandoffHref(
  basePath: string,
  steering: FinanceSteeringQuery,
  entry: FinanceSteeringA7EntryValue
): string {
  const p = serializeFinanceSteeringSingleViewQuery(financeSteeringQueryToSingleViewQuery(steering));
  p.set(FINANCE_STEERING_A7_ENTRY_PARAM, entry);
  return `${basePath}?${p.toString()}`;
}

export type OrgPresetRowForDefaulting = {
  query_payload: unknown;
  is_archived: boolean;
  is_recommended: boolean;
  /** A8 — optional; higher recency / count wins when choosing default recommended redirect. */
  usage_apply_count?: number | null;
  usage_last_applied_at?: string | null;
};

function sortRecommendedOrgRowsForDefaulting(rows: OrgPresetRowForDefaulting[]): OrgPresetRowForDefaulting[] {
  return [...rows].sort((a, b) => {
    const ta = a.usage_last_applied_at ? Date.parse(a.usage_last_applied_at) : 0;
    const tb = b.usage_last_applied_at ? Date.parse(b.usage_last_applied_at) : 0;
    if (tb !== ta) return tb - ta;
    const ca = a.usage_apply_count ?? 0;
    const cb = b.usage_apply_count ?? 0;
    return cb - ca;
  });
}

/**
 * First recommended, non-archived org preset with a contract-valid query; otherwise null.
 * A8: Among several recommended presets, prefers latest `usage_last_applied_at`, then higher `usage_apply_count` (documented, no ML).
 */
export function pickApplicableRecommendedOrgQuery(
  rows: readonly OrgPresetRowForDefaulting[]
): FinanceSteeringSingleViewQuery | null {
  const candidates = sortRecommendedOrgRowsForDefaulting(
    rows.filter((r) => r.is_recommended && !r.is_archived)
  );
  for (const r of candidates) {
    const q = parseFinanceSteeringSavedViewPayload(r.query_payload);
    if (q && financeSteeringPresetQueryIsAllowedAtContractLevel(q)) {
      return q;
    }
  }
  return null;
}

export function buildOrgRecommendedRedirectSearchParams(
  q: FinanceSteeringSingleViewQuery
): URLSearchParams {
  const p = serializeFinanceSteeringSingleViewQuery(q);
  p.set(FINANCE_STEERING_A7_ENTRY_PARAM, FINANCE_STEERING_A7_ENTRY.ORG_RECOMMENDED);
  return p;
}

/** Client-only adoption signal; not authoritative over URL (A7). */
export const FINANCE_STEERING_LAST_APPLIED_STORAGE_KEY = "financeSteeringSingleView:lastApplied";

export const FINANCE_STEERING_LAST_APPLIED_SCHEMA_VERSION = 1 as const;

export type FinanceSteeringLastAppliedStoredV1 = {
  v: typeof FINANCE_STEERING_LAST_APPLIED_SCHEMA_VERSION;
  /** Search string without leading `?`; `a7_entry` stripped. */
  searchString: string;
  sig: string;
  label: string;
  kind: "preset" | "saved" | "org" | "manual";
  at: number;
};
