import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { shouldRedirectToDashboardForRoleDenial } from "@/lib/server/dev-access-bypass";
import { loadCustomerViewByIds } from "@/lib/finance/party-view-data.server";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import FinanceInvoicesCoreClient, { type InvoiceCoreListRow } from "./FinanceInvoicesCoreClient";

type RoleJoinRow = { roles: { name: string }[] | null };

type InvoiceRow = {
  id: string;
  invoice_number: string;
  status: string;
  invoice_date: string;
  due_date: string | null;
  currency_code: string;
  total_net_minor: number;
  total_tax_minor: number;
  total_gross_minor: number;
  sent_at: string | null;
  created_at: string;
  customer_id: string | null;
  customers: { name: string } | null;
  subject: string | null;
};

export default async function InvoicesPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{ ok?: string; create?: string }>;
  embeddedInHub?: boolean;
}) {
  const params = await searchParams;
  if (!embeddedInHub) {
    redirect(vertriebLegacySearchToHubHref("invoices", params));
  }
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth");

  const roleRes = await supabase.from("user_roles").select("roles(name)").eq("user_id", user.id);
  const roleNames = roleRes.error
    ? []
    : ((roleRes.data ?? []) as unknown as RoleJoinRow[]).flatMap((r) => r.roles ?? []).map((r) => r.name);
  const canAccess =
    roleNames.includes("admin") ||
    roleNames.includes("gf") ||
    roleNames.includes("office") ||
    roleNames.includes("finance");
  if (shouldRedirectToDashboardForRoleDenial(canAccess, user?.email ?? null)) redirect("/dashboard");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);

  const { data } = await supabase
    .schema("finance")
    .from("invoices")
    .select(
      "id, invoice_number, status, invoice_date, due_date, currency_code, total_net_minor, total_tax_minor, total_gross_minor, sent_at, created_at, customer_id, subject, customers(name)",
    )
    .order("created_at", { ascending: false });

  const invoiceRows = (data ?? []) as unknown as InvoiceRow[];
  const customerViewById = await loadCustomerViewByIds(
    supabase,
    invoiceRows.map((inv) => inv.customer_id).filter((id): id is string => Boolean(id)),
  );

  const invoices: InvoiceCoreListRow[] = invoiceRows.map((inv) => ({
    id: inv.id,
    invoice_number: inv.invoice_number,
    status: inv.status,
    invoice_date: inv.invoice_date,
    due_date: inv.due_date,
    currency_code: inv.currency_code,
    total_net_minor: inv.total_net_minor,
    total_tax_minor: inv.total_tax_minor,
    total_gross_minor: inv.total_gross_minor,
    sent_at: inv.sent_at,
    created_at: inv.created_at,
    customer_id: inv.customer_id,
    customer_name: inv.customers?.name ?? null,
    subject: inv.subject ?? null,
  }));

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const canDeleteDrafts = await hasAnyPermission(supabase, ["finance.manage"]);
  const createOptions = canWrite
    ? await loadFinanceDocumentCreateOptions(supabase, { customers: true, orders: true })
    : { customers: [] };

  return (
    <FinanceInvoicesCoreClient
      invoices={invoices}
      customerViewById={customerViewById}
      regionalSettings={regionalSettings}
      ok={params.ok}
      canWrite={canWrite}
      canDeleteDrafts={canDeleteDrafts}
      createOptions={createOptions}
      openCreate={params.create === "1"}
    />
  );
}
