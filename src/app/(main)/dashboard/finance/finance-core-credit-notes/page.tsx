import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission } from "@/lib/permissions/requirePermission";
import { loadFinanceDocumentCreateOptions } from "@/lib/finance/load-finance-document-create-options.server";
import { loadCustomerViewByIds } from "@/lib/finance/party-view-data.server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { vertriebLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import FinanceCreditNotesClient, { type CreditNoteListRow } from "./FinanceCreditNotesClient";

type CreditNoteRow = {
  id: string;
  credit_note_number: string;
  status: string;
  issue_date: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  reason: string | null;
  customer_id: string | null;
  customers: { name: string } | null;
};

export default async function CreditNotesPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams: Promise<{ ok?: string }>;
  embeddedInHub?: boolean;
}) {
  const params = await searchParams;
  if (!embeddedInHub) {
    redirect(vertriebLegacySearchToHubHref("creditNotes", params));
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);

  const { data } = await supabase
    .schema("finance")
    .from("credit_notes")
    .select(
      "id, credit_note_number, status, issue_date, currency_code, total_net_minor, total_gross_minor, reason, customer_id, customers(name)",
    )
    .order("created_at", { ascending: false });

  const creditNoteRows = (data ?? []) as unknown as CreditNoteRow[];
  const customerViewById = await loadCustomerViewByIds(
    supabase,
    creditNoteRows.map((cn) => cn.customer_id).filter((id): id is string => Boolean(id)),
  );

  const creditNotes: CreditNoteListRow[] = creditNoteRows.map((cn) => ({
    id: cn.id,
    credit_note_number: cn.credit_note_number,
    status: cn.status,
    issue_date: cn.issue_date,
    currency_code: cn.currency_code,
    total_net_minor: cn.total_net_minor,
    total_gross_minor: cn.total_gross_minor,
    reason: cn.reason,
    customer_id: cn.customer_id,
    customer_name: cn.customers?.name ?? null,
  }));

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const canDeleteDrafts = await hasAnyPermission(supabase, ["finance.manage"]);
  const createOptions = canWrite
    ? await loadFinanceDocumentCreateOptions(supabase, { customers: true, invoices: true })
    : { customers: [] };

  return (
    <FinanceCreditNotesClient
      creditNotes={creditNotes}
      customerViewById={customerViewById}
      regionalSettings={regionalSettings}
      ok={params.ok}
      canWrite={canWrite}
      canDeleteDrafts={canDeleteDrafts}
      createOptions={createOptions}
    />
  );
}
