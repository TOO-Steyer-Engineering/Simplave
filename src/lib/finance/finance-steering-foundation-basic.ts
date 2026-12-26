/**
 * Finance Steering Foundation — Basic-Block (FSF): fester KPI- und Filtervertrag für die Executive-/Central-Steering-KPI-Leiste.
 *
 * **Basic (dieser Block):** vier KPIs in `ExecutiveDashboardKpiStrip` — belastbare Bestands-/Bewegungswerte aus
 * `loadCentralSteeringData` (`finance-central-steering-service.ts`): AR-Open-Items, AP-Bestand, Zahlungseingänge im Fenster,
 * ausgeführter Lieferanten-Zahlungsabfluss im Fenster.
 *
 * **Nicht Basic / später (Plus oder andere Module):** Forecast/Szenarien, gespeicherte Ansichten, tiefe Drilldowns über
 * diesen Vertrag hinaus, Multi-Company-Erweiterungen, Budget-vs-Ist — siehe Spec `explicitly_not_now` und
 * `docs/finance/FINANCE_STEERING_FOUNDATION_NEXT_BLOCK_REPORT.md`.
 *
 * Resolver-Einstieg: `loadCentralSteeringData(supabase, tenantId, query, defaultDisplayCurrencyCode)`.
 * URL-Parameter: `parseCentralSteeringQuery` / `serializeCentralSteeringQuery` (`central-steering-query.ts`),
 * aufgebaut auf `ap-liabilities-steering-query.ts` (Zeitraum `asOf`, Bewegungsfenster `procFrom`/`procTo`).
 */

import type { CentralSteeringData } from "./finance-central-steering-service";
import type {
  OpenAmountMinorByCurrencyAggregate,
  PaymentInflowWindowAggregate,
} from "./finance-currency-aggregation";
import type { ApLiabilitiesSteeringProcessAmount } from "./ap-liabilities-steering-service";

/** Die vier festen Basic-KPIs der KPI-Leiste (Central Steering Executive Dashboard). */
export const FINANCE_STEERING_BASIC_KPI_STRIP_IDS = [
  "ar_open_stock",
  "ap_open_stock",
  "cash_in_window",
  "cash_out_executed_window",
] as const;

export type FinanceSteeringBasicKpiStripId = (typeof FINANCE_STEERING_BASIC_KPI_STRIP_IDS)[number];

/** URL-Query-Schlüssel für den globalen Filtervertrag (Central Steering). @see `parseCentralSteeringQuery` */
export const FINANCE_STEERING_BASIC_GLOBAL_FILTER_KEYS = {
  asOf: "asOf",
  processFrom: "procFrom",
  processTo: "procTo",
  customer: "customer",
  vendorId: "vendorId",
  legalEntityId: "legalEntityId",
  apStatus: "apStatus",
  /** Aggregation Trendpanel / eingebettetes Diagramm */
  grain: "grain",
} as const;

/**
 * Read-Model-Schnittform für Tests und Doku: nur die Felder, die die Basic-KPI-Leiste aus `CentralSteeringData` ableitet.
 * Keine neue Geschäftslogik; reine Projektion.
 */
export type BasicSteeringKpiStripReadModel = {
  arOpen: {
    aggregate: OpenAmountMinorByCurrencyAggregate;
    openCount: number;
  };
  apOpenStockMinor: number;
  cashInWindow: PaymentInflowWindowAggregate;
  cashOutExecutedWindow: ApLiabilitiesSteeringProcessAmount;
};

export function buildBasicSteeringKpiStripReadModel(data: CentralSteeringData): BasicSteeringKpiStripReadModel {
  return {
    arOpen: {
      aggregate: data.ar.openTotal,
      openCount: data.ar.openCount,
    },
    apOpenStockMinor: data.ap.stock.totalOpenMinor,
    cashInWindow: data.cashIn,
    cashOutExecutedWindow: data.ap.executedOutflow,
  };
}
