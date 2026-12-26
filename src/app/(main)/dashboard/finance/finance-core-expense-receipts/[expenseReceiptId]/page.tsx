import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import dynamic from "next/dynamic";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { getEffectiveCompanyContext, toEffectiveBankCardData } from "@/lib/company/effective-context";
import { EffectiveBankAccountCard } from "@/components/company/EffectiveBankAccountCard";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import { DocumentStatusBadge } from "@/components/company/DocumentStatusBadge";
import { DocumentMetaSummary } from "@/components/company/DocumentMetaSummary";
import { DocumentStatusConsequences } from "@/components/company/DocumentStatusConsequences";
import { DocumentActionBar } from "@/components/company/DocumentActionBar";
import { DocumentReadinessPanel } from "@/components/company/DocumentReadinessPanel";
import { DocumentAttachmentList } from "@/components/company/DocumentAttachmentList";
import type { DocumentLifecycleStage } from "@/lib/company/document-lifecycle";
import { fetchDocumentAttachments } from "@/lib/documents/attachment-storage";
import { getAllowedActionsForStatus } from "@/lib/documents/attachment-policy";
import { getAttachmentRuleSet } from "@/lib/documents/attachment-category-rules";
import { evaluateRequirements } from "@/lib/documents/attachment-requirements";
import { getAllowedTargetStatuses } from "@/lib/documents/document-stage-guards";
import { buildDocumentComplianceMatrix, buildDocumentPolicyVisibility } from "@/lib/documents/document-compliance-matrix";
import { buildAuditTraceFromMatrix } from "@/lib/documents/document-audit-trace";
import { DocumentComplianceMatrixPanel } from "@/components/documents/DocumentComplianceMatrix";
import { DocumentPolicyVisibilityPanel } from "@/components/documents/DocumentPolicyVisibilityPanel";
import { DocumentAuditTracePanel } from "@/components/documents/DocumentAuditTracePanel";
import { evaluateDocumentChainEnforcement } from "@/lib/documents/document-chain-enforcement";
import { DocumentChainStatePanel } from "@/components/documents/DocumentChainStatePanel";
import { DocumentConsequenceSummaryPanel } from "@/components/documents/DocumentConsequenceSummary";
import { buildDocumentTimeline, buildDocumentDecisionHistory, buildDocumentProvenanceSummary, summarizeDocumentTimeline } from "@/lib/documents/document-timeline";
import { buildNotificationBuildContext } from "@/lib/documents/document-notification-adapter";
import { buildDocumentNotifications } from "@/lib/documents/document-notifications";
import { buildDocumentEscalations } from "@/lib/documents/document-escalations";
import { buildDocumentFollowUps, summarizeDocumentFollowUps } from "@/lib/documents/document-followups";
import { buildDocumentResponsibilities, buildDocumentAssignmentSummary } from "@/lib/documents/document-assignment-resolver";
import { mapAssignmentSummaryToViewModel } from "@/lib/documents/document-assignment-view-model";
import { buildDocumentResolutionSummary } from "@/lib/documents/document-resolution-summary";
import { mapOperationalStateToViewModel, mapOperationalHistoryToViewModel } from "@/lib/documents/document-operational-state-view-model";
import { buildDocumentSlaEvaluation } from "@/lib/documents/document-sla-calculator";
import { mapDocumentSlaToViewModel } from "@/lib/documents/document-sla-view-model";
import { mergeRuleBasedResponsibilitiesWithOverrides } from "@/lib/documents/document-assignment-merge";
import { mapAssignmentMutationToViewModel, mapAssignmentHistoryToViewModel } from "@/lib/documents/document-assignment-mutation-view-model";
import { buildDocumentComplianceAuditReport } from "@/lib/documents/document-report-builder";
import { exportComplianceAuditReport } from "@/app/(main)/dashboard/finance/_actions/document-report-exports";
import { uploadDocumentAttachment, removeDocumentAttachment, replaceDocumentAttachment } from "@/app/(main)/dashboard/finance/_actions/document-attachments";
import { submitExpenseReceipt, approveExpenseReceipt, voidExpenseReceipt } from "../new/actions";
import { summarizeDocumentCollaboration } from "@/lib/documents/document-collaboration-comments";
import { buildDocumentCollaborationThreads } from "@/lib/documents/document-collaboration-threads";
import { mapCollaborationThreadsToViewModel } from "@/lib/documents/document-collaboration-view-model";
import type { DocumentCollaborationComment } from "@/lib/documents/document-collaboration-types";
import { FilesCaseOpenLink } from "@/components/files/FilesCaseOpenLink";
import { loadFilesCaseOpenHref } from "@/lib/files/files-case-link.server";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { DocumentPanelSkeleton } from "@/components/ui/loading-skeletons";

const DocumentTimelinePanel = dynamic(
  () => import("@/components/documents/DocumentTimelinePanel").then((m) => ({ default: m.DocumentTimelinePanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentSlaPanel = dynamic(
  () => import("@/components/documents/DocumentSlaPanel").then((m) => ({ default: m.DocumentSlaPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentProvenancePanel = dynamic(
  () => import("@/components/documents/DocumentProvenancePanel").then((m) => ({ default: m.DocumentProvenancePanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentCollaborationPanel = dynamic(
  () => import("@/components/documents/DocumentCollaborationPanel").then((m) => ({ default: m.DocumentCollaborationPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentComplianceAuditReportPanel = dynamic(
  () => import("@/components/documents/DocumentComplianceAuditReportPanel").then((m) => ({ default: m.DocumentComplianceAuditReportPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentReportExportBar = dynamic(
  () => import("@/components/documents/DocumentReportExportBar").then((m) => ({ default: m.DocumentReportExportBar })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentDecisionHistoryPanel = dynamic(
  () => import("@/components/documents/DocumentDecisionHistoryPanel").then((m) => ({ default: m.DocumentDecisionHistoryPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentNotificationsPanel = dynamic(
  () => import("@/components/documents/DocumentNotificationsPanel").then((m) => ({ default: m.DocumentNotificationsPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentEscalationsPanel = dynamic(
  () => import("@/components/documents/DocumentEscalationsPanel").then((m) => ({ default: m.DocumentEscalationsPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentFollowUpPanel = dynamic(
  () => import("@/components/documents/DocumentFollowUpPanel").then((m) => ({ default: m.DocumentFollowUpPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentResponsibilityPanel = dynamic(
  () => import("@/components/documents/DocumentResponsibilityPanel").then((m) => ({ default: m.DocumentResponsibilityPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentResolutionPlaybookPanel = dynamic(
  () => import("@/components/documents/DocumentResolutionPlaybookPanel").then((m) => ({ default: m.DocumentResolutionPlaybookPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentResolutionSummaryPanel = dynamic(
  () => import("@/components/documents/DocumentResolutionSummaryPanel").then((m) => ({ default: m.DocumentResolutionSummaryPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentOperationalActionsPanel = dynamic(
  () => import("@/components/documents/DocumentOperationalActionsPanel").then((m) => ({ default: m.DocumentOperationalActionsPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentOperationalHistoryPanel = dynamic(
  () => import("@/components/documents/DocumentOperationalHistoryPanel").then((m) => ({ default: m.DocumentOperationalHistoryPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentAssignmentMutationsPanel = dynamic(
  () => import("@/components/documents/DocumentAssignmentMutationsPanel").then((m) => ({ default: m.DocumentAssignmentMutationsPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);
const DocumentAssignmentHistoryPanel = dynamic(
  () => import("@/components/documents/DocumentAssignmentHistoryPanel").then((m) => ({ default: m.DocumentAssignmentHistoryPanel })),
  { loading: () => <DocumentPanelSkeleton /> }
);

export default async function ExpenseReceiptDetailPage({ params }: { params: Promise<{ expenseReceiptId: string }> }) {
  const { expenseReceiptId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();
  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, profile?.tenant_id));

  const { data: item } = await supabase
    .schema("finance")
    .from("expense_receipts")
    .select("*")
    .eq("id", expenseReceiptId)
    .single();

  if (!item) notFound();

  const snapshotPresent = !!item.company_snapshot;
  const effectiveContext = await getEffectiveCompanyContext({
    tenantId: (item as { tenant_id: string }).tenant_id,
    consumer: "expense_receipt_pdf",
    legalEntityId: (item as { legal_entity_id?: string | null }).legal_entity_id ?? undefined,
    snapshotData: snapshotPresent ? ((item as { company_snapshot: unknown }).company_snapshot as Parameters<typeof getEffectiveCompanyContext>[0]["snapshotData"]) : undefined,
  });
  const effectiveBank = toEffectiveBankCardData(effectiveContext);

  const fileIds = item.receipt_attachment_id ? [item.receipt_attachment_id] : [];
  const attachments = await fetchDocumentAttachments("expense_receipt", item.id, fileIds);
  const ruleSet = getAttachmentRuleSet("expense_receipt");
  const reqEvals = evaluateRequirements("expense_receipt", attachments);

  const targetStatuses = getAllowedTargetStatuses("expense_receipt", item.status, {
    documentType: "expense_receipt",
    currentStatus: item.status,
    targetStatus: "",
    attachments,
    hasSnapshot: !!item.company_snapshot,
    signatureStatus: null,
  });

  const complianceMatrix = buildDocumentComplianceMatrix({
    documentType: "expense_receipt",
    currentStatus: item.status,
    targetStatus: "",
    attachments,
    hasSnapshot: !!item.company_snapshot,
    signatureStatus: null,
  });
  const policyItems = buildDocumentPolicyVisibility("expense_receipt", item.status);
  const auditTrace = buildAuditTraceFromMatrix(item.id, complianceMatrix);
  const chainEvaluation = evaluateDocumentChainEnforcement({
    documentType: "expense_receipt",
    documentId: item.id,
    currentStatus: item.status,
    targetStatus: "",
    relatedDocuments: [],
  });

  const timelineInput = {
    context: { documentType: "expense_receipt", documentId: item.id, currentStatus: item.status, attachmentCount: attachments.length, hasSnapshot: !!item.company_snapshot, signatureStatus: null, legalEntityName: null, chainRelationCount: 0 },
    auditTrace, complianceMatrix, attachments, consequenceSummary: null, chainEvaluation,
  };
  const timelineEvents = buildDocumentTimeline(timelineInput);
  const timelineSummary = summarizeDocumentTimeline(timelineEvents);
  const decisionHistory = buildDocumentDecisionHistory(timelineInput);
  const provenanceSummary = buildDocumentProvenanceSummary(timelineInput);

  const notifCtx = buildNotificationBuildContext({ documentType: "expense_receipt", documentId: item.id, currentStatus: item.status, complianceMatrix, chainEvaluation, consequenceSummary: null, missingAttachmentCodes: [] });
  const docNotifications = buildDocumentNotifications(notifCtx);
  const docEscalations = buildDocumentEscalations(notifCtx);
  const docFollowUpTasks = buildDocumentFollowUps(notifCtx);
  const docFollowUpSummary = summarizeDocumentFollowUps("expense_receipt", item.id, docFollowUpTasks);

  const reportBuildCtx = { documentType: "expense_receipt" as const, documentId: item.id, currentStatus: item.status, complianceMatrix, auditTrace, policyVisibility: policyItems ? { items: policyItems } : null, chainEvaluation, consequenceSummary: null, timelineEvents, decisionHistory, provenanceSummary, readinessReady: complianceMatrix?.overallReady ?? true, generatedBy: user.id };
  const complianceAuditReport = buildDocumentComplianceAuditReport(reportBuildCtx);

  const respCtx = { documentType: "expense_receipt" as const, documentId: item.id, currentStatus: item.status, hasBlockingIssues: !(complianceMatrix?.overallReady ?? true), complianceReady: complianceMatrix?.overallReady ?? true, chainReady: chainEvaluation?.chainReady ?? true, hasConsequenceFailures: false, hasEscalations: docEscalations.length > 0, hasOpenFollowUps: docFollowUpTasks.length > 0, hasMissingAttachments: false };
  const respSummary = mapAssignmentSummaryToViewModel(buildDocumentAssignmentSummary(buildDocumentResponsibilities(respCtx)));

  const resolutionCtx = { documentType: "expense_receipt" as const, documentId: item.id, currentStatus: item.status, complianceReady: complianceMatrix?.overallReady ?? true, chainReady: chainEvaluation?.chainReady ?? true, hasBlockingIssues: !(complianceMatrix?.overallReady ?? true), hasConsequenceFailures: false, hasMissingAttachments: false, hasOpenFollowUps: docFollowUpTasks.length > 0, hasEscalations: docEscalations.length > 0, openIssueCount: docEscalations.length + docFollowUpTasks.length };
  const resolutionSummary = buildDocumentResolutionSummary(resolutionCtx);

  const opStateVm = mapOperationalStateToViewModel(null);
  const opHistoryVm = mapOperationalHistoryToViewModel([]);
  const assignOverride = null;
  const ruleBasedAssignments = {};
  const effectiveAssignSummary = mergeRuleBasedResponsibilitiesWithOverrides(ruleBasedAssignments, assignOverride);
  const assignMutationVm = mapAssignmentMutationToViewModel(effectiveAssignSummary, assignOverride);
  const assignHistoryVm = mapAssignmentHistoryToViewModel([]);
  const collabComments: DocumentCollaborationComment[] = [];
  const collabSummary = summarizeDocumentCollaboration(collabComments);
  const collabThreads = buildDocumentCollaborationThreads(collabComments);
  const collabThreadsVm = mapCollaborationThreadsToViewModel(collabThreads);
  const collabSummaryVm = { totalComments: collabSummary.totalComments, totalThreads: collabSummary.totalThreads, activeComments: collabSummary.activeComments, mentionCount: collabSummary.mentionCount, lastCommentAt: collabSummary.lastCommentAt, hasActivity: collabSummary.totalComments > 0 };

  const slaCtx = { documentType: "expense_receipt" as const, documentId: item.id, severity: "medium", priority: "medium", createdAt: item.created_at, acknowledgedAt: null, resolvedAt: null, snoozedUntil: null, currentStatus: item.status };
  const slaEval = buildDocumentSlaEvaluation(slaCtx);
  const slaVm = mapDocumentSlaToViewModel(slaEval);

  const statusLabels: Record<string, string> = {
    draft: t("financeExpenseReceipt.status.draft"),
    submitted: t("financeExpenseReceipt.status.submitted"),
    approved: t("financeExpenseReceipt.status.approved"),
    void: t("financeExpenseReceipt.status.void"),
  };

  const categoryLabels: Record<string, string> = {
    travel: t("financeExpenseReceipt.category.travel"),
    material: t("financeExpenseReceipt.category.material"),
    office: t("financeExpenseReceipt.category.office"),
    software: t("financeExpenseReceipt.category.software"),
    other: t("financeExpenseReceipt.category.other"),
  };

  const canSubmit = item.status === "draft";
  const canApprove = item.status === "submitted";
  const canVoid = item.status === "draft" || item.status === "submitted";

  const filesHref = await loadFilesCaseOpenHref("expense_receipt", item.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ShellPageTitle title={t("financeExpenseReceipt.detail.title")} />
        <FilesCaseOpenLink href={filesHref} />
      </div>
              

      <DocumentMetaSummary
        documentType="expense_receipt"
        status={item.status}
        legalEntityName={null}
        legalEntitySource="none"
        snapshotPresent={!!item.company_snapshot}
      />

      <div className="ui-section space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("financeExpenseReceipt.expenseNumber")}</span>
            <p className="font-medium">{item.expense_number}</p>
          </div>
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("common.status")}</span>
            <p><DocumentStatusBadge status={item.status} label={statusLabels[item.status]} size="md" /></p>
          </div>
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("financeExpenseReceipt.titleLabel")}</span>
            <p className="font-medium">{item.title}</p>
          </div>
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("financeExpenseReceipt.amount")}</span>
            <p className="font-medium">{fmt.currency(item.amount_minor, item.currency_code)}</p>
          </div>
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("financeExpenseReceipt.categoryLabel")}</span>
            <p className="font-medium">{categoryLabels[item.category] ?? item.category}</p>
          </div>
          <div>
            <span className="text-[var(--shell-text-muted)]">{t("financeExpenseReceipt.expenseDate")}</span>
            <p className="font-medium">{fmt.date(item.expense_date)}</p>
          </div>
          {item.vendor_name && (
            <div>
              <span className="text-[var(--shell-text-muted)]">{t("financeExpenseReceipt.vendorName")}</span>
              <p className="font-medium">{item.vendor_name}</p>
            </div>
          )}
          {item.notes_internal && (
            <div className="col-span-2">
              <span className="text-[var(--shell-text-muted)]">{t("financeExpenseReceipt.notesInternal")}</span>
              <p className="font-medium">{item.notes_internal}</p>
            </div>
          )}
        </div>
        {effectiveBank ? (
          <div className="mt-4">
            <EffectiveBankAccountCard
              resolved={effectiveBank}
              snapshotFrozen={effectiveContext.mode === "snapshot" && !!snapshotPresent}
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {canSubmit && (
          <form action={submitExpenseReceipt}>
            <input type="hidden" name="id" value={item.id} />
            <Button className={buttonClasses({ variant: "warning", size: "sm" })} type="submit">
              {t("financeExpenseReceipt.submitAction")}
            </Button>
          </form>
        )}
        {canApprove && (
          <form action={approveExpenseReceipt}>
            <input type="hidden" name="id" value={item.id} />
            <Button className={buttonClasses({ variant: "success", size: "sm" })} type="submit">
              {t("financeExpenseReceipt.approveAction")}
            </Button>
          </form>
        )}
        {canVoid && (
          <form action={voidExpenseReceipt}>
            <input type="hidden" name="id" value={item.id} />
            <Button className={buttonClasses({ variant: "destructive", size: "sm" })} type="submit">
              {t("financeExpenseReceipt.voidAction")}
            </Button>
          </form>
        )}
      </div>

      <DocumentActionBar documentType="expense_receipt" currentStatus={item.status} />

      <DocumentReadinessPanel targetStatuses={targetStatuses} blockingIssues={[]} />

      <DocumentComplianceMatrixPanel matrix={complianceMatrix} />
      <DocumentPolicyVisibilityPanel items={policyItems} />
      <DocumentAuditTracePanel trace={auditTrace} />
      <DocumentChainStatePanel
        evaluation={chainEvaluation}
        labels={{
          title: t("documentChainEnforcement.title"),
          noIssues: t("documentChainEnforcement.noIssues"),
          issueColumns: { code: t("documentChainEnforcement.columns.code"), severity: t("documentChainEnforcement.columns.severity"), related: t("documentChainEnforcement.columns.related"), message: t("documentChainEnforcement.columns.message") },
          severityLabels: { error: t("documentChainEnforcement.severity.error"), warning: t("documentChainEnforcement.severity.warning"), info: t("documentChainEnforcement.severity.info") },
        }}
      />
      <DocumentConsequenceSummaryPanel summary={null} labels={{
        title: t("documentConsequences.title"),
        noConsequences: t("documentConsequences.noConsequences"),
        columns: { kind: t("documentConsequences.columns.kind"), target: t("documentConsequences.columns.target"), status: t("documentConsequences.columns.status"), error: t("documentConsequences.columns.error") },
        statusLabels: { planned: t("consequenceStatuses.planned"), executed: t("consequenceStatuses.executed"), skipped: t("consequenceStatuses.skipped"), failed: t("consequenceStatuses.failed") },
        stats: { planned: t("documentConsequences.stats.planned"), executed: t("documentConsequences.stats.executed"), failed: t("documentConsequences.stats.failed"), skipped: t("documentConsequences.stats.skipped") },
      }} />
      <DocumentTimelinePanel events={timelineEvents} summary={timelineSummary} labels={{
        title: t("documentTimeline.title"), empty: t("documentTimeline.empty"), filterAll: t("documentTimeline.filterAll"),
        columns: { time: t("documentTimeline.columns.time"), kind: t("documentTimeline.columns.kind"), source: t("documentTimeline.columns.source"), severity: t("documentTimeline.columns.severity"), title: t("documentTimeline.columns.title"), outcome: t("documentTimeline.columns.outcome") },
        severityLabels: { error: t("timelineSeverities.error"), warning: t("timelineSeverities.warning"), info: t("timelineSeverities.info"), success: t("timelineSeverities.success") },
        outcomeLabels: { pass: t("timelineOutcomes.pass"), fail: t("timelineOutcomes.fail"), skip: t("timelineOutcomes.skip"), blocked: t("timelineOutcomes.blocked"), executed: t("timelineOutcomes.executed") },
        sourceLabels: { audit_trace: t("timelineSources.audit_trace"), compliance_matrix: t("timelineSources.compliance_matrix"), attachment_policy: t("timelineSources.attachment_policy"), chain_enforcement: t("timelineSources.chain_enforcement"), consequence_engine: t("timelineSources.consequence_engine"), user_action: t("timelineSources.user_action"), system: t("timelineSources.system"), stage_guard: t("timelineSources.stage_guard") },
        stats: { total: t("documentTimeline.stats.total") },
      }} />
      <DocumentDecisionHistoryPanel entries={decisionHistory} labels={{
        title: t("documentDecisionHistory.title"), empty: t("documentDecisionHistory.empty"),
        columns: { time: t("documentDecisionHistory.columns.time"), domain: t("documentDecisionHistory.columns.domain"), rule: t("documentDecisionHistory.columns.rule"), decision: t("documentDecisionHistory.columns.decision"), outcome: t("documentDecisionHistory.columns.outcome") },
        outcomeLabels: { pass: t("timelineOutcomes.pass"), fail: t("timelineOutcomes.fail"), skip: t("timelineOutcomes.skip"), blocked: t("timelineOutcomes.blocked"), executed: t("timelineOutcomes.executed") },
      }} />
      <DocumentProvenancePanel summary={provenanceSummary} labels={{
        title: t("documentProvenance.title"), empty: t("documentProvenance.empty"), lastEvaluated: t("documentProvenance.lastEvaluated"),
        columns: { fact: t("documentProvenance.columns.fact"), value: t("documentProvenance.columns.value"), source: t("documentProvenance.columns.source") },
        sourceLabels: { audit_trace: t("timelineSources.audit_trace"), compliance_matrix: t("timelineSources.compliance_matrix"), attachment_policy: t("timelineSources.attachment_policy"), chain_enforcement: t("timelineSources.chain_enforcement"), consequence_engine: t("timelineSources.consequence_engine"), system: t("timelineSources.system"), stage_guard: t("timelineSources.stage_guard") },
      }} />
      <DocumentNotificationsPanel notifications={docNotifications} labels={{
        title: t("documentNotifications.title"), empty: t("documentNotifications.empty"),
        columns: { kind: t("documentNotifications.columns.kind"), severity: t("documentNotifications.columns.severity"), channel: t("documentNotifications.columns.channel"), title: t("documentNotifications.columns.title"), status: t("documentNotifications.columns.status") },
        severityLabels: { critical: t("notificationSeverities.critical"), high: t("notificationSeverities.high"), medium: t("notificationSeverities.medium"), low: t("notificationSeverities.low"), info: t("notificationSeverities.info") },
        channelLabels: { in_app: t("notificationChannels.in_app"), activity_log: t("notificationChannels.activity_log"), email_planned: t("notificationChannels.email_planned") },
        kindLabels: { status_transition: t("notificationKinds.status_transition"), readiness_blocked: t("notificationKinds.readiness_blocked"), compliance_violation: t("notificationKinds.compliance_violation"), chain_conflict: t("notificationKinds.chain_conflict"), consequence_failed: t("notificationKinds.consequence_failed"), attachment_missing: t("notificationKinds.attachment_missing"), overdue_followup: t("notificationKinds.overdue_followup"), escalation_triggered: t("notificationKinds.escalation_triggered") },
        deliveryLabels: { pending: t("documentNotifications.delivery.pending"), delivered: t("documentNotifications.delivery.delivered"), acknowledged: t("documentNotifications.delivery.acknowledged"), dismissed: t("documentNotifications.delivery.dismissed"), failed: t("documentNotifications.delivery.failed") },
      }} />
      <DocumentEscalationsPanel escalations={docEscalations} labels={{
        title: t("documentEscalations.title"), empty: t("documentEscalations.empty"),
        columns: { code: t("documentEscalations.columns.code"), severity: t("documentEscalations.columns.severity"), title: t("documentEscalations.columns.title"), action: t("documentEscalations.columns.action") },
        severityLabels: { critical: t("notificationSeverities.critical"), high: t("notificationSeverities.high"), medium: t("notificationSeverities.medium"), low: t("notificationSeverities.low"), info: t("notificationSeverities.info") },
        codeLabels: { repeated_guard_block: t("escalationCodes.repeated_guard_block"), persistent_compliance_violation: t("escalationCodes.persistent_compliance_violation"), unresolved_chain_conflict: t("escalationCodes.unresolved_chain_conflict"), consequence_failure_cascade: t("escalationCodes.consequence_failure_cascade"), overdue_action: t("escalationCodes.overdue_action"), critical_attachment_missing: t("escalationCodes.critical_attachment_missing") },
      }} />
      <DocumentFollowUpPanel summary={docFollowUpSummary} labels={{
        title: t("documentFollowUps.title"), empty: t("documentFollowUps.empty"),
        columns: { kind: t("documentFollowUps.columns.kind"), urgency: t("documentFollowUps.columns.urgency"), status: t("documentFollowUps.columns.status"), title: t("documentFollowUps.columns.title") },
        urgencyLabels: { critical: t("notificationSeverities.critical"), high: t("notificationSeverities.high"), medium: t("notificationSeverities.medium"), low: t("notificationSeverities.low"), info: t("notificationSeverities.info") },
        kindLabels: { review_required: t("followUpKinds.review_required"), attachment_pending: t("followUpKinds.attachment_pending"), manual_resolution: t("followUpKinds.manual_resolution"), conflict_resolution: t("followUpKinds.conflict_resolution"), status_action_pending: t("followUpKinds.status_action_pending"), approval_pending: t("followUpKinds.approval_pending") },
        statusLabels: { open: t("followUpStatuses.open"), in_progress: t("followUpStatuses.in_progress"), resolved: t("followUpStatuses.resolved"), dismissed: t("followUpStatuses.dismissed"), overdue: t("followUpStatuses.overdue") },
        stats: { open: t("documentFollowUps.stats.open"), resolved: t("documentFollowUps.stats.resolved"), overdue: t("documentFollowUps.stats.overdue") },
      }} />
      <DocumentComplianceAuditReportPanel report={complianceAuditReport} labels={{
        title: t("documentReports.title"), empty: t("documentReports.empty"),
        summary: { totalSections: t("documentReports.summary.totalSections"), totalIssues: t("documentReports.summary.totalIssues"), overallSeverity: t("documentReports.summary.overallSeverity") },
        sectionLabels: { header: t("documentReportSections.header"), readiness: t("documentReportSections.readiness"), compliance_matrix: t("documentReportSections.compliance_matrix"), policy_visibility: t("documentReportSections.policy_visibility"), audit_trace: t("documentReportSections.audit_trace"), chain_state: t("documentReportSections.chain_state"), consequence_summary: t("documentReportSections.consequence_summary"), timeline: t("documentReportSections.timeline"), decision_history: t("documentReportSections.decision_history"), provenance: t("documentReportSections.provenance") },
        severityLabels: { critical: t("notificationSeverities.critical"), high: t("notificationSeverities.high"), medium: t("notificationSeverities.medium"), low: t("notificationSeverities.low"), info: t("notificationSeverities.info"), ok: t("documentReports.severity.ok") },
      }} />
      <DocumentReportExportBar
        availableFormats={["pdf", "csv", "json"]}
        onExport={async (format) => { "use server"; return exportComplianceAuditReport(reportBuildCtx, format); }}
        labels={{
          title: t("documentReportExport.title"), exportPdf: t("documentReportExport.pdf"), exportCsv: t("documentReportExport.csv"), exportJson: t("documentReportExport.json"), print: t("documentReportExport.print"),
          exporting: t("documentReportExport.exporting"), success: t("documentReportExport.success"), error: t("documentReportExport.error"),
        }}
      />

      <DocumentResponsibilityPanel summary={respSummary} labels={{
        title: t("documentResponsibilities.title"), empty: t("documentResponsibilities.empty"),
        columns: { role: t("documentResponsibilities.columns.role"), actor: t("documentResponsibilities.columns.actor"), urgency: t("documentResponsibilities.columns.urgency"), status: t("documentResponsibilities.columns.status") },
        kindLabels: { owner: t("responsibilityKinds.owner"), primary_actor: t("responsibilityKinds.primary_actor"), reviewer: t("responsibilityKinds.reviewer"), escalation_owner: t("responsibilityKinds.escalation_owner"), followup_owner: t("responsibilityKinds.followup_owner"), policy_observer: t("responsibilityKinds.policy_observer") },
        urgencyLabels: { critical: t("notificationSeverities.critical"), high: t("notificationSeverities.high"), medium: t("notificationSeverities.medium"), low: t("notificationSeverities.low") },
        statusLabels: { assigned: t("assignmentStatuses.assigned"), unassigned: t("assignmentStatuses.unassigned"), pending: t("assignmentStatuses.pending"), completed: t("assignmentStatuses.completed") },
      }} />

      <DocumentResolutionPlaybookPanel plan={resolutionSummary.plan} labels={{
        title: t("documentResolution.playbookTitle"), empty: t("documentResolution.playbookEmpty"),
        columns: { playbook: t("documentResolution.columns.playbook"), priority: t("documentResolution.columns.priority"), actions: t("documentResolution.columns.actions") },
        priorityLabels: { critical: t("notificationSeverities.critical"), high: t("notificationSeverities.high"), medium: t("notificationSeverities.medium"), low: t("notificationSeverities.low") },
        playbookLabels: { fix_missing_attachment: t("documentPlaybooks.fix_missing_attachment"), resolve_compliance_violation: t("documentPlaybooks.resolve_compliance_violation"), resolve_chain_conflict: t("documentPlaybooks.resolve_chain_conflict"), investigate_consequence_failure: t("documentPlaybooks.investigate_consequence_failure"), complete_open_followup: t("documentPlaybooks.complete_open_followup"), handle_escalation: t("documentPlaybooks.handle_escalation"), review_readiness_block: t("documentPlaybooks.review_readiness_block"), rerun_failed_export: t("documentPlaybooks.rerun_failed_export") },
      }} />
      <DocumentResolutionSummaryPanel summary={resolutionSummary} labels={{
        title: t("documentResolution.summaryTitle"), empty: t("documentResolution.summaryEmpty"),
        outcomeLabels: { resolved: t("resolutionOutcomes.resolved"), partially_resolved: t("resolutionOutcomes.partially_resolved"), unresolved: t("resolutionOutcomes.unresolved"), escalated: t("resolutionOutcomes.escalated"), dismissed: t("resolutionOutcomes.dismissed") },
        closureLabels: { auto_resolved: t("documentClosure.auto_resolved"), manually_resolved: t("documentClosure.manually_resolved"), still_open: t("documentClosure.still_open"), non_actionable: t("documentClosure.non_actionable"), escalated_further: t("documentClosure.escalated_further") },
        stats: { recommended: t("documentResolution.stats.recommended"), outcome: t("documentResolution.stats.outcome"), remaining: t("documentResolution.stats.remaining") },
      }} />
      <DocumentOperationalActionsPanel state={opStateVm} labels={{
        title: t("documentOperationalActions.title"), acknowledge: t("documentOperationalActions.acknowledge"), snooze: t("documentOperationalActions.snooze"), dismiss: t("documentOperationalActions.dismiss"), resolve: t("documentOperationalActions.resolve"), reopen: t("documentOperationalActions.reopen"), addNote: t("documentOperationalActions.addNote"), notePlaceholder: t("documentOperationalActions.notePlaceholder"),
      }} />
      <DocumentOperationalHistoryPanel history={opHistoryVm} labels={{
        title: t("documentOperationalHistory.title"), empty: t("documentOperationalHistory.empty"),
        actionLabels: { acknowledge: t("documentOperationalActions.acknowledge"), snooze: t("documentOperationalActions.snooze"), dismiss: t("documentOperationalActions.dismiss"), resolve_manually: t("documentOperationalActions.resolve"), reopen: t("documentOperationalActions.reopen"), add_note: t("documentOperationalActions.addNote") },
      }} />
      <DocumentAssignmentMutationsPanel vm={assignMutationVm} labels={{
        title: t("documentAssignmentMutations.title"), role: t("documentAssignmentMutations.role"), actor: t("documentAssignmentMutations.actor"), mode: t("documentAssignmentMutations.mode"),
        roles: { owner: t("documentAssignmentMutations.roles.owner"), assignee: t("documentAssignmentMutations.roles.assignee"), reviewer: t("documentAssignmentMutations.roles.reviewer"), escalation_owner: t("documentAssignmentMutations.roles.escalation_owner"), followup_owner: t("documentAssignmentMutations.roles.followup_owner") },
        modes: { rule_based: t("documentAssignmentMutations.modes.rule_based"), manual_override: t("documentAssignmentMutations.modes.manual_override"), handoff_override: t("documentAssignmentMutations.modes.handoff_override"), cleared_fallback: t("documentAssignmentMutations.modes.cleared_fallback") },
        actions: { assign: t("documentAssignmentMutations.actions.assign"), reassign: t("documentAssignmentMutations.actions.reassign"), handoff: t("documentAssignmentMutations.actions.handoff"), override: t("documentAssignmentMutations.actions.override"), clear_override: t("documentAssignmentMutations.actions.clear_override"), accept_handoff: t("documentAssignmentMutations.actions.accept_handoff"), reject_handoff: t("documentAssignmentMutations.actions.reject_handoff") },
        visibility: { normal: t("documentAssignmentMutations.visibility.normal"), overridden: t("documentAssignmentMutations.visibility.overridden"), handoff_pending: t("documentAssignmentMutations.visibility.handoff_pending") },
        handoffPending: t("documentAssignmentMutations.handoffPending"),
      }} />
      <DocumentAssignmentHistoryPanel vm={assignHistoryVm} labels={{
        title: t("documentAssignmentHistory.title"), noHistory: t("documentAssignmentHistory.noHistory"), totalChanges: t("documentAssignmentHistory.totalChanges"),
        actions: { assign: t("documentAssignmentHistory.actions.assign"), reassign: t("documentAssignmentHistory.actions.reassign"), handoff: t("documentAssignmentHistory.actions.handoff"), override: t("documentAssignmentHistory.actions.override"), clear_override: t("documentAssignmentHistory.actions.clear_override"), accept_handoff: t("documentAssignmentHistory.actions.accept_handoff"), reject_handoff: t("documentAssignmentHistory.actions.reject_handoff") },
      }} />
      <DocumentCollaborationPanel summary={collabSummaryVm} threads={collabThreadsVm} labels={{
        title: t("documentCollaboration.title"), empty: t("documentCollaboration.empty"),
        totalComments: t("documentCollaboration.totalComments"), totalThreads: t("documentCollaboration.totalThreads"),
        activeComments: t("documentCollaboration.activeComments"), mentionCount: t("documentCollaboration.mentionCount"),
        threadStates: { open: t("collaborationThreadStates.open"), resolved: t("collaborationThreadStates.resolved"), inactive: t("collaborationThreadStates.inactive") },
      }} />
      <DocumentSlaPanel sla={slaVm} labels={{
        title: t("documentSla.title"), noSla: t("documentSla.noSla"), remaining: t("documentSla.remaining"), timer: t("documentSla.timer"), targets: t("documentSla.targets"),
        breachLabels: { upcoming_due: t("slaBreachStates.upcoming_due"), due_now: t("slaBreachStates.due_now"), breached: t("slaBreachStates.breached"), severely_breached: t("slaBreachStates.severely_breached"), paused: t("slaBreachStates.paused"), completed: t("slaBreachStates.completed"), not_applicable: t("slaBreachStates.not_applicable") },
        dueBucketLabels: { overdue: t("slaDueBuckets.overdue"), due_today: t("slaDueBuckets.due_today"), due_tomorrow: t("slaDueBuckets.due_tomorrow"), due_this_week: t("slaDueBuckets.due_this_week"), due_later: t("slaDueBuckets.due_later"), no_sla: t("slaDueBuckets.no_sla") },
      }} />

      <DocumentAttachmentList
        items={attachments}
        emptyLabel={t("common.noAttachments")}
        allowedCategories={ruleSet.allowedCategories}
        requirementEvaluations={reqEvals}
        actions={{
          documentType: "expense_receipt",
          documentId: item.id,
          documentStatus: item.status,
          allowedActions: getAllowedActionsForStatus("expense_receipt", item.status),
          onUpload: uploadDocumentAttachment,
          onRemove: removeDocumentAttachment,
          onReplace: replaceDocumentAttachment,
        }}
      />

      <DocumentStatusConsequences
        documentType="expense_receipt"
        currentStatus={item.status as DocumentLifecycleStage}
        targetStatus={item.status as DocumentLifecycleStage}
      />
    </div>
  );
}
