import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission } from "@/lib/permissions/requirePermission";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import { loadCustomerViewByIds } from "@/lib/finance/party-view-data.server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { orderDisplayStatus } from "@/lib/finance/order-status";
import FinanceOrdersClient, { type OrderListRow } from "./FinanceOrdersClient";

type OrderRow = {
  id: string;
  order_number: string;
  status: string;
  sent_at?: string | null;
  order_date: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  offer_id: string | null;
  created_at: string;
  customer_id: string | null;
  customers: { name: string } | null;
  subject: string | null;
};

export default async function OrdersPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{ ok?: string }>;
  embeddedInHub?: boolean;
}) {
  const params = await searchParams;
  if (!embeddedInHub) {
    redirect(vertriebLegacySearchToHubHref("orders", params));
  }
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);

  const { data } = await supabase
    .schema("finance")
    .from("orders")
    .select(
      "id, order_number, status, sent_at, order_date, currency_code, total_net_minor, total_gross_minor, offer_id, created_at, customer_id, subject, customers(name)",
    )
    .order("created_at", { ascending: false });

  const orderRows = (data ?? []) as unknown as OrderRow[];
  const customerViewById = await loadCustomerViewByIds(
    supabase,
    orderRows.map((o) => o.customer_id).filter((id): id is string => Boolean(id)),
  );

  const orders: OrderListRow[] = orderRows.map((o) => ({
    id: o.id,
    order_number: o.order_number,
    status: o.status,
    display_status: orderDisplayStatus(o.status, o.sent_at),
    order_date: o.order_date,
    currency_code: o.currency_code,
    total_net_minor: o.total_net_minor,
    total_gross_minor: o.total_gross_minor,
    offer_id: o.offer_id,
    created_at: o.created_at,
    customer_id: o.customer_id,
    customer_name: o.customers?.name ?? null,
    subject: o.subject ?? null,
  }));

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const createOptions = canWrite
    ? await loadFinanceDocumentCreateOptions(supabase, { customers: true, offers: true })
    : { customers: [] };

  return (
    <FinanceOrdersClient
      orders={orders}
      customerViewById={customerViewById}
      regionalSettings={regionalSettings}
      ok={params.ok}
      canWrite={canWrite}
      createOptions={createOptions}
    />
  );
}
