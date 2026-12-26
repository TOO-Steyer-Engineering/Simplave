/**
 * Open Items / Receivables – kanonischer Abfragepfad.
 * Siehe docs/finance/OPEN_ITEMS_DEFINITION.md und RECEIVABLES_STATUS_MODEL.md.
 *
 * Datenquellen: public.finance_invoices, public.finance_payments
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeFinanceCurrencyCode } from "./finance-currency-aggregation";
import {
  type PriorityBand,
  type PriorityBandSummary,
  buildPriorityBandSummaries,
  priorityBandForRow,
} from "./receivables-priority";
import { deriveCanonicalDunningEligibility } from "./receivables-dunning-coherence";
import {
  aggregateOpenAmountCentsByCurrency,
  mergeOpenReceivableLines,
  type OpenAmountMinorByCurrencyAggregate,
  type SteeringCurrencyValuationMode,
} from "./finance-currency-aggregation";

export type { PriorityBand, PriorityBandSummary };

/** Receivables-Status (abgeleitet, nicht persistiert). Siehe RECEIVABLES_STATUS_MODEL.md */
export type ReceivablesStatus = "open" | "partial" | "overdue" | "settled";

/** Aging-Bucket. Siehe RECEIVABLES_STATUS_MODEL.md */
export type AgingBucket = "current" | "1_30" | "31_60" | "61_90" | "90_plus";

/** Slice nach Fälligkeit (Stichtag = evaluationDate / UTC-Datum). */
export type OpenItemsDueSlice =
  | "due_today"
  | "overdue"
  /** Fällig innerhalb der nächsten N Kalendertage, strikt nach due_date > asOf (FARW1). */
  | "due_soon"
  | "not_due"
  | "no_due_date";

/** Fenster für {@link OpenItemsDueSlice} `due_soon` (Kalendertage ab evaluationDate, UTC-Datum). */
export const OPEN_ITEMS_DUE_SOON_DAYS = 7;

/**
 * Reihenfolge der Ergebnisliste nach Filterung (FARW2).
 * `priority` = bisheriges Standardverhalten (COLLECTIONS_PRIORITIZATION).
 */
export type OpenItemsSortMode = "priority" | "oldest_due" | "largest_open";

const OPEN_ITEMS_SORT_MODES: readonly OpenItemsSortMode[] = ["priority", "oldest_due", "largest_open"];

export function parseOpenItemsSortMode(raw: string | undefined): OpenItemsSortMode | undefined {
  const t = raw?.trim();
  if (!t) return undefined;
  return OPEN_ITEMS_SORT_MODES.includes(t as OpenItemsSortMode) ? (t as OpenItemsSortMode) : undefined;
}

/** Wendet die gewählte Sortierung auf die gefilterte Liste an (reine Anzeige-/Export-Reihenfolge). */
export function sortOpenItemRows(rows: OpenItemRow[], mode: OpenItemsSortMode | undefined): OpenItemRow[] {
  const m = mode ?? "priority";
  const copy = [...rows];
  if (m === "priority") {
    copy.sort((a, b) => {
      if (a.days_overdue !== b.days_overdue) return b.days_overdue - a.days_overdue;
      return b.open_amount_cents - a.open_amount_cents;
    });
  } else if (m === "oldest_due") {
    copy.sort((a, b) => {
      if (!a.due_date && !b.due_date) return 0;
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return a.due_date.localeCompare(b.due_date);
    });
  } else {
    copy.sort((a, b) => {
      if (a.open_amount_cents !== b.open_amount_cents) return b.open_amount_cents - a.open_amount_cents;
      return b.days_overdue - a.days_overdue;
    });
  }
  return copy;
}

/** Summe und Währung nur wenn alle Zeilen dieselbe `currency_code` haben — sonst `mixedCurrency: true`. */
export function summarizeOpenItemsMonetaryTotals(items: OpenItemRow[]): {
  count: number;
  sumOpenCents: number | null;
  currencyCode: string | null;
  mixedCurrency: boolean;
} {
  const count = items.length;
  if (count === 0) {
    return { count: 0, sumOpenCents: null, currencyCode: null, mixedCurrency: false };
  }
  const first = items[0]!.currency_code;
  if (!items.every((r) => r.currency_code === first)) {
    return { count, sumOpenCents: null, currencyCode: null, mixedCurrency: true };
  }
  return {
    count,
    sumOpenCents: items.reduce((s, r) => s + r.open_amount_cents, 0),
    currencyCode: first,
    mixedCurrency: false,
  };
}

/** Reihenfolge für Aging-Zusammenfassungen (FARW3). */
const AGING_BUCKET_ORDER: readonly AgingBucket[] = [
  "current",
  "1_30",
  "31_60",
  "61_90",
  "90_plus",
];

/** Pro Bucket: Anzahl + Summe nur bei einheitlicher Währung in diesem Bucket (kanonische OpenItemRow-Felder). */
export type OpenItemsAgingSliceSummary = {
  bucket: AgingBucket;
  invoiceCount: number;
  sumOpenCents: number | null;
  currencyCode: string | null;
  mixedCurrency: boolean;
};

export function summarizeOpenItemsByAgingBucket(rows: readonly OpenItemRow[]): OpenItemsAgingSliceSummary[] {
  const byBucket = new Map<AgingBucket, OpenItemRow[]>();
  for (const b of AGING_BUCKET_ORDER) byBucket.set(b, []);
  for (const r of rows) {
    const list = byBucket.get(r.aging_bucket);
    if (list) list.push(r);
  }
  return AGING_BUCKET_ORDER.map((bucket) => {
    const list = byBucket.get(bucket)!;
    const m = summarizeOpenItemsMonetaryTotals(list);
    return {
      bucket,
      invoiceCount: m.count,
      sumOpenCents: m.sumOpenCents,
      currencyCode: m.currencyCode,
      mixedCurrency: m.mixedCurrency,
    };
  });
}

/** Kunde + Währung: keine Querwährungs-Summe. */
export type CustomerOpenExposureRow = {
  customerId: string;
  customerName: string | null;
  currencyCode: string;
  invoiceCount: number;
  sumOpenCents: number;
};

export function topCustomerOpenExposures(
  rows: readonly OpenItemRow[],
  limit: number
): CustomerOpenExposureRow[] {
  const cap = Math.min(Math.max(0, limit), 50);
  type Acc = {
    customerId: string;
    customerName: string | null;
    currencyCode: string;
    sumOpenCents: number;
    invoiceCount: number;
  };
  const map = new Map<string, Acc>();
  for (const r of rows) {
    const k = `${r.customer_id}\t${r.currency_code}`;
    const cur = map.get(k);
    if (cur) {
      cur.sumOpenCents += r.open_amount_cents;
      cur.invoiceCount += 1;
      if (!cur.customerName && r.customer_name) cur.customerName = r.customer_name;
    } else {
      map.set(k, {
        customerId: r.customer_id,
        customerName: r.customer_name,
        currencyCode: r.currency_code,
        sumOpenCents: r.open_amount_cents,
        invoiceCount: 1,
      });
    }
  }
  const out: CustomerOpenExposureRow[] = [...map.values()].map((v) => ({
    customerId: v.customerId,
    customerName: v.customerName,
    currencyCode: v.currencyCode,
    invoiceCount: v.invoiceCount,
    sumOpenCents: v.sumOpenCents,
  }));
  out.sort((a, b) => b.sumOpenCents - a.sumOpenCents);
  return out.slice(0, cap);
}

/** Legacy-Mahnung (finance.dunning_notices) relativ zur Brücken-Zuordnung — nur read-only. */
export type LegacyDunningBridgeClaim =
  | { kind: "unmapped" }
  | { kind: "mapped_no_notice" }
  | { kind: "draft"; noticeId: string }
  | { kind: "sent"; noticeId: string }
  | { kind: "only_closed"; lastStatus: "paid" | "void" };

const OPEN_ITEMS_DUE_SLICES: readonly OpenItemsDueSlice[] = [
  "due_today",
  "overdue",
  "due_soon",
  "not_due",
  "no_due_date",
];

/** Reine Datumsarithmetik für YYYY-MM-DD (UTC). */
export function addUtcDaysToIsoDate(isoYmd: string, days: number): string {
  const parts = isoYmd.split("-").map(Number);
  const y = parts[0]!;
  const mo = parts[1]!;
  const d = parts[2]!;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/**
 * `due_soon`: due_date liegt nach evaluationDate und nicht später als evaluationDate + windowDays.
 */
export function dueDateInDueSoonWindow(
  dueDate: string | null,
  evaluationDate: string,
  windowDays: number
): boolean {
  if (!dueDate || dueDate <= evaluationDate) return false;
  const endInclusive = addUtcDaysToIsoDate(evaluationDate, windowDays);
  return dueDate <= endInclusive;
}

export function parseOpenItemsDueSlice(raw: string | undefined): OpenItemsDueSlice | undefined {
  const t = raw?.trim();
  if (!t) return undefined;
  return OPEN_ITEMS_DUE_SLICES.includes(t as OpenItemsDueSlice) ? (t as OpenItemsDueSlice) : undefined;
}

export type OpenItemRow = {
  id: string;
  invoice_number: string | null;
  customer_id: string;
  customer_name: string | null;
  due_date: string | null;
  total_cents: number;
  open_amount_cents: number;
  currency_code: string;
  is_overdue: boolean;
  issue_date: string | null;
  /** Abgeleiteter Receivables-Status */
  receivables_status: ReceivablesStatus;
  /** Aging-Bucket für Collections-Sicht */
  aging_bucket: AgingBucket;
  /** Tage überfällig (negativ = noch nicht fällig, 0 = heute fällig) */
  days_overdue: number;
  /** Mahnfähig: `deriveCanonicalDunningEligibility` (DUNNING_ELIGIBILITY_V2.md) */
  is_dunning_eligible: boolean;
  /**
   * Optional: read-only Legacy-Dunning-Anzeige über explizite Brücke (Phase 2).
   * Nur gesetzt, wenn die Seite `enrichOpenItemsWithLegacyDunningBridge` aufruft.
   */
  legacy_dunning_bridge?: {
    finance_invoice_id: string | null;
    claim: LegacyDunningBridgeClaim;
  };
};

const EVAL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type OpenItemsFilters = {
  overdueOnly?: boolean;
  /** Nur mahnfähige Fälle (DUNNING_ELIGIBILITY_V2) – gleicher Datenpfad, explizite Operations-Semantik */
  dunningEligibleOnly?: boolean;
  search?: string;
  customerId?: string;
  limit?: number;
  /**
   * Stichtag (YYYY-MM-DD) für Fälligkeit/Überfälligkeit und Aging.
   * Default: heute (UTC). Z. B. Central Steering mit gemeinsamem `asOf`.
   */
  evaluationDate?: string;
  /** Filter nach Receivables-Status */
  receivablesStatus?: ReceivablesStatus;
  /** Filter nach Aging-Bucket */
  agingBucket?: AgingBucket;
  /** Slice nach Fälligkeit (nach evaluationDate) */
  dueSlice?: OpenItemsDueSlice;
  /** Mindestbetrag offen (Cents) */
  minAmountCents?: number;
  /** Collections-Priorität (COLLECTIONS_PRIORITIZATION / receivables-priority) */
  priorityBand?: PriorityBand;
  /** Ergebnisreihenfolge nach Filter (FARW2); Standard `priority`. */
  sortMode?: OpenItemsSortMode;
};

export type OpenItemsAggregates = {
  openCount: number;
  overdueCount: number;
  /**
   * Einheitliche Summe nur bei einer Dokumentwährung im Ergebnis; bei gemischten Währungen `null` (A3).
   */
  sumOpenCents: number | null;
  sumOverdueCents: number | null;
  readonly byCurrency: readonly {
    readonly currencyCode: string;
    readonly sumOpenMinor: number;
    readonly sumOverdueMinor: number;
  }[];
  readonly valuationMode: SteeringCurrencyValuationMode;
};

/** Aging-Bucket (tenant-weit): A3c — gleicher Währungsvertrag wie AR/Dunning; kein stiller Mix. */
export type AgingBucketSummary = {
  bucket: AgingBucket;
  count: number;
} & OpenAmountMinorByCurrencyAggregate;

function deriveReceivablesStatus(
  openCents: number,
  totalCents: number,
  isOverdue: boolean
): ReceivablesStatus {
  if (openCents <= 0) return "settled";
  if (isOverdue) return "overdue";
  if (openCents < totalCents) return "partial";
  return "open";
}

function computeAgingBucket(dueDate: string | null, today: string): AgingBucket {
  if (!dueDate) return "current";
  if (dueDate >= today) return "current";
  const due = new Date(dueDate);
  const t = new Date(today);
  const daysOverdue = Math.floor((t.getTime() - due.getTime()) / (24 * 60 * 60 * 1000));
  if (daysOverdue <= 30) return "1_30";
  if (daysOverdue <= 60) return "31_60";
  if (daysOverdue <= 90) return "61_90";
  return "90_plus";
}

function computeDaysOverdue(dueDate: string | null, today: string): number {
  if (!dueDate || dueDate >= today) return 0;
  const due = new Date(dueDate);
  const t = new Date(today);
  return Math.floor((t.getTime() - due.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * Lädt offene Posten gemäß OPEN_ITEMS_DEFINITION.md und RECEIVABLES_STATUS_MODEL.md.
 */
export async function listOpenItems(
  supabase: SupabaseClient,
  tenantId: string,
  filters: OpenItemsFilters = {}
): Promise<OpenItemRow[]> {
  const today =
    filters.evaluationDate && EVAL_DATE_RE.test(filters.evaluationDate)
      ? filters.evaluationDate
      : new Date().toISOString().slice(0, 10);
  const limit = Math.min(filters.limit ?? 500, 1000);

  let query = supabase
    .from("finance_invoices")
    .select(
      "id, invoice_number, customer_id, due_date, total_cents, currency_code, issue_date, finance_customers(name)"
    )
    .eq("tenant_id", tenantId)
    .eq("status", "sent")
    .order("due_date", { ascending: true, nullsFirst: true })
    .limit(limit * 2);

  if (filters.customerId) {
    query = query.eq("customer_id", filters.customerId);
  }

  const { data: invoices } = await query;

  if (!invoices?.length) return [];

  const { data: payments } = await supabase
    .from("finance_payments")
    .select("invoice_id, amount, status")
    .eq("tenant_id", tenantId)
    .eq("status", "succeeded")
    .not("invoice_id", "is", null);

  const paidByInvoice = new Map<string, number>();
  for (const p of payments ?? []) {
    const invId = p.invoice_id as string;
    const cents = Math.round((p.amount ?? 0) * 100);
    paidByInvoice.set(invId, (paidByInvoice.get(invId) ?? 0) + cents);
  }

  type Inv = (typeof invoices)[0];
  const customerName = (inv: Inv) => {
    const c = inv.finance_customers;
    if (!c) return null;
    return Array.isArray(c) ? c[0]?.name ?? null : (c as { name?: string })?.name ?? null;
  };

  let rows: OpenItemRow[] = invoices.map((inv) => {
    const totalCents = inv.total_cents ?? 0;
    const paidCents = paidByInvoice.get(inv.id) ?? 0;
    const openCents = Math.max(0, totalCents - paidCents);
    const isOverdue = !!(inv.due_date && inv.due_date < today);
    const receivablesStatus = deriveReceivablesStatus(openCents, totalCents, isOverdue);
    const agingBucket = computeAgingBucket(inv.due_date, today);
    const daysOverdue = computeDaysOverdue(inv.due_date, today);

    const isDunningEligible = deriveCanonicalDunningEligibility(isOverdue, openCents);

    return {
      id: inv.id,
      invoice_number: inv.invoice_number,
      customer_id: inv.customer_id,
      customer_name: customerName(inv),
      due_date: inv.due_date,
      total_cents: totalCents,
      open_amount_cents: openCents,
      currency_code: normalizeFinanceCurrencyCode(inv.currency_code),
      is_overdue: isOverdue,
      issue_date: inv.issue_date,
      receivables_status: receivablesStatus,
      aging_bucket: agingBucket,
      days_overdue: daysOverdue,
      is_dunning_eligible: isDunningEligible,
    };
  });

  rows = rows.filter((r) => r.open_amount_cents > 0 && r.receivables_status !== "settled");

  if (filters.overdueOnly) {
    rows = rows.filter((r) => r.is_overdue);
  }
  if (filters.dunningEligibleOnly) {
    rows = rows.filter((r) => r.is_dunning_eligible);
  }
  if (filters.receivablesStatus) {
    rows = rows.filter((r) => r.receivables_status === filters.receivablesStatus);
  }
  if (filters.dueSlice) {
    const ds = filters.dueSlice;
    if (ds === "due_today") {
      rows = rows.filter((r) => r.due_date === today && !r.is_overdue);
    } else if (ds === "overdue") {
      rows = rows.filter((r) => r.is_overdue);
    } else if (ds === "due_soon") {
      rows = rows.filter((r) =>
        dueDateInDueSoonWindow(r.due_date, today, OPEN_ITEMS_DUE_SOON_DAYS)
      );
    } else if (ds === "not_due") {
      rows = rows.filter((r) => !!(r.due_date && r.due_date > today));
    } else if (ds === "no_due_date") {
      rows = rows.filter((r) => !r.due_date);
    }
  }
  if (filters.agingBucket) {
    rows = rows.filter((r) => r.aging_bucket === filters.agingBucket);
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        (r.invoice_number ?? "").toLowerCase().includes(q) ||
        (r.customer_name ?? "").toLowerCase().includes(q)
    );
  }
  if (filters.minAmountCents != null && filters.minAmountCents > 0) {
    rows = rows.filter((r) => r.open_amount_cents >= filters.minAmountCents!);
  }
  if (filters.priorityBand) {
    const p = filters.priorityBand;
    rows = rows.filter((r) => priorityBandForRow(r) === p);
  }

  rows = sortOpenItemRows(rows, filters.sortMode);

  return rows.slice(0, limit);
}

/** Max. Anzahl Rechnungs-IDs pro servervalidiertem Bulk-Export (Auswahl). */
export const OPEN_ITEMS_BULK_ID_LIMIT = 500;

/**
 * Lädt offene Posten nur für explizite Rechnungs-IDs (Tenant, status=sent, Restbetrag > 0).
 * Reihenfolge entspricht `invoiceIds` (ohne Duplikate). Fehlt eine ID oder ist nicht „open item“,
 * liefert die Funktion eine kürzere Liste – der Aufrufer soll prüfen `length === deduped.length`.
 */
export async function listOpenItemsByInvoiceIds(
  supabase: SupabaseClient,
  tenantId: string,
  invoiceIds: string[]
): Promise<OpenItemRow[]> {
  const today = new Date().toISOString().slice(0, 10);
  const requested = [...new Set(invoiceIds.filter(Boolean))];
  if (requested.length === 0) return [];
  if (requested.length > OPEN_ITEMS_BULK_ID_LIMIT) {
    return [];
  }

  const chunkSize = 80;
  type Inv = {
    id: string;
    invoice_number: string | null;
    customer_id: string;
    due_date: string | null;
    total_cents: number | null;
    currency_code: string | null;
    issue_date: string | null;
    finance_customers: unknown;
  };

  const invoices: Inv[] = [];
  for (let i = 0; i < requested.length; i += chunkSize) {
    const chunk = requested.slice(i, i + chunkSize);
    const { data } = await supabase
      .from("finance_invoices")
      .select(
        "id, invoice_number, customer_id, due_date, total_cents, currency_code, issue_date, finance_customers(name)"
      )
      .eq("tenant_id", tenantId)
      .eq("status", "sent")
      .in("id", chunk);
    if (data?.length) invoices.push(...(data as Inv[]));
  }

  if (invoices.length === 0) return [];

  const { data: payments } = await supabase
    .from("finance_payments")
    .select("invoice_id, amount, status")
    .eq("tenant_id", tenantId)
    .eq("status", "succeeded")
    .in("invoice_id", requested);

  const paidByInvoice = new Map<string, number>();
  for (const p of payments ?? []) {
    const invId = p.invoice_id as string;
    const cents = Math.round((p.amount ?? 0) * 100);
    paidByInvoice.set(invId, (paidByInvoice.get(invId) ?? 0) + cents);
  }

  const customerName = (inv: Inv) => {
    const c = inv.finance_customers;
    if (!c) return null;
    return Array.isArray(c) ? c[0]?.name ?? null : (c as { name?: string })?.name ?? null;
  };

  const byId = new Map<string, OpenItemRow>();
  for (const inv of invoices) {
    const totalCents = inv.total_cents ?? 0;
    const paidCents = paidByInvoice.get(inv.id) ?? 0;
    const openCents = Math.max(0, totalCents - paidCents);
    const isOverdue = !!(inv.due_date && inv.due_date < today);
    const receivablesStatus = deriveReceivablesStatus(openCents, totalCents, isOverdue);
    const agingBucket = computeAgingBucket(inv.due_date, today);
    const daysOverdue = computeDaysOverdue(inv.due_date, today);
    const isDunningEligible = deriveCanonicalDunningEligibility(isOverdue, openCents);

    if (openCents <= 0 || receivablesStatus === "settled") continue;

    byId.set(inv.id, {
      id: inv.id,
      invoice_number: inv.invoice_number,
      customer_id: inv.customer_id,
      customer_name: customerName(inv),
      due_date: inv.due_date,
      total_cents: totalCents,
      open_amount_cents: openCents,
      currency_code: normalizeFinanceCurrencyCode(inv.currency_code),
      is_overdue: isOverdue,
      issue_date: inv.issue_date,
      receivables_status: receivablesStatus,
      aging_bucket: agingBucket,
      days_overdue: daysOverdue,
      is_dunning_eligible: isDunningEligible,
    });
  }

  const ordered: OpenItemRow[] = [];
  for (const id of requested) {
    const row = byId.get(id);
    if (row) ordered.push(row);
  }
  return ordered;
}

/**
 * Aggregate für KPI-Karten.
 */
export async function getOpenItemsAggregates(
  supabase: SupabaseClient,
  tenantId: string
): Promise<OpenItemsAggregates> {
  const items = await listOpenItems(supabase, tenantId, { limit: 2000 });
  const merged = mergeOpenReceivableLines(items);
  return {
    openCount: merged.openCount,
    overdueCount: merged.overdueCount,
    sumOpenCents: merged.unifiedOpenMinor,
    sumOverdueCents: merged.unifiedOverdueMinor,
    byCurrency: merged.byCurrency,
    valuationMode: merged.valuationMode,
  };
}

/**
 * KPI-Aggregate fuer gefilterte Steering-Ansicht (kanonischer Pfad = listOpenItems).
 */
export async function getOpenItemsAggregatesForFilters(
  supabase: SupabaseClient,
  tenantId: string,
  filters: Pick<OpenItemsFilters, "customerId" | "receivablesStatus" | "evaluationDate">
): Promise<OpenItemsAggregates> {
  const items = await listOpenItems(supabase, tenantId, {
    customerId: filters.customerId,
    receivablesStatus: filters.receivablesStatus,
    evaluationDate: filters.evaluationDate,
    limit: 2000,
  });
  const merged = mergeOpenReceivableLines(items);
  return {
    openCount: merged.openCount,
    overdueCount: merged.overdueCount,
    sumOpenCents: merged.unifiedOpenMinor,
    sumOverdueCents: merged.unifiedOverdueMinor,
    byCurrency: merged.byCurrency,
    valuationMode: merged.valuationMode,
  };
}

export type DunningEligibleSummary = {
  eligibleCount: number;
} & OpenAmountMinorByCurrencyAggregate;

/** Mahnfaehige Faelle (Operations) – gefiltert, gleicher Datenpfad wie listOpenItems. */
export async function getDunningEligibleAggregatesForFilters(
  supabase: SupabaseClient,
  tenantId: string,
  filters: Pick<OpenItemsFilters, "customerId">
): Promise<DunningEligibleSummary> {
  const items = await listOpenItems(supabase, tenantId, {
    customerId: filters.customerId,
    dunningEligibleOnly: true,
    limit: 2000,
  });
  // A3b: währungsgetreu wie AR-Snapshot; unifiedSumMinor null bei mixed_without_total (keine stille Einheitssumme).
  return aggregateDunningEligibleFromItems(items);
}

/** Status-Slice (tenant-weit): A3c — währungsgetreu aggregiert. */
export type ReceivablesStatusSummary = {
  status: ReceivablesStatus;
  count: number;
} & OpenAmountMinorByCurrencyAggregate;

/**
 * Status-Zusammenfassung aus bereits geladenen Open-Item-Zeilen (kein zweiter DB-Pfad).
 */
export function aggregateReceivablesStatusFromItems(items: OpenItemRow[]): ReceivablesStatusSummary[] {
  const statuses: ReceivablesStatus[] = ["open", "partial", "overdue"];
  const byStatus = new Map<ReceivablesStatus, OpenItemRow[]>();
  for (const s of statuses) {
    byStatus.set(s, []);
  }
  for (const item of items) {
    const list = byStatus.get(item.receivables_status);
    if (list) list.push(item);
  }
  return statuses.map((status) => {
    const list = byStatus.get(status)!;
    const monetary = aggregateOpenAmountCentsByCurrency(list);
    return {
      status,
      count: list.length,
      ...monetary,
    };
  });
}

/**
 * Status-Zusammenfassung für Receivables-Reporting.
 */
export async function getReceivablesStatusSummary(
  supabase: SupabaseClient,
  tenantId: string
): Promise<ReceivablesStatusSummary[]> {
  const items = await listOpenItems(supabase, tenantId, { limit: 2000 });
  return aggregateReceivablesStatusFromItems(items);
}

export function aggregateAgingBucketsFromItems(items: OpenItemRow[]): AgingBucketSummary[] {
  const buckets: AgingBucket[] = ["current", "1_30", "31_60", "61_90", "90_plus"];
  const byBucket = new Map<AgingBucket, OpenItemRow[]>();
  for (const b of buckets) {
    byBucket.set(b, []);
  }
  for (const item of items) {
    const list = byBucket.get(item.aging_bucket);
    if (list) list.push(item);
  }
  return buckets.map((bucket) => {
    const list = byBucket.get(bucket)!;
    const monetary = aggregateOpenAmountCentsByCurrency(list);
    return {
      bucket,
      count: list.length,
      ...monetary,
    };
  });
}

/**
 * Aging-Buckets für Collections-Sicht. Zentral berechnet.
 */
export async function getAgingBuckets(
  supabase: SupabaseClient,
  tenantId: string
): Promise<AgingBucketSummary[]> {
  const items = await listOpenItems(supabase, tenantId, { limit: 2000 });
  return aggregateAgingBucketsFromItems(items);
}

export function aggregateDunningEligibleFromItems(items: OpenItemRow[]): DunningEligibleSummary {
  const eligible = items.filter((i) => i.is_dunning_eligible);
  const monetary = aggregateOpenAmountCentsByCurrency(eligible);
  return {
    eligibleCount: eligible.length,
    ...monetary,
  };
}

/**
 * Mahnfähige Fälle gemäß DUNNING_ELIGIBILITY_V2.md.
 */
export async function getDunningEligibleSummary(
  supabase: SupabaseClient,
  tenantId: string
): Promise<DunningEligibleSummary> {
  const items = await listOpenItems(supabase, tenantId, { limit: 2000 });
  return aggregateDunningEligibleFromItems(items);
}

/**
 * Triage-Summen (hoch/mittel/niedrig) für alle offenen Posten – gleicher Datenpfad wie listOpenItems.
 */
export async function getPriorityBandSummariesForTenant(
  supabase: SupabaseClient,
  tenantId: string
): Promise<PriorityBandSummary[]> {
  const items = await listOpenItems(supabase, tenantId, { limit: 2000 });
  return buildPriorityBandSummaries(items);
}
