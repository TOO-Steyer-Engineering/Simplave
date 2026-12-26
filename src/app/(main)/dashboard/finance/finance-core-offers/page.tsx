import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission } from "@/lib/permissions/requirePermission";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import { loadCustomerViewByIds } from "@/lib/finance/party-view-data.server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import FinanceOffersClient, { type OfferListRow } from "./FinanceOffersClient";

type OfferRow = {
  id: string;
  offer_number: string;
  status: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  valid_until: string | null;
  revision: number;
  locked_at: string | null;
  created_at: string;
  customer_id: string | null;
  customers: { name: string } | null;
  subject: string | null;
};

export default async function OffersPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{ ok?: string; create?: string }>;
  embeddedInHub?: boolean;
}) {
  const params = await searchParams;
  if (!embeddedInHub) {
    redirect(vertriebLegacySearchToHubHref("offers", params));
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
    .from("offers")
    .select(
      "id, offer_number, status, currency_code, total_net_minor, total_gross_minor, valid_until, revision, locked_at, created_at, customer_id, subject, customers(name)",
    )
    .order("created_at", { ascending: false });

  const offerRows = (data ?? []) as unknown as OfferRow[];
  const customerViewById = await loadCustomerViewByIds(
    supabase,
    offerRows.map((o) => o.customer_id).filter((id): id is string => Boolean(id)),
  );

  const offers: OfferListRow[] = offerRows.map((o) => ({
    id: o.id,
    offer_number: o.offer_number,
    status: o.status,
    currency_code: o.currency_code,
    total_net_minor: o.total_net_minor,
    total_gross_minor: o.total_gross_minor,
    valid_until: o.valid_until,
    revision: o.revision,
    locked_at: o.locked_at,
    created_at: o.created_at,
    customer_id: o.customer_id,
    customer_name: o.customers?.name ?? null,
    subject: o.subject ?? null,
  }));

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const canDeleteDrafts = await hasAnyPermission(supabase, ["finance.manage"]);
  const createOptions = canWrite
    ? await loadFinanceDocumentCreateOptions(supabase, { customers: true })
    : { customers: [] };

  return (
    <FinanceOffersClient
      offers={offers}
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
