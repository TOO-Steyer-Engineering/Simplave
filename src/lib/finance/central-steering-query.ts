/**
 * URL-Parameter für Finance Central Steering Phase 1.
 * Kombiniert AP-Steering-Stichtag/Fenster mit optionalem Kundenfilter (AR + Cash-In).
 * FSML1: optionales `grain` für Trend-/Vergleichspanel (Woche/Monat), konsistent mit Trend-Seite.
 */

import {
  parseApLiabilitiesSteeringQuery,
  serializeApLiabilitiesSteeringQuery,
  type ApLiabilitiesSteeringQuery,
} from "./ap-liabilities-steering-query";
import type { SteeringGranularity } from "./finance-steering";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VALID_GRAIN = new Set<string>(["week", "month"]);

export type CentralSteeringQuery = ApLiabilitiesSteeringQuery & {
  /** Nur AR-Open-Items und Zahlungseingänge (invoice_id → Kunde) */
  customerId?: string;
  /** URL `grain` — Aggregation für eingebettetes Trend-/Vergleichspanel (Default: month). */
  trendGranularity?: SteeringGranularity;
};

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

function parseOptionalCustomerId(raw: string): string | undefined {
  const t = raw.trim();
  return UUID_RE.test(t) ? t : undefined;
}

export function parseCentralSteeringQuery(
  sp: Record<string, string | string[] | undefined>
): CentralSteeringQuery {
  const base = parseApLiabilitiesSteeringQuery({
    asOf: getSingle(sp, "asOf") || undefined,
    procFrom: getSingle(sp, "procFrom") || undefined,
    procTo: getSingle(sp, "procTo") || undefined,
    vendorId: getSingle(sp, "vendorId") || undefined,
    legalEntityId: getSingle(sp, "legalEntityId") || undefined,
    apStatus: getSingle(sp, "apStatus") || undefined,
  });
  const customerId = parseOptionalCustomerId(getSingle(sp, "customer"));
  const grainRaw = getSingle(sp, "grain").trim();
  const trendGranularity = VALID_GRAIN.has(grainRaw) ? (grainRaw as SteeringGranularity) : undefined;
  return { ...base, customerId, trendGranularity };
}

export function serializeCentralSteeringQuery(q: CentralSteeringQuery): URLSearchParams {
  const { customerId, trendGranularity, ...rest } = q;
  const p = serializeApLiabilitiesSteeringQuery(rest);
  if (customerId) p.set("customer", customerId);
  if (trendGranularity && trendGranularity !== "month") p.set("grain", trendGranularity);
  return p;
}
