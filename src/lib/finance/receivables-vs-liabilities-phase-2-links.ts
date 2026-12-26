/**
 * Drilldown-URLs für RvL Phase 2 — GET-basiert, teilbar.
 */

import { Routes } from "@/lib/routes";
import type { CentralSteeringQuery } from "./central-steering-query";
import { appendApAccountsPayableListContext } from "./ap-liabilities-steering-query";
import { buildApAgingBucketDrilldownUrl, buildApKpiDrilldownUrl } from "./ap-kpi-service";
import type { AgingBucket, OpenItemsDueSlice } from "./open-items-service";
import type { AccountsPayableAgingBucket } from "./accounts-payable-types";

const ctxFromQuery = (q: CentralSteeringQuery) => ({
  vendorId: q.vendorId,
  legalEntityId: q.legalEntityId,
  asOf: q.asOf,
});

export function buildOpenItemsListHref(
  q: CentralSteeringQuery,
  opts?: { dueSlice?: OpenItemsDueSlice }
): string {
  const p = new URLSearchParams();
  if (q.asOf) p.set("asOf", q.asOf);
  if (q.customerId) p.set("customer", q.customerId);
  if (opts?.dueSlice) p.set("dueSlice", opts.dueSlice);
  const s = p.toString();
  return s ? `${Routes.finance.openItems}?${s}` : Routes.finance.openItems;
}

export function buildOpenItemsAgingHref(q: CentralSteeringQuery, bucket: AgingBucket): string {
  const p = new URLSearchParams();
  if (q.asOf) p.set("asOf", q.asOf);
  if (q.customerId) p.set("customer", q.customerId);
  p.set("aging", bucket);
  return `${Routes.finance.openItems}?${p.toString()}`;
}

export function buildApStockDrilldownHref(
  q: CentralSteeringQuery,
  kpi: "open_liabilities" | "due_today_liabilities" | "overdue_liabilities" | "not_due_liabilities" | "no_due_date_liabilities"
): string {
  return appendApAccountsPayableListContext(buildApKpiDrilldownUrl(kpi), ctxFromQuery(q));
}

export function buildApAgingDrilldownHref(q: CentralSteeringQuery, bucket: AccountsPayableAgingBucket): string {
  return appendApAccountsPayableListContext(buildApAgingBucketDrilldownUrl(bucket), ctxFromQuery(q));
}
