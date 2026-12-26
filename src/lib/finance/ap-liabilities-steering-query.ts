/**
 * Geteilte Query-Parameter für AP-Liabilities-Steering und AP-Listen-Drilldowns.
 * Keine globalen Filter über Domänen hinweg vortäuschen: AP-spezifische Keys sind klar benannt.
 */

import type { AccountsPayableStatus } from "./accounts-payable-types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type ApLiabilitiesSteeringQuery = {
  /** Stichtag für Bestands-KPIs (Fälligkeit vs. Datum). */
  asOf: string;
  /** Fenster für geplante/ausgeführte Zahlungsläufe und Spesen (Kalenderdaten). */
  processFrom: string;
  processTo: string;
  vendorId?: string;
  legalEntityId?: string;
  /** Nur AP-Bestand; keine Run-/Spesen-Status. */
  apStatus?: AccountsPayableStatus;
};

export const AP_STEERING_QUERY_KEYS = {
  asOf: "asOf",
  processFrom: "procFrom",
  processTo: "procTo",
  vendorId: "vendorId",
  legalEntityId: "legalEntityId",
  apStatus: "apStatus",
} as const;

function isoDateUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Monatsanfang/-ende (UTC) zu `asOf`. */
export function defaultProcessWindowForAsOf(asOf: string): { from: string; to: string } {
  if (!DATE_RE.test(asOf)) {
    const t = new Date();
    return defaultProcessWindowForAsOf(isoDateUtc(t));
  }
  const [y, m] = asOf.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = new Date(Date.UTC(y, m, 0));
  return { from: isoDateUtc(from), to: isoDateUtc(to) };
}

function parseOptionalUuid(v: string | undefined): string | undefined {
  const t = v?.trim();
  if (!t) return undefined;
  const uuidRe =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRe.test(t) ? t : undefined;
}

const AP_STATUSES: AccountsPayableStatus[] = [
  "draft",
  "open",
  "partially_paid",
  "paid",
  "void",
];

export function parseApLiabilitiesSteeringQuery(params: {
  asOf?: string;
  procFrom?: string;
  procTo?: string;
  vendorId?: string;
  legalEntityId?: string;
  apStatus?: string;
}): ApLiabilitiesSteeringQuery {
  const today = isoDateUtc(new Date());
  const asOf = params.asOf && DATE_RE.test(params.asOf.trim()) ? params.asOf.trim() : today;
  const def = defaultProcessWindowForAsOf(asOf);
  const processFrom =
    params.procFrom && DATE_RE.test(params.procFrom.trim()) ? params.procFrom.trim() : def.from;
  const processTo =
    params.procTo && DATE_RE.test(params.procTo.trim()) ? params.procTo.trim() : def.to;

  let apStatus: AccountsPayableStatus | undefined;
  const st = params.apStatus as AccountsPayableStatus | undefined;
  if (st && AP_STATUSES.includes(st)) apStatus = st;

  return {
    asOf,
    processFrom,
    processTo,
    vendorId: parseOptionalUuid(params.vendorId),
    legalEntityId: parseOptionalUuid(params.legalEntityId),
    apStatus,
  };
}

export function apLiabilitiesSteeringFiltersActive(q: ApLiabilitiesSteeringQuery): boolean {
  const today = isoDateUtc(new Date());
  const def = defaultProcessWindowForAsOf(q.asOf);
  return (
    q.asOf !== today ||
    q.processFrom !== def.from ||
    q.processTo !== def.to ||
    Boolean(q.vendorId) ||
    Boolean(q.legalEntityId) ||
    Boolean(q.apStatus)
  );
}

export function buildApLiabilitiesSteeringHref(
  q: ApLiabilitiesSteeringQuery,
  basePath = "/dashboard/finance/ap-liabilities-steering",
): string {
  const sp = serializeApLiabilitiesSteeringQuery(q);
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function serializeApLiabilitiesSteeringQuery(q: ApLiabilitiesSteeringQuery): URLSearchParams {
  const sp = new URLSearchParams();
  sp.set(AP_STEERING_QUERY_KEYS.asOf, q.asOf);
  sp.set(AP_STEERING_QUERY_KEYS.processFrom, q.processFrom);
  sp.set(AP_STEERING_QUERY_KEYS.processTo, q.processTo);
  if (q.vendorId) sp.set(AP_STEERING_QUERY_KEYS.vendorId, q.vendorId);
  if (q.legalEntityId) sp.set(AP_STEERING_QUERY_KEYS.legalEntityId, q.legalEntityId);
  if (q.apStatus) sp.set(AP_STEERING_QUERY_KEYS.apStatus, q.apStatus);
  return sp;
}

/**
 * Hängt AP-Listen-Kontext an eine Drilldown-URL (`ap-kpi-service` / Aging).
 */
export function appendApAccountsPayableListContext(
  href: string,
  ctx: Pick<ApLiabilitiesSteeringQuery, "vendorId" | "legalEntityId" | "asOf">
): string {
  const [pathPart, queryPart] = href.split("?");
  const sp = new URLSearchParams(queryPart ?? "");
  if (ctx.vendorId) sp.set("vendorId", ctx.vendorId);
  if (ctx.legalEntityId) sp.set("legalEntityId", ctx.legalEntityId);
  if (ctx.asOf) sp.set("asOf", ctx.asOf);
  const q = sp.toString();
  return q ? `${pathPart}?${q}` : pathPart;
}
