/**
 * FPTRM1: Read-only Projekt-Finanz-Readmodell aus kanonischen Quellen (public.finance_invoices + Projekt-Freigabe).
 * Keine zweite Finanzwahrheit; keine Mutationen.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type FinanceInvoiceStatus =
  | "draft"
  | "sent"
  | "paid"
  | "void"
  | "overdue"
  | "issued"
  | "partial"
  | string;

export type ProjectFinanceApprovalState = "pending" | "approved" | "rejected";

export type ProjectFinanceInvoiceRow = {
  id: string;
  invoice_number: string | null;
  status: FinanceInvoiceStatus;
  total_cents: number;
  currency_code: string;
  issue_date: string | null;
  due_date: string | null;
  customer_name: string | null;
  approval_state: ProjectFinanceApprovalState | null;
};

export type ProjectFinanceKpis = {
  invoice_count: number;
  sum_cents_draft: number;
  sum_cents_sent: number;
  sum_cents_paid: number;
  sum_cents_void: number;
  sum_cents_overdue: number;
  sum_cents_other_status: number;
  /** Konservativ: Summe total_cents für Status sent + overdue (kein Partial ohne Zahlungslage). */
  sum_cents_open_receivables: number;
  approval_pending_count: number;
  approval_approved_count: number;
  approval_rejected_count: number;
};

export type ProjectFinanceReadModel = {
  tenant_id: string;
  project_id: string;
  kpis: ProjectFinanceKpis;
  invoices: ProjectFinanceInvoiceRow[];
  /** Anzahl Projektmitglieder (transparenter Ressourcen-Hinweis, kein Forecast). */
  project_member_count: number | null;
};

export type ProjectFinanceReadModelResult =
  | { ok: true; data: ProjectFinanceReadModel }
  | { ok: false; error: string };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function asString(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

function asNumber(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function invoiceTotalCents(row: Record<string, unknown>): number {
  const cents = asNumber(row.total_cents);
  if (cents != null) return cents;
  const total = asNumber(row.total);
  if (total != null) return Math.round(total * 100);
  return 0;
}

function parseCustomerName(financeCustomers: unknown): string | null {
  if (financeCustomers == null) return null;
  if (Array.isArray(financeCustomers)) {
    const first = financeCustomers[0];
    if (isRecord(first) && typeof first.name === "string") return first.name;
    return null;
  }
  if (isRecord(financeCustomers) && typeof financeCustomers.name === "string") {
    return financeCustomers.name;
  }
  return null;
}

function parseInvoiceRow(raw: unknown): ProjectFinanceInvoiceRow | null {
  if (!isRecord(raw)) return null;
  const id = raw.id;
  if (typeof id !== "string") return null;
  const status = raw.status;
  if (typeof status !== "string") return null;
  const currency = raw.currency_code;
  if (typeof currency !== "string") return null;
  return {
    id,
    invoice_number: asString(raw.invoice_number),
    status,
    total_cents: invoiceTotalCents(raw),
    currency_code: currency,
    issue_date: asString(raw.issue_date),
    due_date: asString(raw.due_date),
    customer_name: parseCustomerName(raw.finance_customers),
    approval_state: null,
  };
}

function isApprovalState(v: unknown): v is ProjectFinanceApprovalState {
  return v === "pending" || v === "approved" || v === "rejected";
}

function parseApprovalRow(raw: unknown): { invoice_id: string; approval_state: ProjectFinanceApprovalState } | null {
  if (!isRecord(raw)) return null;
  const invoiceId = raw.invoice_id;
  const st = raw.approval_state;
  if (typeof invoiceId !== "string" || !isApprovalState(st)) return null;
  return { invoice_id: invoiceId, approval_state: st };
}

/** issued → sent (kanonische Übergänge im Repo gemischt); alles andere außerhalb der Standard-Status → other. */
export function statusBucketForKpi(status: string): "draft" | "sent" | "paid" | "void" | "overdue" | "other" {
  const s = status === "issued" ? "sent" : status;
  if (s === "draft" || s === "sent" || s === "paid" || s === "void" || s === "overdue") {
    return s;
  }
  return "other";
}

/** Reine KPI-Aggregation für Tests und deterministische Logik. */
export function aggregateProjectFinanceKpis(
  rows: Pick<ProjectFinanceInvoiceRow, "status" | "total_cents" | "approval_state">[]
): ProjectFinanceKpis {
  let sum_cents_draft = 0;
  let sum_cents_sent = 0;
  let sum_cents_paid = 0;
  let sum_cents_void = 0;
  let sum_cents_overdue = 0;
  let sum_cents_other_status = 0;
  let approval_pending_count = 0;
  let approval_approved_count = 0;
  let approval_rejected_count = 0;

  for (const r of rows) {
    const c = r.total_cents;
    const bucket = statusBucketForKpi(r.status);
    if (bucket === "draft") sum_cents_draft += c;
    else if (bucket === "sent") sum_cents_sent += c;
    else if (bucket === "paid") sum_cents_paid += c;
    else if (bucket === "void") sum_cents_void += c;
    else if (bucket === "overdue") sum_cents_overdue += c;
    else sum_cents_other_status += c;

    const a = r.approval_state;
    if (a === "pending") approval_pending_count += 1;
    else if (a === "approved") approval_approved_count += 1;
    else if (a === "rejected") approval_rejected_count += 1;
  }

  const sum_cents_open_receivables = sum_cents_sent + sum_cents_overdue;

  return {
    invoice_count: rows.length,
    sum_cents_draft,
    sum_cents_sent,
    sum_cents_paid,
    sum_cents_void,
    sum_cents_overdue,
    sum_cents_other_status,
    sum_cents_open_receivables,
    approval_pending_count,
    approval_approved_count,
    approval_rejected_count,
  };
}

export async function loadProjectFinanceReadModel(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string
): Promise<ProjectFinanceReadModelResult> {
  const { data: invRaw, error: invErr } = await supabase
    .from("finance_invoices")
    .select(
      "id, invoice_number, status, total, total_cents, currency_code, issue_date, due_date, project_id, finance_customers(name)"
    )
    .eq("tenant_id", tenantId)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (invErr) {
    return { ok: false, error: invErr.message };
  }

  const { data: apprRaw, error: apprErr } = await supabase
    .from("finance_invoice_project_approvals")
    .select("invoice_id, approval_state")
    .eq("tenant_id", tenantId)
    .eq("project_id", projectId);

  if (apprErr) {
    return { ok: false, error: apprErr.message };
  }

  const approvalByInvoice = new Map<string, ProjectFinanceApprovalState>();
  for (const row of apprRaw ?? []) {
    const p = parseApprovalRow(row);
    if (p) approvalByInvoice.set(p.invoice_id, p.approval_state);
  }

  const invoices: ProjectFinanceInvoiceRow[] = [];
  for (const raw of invRaw ?? []) {
    const inv = parseInvoiceRow(raw);
    if (!inv) continue;
    inv.approval_state = approvalByInvoice.get(inv.id) ?? null;
    invoices.push(inv);
  }

  const kpis = aggregateProjectFinanceKpis(invoices);

  const { count: memberCount, error: memErr } = await supabase
    .from("project_members")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("project_id", projectId);

  const project_member_count = memErr ? null : typeof memberCount === "number" ? memberCount : null;

  return {
    ok: true,
    data: {
      tenant_id: tenantId,
      project_id: projectId,
      kpis,
      invoices,
      project_member_count,
    },
  };
}
