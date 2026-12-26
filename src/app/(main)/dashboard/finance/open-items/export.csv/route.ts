import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { toCsv } from "@/lib/hr/employeeRegistry";
import {
  listOpenItems,
  parseOpenItemsDueSlice,
  parseOpenItemsSortMode,
} from "@/lib/finance/open-items-service";
import type { AgingBucket, PriorityBand, ReceivablesStatus } from "@/lib/finance/open-items-service";
import { priorityBandForRow } from "@/lib/finance/receivables-priority";
import {
  formatFinanceCsvPreamble,
  summarizeOpenItemsFiltersForExport,
} from "@/lib/finance/csv-export-preamble";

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
  const asOfParam = searchParams.get("asOf")?.trim();
  const evaluationDate =
    asOfParam && /^\d{4}-\d{2}-\d{2}$/.test(asOfParam) ? asOfParam : undefined;
  const dueSlice = parseOpenItemsDueSlice(searchParams.get("dueSlice") ?? undefined);
  const aging = searchParams.get("aging") as AgingBucket | undefined;
  const validAging = aging && ["current", "1_30", "31_60", "61_90", "90_plus"].includes(aging) ? aging : undefined;
  const status = searchParams.get("status") as ReceivablesStatus | undefined;
  const validStatus = status && ["open", "partial", "overdue"].includes(status) ? status : undefined;
  const minAmountCents =
    searchParams.get("minAmount") != null && searchParams.get("minAmount") !== ""
      ? Math.round(parseFloat(searchParams.get("minAmount")!) * 100)
      : undefined;
  const priorityRaw = searchParams.get("priority");
  const validPriority =
    priorityRaw && ["high", "medium", "low"].includes(priorityRaw) ? (priorityRaw as PriorityBand) : undefined;
  const sortMode = parseOpenItemsSortMode(searchParams.get("sort") ?? undefined) ?? "priority";

  const filters = {
    overdueOnly: searchParams.get("overdue") === "1",
    dunningEligibleOnly: searchParams.get("dunning") === "1",
    search: searchParams.get("q")?.trim(),
    customerId: searchParams.get("customer") || undefined,
    agingBucket: validAging,
    receivablesStatus: validStatus,
    minAmountCents: minAmountCents != null && minAmountCents > 0 ? minAmountCents : undefined,
    priorityBand: validPriority,
    evaluationDate,
    dueSlice,
    limit: 5000,
    sortMode,
  };

  const items = await listOpenItems(supabase, tenantId, filters);

  const preamble = formatFinanceCsvPreamble({
    title: "Easy ERP — Open items (receivables worklist) export",
    contractId: "finance_open_items_v1",
    scopeLine:
      "Tenant-scoped open invoice lines from listOpenItems; aging/due relative to evaluationDate (default today UTC).",
    currencyLine:
      "total_cents and open_amount_cents are minor units per row currency_code; mixed-currency rows must not be summed without FX.",
    filterSummary: summarizeOpenItemsFiltersForExport(filters),
    rowLimitHint: "max 5000 rows per request",
  });

  const out: string[][] = [
    [
      "id",
      "invoice_number",
      "customer_id",
      "customer_name",
      "due_date",
      "total_cents",
      "open_amount_cents",
      "currency_code",
      "receivables_status",
      "aging_bucket",
      "days_overdue",
      "issue_date",
      "is_dunning_eligible",
      "priority_band",
    ],
  ];

  for (const r of items) {
    out.push([
      str(r.id),
      str(r.invoice_number),
      str(r.customer_id),
      str(r.customer_name),
      str(r.due_date),
      str(r.total_cents),
      str(r.open_amount_cents),
      str(r.currency_code),
      str(r.receivables_status),
      str(r.aging_bucket),
      str(r.days_overdue),
      str(r.issue_date),
      str(r.is_dunning_eligible),
      str(priorityBandForRow(r)),
    ]);
  }

  const csv = toCsv(out, ";");
  return new Response("\ufeff" + preamble + csv + "\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="open_items_export.csv"',
    },
  });
}
