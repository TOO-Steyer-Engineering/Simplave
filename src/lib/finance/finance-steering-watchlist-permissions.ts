import type { FinanceSteeringWatchlistScope } from "./finance-steering-watchlists";

export type FinanceSteeringWatchlistMutationCaps = {
  canManage: boolean;
  canWriteOrManage: boolean;
};

export function canMutateFinanceSteeringWatchlist(
  row: { scope: FinanceSteeringWatchlistScope; createdBySelf: boolean },
  caps: FinanceSteeringWatchlistMutationCaps
): boolean {
  if (row.scope === "personal") return row.createdBySelf;
  if (row.scope === "tenant") return caps.canManage;
  return caps.canManage || (row.createdBySelf && caps.canWriteOrManage);
}
