import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { buildProformaInvoiceList } from "../_lib/build-finance-hub-document-list";
import FinanceProformaInvoicesClient from "./FinanceProformaInvoicesClient";

export default async function ProformaInvoiceListPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);
  const fmt = regionalFormatters(regionalSettings);

  const { data } = await supabase
    .schema("finance")
    .from("proforma_invoices")
    .select("id, proforma_number, status, customer_name, total_amount_minor, currency_code, issue_date, valid_until")
    .order("created_at", { ascending: false });

  const { rows, viewById } = buildProformaInvoiceList(data ?? [], fmt);

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const createOptions = canWrite
    ? await loadFinanceDocumentCreateOptions(supabase, { customers: true })
    : { customers: [] };

  return (
    <FinanceProformaInvoicesClient
      rows={rows}
      viewById={viewById}
      canWrite={canWrite}
      createOptions={createOptions}
    />
  );
}
