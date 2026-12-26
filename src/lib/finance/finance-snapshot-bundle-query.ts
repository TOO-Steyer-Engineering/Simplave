/**
 * GET-Parameter für die Snapshot-Bundle-Referenzseite.
 * Basis: Central Steering (Stichtag, Prozessfenster, Kontextfilter) + optionale Trend-Körnung `grain`.
 */

import {
  parseCentralSteeringQuery,
  serializeCentralSteeringQuery,
  type CentralSteeringQuery,
} from "./central-steering-query";
import type { SteeringGranularity } from "./finance-steering";

const VALID_GRAIN = new Set<string>(["week", "month"]);

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

export type FinanceSnapshotBundleQuery = CentralSteeringQuery & {
  readonly trendGranularity: SteeringGranularity;
};

export function parseFinanceSnapshotBundleQuery(
  sp: Record<string, string | string[] | undefined>
): FinanceSnapshotBundleQuery {
  const base = parseCentralSteeringQuery(sp);
  const grainRaw = getSingle(sp, "grain");
  const trendGranularity = VALID_GRAIN.has(grainRaw) ? (grainRaw as SteeringGranularity) : "month";
  return { ...base, trendGranularity };
}

export function serializeFinanceSnapshotBundleQuery(q: FinanceSnapshotBundleQuery): URLSearchParams {
  const { trendGranularity, ...central } = q;
  const p = serializeCentralSteeringQuery(central);
  if (trendGranularity !== "month") {
    p.set("grain", trendGranularity);
  }
  return p;
}

/**
 * FMP2P1: GET-Querystring für Links zur Snapshot-Bundle-Seite von Phase-2-/Steering-Flächen mit
 * `CentralSteeringQuery` — gleicher Vertrag wie `serializeFinanceSnapshotBundleQuery` (inkl. `grain`).
 */
export function snapshotBundleQueryStringFromCentralSteeringQuery(q: CentralSteeringQuery): string {
  const bundleQ: FinanceSnapshotBundleQuery = {
    ...q,
    trendGranularity: q.trendGranularity ?? "month",
  };
  return serializeFinanceSnapshotBundleQuery(bundleQ).toString();
}
