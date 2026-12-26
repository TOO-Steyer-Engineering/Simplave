/**
 * Finance Central Steering — komponiert bestehende Domain-Services (Executive-Dashboard-Datenkern, FSML1).
 * Keine Netto-Kennzahlen über Domänen; keine neue Geschäftslogik außer reinen Aggregationen aus Open-Item-Zeilen.
 * Trend-/Vergleichspanel auf der gleichen Route nutzt zusätzlich `loadFinanceTrendComparisonPageData` (siehe central-steering/page.tsx).
 *
 * Basic-KPI-Vertrag der KPI-Leiste: `finance-steering-foundation-basic.ts` → `buildBasicSteeringKpiStripReadModel`.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { OpenItemRow } from "./open-items-service";
import { listOpenItems } from "./open-items-service";
import { loadApLiabilitiesSteeringData, type ApLiabilitiesSteeringData } from "./ap-liabilities-steering-service";
import {
  aggregateOpenAmountCentsByCurrency,
  type OpenAmountMinorByCurrencyAggregate,
  type PaymentInflowWindowAggregate,
} from "./finance-currency-aggregation";
import { getPaymentPeriodTotals } from "./finance-steering";
import type { CentralSteeringQuery } from "./central-steering-query";
import type { ApLiabilitiesSteeringQuery } from "./ap-liabilities-steering-query";

export type CentralSteeringArSnapshot = {
  /** Alle offenen Forderungen (Open Items) */
  openCount: number;
  openTotal: OpenAmountMinorByCurrencyAggregate;
  /** Fällig am Stichtag (due_date === asOf), noch nicht überfällig */
  dueTodayCount: number;
  dueToday: OpenAmountMinorByCurrencyAggregate;
  /** Überfällig zum Stichtag */
  overdueCount: number;
  overdue: OpenAmountMinorByCurrencyAggregate;
  /** Optional: noch nicht fällig (due_date > asOf) */
  notDueYetCount: number;
  notDueYet: OpenAmountMinorByCurrencyAggregate;
  /** Offen ohne Fälligkeitsdatum (due_date NULL) — nicht in due/overdue/not-due-Teilmengen */
  openNoDueDateCount: number;
  openNoDueDate: OpenAmountMinorByCurrencyAggregate;
};

export type CentralSteeringCashInSummary = PaymentInflowWindowAggregate;

export type CentralSteeringData = {
  query: CentralSteeringQuery;
  ar: CentralSteeringArSnapshot;
  ap: ApLiabilitiesSteeringData;
  cashIn: CentralSteeringCashInSummary;
};

/**
 * AR-Snapshot aus kanonischen Open-Item-Zeilen (gleicher Pfad wie listOpenItems).
 */
export function computeArSnapshotFromItems(items: OpenItemRow[], asOf: string): CentralSteeringArSnapshot {
  const dueTodayItems: OpenItemRow[] = [];
  const overdueItems: OpenItemRow[] = [];
  const notDueYetItems: OpenItemRow[] = [];
  const openNoDueDateItems: OpenItemRow[] = [];

  for (const i of items) {
    if (i.is_overdue) {
      overdueItems.push(i);
    } else if (i.due_date === asOf) {
      dueTodayItems.push(i);
    } else if (i.due_date && i.due_date > asOf) {
      notDueYetItems.push(i);
    } else if (!i.due_date) {
      openNoDueDateItems.push(i);
    }
  }

  return {
    openCount: items.length,
    openTotal: aggregateOpenAmountCentsByCurrency(items),
    dueTodayCount: dueTodayItems.length,
    dueToday: aggregateOpenAmountCentsByCurrency(dueTodayItems),
    overdueCount: overdueItems.length,
    overdue: aggregateOpenAmountCentsByCurrency(overdueItems),
    notDueYetCount: notDueYetItems.length,
    notDueYet: aggregateOpenAmountCentsByCurrency(notDueYetItems),
    openNoDueDateCount: openNoDueDateItems.length,
    openNoDueDate: aggregateOpenAmountCentsByCurrency(openNoDueDateItems),
  };
}

function toApQuery(q: CentralSteeringQuery): ApLiabilitiesSteeringQuery {
  return {
    asOf: q.asOf,
    processFrom: q.processFrom,
    processTo: q.processTo,
    vendorId: q.vendorId,
    legalEntityId: q.legalEntityId,
    apStatus: q.apStatus,
  };
}

export async function loadCentralSteeringData(
  supabase: SupabaseClient,
  tenantId: string,
  query: CentralSteeringQuery,
  defaultDisplayCurrencyCode: string
): Promise<CentralSteeringData> {
  const apQuery = toApQuery(query);

  const [arItems, ap, cashInTotals] = await Promise.all([
    listOpenItems(supabase, tenantId, {
      customerId: query.customerId,
      evaluationDate: query.asOf,
      limit: 2000,
    }),
    loadApLiabilitiesSteeringData(supabase, tenantId, apQuery, defaultDisplayCurrencyCode),
    getPaymentPeriodTotals(supabase, tenantId, {
      from: query.processFrom,
      to: query.processTo,
      customerId: query.customerId,
      paymentStatus: "succeeded",
    }),
  ]);

  const ar = computeArSnapshotFromItems(arItems, query.asOf);

  return {
    query,
    ar,
    ap,
    cashIn: cashInTotals,
  };
}
