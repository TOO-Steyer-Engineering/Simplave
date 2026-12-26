/**
 * A9 — Watchlist URL hints (non-contract, like `a7_entry`).
 */

import { Routes } from "@/lib/routes";
import type { FinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";
import { serializeFinanceSteeringSingleViewQuery } from "./finance-steering-single-view-query";

export const FINANCE_STEERING_A9_WL_PARAM = "a9_wl" as const;

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

export function readFinanceSteeringA9WatchlistId(
  sp: Record<string, string | string[] | undefined>
): string {
  return getSingle(sp, FINANCE_STEERING_A9_WL_PARAM).trim();
}

export function buildFinanceSteeringWatchlistHref(
  query: FinanceSteeringSingleViewQuery,
  watchlistId: string
): string {
  const p = serializeFinanceSteeringSingleViewQuery(query);
  p.set(FINANCE_STEERING_A9_WL_PARAM, watchlistId);
  return `${Routes.finance.steering}?${p.toString()}`;
}

/** Preserves active watchlist hint on manual filter navigation (non-contract param). */
export function appendFinanceSteeringA9WatchlistHint(
  params: URLSearchParams,
  watchlistId: string | null | undefined
): URLSearchParams {
  const id = watchlistId?.trim();
  if (id) params.set(FINANCE_STEERING_A9_WL_PARAM, id);
  return params;
}
