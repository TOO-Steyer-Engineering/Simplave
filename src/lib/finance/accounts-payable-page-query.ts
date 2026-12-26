import { Routes } from "@/lib/routes";
import type {
  AccountsPayableAgingBucket,
  AccountsPayableDueSlice,
  AccountsPayableStatus,
} from "@/lib/finance/accounts-payable-types";
import { AP_LIST_QUERY } from "@/lib/finance/ap-filter-presets";

export type AccountsPayablePageQuery = {
  q?: string;
  status?: AccountsPayableStatus;
  apOpen?: boolean;
  apDueSlice?: AccountsPayableDueSlice;
  apAging?: AccountsPayableAgingBucket;
  vendorId?: string;
  /** `__none__` = ohne Projektzuordnung */
  projectId?: string;
  vendorInvoiceQ?: string;
  sort?: "remaining" | "vendor" | "dueDate" | "invoiceNumber";
  order?: "asc" | "desc";
  legalEntityId?: string;
  asOf?: string;
};

export function buildAccountsPayableHref(query: AccountsPayablePageQuery): string {
  const params = new URLSearchParams();
  if (query.apOpen) params.set(AP_LIST_QUERY.openLiability, "1");
  if (query.apDueSlice) params.set(AP_LIST_QUERY.dueSlice, query.apDueSlice);
  if (query.apAging) params.set(AP_LIST_QUERY.agingBucket, query.apAging);
  if (query.q?.trim()) params.set("q", query.q.trim());
  if (query.status) params.set("status", query.status);
  if (query.vendorId) params.set("vendorId", query.vendorId);
  if (query.projectId) params.set("projectId", query.projectId);
  if (query.vendorInvoiceQ) params.set("vendorInvoiceQ", query.vendorInvoiceQ);
  if (query.sort) params.set("sort", query.sort);
  if (query.order) params.set("order", query.order);
  if (query.legalEntityId) params.set("legalEntityId", query.legalEntityId);
  if (query.asOf) params.set("asOf", query.asOf);
  const qs = params.toString();
  return qs ? `${Routes.finance.accountsPayable}?${qs}` : Routes.finance.accountsPayable;
}

export function buildAccountsPayableExportHref(query: AccountsPayablePageQuery): string {
  const href = buildAccountsPayableHref(query);
  const qs = href.includes("?") ? href.split("?")[1] : "";
  return qs
    ? `${Routes.finance.accountsPayable}/export.csv?${qs}`
    : `${Routes.finance.accountsPayable}/export.csv`;
}

export function accountsPayableFiltersActive(query: AccountsPayablePageQuery): boolean {
  return Boolean(
    query.apOpen ||
      query.apDueSlice ||
      query.apAging ||
      query.q?.trim() ||
      query.status ||
      query.vendorId ||
      query.projectId ||
      query.vendorInvoiceQ ||
      query.sort ||
      query.legalEntityId ||
      query.asOf,
  );
}
