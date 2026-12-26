/**
 * Cash-In vs Cash-Out Phase 2 — komponiert bestehende Services, keine neue Geschäftslogik.
 * Kein Netto-KPI; keine Vermischung der Bewegungskonzepte.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CentralSteeringQuery } from "./central-steering-query";
import type { ApLiabilitiesSteeringQuery } from "./ap-liabilities-steering-query";
import {
  loadApLiabilitiesSteeringData,
  type ApLiabilitiesSteeringProcessAmount,
} from "./ap-liabilities-steering-service";
import type { PaymentInflowWindowAggregate } from "./finance-currency-aggregation";
import { getPaymentPeriodTotals } from "./finance-steering";

export type CashInVsCashOutPhase2Data = {
  query: CentralSteeringQuery;
  /** Ausgeführte Zahlungseingänge: finance_payments.paid_at (siehe finance-steering, A3 währungsgetreu) */
  cashInExecuted: PaymentInflowWindowAggregate;
  cashOutExecuted: ApLiabilitiesSteeringProcessAmount;
  plannedOutflow: ApLiabilitiesSteeringProcessAmount;
  expensesRecorded: ApLiabilitiesSteeringProcessAmount;
};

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

export async function loadCashInVsCashOutPhase2Data(
  supabase: SupabaseClient,
  tenantId: string,
  query: CentralSteeringQuery,
  defaultDisplayCurrencyCode: string
): Promise<CashInVsCashOutPhase2Data> {
  const apQuery = toApQuery(query);
  const [cashInTotals, ap] = await Promise.all([
    getPaymentPeriodTotals(supabase, tenantId, {
      from: query.processFrom,
      to: query.processTo,
      customerId: query.customerId,
      paymentStatus: "succeeded",
    }),
    loadApLiabilitiesSteeringData(supabase, tenantId, apQuery, defaultDisplayCurrencyCode),
  ]);

  return {
    query,
    cashInExecuted: cashInTotals,
    cashOutExecuted: ap.executedOutflow,
    plannedOutflow: ap.plannedOutflow,
    expensesRecorded: ap.expensesRecorded,
  };
}
