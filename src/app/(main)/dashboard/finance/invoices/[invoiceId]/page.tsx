import Link from "next/link";
import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead, hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { getEffectiveCompanyContext, toEffectiveBankCardData } from "@/lib/company/effective-context";
import { listCompanyBankAccountsForTenant } from "@/lib/company/company-banking";
import { listCorrespondentsForTenant } from "@/lib/company/company-bank-correspondent.server";
import type { CompanyBankCorrespondentSnapshot } from "@/lib/company/company-bank-correspondent";
import { loadDocumentOperationsWorkspace } from "@/app/(main)/dashboard/finance/_actions/document-operations-workspace";
import { loadApplicableResolutionPatterns } from "@/app/(main)/dashboard/finance/_actions/document-operations-knowledge";
import { loadExternalSessionSummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-external";
import { loadApplicableAssistFlows } from "@/app/(main)/dashboard/finance/_actions/document-operations-assist";
import { loadPredictiveSignalSummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-predictive";
import { loadOperationCommunicationSummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-communication";
import { loadPortalTouchpointSummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-portal";
import { loadOperationCaseGraph } from "@/app/(main)/dashboard/finance/_actions/document-operations-case-graph";
import { loadEffectiveRegionalSettings } from "@/lib/regional";
import { getMailSendReadiness } from "@/lib/mail/account-status";
import { Routes } from "@/lib/routes";
import { InvoicePdfPreviewButton } from "@/components/finance/InvoicePdfPreviewButton";
import { parseFinancePaymentRow, type FinancePaymentRow } from "@/lib/finance/finance-payment-write";
import { InvoiceDetailClient } from "./InvoiceDetailClient";
import {
  rewriteMailRecipientForSandbox,
  sandboxMailRedirectFromEnv,
} from "@/lib/company/mail-sandbox-recipient";
import { InvoicePaymentsSection } from "./InvoicePaymentsSection";
import { InvoiceProjectAxisClient } from "./InvoiceProjectAxisClient";
import { FilesCaseOpenLink } from "@/components/files/FilesCaseOpenLink";
import { loadFilesCaseOpenHref } from "@/lib/files/files-case-link.server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { DocumentPanelSkeleton } from "@/components/ui/loading-skeletons";
import {
  fetchFinanceInvoiceProjectApproval,
  resolveHrEmployeeIdForUser,
  userHasProjectApprovalEligibility,
} from "@/lib/finance/finance-invoice-project-approval";

const InvoiceDocumentOperationsSection = dynamic(
  () =>
    import("./InvoiceDocumentOperationsSection").then((m) => ({
      default: m.InvoiceDocumentOperationsSection,
    })),
  { loading: () => <DocumentPanelSkeleton /> }
);

type InvoiceRow = {
  id: string;
  tenant_id: string;
  invoice_number: string | null;
  subject: string | null;
  status: string;
  subtotal: number;
  tax_amount: number;
  total: number;
  subtotal_cents: number | null;
  tax_cents: number | null;
  total_cents: number | null;
  currency_code: string;
  issue_date: string | null;
  due_date: string | null;
  customer_id: string;
  legal_entity_id: string | null;
  location_id: string | null;
  bank_account_id: string | null;
  company_snapshot: unknown;
  revision_number: number;
  parent_document_id: string | null;
  is_current_revision: boolean;
  sent_at: string | null;
  created_at: string;
  project_id: string | null;
  projects?: { name: string; code: string | null } | { name: string; code: string | null }[] | null;
  finance_customers: { id: string; name: string } | { id: string; name: string }[] | null;
};

type ItemRow = {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  unit_price_cents: number | null;
  tax_rate_bps: number | null;
  amount: number;
  line_subtotal_cents: number | null;
  line_tax_cents: number | null;
  line_total_cents: number | null;
  sort_order: number;
};

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  const { invoiceId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { data: invoice, error } = await supabase
    .from("finance_invoices")
    .select(
      "id, tenant_id, invoice_number, subject, status, subtotal, tax_amount, total, subtotal_cents, tax_cents, total_cents, currency_code, issue_date, due_date, customer_id, legal_entity_id, location_id, bank_account_id, company_snapshot, revision_number, parent_document_id, is_current_revision, sent_at, created_at, project_id, finance_customers(id, name), projects(name, code)"
    )
    .eq("id", invoiceId)
    .single();
  if (error || !invoice) redirect("/dashboard/finance/invoices?error=not_found");

  const { data: items } = await supabase
    .from("finance_invoice_items")
    .select("id, description, quantity, unit_price, unit_price_cents, tax_rate_bps, amount, line_subtotal_cents, line_tax_cents, line_total_cents, sort_order")
    .eq("invoice_id", invoiceId)
    .order("sort_order")
    .order("created_at");

  const { data: paymentRows } = await supabase
    .from("finance_payments")
    .select("id, invoice_id, amount, currency_code, status, paid_at, reference, created_at")
    .eq("invoice_id", invoiceId)
    .order("paid_at", { ascending: false });

  const payments: FinancePaymentRow[] = (paymentRows ?? [])
    .map((r) => parseFinancePaymentRow(r))
    .filter((p): p is FinancePaymentRow => p != null);

  const { data: locationRows } = await supabase
    .from("locations")
    .select("id, name")
    .order("name");

  const { t } = await getServerTranslator();
  const [canWrite, canManage] = await Promise.all([
    hasAnyPermission(supabase, ["finance.write", "finance.manage"]),
    hasPermission(supabase, "finance.manage").catch(() => false),
  ]);

  const inv = invoice as unknown as InvoiceRow;
  const regionalSettings = await loadEffectiveRegionalSettings(supabase, inv.tenant_id);
  const customer = Array.isArray(inv.finance_customers)
    ? inv.finance_customers[0]
    : inv.finance_customers;

  let legalEntityName: string | null = null;
  let legalEntitySource: "explicit" | "project" | "primary" | "none" = "none";
  if (inv.legal_entity_id) {
    legalEntitySource = "explicit";
    const { data: le } = await supabase
      .from("hr_core_legal_entities")
      .select("name")
      .eq("id", inv.legal_entity_id)
      .single();
    legalEntityName = (le?.name as string) ?? null;
  }

  const snapshotPresent = inv.company_snapshot != null;

  const effectiveContext = await getEffectiveCompanyContext({
    tenantId: inv.tenant_id,
    consumer: "invoice_pdf",
    legalEntityId: inv.legal_entity_id,
    locationId: inv.location_id,
    overrideData: inv.bank_account_id ? { bank_account_id: inv.bank_account_id } : undefined,
    snapshotData: snapshotPresent ? (inv.company_snapshot as Parameters<typeof getEffectiveCompanyContext>[0]["snapshotData"]) : undefined,
  });
  const effectiveBank = toEffectiveBankCardData(effectiveContext);

  const { data: customerFull } = await supabase
    .from("finance_customers")
    .select("email")
    .eq("id", inv.customer_id)
    .single();
  const recipientEmail = rewriteMailRecipientForSandbox(
    customerFull?.email ?? null,
    sandboxMailRedirectFromEnv(),
  );

  const { mailModeEnabled, hasActiveAccount: hasActiveMailIdentity } =
    await getMailSendReadiness(supabase);

  const approvalRow = await fetchFinanceInvoiceProjectApproval(supabase, invoiceId);

  const { data: projectRows } = await supabase
    .from("projects")
    .select("id, name, code")
    .eq("tenant_id", inv.tenant_id)
    .order("name", { ascending: true })
    .limit(500);

  let canProjectApprove = false;
  if (user && inv.project_id) {
    const empId = await resolveHrEmployeeIdForUser(supabase, inv.tenant_id as string, user.id);
    if (empId) {
      canProjectApprove = await userHasProjectApprovalEligibility(
        supabase,
        inv.tenant_id as string,
        inv.project_id as string,
        empId
      );
    }
  }

  const projOne = Array.isArray(inv.projects) ? inv.projects[0] : inv.projects;
  const projectLabel =
    projOne?.name != null
      ? [projOne.code, projOne.name].filter(Boolean).join(" — ")
      : null;

  const [
    bankAccounts,
    correspondents,
    { workspace },
    recommendations,
    externalSessions,
    assistFlows,
    predictiveSignals,
    commSummary,
    portalTouchpoints,
    caseGraph,
    filesHref,
  ] = await Promise.all([
    listCompanyBankAccountsForTenant(supabase, inv.tenant_id),
    listCorrespondentsForTenant(supabase, inv.tenant_id),
    loadDocumentOperationsWorkspace({ documentType: "invoice", documentId: invoiceId }),
    loadApplicableResolutionPatterns({ documentType: "invoice", documentId: invoiceId, operationType: null, severity: null, complianceRisk: null }),
    loadExternalSessionSummary(invoiceId),
    loadApplicableAssistFlows({ documentType: "invoice", documentId: invoiceId }),
    loadPredictiveSignalSummary({ openCount: 0, breachedCount: 0, escalatedCount: 0, unassignedCount: 0, overdueReviewCount: 0, urgencyScore: 0 }),
    loadOperationCommunicationSummary(invoiceId),
    loadPortalTouchpointSummary(invoiceId),
    loadOperationCaseGraph(invoiceId),
    loadFilesCaseOpenHref("invoice", invoiceId),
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ShellPageTitle title={t("finance.invoices.detail.title")} />
        <div className="flex flex-wrap items-center gap-3">
          <FilesCaseOpenLink href={filesHref} />
          <InvoicePdfPreviewButton
            invoiceId={invoiceId}
            fileName={`Rechnung-${invoiceId}.pdf`}
            label={t("office.open")}
          />
          <Link
            href={`${Routes.finance.invoice(invoiceId)}/export.pdf`}
            className="ui-link text-sm whitespace-nowrap"
            download
          >
            {t("finance.invoices.detail.downloadPdf")}
          </Link>
        </div>
      </div>
      <InvoiceDetailClient
        invoice={inv}
        items={(items ?? []) as unknown as ItemRow[]}
        customerId={inv.customer_id}
        customerName={customer?.name ?? "—"}
        canWrite={canWrite}
        canManage={canManage}
        locations={(locationRows ?? []) as Array<{ id: string; name: string }>}
        bankAccounts={bankAccounts}
        regionalSettings={regionalSettings}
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
        documentMeta={{
          legalEntityName,
          legalEntitySource,
          snapshotPresent,
          revisionNumber: inv.revision_number ?? 1,
          isCurrentRevision: inv.is_current_revision ?? true,
          parentDocumentId: inv.parent_document_id ?? null,
          sentAt: inv.sent_at ?? null,
          createdAt: inv.created_at,
          recipientEmail,
          mailModeEnabled,
          hasActiveMailIdentity,
        }}
      />
      <InvoicePaymentsSection
        invoice={{
          id: inv.id,
          status: inv.status,
          total_cents: inv.total_cents,
          total: inv.total,
          currency_code: inv.currency_code,
        }}
        payments={payments}
        regionalSettings={regionalSettings}
        canRecord={canWrite}
      />
      <InvoiceProjectAxisClient
        invoiceId={invoiceId}
        status={inv.status}
        projectId={inv.project_id ?? null}
        projectLabel={projectLabel}
        approvalState={approvalRow?.approval_state ?? null}
        canWrite={canWrite}
        canProjectApprove={canProjectApprove}
        projects={(projectRows ?? []) as Array<{ id: string; name: string; code: string | null }>}
      />
      <InvoiceDocumentOperationsSection
        invoiceId={invoiceId}
        workspace={workspace}
        recommendations={recommendations}
        externalSessions={externalSessions}
        assistFlows={assistFlows}
        predictiveSignals={predictiveSignals}
        commSummary={commSummary}
        portalTouchpoints={portalTouchpoints}
        caseGraph={caseGraph}
        workspaceLabels={{
          title: t("operationWorkspace.title"),
          sections: {},
          attentionLabels: {
            slaRisk: t("operationWorkspace.sections.slaRisk"),
            slaBreach: t("operationWorkspace.sections.slaBreach"),
            unassigned: t("operationWorkspace.sections.unassigned"),
            criticalEscalation: t("operationWorkspace.sections.criticalEscalation"),
            pendingApproval: t("operationWorkspace.sections.pendingApproval"),
            activeIncident: t("operationWorkspace.sections.activeIncident"),
            overdueReview: t("operationWorkspace.sections.overdueReview"),
            integrityWarning: t("operationWorkspace.sections.integrityWarning"),
          },
          actionCenterTitle: t("operationWorkspace.sections.actionCenter"),
          empty: t("operationWorkspace.empty"),
          blocked: t("operationWorkspace.sections.blocked"),
          available: t("operationWorkspace.sections.available"),
        }}
        knowledgeLabels={{
          title: t("operationKnowledge.title"),
          recommendations: t("operationKnowledge.recommendations"),
          empty: t("operationKnowledge.empty"),
          advisory: t("operationKnowledge.advisory"),
        }}
        externalLabels={{
          title: t("operationExternal.title"),
          empty: t("operationExternal.empty"),
          externalParty: t("operationExternal.externalParty"),
          expiresAt: t("operationExternal.expiresAt"),
          evidenceCount: t("operationExternal.evidenceCount"),
          pendingResponse: t("operationExternal.pendingResponse"),
          responded: t("operationExternal.responded"),
          revoke: t("operationExternal.revoke"),
          close: t("operationExternal.close"),
          statusLabels: {},
          badgeLabels: {
            active: t("operationExternal.badgeLabels.active"),
            responded: t("operationExternal.badgeLabels.responded"),
            expired: t("operationExternal.badgeLabels.expired"),
            revoked: t("operationExternal.badgeLabels.revoked"),
            closed: t("operationExternal.badgeLabels.closed"),
          },
        }}
        assistLabels={{
          title: t("operationAssist.title"),
          empty: t("operationAssist.empty"),
          apply: t("operationAssist.apply"),
          blocked: t("operationAssist.blocked"),
          preview: t("operationAssist.preview"),
        }}
        predictiveLabels={{
          title: t("operationPredictive.title"),
          empty: t("operationPredictive.empty"),
          signalLabels: {
            sla_breach_risk: t("operationPredictive.signalLabels.sla_breach_risk"),
            escalation_risk: t("operationPredictive.signalLabels.escalation_risk"),
            ownership_pressure: t("operationPredictive.signalLabels.ownership_pressure"),
            review_backlog_pressure: t("operationPredictive.signalLabels.review_backlog_pressure"),
          },
          riskLabels: {
            low: t("operationPredictive.riskLabels.low"),
            medium: t("operationPredictive.riskLabels.medium"),
            high: t("operationPredictive.riskLabels.high"),
            critical: t("operationPredictive.riskLabels.critical"),
          },
        }}
        communicationLabels={{
          title: t("operationCommunication.title"),
          empty: t("operationCommunication.empty"),
          messageHistory: t("operationCommunication.messageHistory"),
          pendingResponses: t("operationCommunication.pendingResponses"),
          overdueResponses: t("operationCommunication.overdueResponses"),
          reminderDue: t("operationCommunication.reminderDue"),
          followUp: t("operationCommunication.followUp"),
          cancel: t("operationCommunication.cancel"),
          statusLabels: {},
          badgeLabels: {
            queued: t("operationCommunication.badgeLabels.queued"),
            sent: t("operationCommunication.badgeLabels.sent"),
            responded: t("operationCommunication.badgeLabels.responded"),
            overdue: t("operationCommunication.badgeLabels.overdue"),
            expired: t("operationCommunication.badgeLabels.expired"),
            cancelled: t("operationCommunication.badgeLabels.cancelled"),
            failed: t("operationCommunication.badgeLabels.failed"),
          },
        }}
        portalLabels={{
          title: t("operationPortal.title"),
          empty: t("operationPortal.empty"),
          portalCode: t("operationPortal.portalCode"),
          portalType: t("operationPortal.portalType"),
          status: t("operationPortal.status"),
          visibleStatuses: t("operationPortal.visibleStatuses"),
          expiresAt: t("operationPortal.expiresAt"),
          pause: t("operationPortal.pause"),
          revoke: t("operationPortal.revoke"),
          close: t("operationPortal.close"),
          badgeLabels: {
            active: t("operationPortal.badgeLabels.active"),
            paused: t("operationPortal.badgeLabels.paused"),
            expired: t("operationPortal.badgeLabels.expired"),
            revoked: t("operationPortal.badgeLabels.revoked"),
            closed: t("operationPortal.badgeLabels.closed"),
          },
        }}
        caseGraphLabels={{
          title: t("operationCaseGraph.title"),
          empty: t("operationCaseGraph.empty"),
          relatedCases: t("operationCaseGraph.relatedCases"),
          blockers: t("operationCaseGraph.blockers"),
          dependencies: t("operationCaseGraph.dependencies"),
          badgeLabels: {
            active: t("operationCaseGraph.badgeLabels.active"),
            paused: t("operationCaseGraph.badgeLabels.paused"),
            resolved: t("operationCaseGraph.badgeLabels.resolved"),
            archived: t("operationCaseGraph.badgeLabels.archived"),
          },
        }}
        scenarioLabels={{
          title: t("operationScenarios.title"),
          empty: t("operationScenarios.empty"),
          baseline: t("operationScenarios.baseline"),
          proposed: t("operationScenarios.proposed"),
          forecast: t("operationScenarios.forecast"),
          simulationOnly: t("operationScenarios.simulationOnly"),
          topRisks: t("operationScenarios.topRisks"),
          comparison: t("operationScenarios.comparison"),
          deltaImproved: t("operationScenarios.deltaImproved"),
          deltaWorsened: t("operationScenarios.deltaWorsened"),
          deltaNeutral: t("operationScenarios.deltaNeutral"),
        }}
      />
    </div>
  );
}
