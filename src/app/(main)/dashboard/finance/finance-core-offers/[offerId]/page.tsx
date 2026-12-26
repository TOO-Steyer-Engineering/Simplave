import { redirect } from "next/navigation";
import { DocumentPageSide } from "@/components/finance/document-page/DocumentPageSide";
import { loadDocumentLinks } from "@/lib/finance/document-links.server";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { getEffectiveCompanyContext, toEffectiveBankCardData } from "@/lib/company/effective-context";
import { listCompanyBankAccountsForTenant } from "@/lib/company/company-banking";
import { listCorrespondentsForTenant } from "@/lib/company/company-bank-correspondent.server";
import type { CompanyBankCorrespondentSnapshot } from "@/lib/company/company-bank-correspondent";
import {
  resolveLocationIdFromSiteForTenant,
  locationIdForSnapshotInput,
} from "@/lib/company/site-location-resolve";
import { loadFilesCaseOpenHref } from "@/lib/files/files-case-link.server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { ChevronLeft } from "lucide-react";
import { DocumentMailHandoffStatusComponent } from "@/components/company/DocumentMailHandoffStatus";
import { OfferDetailClient } from "./OfferDetailClient";
import { loadOfferSplit } from "@/lib/finance/offer-order-split.server";
import { listDocumentTextTemplates } from "@/lib/finance/document-texts.server";
import { getMailSendReadiness } from "@/lib/mail/account-status";
import { buildDocumentDeliveryContext } from "@/lib/company/document-delivery";
import { buildDocumentMailHandoff } from "@/lib/company/document-mail-handoff";
import type { DocumentLifecycleStage } from "@/lib/company/document-lifecycle";
import { resolveDocumentLegalEntity } from "@/lib/company/document-chain";
import {
  rewriteMailRecipientForSandbox,
  sandboxMailRedirectFromEnv,
} from "@/lib/company/mail-sandbox-recipient";
import { loadCustomerViewByIds } from "@/lib/finance/party-view-data.server";

type OfferRow = {
  id: string;
  tenant_id: string;
  offer_number: string;
  status: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  valid_until: string | null;
  revision: number;
  locked_at: string | null;
  sent_at: string | null;
  created_at: string;
  legal_entity_id: string | null;
  bank_account_id: string | null;
  company_snapshot: unknown;
  parent_document_id: string | null;
  is_current_revision: boolean;
  site_id: string | null;
  subject: string | null;
  customer_id: string | null;
  customers: { name: string } | null;
};

type OfferItemRow = {
  id: string;
  title?: string | null;
  description: string | null;
  quantity: number;
  unit: string | null;
  unit_price_minor: number;
  position: number;
  total_net_minor: number;
  tax_rate_id?: string | null;
  tax_rate_bps?: number | null;
  details?: string | null;
  line_type?: string | null;
};

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ offerId: string }>;
}) {
  const { offerId } = await params;
  const supabase = await createClient();
  const { t } = await getServerTranslator();
  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr || !user) redirect("/auth");

  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const [canWrite, canManage] = await Promise.all([
    hasAnyPermission(supabase, ["finance.write", "finance.manage"]),
    hasPermission(supabase, "finance.manage").catch(() => false),
  ]);

  const { data: offer, error } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, tenant_id, offer_number, subject, status, currency_code, total_net_minor, total_gross_minor, valid_until, revision, locked_at, sent_at, created_at, legal_entity_id, bank_account_id, company_snapshot, parent_document_id, is_current_revision, site_id, customer_id, customers(name), intro_text, closing_text")
    .eq("id", offerId)
    .single();
  if (error || !offer) redirect("/dashboard/finance/finance-core-offers?error=not_found");

  const { data: items } = await supabase
    .schema("finance")
    .from("offer_items")
    .select("id, title, description, details, line_type, quantity, unit, unit_price_minor, position, total_net_minor, tax_rate_id, tax_rate_bps")
    .eq("offer_id", offerId)
    .order("position");

  const offerData = offer as unknown as OfferRow;
  const textTemplates = await listDocumentTextTemplates(supabase, "offer");
  const orderSplit = await loadOfferSplit(supabase, offerId);

  let legalEntityName: string | null = null;
  let legalEntitySource: "explicit" | "project" | "primary" | "none" = "none";
  if (offerData.legal_entity_id) {
    legalEntitySource = "explicit";
    const { data: le } = await supabase
      .from("hr_core_legal_entities")
      .select("name")
      .eq("id", offerData.legal_entity_id)
      .single();
    legalEntityName = (le?.name as string) ?? null;
  } else {
    const resolved = await resolveDocumentLegalEntity({ tenantId: offerData.tenant_id });
    if (resolved.legalEntityId) {
      legalEntitySource = resolved.source;
      const { data: le } = await supabase
        .from("hr_core_legal_entities")
        .select("name")
        .eq("id", resolved.legalEntityId)
        .maybeSingle();
      legalEntityName = (le?.name as string) ?? null;
    }
  }

  const snapshotPresent = offerData.company_snapshot != null;

  const siteResolution = await resolveLocationIdFromSiteForTenant(supabase, {
    tenantId: offerData.tenant_id,
    siteId: offerData.site_id,
  });
  const resolvedLocationId = locationIdForSnapshotInput(siteResolution);

  const effectiveContext = await getEffectiveCompanyContext({
    tenantId: offerData.tenant_id,
    consumer: "quote_pdf",
    legalEntityId: offerData.legal_entity_id,
    locationId: resolvedLocationId,
    overrideData: offerData.bank_account_id ? { bank_account_id: offerData.bank_account_id } : undefined,
    snapshotData: snapshotPresent ? (offerData.company_snapshot as Parameters<typeof getEffectiveCompanyContext>[0]["snapshotData"]) : undefined,
  });
  const effectiveBank = toEffectiveBankCardData(effectiveContext);

  const { data: primaryContact } = await supabase
    .schema("finance")
    .from("customer_contacts")
    .select("email")
    .eq("customer_id", (offer as Record<string, unknown>).customer_id as string)
    .eq("is_primary", true)
    .limit(1)
    .maybeSingle();
  const recipientEmail = rewriteMailRecipientForSandbox(
    primaryContact?.email ?? null,
    sandboxMailRedirectFromEnv(),
  );

  const { mailModeEnabled, hasActiveAccount: hasActiveMailIdentity } =
    await getMailSendReadiness(supabase);

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const [bankAccounts, correspondents, regionalSettings, customerViewById] = await Promise.all([
    listCompanyBankAccountsForTenant(supabase, offerData.tenant_id),
    listCorrespondentsForTenant(supabase, offerData.tenant_id),
    loadEffectiveRegionalSettings(supabase, profile?.tenant_id),
    loadCustomerViewByIds(supabase, offerData.customer_id ? [offerData.customer_id] : []),
  ]);

  const correspondentsByAccountId: Record<string, CompanyBankCorrespondentSnapshot[]> = {};
  for (const c of correspondents) {
    const snapshot: CompanyBankCorrespondentSnapshot = {
      currencyCode: c.currencyCode,
      bankName: c.bankName,
      swift: c.swift,
      accountNumber: c.accountNumber,
    };
    const list = correspondentsByAccountId[c.bankAccountId] ?? [];
    list.push(snapshot);
    correspondentsByAccountId[c.bankAccountId] = list;
  }

  const filesHref = await loadFilesCaseOpenHref("offer", offerData.id);

  const OFFER_STATUS_TO_LIFECYCLE: Record<string, DocumentLifecycleStage> = {
    request: "draft",
    draft: "draft",
    sent: "sent",
    negotiation: "sent",
    accepted: "accepted",
    rejected: "rejected",
  };
  const lifecycleStage = OFFER_STATUS_TO_LIFECYCLE[offerData.status] ?? "draft";
  const mailHandoff = buildDocumentMailHandoff({
    deliveryContext: buildDocumentDeliveryContext({
      documentType: "quote",
      documentId: offerData.id,
      revisionNumber: offerData.revision,
      lifecycleStage,
      snapshotPresent,
      templateId: null,
      templateName: null,
      legalEntityId: offerData.legal_entity_id,
      legalEntityName,
      deliveryChannel: "email",
    }),
    recipientEmail,
    senderName: null,
    replyTo: null,
    subject: null,
    attachmentReference: null,
    mailModeEnabled,
    hasActiveMailIdentity,
  });

  const links = await loadDocumentLinks(supabase, "offer", offerData.id);

  return (
    <div className="flex flex-1 flex-col">
      <OfferDetailClient
        mailHandoff={
          <DocumentMailHandoffStatusComponent
            status={mailHandoff.status}
            blockers={mailHandoff.blockers}
            recipientEmail={recipientEmail}
          />
        }
        side={<DocumentPageSide links={links} filesHref={filesHref} notesEntity={{ type: "offer", id: offerData.id }} />}
        orderSplit={orderSplit}
        canWrite={canWrite}
        canManage={canManage}
        bankAccounts={bankAccounts}
        bank_account_id={offerData.bank_account_id}
        effectiveBank={
          effectiveBank
            ? {
                resolved: effectiveBank,
                snapshotFrozen: effectiveContext.mode === "snapshot" && !!snapshotPresent,
              }
            : { resolved: null }
        }
        effectiveBankAccountId={effectiveContext.bank.id}
        correspondentsByAccountId={correspondentsByAccountId}
        offer={{
          id: offerData.id,
          offer_number: offerData.offer_number,
          subject: offerData.subject ?? null,
          status: offerData.status,
          currency_code: offerData.currency_code,
          total_net_minor: offerData.total_net_minor,
          total_gross_minor: offerData.total_gross_minor,
          valid_until: offerData.valid_until,
          revision: offerData.revision,
          locked_at: offerData.locked_at,
          sent_at: offerData.sent_at,
          created_at: offerData.created_at,
          is_current_revision: offerData.is_current_revision,
          parent_document_id: offerData.parent_document_id,
        }}
        items={(items ?? []).map((raw) => {
          const row = raw as OfferItemRow;
          return {
            id: row.id,
            description: (row.title || row.description || "").trim(),
            quantity: row.quantity,
            unit: row.unit ?? null,
            unit_price_minor: row.unit_price_minor,
            position: row.position,
            total_net_minor: row.total_net_minor,
            tax_rate_id: row.tax_rate_id ?? null,
            tax_rate_bps: row.tax_rate_bps ?? 0,
            details: row.details ?? null,
            line_type: row.line_type ?? "item",
          };
        })}
        texts={{
          intro: (offerData as { intro_text?: string | null }).intro_text ?? null,
          closing: (offerData as { closing_text?: string | null }).closing_text ?? null,
        }}
        textTemplates={textTemplates}
        customerName={offerData.customers?.name ?? "–"}
        customerId={offerData.customer_id}
        customerViewById={customerViewById}
        documentMeta={{
          legalEntityName,
          legalEntitySource,
          snapshotPresent,
          recipientEmail,
          mailModeEnabled,
          hasActiveMailIdentity,
        }}
        regionalSettings={regionalSettings}
      />
    </div>
  );
}
