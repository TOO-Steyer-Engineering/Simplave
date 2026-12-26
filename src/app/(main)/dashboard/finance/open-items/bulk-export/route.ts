import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { toCsv } from "@/lib/hr/employeeRegistry";
import { listOpenItemsByInvoiceIds, OPEN_ITEMS_BULK_ID_LIMIT } from "@/lib/finance/open-items-service";
import { priorityBandForRow } from "@/lib/finance/receivables-priority";
import { getEffectiveLocale, getServerTranslatorForLocale } from "@/i18n/server";

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST: CSV-Export nur für explizit ausgewählte Open-Item-Rechnungs-IDs (serverseitig validiert, kein Mahn-Massenexport).
 */
export async function POST(request: Request) {
  const locale = await getEffectiveLocale();
  const { t } = await getServerTranslatorForLocale(locale);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: t("api.errors.unauthorized") }, { status: 401 });
  }

  const forbidden = await requireAnyPermissionOr403(supabase, [
    "finance.read",
    "finance.write",
    "finance.manage",
  ]);
  if (forbidden) {
    return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const tenantId = profile?.tenant_id as string | undefined;
  if (!tenantId) {
    return NextResponse.json({ error: t("api.errors.forbidden") }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: t("financeOpenItems.bulkExportErrorInvalidJson") }, { status: 400 });
  }

  const rawIds = (body as { invoice_ids?: unknown }).invoice_ids;
  if (!Array.isArray(rawIds)) {
    return NextResponse.json({ error: t("financeOpenItems.bulkExportErrorInvalidBody") }, { status: 400 });
  }

  const invoiceIds = rawIds.map((x) => (typeof x === "string" ? x.trim() : "")).filter(Boolean);
  const requested = [...new Set(invoiceIds)];

  if (requested.length === 0) {
    return NextResponse.json({ error: t("financeOpenItems.bulkExportErrorEmpty") }, { status: 400 });
  }
  if (requested.length > OPEN_ITEMS_BULK_ID_LIMIT) {
    return NextResponse.json({ error: t("financeOpenItems.bulkExportErrorTooMany") }, { status: 400 });
  }
  if (!requested.every((id) => UUID_REGEX.test(id))) {
    return NextResponse.json({ error: t("financeOpenItems.bulkExportErrorInvalidIds") }, { status: 400 });
  }

  const rows = await listOpenItemsByInvoiceIds(supabase, tenantId, requested);
  if (rows.length !== requested.length) {
    return NextResponse.json(
      { error: t("financeOpenItems.bulkExportErrorNotAllOpen") },
      { status: 400 }
    );
  }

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

  for (const r of rows) {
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
  return new NextResponse("\ufeff" + csv + "\n", {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="open_items_selection_export.csv"',
    },
  });
}
