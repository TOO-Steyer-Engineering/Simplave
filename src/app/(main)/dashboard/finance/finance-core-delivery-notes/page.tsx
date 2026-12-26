import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { buildDeliveryNoteList } from "../_lib/build-finance-hub-document-list";
import FinanceDeliveryNotesClient from "./FinanceDeliveryNotesClient";

export default async function DeliveryNotesListPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const params = searchParams ? await searchParams : {};
  if (!embeddedInHub) {
    redirect(vertriebLegacySearchToHubHref("deliveryNotes", params));
  }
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
    .from("delivery_notes")
    .select("id, delivery_note_number, status, delivery_date, issue_date, shipping_address, customers(name)")
    .order("created_at", { ascending: false });

  const { rows, viewById } = buildDeliveryNoteList(data ?? [], fmt);

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const createOptions = canWrite
    ? await loadFinanceDocumentCreateOptions(supabase, { customers: true, orders: true })
    : { customers: [] };

  return (
    <FinanceDeliveryNotesClient
      rows={rows}
      viewById={viewById}
      canWrite={canWrite}
      createOptions={createOptions}
    />
  );
}
