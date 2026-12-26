import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { getEffectiveCompanyContext, toEffectiveBankCardData } from "@/lib/company/effective-context";
import { CreditNoteDetailClient } from "./CreditNoteDetailClient";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

type CreditNoteRow = {
  id: string;
  tenant_id: string;
  credit_note_number: string;
  status: string;
  issue_date: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  invoice_id: string | null;
  reason: string | null;
  notes_internal: string | null;
  legal_entity_id: string | null;
  company_snapshot: unknown;
  created_at: string;
  customers: { id: string; name: string } | null;
};

export default async function CreditNoteDetailPage({
  params,
}: {
  params: Promise<{ creditNoteId: string }>;
}) {
  const { creditNoteId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const canManage = await hasPermission(supabase, "finance.manage");

  const { data: creditNote, error } = await supabase
    .schema("finance")
    .from("credit_notes")
    .select("id, tenant_id, credit_note_number, status, issue_date, currency_code, total_net_minor, total_gross_minor, invoice_id, reason, notes_internal, legal_entity_id, company_snapshot, created_at, customers(id, name)")
    .eq("id", creditNoteId)
    .single();

  if (error || !creditNote) notFound();

  const cn = creditNote as unknown as CreditNoteRow;
  const snapshotPresent = cn.company_snapshot != null;
  const effectiveContext = await getEffectiveCompanyContext({
    tenantId: cn.tenant_id,
    consumer: "credit_note_pdf",
    legalEntityId: cn.legal_entity_id,
    snapshotData: snapshotPresent ? (cn.company_snapshot as Parameters<typeof getEffectiveCompanyContext>[0]["snapshotData"]) : undefined,
  });
  const effectiveBank = toEffectiveBankCardData(effectiveContext);

  const { t } = await getServerTranslator();
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, profile?.tenant_id);

  return (
    <div className="space-y-6">
      <div>
        <ShellPageTitle
          title={`${t("financeCreditNotes.detail.title")} – ${(creditNote as unknown as CreditNoteRow).credit_note_number}`}
        />
      </div>
      <CreditNoteDetailClient
        creditNote={cn}
        canWrite={canWrite}
        canManage={canManage}
        regionalSettings={regionalSettings}
        effectiveBank={
          effectiveBank
            ? {
                resolved: effectiveBank,
                snapshotFrozen: effectiveContext.mode === "snapshot" && !!snapshotPresent,
              }
            : { resolved: null }
        }
      />
    </div>
  );
}
