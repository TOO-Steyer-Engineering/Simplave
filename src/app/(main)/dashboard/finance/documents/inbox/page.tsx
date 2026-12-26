import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { buildDocumentWorkQueue, summarizeDocumentInbox } from "@/lib/documents/document-work-queue";
import type { DocumentWorkQueueBuildContext } from "@/lib/documents/document-work-queue-types";
import { DocumentInboxClient } from "./DocumentInboxClient";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

export default async function DocumentInboxPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();

  const contexts: DocumentWorkQueueBuildContext[] = [];

  const workItems = buildDocumentWorkQueue(contexts);
  const inbox = summarizeDocumentInbox(workItems);

  const severityLabels = { critical: t("notificationSeverities.critical"), high: t("notificationSeverities.high"), medium: t("notificationSeverities.medium"), low: t("notificationSeverities.low"), info: t("notificationSeverities.info") };
  const priorityLabels = { critical: t("documentQueueStats.priority.critical"), high: t("documentQueueStats.priority.high"), medium: t("documentQueueStats.priority.medium"), low: t("documentQueueStats.priority.low") };

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("documentInbox.title")} />
      <DocumentInboxClient
        inbox={inbox}
        summaryLabels={{
          title: t("documentInbox.summary.title"), totalItems: t("documentQueueStats.totalItems"), totalOpen: t("documentQueueStats.totalOpen"), totalResolved: t("documentQueueStats.totalResolved"),
          byPriority: t("documentQueueStats.byPriority"), exceptions: t("documentExceptions.title"), priorityLabels, severityLabels,
        }}
        tableLabels={{
          columns: { document: t("documentWorkQueue.columns.document"), kind: t("documentWorkQueue.columns.kind"), severity: t("documentWorkQueue.columns.severity"), priority: t("documentWorkQueue.columns.priority"), source: t("documentWorkQueue.columns.source"), exception: t("documentWorkQueue.columns.exception"), status: t("documentWorkQueue.columns.status") },
          empty: t("documentWorkQueue.empty"),
          kindLabels: { readiness_blocker: t("documentWorkItemKinds.readiness_blocker"), compliance_issue: t("documentWorkItemKinds.compliance_issue"), chain_conflict: t("documentWorkItemKinds.chain_conflict"), consequence_failure: t("documentWorkItemKinds.consequence_failure"), notification: t("documentWorkItemKinds.notification"), escalation: t("documentWorkItemKinds.escalation"), followup: t("documentWorkItemKinds.followup"), attachment_missing: t("documentWorkItemKinds.attachment_missing"), export_warning: t("documentWorkItemKinds.export_warning") },
          severityLabels, priorityLabels,
          sourceLabels: { readiness: t("documentWorkQueue.source.readiness"), compliance: t("documentWorkQueue.source.compliance"), chain_enforcement: t("documentWorkQueue.source.chain_enforcement"), consequence: t("documentWorkQueue.source.consequence"), notification: t("documentWorkQueue.source.notification"), escalation: t("documentWorkQueue.source.escalation"), followup: t("documentWorkQueue.source.followup"), attachment: t("documentWorkQueue.source.attachment"), export: t("documentWorkQueue.source.export") },
          exceptionLabels: { blocking: t("documentExceptionCodes.blocking"), overdue: t("documentExceptionCodes.overdue"), missing_required_data: t("documentExceptionCodes.missing_required_data"), policy_violation: t("documentExceptionCodes.policy_violation"), chain_conflict: t("documentExceptionCodes.chain_conflict"), consequence_failure: t("documentExceptionCodes.consequence_failure"), followup_open: t("documentExceptionCodes.followup_open"), escalation_required: t("documentExceptionCodes.escalation_required") },
          statusLabels: { open: t("followUpStatuses.open"), in_progress: t("followUpStatuses.in_progress"), resolved: t("followUpStatuses.resolved"), dismissed: t("followUpStatuses.dismissed") },
        }}
        exceptionLabels={{
          title: t("documentExceptions.title"), empty: t("documentExceptions.empty"), totalExceptions: t("documentExceptions.totalExceptions"),
          categoryLabels: { blocking: t("documentExceptionCodes.blocking"), overdue: t("documentExceptionCodes.overdue"), missing_required_data: t("documentExceptionCodes.missing_required_data"), policy_violation: t("documentExceptionCodes.policy_violation"), chain_conflict: t("documentExceptionCodes.chain_conflict"), consequence_failure: t("documentExceptionCodes.consequence_failure"), followup_open: t("documentExceptionCodes.followup_open"), escalation_required: t("documentExceptionCodes.escalation_required") },
          severityLabels,
        }}
        filterLabels={{ search: t("documentQueueFilters.search"), all: t("documentQueueFilters.all"), sortBy: t("documentQueueFilters.sortBy") }}
        sortLabels={{ priority: t("documentQueueFilters.sort.priority"), severity: t("documentQueueFilters.sort.severity"), createdAt: t("documentQueueFilters.sort.createdAt"), documentType: t("documentQueueFilters.sort.documentType"), status: t("documentQueueFilters.sort.status") }}
      />
    </div>
  );
}
