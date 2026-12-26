import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { toCsv } from "@/lib/hr/employeeRegistry";
import { listAccountsPayableItems } from "@/lib/finance/accounts-payable-service";
import type { AccountsPayableStatus } from "@/lib/finance/accounts-payable-types";
import { parseAccountsPayableListQuery } from "@/lib/finance/ap-kpi-service";
import {
  formatFinanceCsvPreamble,
  summarizeAccountsPayableFiltersForExport,
} from "@/lib/finance/csv-export-preamble";
import { loadProjectLabelsByIds } from "@/lib/finance/finance-project-allocation-tenant";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, ["finance.read", "finance.write", "finance.manage"]);
  if (forbidden) return forbidden;

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) return new Response("Forbidden: no tenant", { status: 403 });

  const { searchParams } = new URL(request.url);
  const listQuery = parseAccountsPayableListQuery({
    apOpen: searchParams.get("apOpen") ?? undefined,
    apDueSlice: searchParams.get("apDueSlice") ?? undefined,
    apAging: searchParams.get("apAging") ?? undefined,
  });
  const openLiabilityOnly =
    listQuery.openLiabilityOnly || Boolean(listQuery.dueSlice || listQuery.agingBucket);

  const statusParam = searchParams.get("status") as AccountsPayableStatus | null;
  const validStatuses: AccountsPayableStatus[] = [
    "draft",
    "open",
    "partially_paid",
    "paid",
    "void",
  ];
  const statusFilter =
    statusParam && validStatuses.includes(statusParam) ? statusParam : undefined;

  const asOfParam = searchParams.get("asOf")?.trim();
  const evaluationDate =
    asOfParam && /^\d{4}-\d{2}-\d{2}$/.test(asOfParam) ? asOfParam : undefined;

  const filters = {
    search: searchParams.get("q")?.trim(),
    status: statusFilter,
    limit: 5000,
    openLiabilityOnly,
    dueSlice: listQuery.dueSlice,
    agingBucket: listQuery.agingBucket,
    vendorId: searchParams.get("vendorId") ?? undefined,
    legalEntityId: searchParams.get("legalEntityId") ?? undefined,
    evaluationDate,
  };

  const items = await listAccountsPayableItems(supabase, tenantId, filters);
  const projectIds = [...new Set(items.map((r) => r.projectId).filter((x): x is string => Boolean(x)))];
  const projectLabels = await loadProjectLabelsByIds(supabase, tenantId, projectIds);

  const preamble = formatFinanceCsvPreamble({
    title: "Easy ERP — Accounts payable (vendor liabilities) export",
    contractId: "finance_accounts_payable_list_v1",
    scopeLine:
      "Tenant-scoped rows from listAccountsPayableItems; due/aging relative to evaluationDate (default today UTC).",
    currencyLine:
      "remaining_minor and totals are minor units per row currency_code; mixed-currency rows must not be summed without FX.",
    filterSummary: summarizeAccountsPayableFiltersForExport(filters),
    rowLimitHint: "max 5000 rows per request",
    extraBoundaryLines: [
      "AP stock export only; not vendor payment run execution, not expense receipts, not steering rollups.",
    ],
  });

  const out: string[][] = [
    [
      "id",
      "vendor_id",
      "vendor_name",
      "vendor_invoice_number",
      "due_date",
      "remaining_minor",
      "currency_code",
      "status",
      "legal_entity_id",
      "project_id",
      "project_label",
    ],
  ];

  for (const r of items) {
    const pl = r.projectId ? projectLabels.get(r.projectId) ?? "" : "";
    out.push([
      str(r.id),
      str(r.vendorId),
      str(r.vendorName ?? r.vendorNumber ?? ""),
      str(r.vendorInvoiceNumber),
      str(r.dueDate),
      str(r.remainingMinor),
      str(r.currencyCode),
      str(r.status),
      str(r.legalEntityId ?? ""),
      str(r.projectId ?? ""),
      str(pl),
    ]);
  }

  const csv = toCsv(out, ";");
  return new Response("\ufeff" + preamble + csv + "\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="accounts_payable_export.csv"',
    },
  });
}
