/**
 * URL-Parameter für die Expected-Cash-Flows-Read-only-Sicht.
 * Koordinierende Fenster/Stichtag wie Central Steering — teilbare GET-Links (keine zweite Filtersprache).
 *
 * @see docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md
 */

import {
  parseCentralSteeringQuery,
  serializeCentralSteeringQuery,
  type CentralSteeringQuery,
} from "./central-steering-query";

export type FinanceExpectedCashFlowsQuery = CentralSteeringQuery;

export function parseFinanceExpectedCashFlowsQuery(
  sp: Record<string, string | string[] | undefined>
): FinanceExpectedCashFlowsQuery {
  return parseCentralSteeringQuery(sp);
}

export function serializeFinanceExpectedCashFlowsQuery(q: FinanceExpectedCashFlowsQuery): URLSearchParams {
  return serializeCentralSteeringQuery(q);
}
