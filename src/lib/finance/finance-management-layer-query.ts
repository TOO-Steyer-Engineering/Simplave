/**
 * URL-Parameter für die Management-Layer-Phase-2-Einstiegsseite.
 * Nur koordinierende Filter (Stichtag, Bewegungsfenster) — gleiches Schema wie Central Steering.
 */

import {
  parseCentralSteeringQuery,
  serializeCentralSteeringQuery,
  type CentralSteeringQuery,
} from "./central-steering-query";

export type FinanceManagementLayerQuery = CentralSteeringQuery;

export function parseFinanceManagementLayerQuery(
  sp: Record<string, string | string[] | undefined>
): FinanceManagementLayerQuery {
  return parseCentralSteeringQuery(sp);
}

export function serializeFinanceManagementLayerQuery(q: FinanceManagementLayerQuery): URLSearchParams {
  return serializeCentralSteeringQuery(q);
}
