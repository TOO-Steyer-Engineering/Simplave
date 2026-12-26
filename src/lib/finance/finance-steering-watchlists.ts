/**
 * A9 — Watchlists: persisted steering observation views; same canonical envelope as saved views (no second query truth).
 */

import {
  financeSteeringSingleViewQuerySignature,
  parseFinanceSteeringSavedViewPayload,
} from "./finance-steering-saved-views";

export type FinanceSteeringWatchlistScope = "personal" | "tenant" | "team";

export type FinanceSteeringWatchlistRowDTO = {
  id: string;
  scope: FinanceSteeringWatchlistScope;
  name: string;
  updatedAt: string;
  isArchived: boolean;
  createdBySelf: boolean;
  querySignature: string;
};

type DbWatchlistRow = {
  id: string;
  scope: string;
  name: string;
  updated_at: string;
  is_archived: boolean;
  created_by: string;
  query_payload: unknown;
};

export function financeSteeringWatchlistRowFromDb(
  row: DbWatchlistRow,
  currentUserId: string
): FinanceSteeringWatchlistRowDTO {
  const scope: FinanceSteeringWatchlistScope =
    row.scope === "tenant"
      ? "tenant"
      : row.scope === "team"
        ? "team"
        : "personal";
  const q = parseFinanceSteeringSavedViewPayload(row.query_payload);
  return {
    id: row.id,
    scope,
    name: row.name,
    updatedAt: row.updated_at,
    isArchived: row.is_archived,
    createdBySelf: row.created_by === currentUserId,
    querySignature: q ? financeSteeringSingleViewQuerySignature(q) : "",
  };
}

export function sortFinanceSteeringWatchlistRows(rows: FinanceSteeringWatchlistRowDTO[]): FinanceSteeringWatchlistRowDTO[] {
  return [...rows].sort((a, b) => {
    const order = (s: FinanceSteeringWatchlistScope) => (s === "tenant" ? 0 : s === "team" ? 1 : 2);
    const oa = order(a.scope);
    const ob = order(b.scope);
    if (oa !== ob) return oa - ob;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}
