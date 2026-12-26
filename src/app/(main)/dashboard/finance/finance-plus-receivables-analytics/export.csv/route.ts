/**
 * Finance-Plus Receivables Analytics – CSV-Export (kanonischer Pfad wie UI).
 * Rechte: Finance-Lesezugriff + finance_plus (has_addon_access).
 */

import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { hasAddonAccess } from "@/lib/plus/requireAddonAccess";
import { toCsv } from "@/lib/hr/employeeRegistry";
import { listOpenItems } from "@/lib/finance/open-items-service";
import {
  filterOpenItemsForPlusView,
  getMinAmountSegmentKey,
  parsePlusAnalyticsViewFilters,
  plusAnalyticsFiltersToQueryString,
  priorityBandForRow,
} from "@/lib/finance/receivables-plus-analytics";
import { formatFinanceCsvPreamble } from "@/lib/finance/csv-export-preamble";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const forbidden = await requireAnyPermissionOr403(supabase, [
    "finance.read",
    "finance.write",
    "finance.manage",
  ]);
  if (forbidden) return forbidden;

  if (!(await hasAddonAccess("finance_plus", supabase))) {
    return new Response("Forbidden", { status: 403 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) return new Response("Forbidden: no tenant", { status: 403 });

  const { searchParams } = new URL(request.url);
  const viewFilters = parsePlusAnalyticsViewFilters(searchParams);

  const items = await listOpenItems(supabase, tenantId, { limit: 2000 });
  const rows = filterOpenItemsForPlusView(items, viewFilters);
  const filterQs = plusAnalyticsFiltersToQueryString(viewFilters);

  const preamble = formatFinanceCsvPreamble({
    title: "Easy ERP — Finance Plus receivables analytics export",
    contractId: "finance_plus_receivables_analytics_v1",
    scopeLine:
      "Filtered subset of tenant open items (same filters as UI); not a management or cross-domain summary.",
    currencyLine:
      "open_amount_cents is minor units per row currency_code; segments and sums in UI are per-currency buckets — do not mix ISO codes silently.",
    filterSummary: filterQs.length > 0 ? filterQs : "none",
    rowLimitHint: "source list capped at 2000 invoices before view filters",
    extraBoundaryLines: [
      "Requires finance_plus addon; row-level operational export only.",
    ],
  });

  const out: string[][] = [
    [
      "id",
      "invoice_number",
      "customer_id",
      "customer_name",
      "due_date",
      "open_amount_cents",
      "currency_code",
      "receivables_status",
      "aging_bucket",
      "days_overdue",
      "is_dunning_eligible",
      "min_amount_segment",
      "priority_band",
    ],
  ];

  for (const r of rows) {
    out.push([
      str(r.id),
      str(r.invoice_number),
      str(r.customer_id),
      str(r.customer_name),
      str(r.due_date),
      str(r.open_amount_cents),
      str(r.currency_code),
      str(r.receivables_status),
      str(r.aging_bucket),
      str(r.days_overdue),
      str(r.is_dunning_eligible),
      str(getMinAmountSegmentKey(r.open_amount_cents)),
      str(priorityBandForRow(r)),
    ]);
  }

  const csv = toCsv(out, ";");
  return new Response("\ufeff" + preamble + csv + "\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="receivables_plus_analytics_export.csv"',
    },
  });
}
