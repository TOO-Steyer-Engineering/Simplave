/**
 * URL-Parameter für die Finance Trend-/Comparison-Panel-Seite.
 * Bewegungsfenster und Körnung teilen sich mit `finance-steering` (Cash-In-Trend).
 * Verknüpfungen zu Central-Steering-/Phase-2-Seiten nutzen `CentralSteeringQuery` (procFrom/procTo/asOf).
 */

import type { ApLiabilitiesSteeringQuery } from "./ap-liabilities-steering-query";
import type { CentralSteeringQuery } from "./central-steering-query";
import type { FinanceSteeringQuery, SteeringGranularity } from "./finance-steering";
import {
  financeSteeringQueryToSearchParams,
  parseFinanceSteeringQuery,
} from "./finance-steering";

export type FinanceTrendComparisonQuery = FinanceSteeringQuery;

export function parseFinanceTrendComparisonQuery(
  sp: Record<string, string | string[] | undefined>
): FinanceTrendComparisonQuery {
  return parseFinanceSteeringQuery(sp);
}

export function serializeFinanceTrendComparisonQuery(q: FinanceTrendComparisonQuery): URLSearchParams {
  return financeSteeringQueryToSearchParams(q);
}

/**
 * Gleiches Bewegungsfenster wie der Cash-In-Trend; Stichtag für verlinkte Bestandsseiten = Enddatum des Fensters.
 */
export function financeSteeringQueryToCentralSteeringQuery(q: FinanceSteeringQuery): CentralSteeringQuery {
  return {
    asOf: q.to,
    processFrom: q.from,
    processTo: q.to,
    customerId: q.customerId,
    trendGranularity: q.granularity,
  };
}

/** AP-/Outflow-Fenster für ausgeführten Abfluss — gleiche Abbildung wie Trend-/Steering-Loader. */
export function financeSteeringQueryToApLiabilitiesSteeringQuery(q: FinanceSteeringQuery): ApLiabilitiesSteeringQuery {
  const c = financeSteeringQueryToCentralSteeringQuery(q);
  return {
    asOf: c.asOf,
    processFrom: c.processFrom,
    processTo: c.processTo,
    vendorId: c.vendorId,
    legalEntityId: c.legalEntityId,
    apStatus: c.apStatus,
  };
}

/**
 * FSML1: Executive-Dashboard — gleiches Bewegungsfenster wie Central Steering; Trend-Granularität aus `grain` (Default Monat).
 */
export function centralSteeringQueryToFinanceSteeringQuery(q: CentralSteeringQuery): FinanceSteeringQuery {
  const granularity: SteeringGranularity = q.trendGranularity ?? "month";
  return {
    from: q.processFrom,
    to: q.processTo,
    granularity,
    customerId: q.customerId,
    receivablesStatus: undefined,
    paymentStatus: "succeeded",
  };
}

/**
 * Cash-In-Drilldown: übergibt Bewegungsfenster als `date_from`/`date_to` (Liste wertet das aus).
 * Vendor-/Spesen-Listen-URLs in Trend & Vergleich nutzen **kein** gleiches Kontrakt — dort bleibt die Grenze nutzerseitig (siehe UI-Hinweis `outflowPolish.drilldownNote`).
 */
export function financeSteeringQueryToPaymentsListHref(q: FinanceSteeringQuery, paymentsPath: string): string {
  const p = new URLSearchParams();
  p.set("date_from", q.from);
  p.set("date_to", q.to);
  if (q.paymentStatus !== "all") p.set("status", q.paymentStatus);
  return `${paymentsPath}?${p.toString()}`;
}
