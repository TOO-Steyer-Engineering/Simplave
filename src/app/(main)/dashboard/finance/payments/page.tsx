import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import { finanzenLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import {
  FinancePaymentsClient,
  type PaymentListRow,
  type PaymentsBrowseQuery,
} from "./FinancePaymentsClient";

const PAYMENT_STATUS_VALUES = ["pending", "succeeded", "failed", "refunded"];

export default async function FinancePaymentsPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{
    status?: string;
    date_from?: string;
    date_to?: string;
  }>;
  embeddedInHub?: boolean;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const params = await searchParams;
  if (!embeddedInHub) {
    redirect(finanzenLegacySearchToHubHref("payments", params));
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);

  const status =
    params.status && PAYMENT_STATUS_VALUES.includes(params.status) ? params.status : "";
  const dateFrom = params.date_from?.trim() ?? "";
  const dateTo = params.date_to?.trim() ?? "";

  let query = supabase
    .from("finance_payments")
    .select(
      "id, amount, currency_code, status, paid_at, created_at, reference, finance_invoices(id, invoice_number, finance_customers(name))"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (status) query = query.eq("status", status);
  if (dateFrom) query = query.gte("paid_at", dateFrom);
  if (dateTo) query = query.lte("paid_at", dateTo);

  const { data: payments, error } = await query;
  const rows = (payments ?? []) as unknown as PaymentListRow[];

  const browseQuery: PaymentsBrowseQuery = { status, dateFrom, dateTo };

  return (
    <FinancePaymentsClient
      payments={rows}
      regionalSettings={regionalSettings}
      browseQuery={browseQuery}
      csvHref={`${Routes.finance.payments}/export.csv`}
      excelHref={`${Routes.finance.payments}/export-excel.csv`}
      errorMessage={error?.message ?? null}
    />
  );
}
