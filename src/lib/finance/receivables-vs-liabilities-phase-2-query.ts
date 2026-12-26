/**
 * URL-Parameter für Receivables vs Liabilities Phase 2 — gleiches Schema wie Central Steering.
 */

export {
  parseCentralSteeringQuery as parseReceivablesVsLiabilitiesPhase2Query,
  serializeCentralSteeringQuery as serializeReceivablesVsLiabilitiesPhase2Query,
} from "./central-steering-query";
export type { CentralSteeringQuery as ReceivablesVsLiabilitiesPhase2Query } from "./central-steering-query";
