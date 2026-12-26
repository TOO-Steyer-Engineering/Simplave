/**
 * Kanonischer Lesepfad für Lieferanten-Verbindlichkeiten (public.finance_accounts_payable).
 * Keine Vermischung mit Vendor Payment Runs, Expense Receipts oder AR (open-items-service).
 *
 * KPI-/Drilldown-Semantik (Bestand vs. Prozess): siehe `ap-kpi-definitions.ts` und
 * docs/finance/AP_KPI_DEFINITIONS.md — nicht aus Zahlungsläufen ableiten.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeFinanceCurrencyCode } from "./finance-currency-aggregation";
import type {
  AccountsPayableAggregateOptions,
  AccountsPayableAggregates,
  AccountsPayableAgingBucket,
  AccountsPayableAgingSummary,
  AccountsPayableDueSlice,
  AccountsPayableFilters,
  AccountsPayableRow,
  AccountsPayableStatus,
} from "./accounts-payable-types";
import { parseIsoDateOrNull } from "./receivables-vs-liabilities-foundation";

const LIABILITY_STATUSES: AccountsPayableStatus[] = ["open", "partially_paid"];

function isLiabilityStatus(s: AccountsPayableStatus): boolean {
  return LIABILITY_STATUSES.includes(s);
}

/** Für Aggregate: Posten mit offenem Restbetrag und buchungsrelevantem Status. */
export function isOpenLiabilityRow(
  status: AccountsPayableStatus,
  remainingMinor: number
): boolean {
  if (remainingMinor <= 0) return false;
  return isLiabilityStatus(status);
}

export function accountsPayableOpenCurrencyCodes(
  rows: Pick<AccountsPayableRow, "currencyCode" | "status" | "remainingMinor">[],
): string[] {
  const codes = new Set<string>();
  for (const row of rows) {
    if (!isOpenLiabilityRow(row.status, row.remainingMinor)) continue;
    const code = row.currencyCode?.trim();
    if (code) codes.add(code);
  }
  return [...codes].sort();
}

/**
 * Zerlegung nach Fälligkeit (Stichtag `today` als YYYY-MM-DD).
 * - not_due: gültiges due_date > today
 * - due_today: due_date === today
 * - overdue: gültiges due_date < today
 * - no_due_date: kein gültiges due_date — nicht als überfällig behandeln
 */
export function classifyAccountsPayableDueSlice(
  dueDate: string,
  today: string
): AccountsPayableDueSlice {
  const d = parseIsoDateOrNull(dueDate);
  if (d === null) return "no_due_date";
  if (d > today) return "not_due";
  if (d === today) return "due_today";
  return "overdue";
}

/** Aging-Bucket für überfällige Posten (dueDate < today). */
export function computeAccountsPayableOverdueAgingBucket(
  dueDate: string,
  today: string
): AccountsPayableAgingBucket {
  const d = parseIsoDateOrNull(dueDate);
  if (d === null) return "current";
  if (d >= today) return "current";
  const due = new Date(d + "T12:00:00.000Z");
  const t = new Date(today + "T12:00:00.000Z");
  const daysOverdue = Math.floor((t.getTime() - due.getTime()) / (24 * 60 * 60 * 1000));
  if (daysOverdue <= 30) return "1_30";
  if (daysOverdue <= 60) return "31_60";
  if (daysOverdue <= 90) return "61_90";
  return "90_plus";
}

/**
 * Aging für offene Verbindlichkeit: ohne gültiges Fälligkeitsdatum → „current“ (wie AR ohne due_date).
 */
export function accountsPayableAgingBucketForOpenLiabilityRow(
  dueDate: string,
  today: string
): AccountsPayableAgingBucket {
  const d = parseIsoDateOrNull(dueDate);
  if (d === null) return "current";
  if (d >= today) return "current";
  return computeAccountsPayableOverdueAgingBucket(dueDate, today);
}

function mapDbRow(
  r: Record<string, unknown>,
  vendorName: string | null,
  vendorNumber: string | null
): AccountsPayableRow {
  return {
    id: String(r.id),
    tenantId: String(r.tenant_id),
    legalEntityId: r.legal_entity_id ? String(r.legal_entity_id) : null,
    vendorId: String(r.vendor_id),
    vendorInvoiceNumber: String(r.vendor_invoice_number ?? ""),
    issueDate: String(r.issue_date ?? ""),
    dueDate: String(r.due_date ?? ""),
    currencyCode: normalizeFinanceCurrencyCode(r.currency_code as string | null | undefined),
    subtotalMinor: Number(r.subtotal_minor ?? 0),
    taxMinor: Number(r.tax_minor ?? 0),
    totalMinor: Number(r.total_minor ?? 0),
    paidMinor: Number(r.paid_minor ?? 0),
    remainingMinor: Number(r.remaining_minor ?? 0),
    status: r.status as AccountsPayableStatus,
    sourceType: r.source_type ? String(r.source_type) : null,
    sourceDocumentId: r.source_document_id ? String(r.source_document_id) : null,
    notes: r.notes ? String(r.notes) : null,
    createdAt: String(r.created_at ?? ""),
    updatedAt: String(r.updated_at ?? ""),
    vendorName,
    vendorNumber,
    projectId: r.project_id ? String(r.project_id) : null,
  };
}

const AGING_BUCKETS: AccountsPayableAgingBucket[] = [
  "current",
  "1_30",
  "31_60",
  "61_90",
  "90_plus",
];

export async function listAccountsPayableItems(
  supabase: SupabaseClient,
  tenantId: string,
  filters: AccountsPayableFilters = {}
): Promise<AccountsPayableRow[]> {
  const limit = Math.min(filters.limit ?? 500, 2000);

  let q = supabase
    .from("finance_accounts_payable")
    .select(
      "id, tenant_id, legal_entity_id, vendor_id, project_id, vendor_invoice_number, issue_date, due_date, currency_code, subtotal_minor, tax_minor, total_minor, paid_minor, remaining_minor, status, source_type, source_document_id, notes, created_at, updated_at"
    )
    .eq("tenant_id", tenantId)
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(limit * 2);

  if (filters.vendorId) q = q.eq("vendor_id", filters.vendorId);
  if (filters.legalEntityId) q = q.eq("legal_entity_id", filters.legalEntityId);
  if (filters.projectId === "__none__") q = q.is("project_id", null);
  else if (filters.projectId) q = q.eq("project_id", filters.projectId);
  if (filters.status) q = q.eq("status", filters.status);
  if (filters.dueFrom) q = q.gte("due_date", filters.dueFrom);
  if (filters.dueTo) q = q.lte("due_date", filters.dueTo);

  const { data, error } = await q;
  if (error) {
    console.error("listAccountsPayableItems", error);
    return [];
  }

  const rows = (data ?? []) as Record<string, unknown>[];
  const vendorIds = [...new Set(rows.map((r) => String(r.vendor_id)))];
  const vendorMap = new Map<string, { name: string | null; vendor_number: string | null }>();
  if (vendorIds.length > 0) {
    const { data: vendors } = await supabase
      .schema("finance")
      .from("vendors")
      .select("id, name, vendor_number")
      .in("id", vendorIds);
    for (const v of vendors ?? []) {
      const row = v as { id: string; name: string | null; vendor_number: string | null };
      vendorMap.set(row.id, { name: row.name, vendor_number: row.vendor_number });
    }
  }

  let out = rows.map((r) => {
    const v = vendorMap.get(String(r.vendor_id));
    return mapDbRow(r, v?.name ?? null, v?.vendor_number ?? null);
  });

  const today = filters.evaluationDate ?? new Date().toISOString().slice(0, 10);

  if (filters.openLiabilityOnly) {
    out = out.filter((row) => isOpenLiabilityRow(row.status, row.remainingMinor));
  }

  if (filters.dueSlice) {
    out = out.filter((row) => {
      if (!isOpenLiabilityRow(row.status, row.remainingMinor)) return false;
      return classifyAccountsPayableDueSlice(row.dueDate, today) === filters.dueSlice;
    });
  }

  if (filters.agingBucket) {
    out = out.filter((row) => {
      if (!isOpenLiabilityRow(row.status, row.remainingMinor)) return false;
      const bucket = accountsPayableAgingBucketForOpenLiabilityRow(row.dueDate, today);
      return bucket === filters.agingBucket;
    });
  }

  if (filters.search?.trim()) {
    const s = filters.search.trim().toLowerCase();
    out = out.filter(
      (row) =>
        row.vendorInvoiceNumber.toLowerCase().includes(s) ||
        (row.vendorName ?? "").toLowerCase().includes(s) ||
        (row.vendorNumber ?? "").toLowerCase().includes(s)
    );
  }

  if (filters.vendorInvoiceQ?.trim()) {
    const inv = filters.vendorInvoiceQ.trim().toLowerCase();
    out = out.filter((row) => row.vendorInvoiceNumber.toLowerCase() === inv);
  }

  return out.slice(0, limit);
}

export function reduceAccountsPayableAggregates(
  rows: Pick<AccountsPayableRow, "dueDate" | "remainingMinor" | "status">[],
  today: string
): AccountsPayableAggregates {
  let openTotalMinor = 0;
  let dueTodayTotalMinor = 0;
  let overdueTotalMinor = 0;
  let noDueDateTotalMinor = 0;
  let openCount = 0;
  let dueTodayCount = 0;
  let overdueCount = 0;
  let noDueDateCount = 0;

  for (const row of rows) {
    if (!isOpenLiabilityRow(row.status, row.remainingMinor)) continue;
    const slice = classifyAccountsPayableDueSlice(row.dueDate, today);
    if (slice === "not_due") {
      openTotalMinor += row.remainingMinor;
      openCount += 1;
    } else if (slice === "due_today") {
      dueTodayTotalMinor += row.remainingMinor;
      dueTodayCount += 1;
    } else if (slice === "no_due_date") {
      noDueDateTotalMinor += row.remainingMinor;
      noDueDateCount += 1;
    } else {
      overdueTotalMinor += row.remainingMinor;
      overdueCount += 1;
    }
  }

  return {
    openTotalMinor,
    dueTodayTotalMinor,
    overdueTotalMinor,
    noDueDateTotalMinor,
    openCount,
    dueTodayCount,
    overdueCount,
    noDueDateCount,
  };
}

export async function getAccountsPayableAggregates(
  supabase: SupabaseClient,
  tenantId: string,
  options?: AccountsPayableAggregateOptions
): Promise<AccountsPayableAggregates> {
  const today = options?.evaluationDate ?? new Date().toISOString().slice(0, 10);
  const rows = await listAccountsPayableItems(supabase, tenantId, {
    limit: 5000,
    vendorId: options?.vendorId,
    legalEntityId: options?.legalEntityId,
    status: options?.status,
  });
  return reduceAccountsPayableAggregates(rows, today);
}

export function reduceAccountsPayableAgingSummary(
  rows: Pick<AccountsPayableRow, "dueDate" | "remainingMinor" | "status">[],
  today: string
): AccountsPayableAgingSummary[] {
  const acc = new Map<AccountsPayableAgingBucket, { count: number; sum: number }>();
  for (const b of AGING_BUCKETS) acc.set(b, { count: 0, sum: 0 });

  for (const row of rows) {
    if (!isOpenLiabilityRow(row.status, row.remainingMinor)) continue;
    const bucket = accountsPayableAgingBucketForOpenLiabilityRow(row.dueDate, today);
    const cur = acc.get(bucket)!;
    cur.count += 1;
    cur.sum += row.remainingMinor;
  }

  return AGING_BUCKETS.map((bucket) => {
    const v = acc.get(bucket)!;
    return { bucket, count: v.count, sumRemainingMinor: v.sum };
  });
}

export async function getAccountsPayableAgingSummary(
  supabase: SupabaseClient,
  tenantId: string,
  options?: AccountsPayableAggregateOptions
): Promise<AccountsPayableAgingSummary[]> {
  const today = options?.evaluationDate ?? new Date().toISOString().slice(0, 10);
  const rows = await listAccountsPayableItems(supabase, tenantId, {
    limit: 5000,
    vendorId: options?.vendorId,
    legalEntityId: options?.legalEntityId,
    status: options?.status,
  });
  return reduceAccountsPayableAgingSummary(rows, today);
}

export async function getAccountsPayableById(
  supabase: SupabaseClient,
  tenantId: string,
  id: string
): Promise<AccountsPayableRow | null> {
  const { data, error } = await supabase
    .from("finance_accounts_payable")
    .select(
      "id, tenant_id, legal_entity_id, vendor_id, project_id, vendor_invoice_number, issue_date, due_date, currency_code, subtotal_minor, tax_minor, total_minor, paid_minor, remaining_minor, status, source_type, source_document_id, notes, created_at, updated_at"
    )
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  const r = data as Record<string, unknown>;
  const { data: vendor } = await supabase
    .schema("finance")
    .from("vendors")
    .select("name, vendor_number")
    .eq("id", r.vendor_id as string)
    .maybeSingle();
  const v = vendor as { name: string | null; vendor_number: string | null } | null;
  return mapDbRow(r, v?.name ?? null, v?.vendor_number ?? null);
}
