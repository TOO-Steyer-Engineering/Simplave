import { redirect } from "next/navigation";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { requireLegalAdmin } from "@/lib/permissions/requirePermission";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";
import {
  getTenantLegalRuntimeOverviewAction,
  getTenantLegalReminderRunsAction,
  getEffectiveTenantLegalRuntimePolicyAction,
  getLegalRunReportingMetricsAction,
  getEffectivenessMetricsAction,
  getTenantHealthTrendsAction,
  getComplianceReportAction,
  getComplianceEvidenceSnapshotsAction,
} from "@/lib/legal/actions";
import { TenantLegalRuntimeOverviewCard } from "@/components/legal/TenantLegalRuntimeOverviewCard";
import { LegalOperationalFollowUpCard } from "@/components/legal/LegalOperationalFollowUpCard";
import { LegalPolicyControlsCard } from "@/components/legal/LegalPolicyControlsCard";
import { LegalRunObservabilityCard } from "@/components/legal/LegalRunObservabilityCard";
import { LegalAnalyticsComplianceCard } from "@/components/legal/LegalAnalyticsComplianceCard";
import { LegalAuditDeliveryCard } from "@/components/legal/LegalAuditDeliveryCard";
import { LegalReviewExceptionCard } from "@/components/legal/LegalReviewExceptionCard";
import { LegalResolutionClosureCard } from "@/components/legal/LegalResolutionClosureCard";
import { LegalSlaGovernanceCard } from "@/components/legal/LegalSlaGovernanceCard";
import { LegalGovernanceOperationsPanel } from "@/components/legal/LegalGovernanceOperationsPanel";
import { loadGovernanceOperationsDashboard } from "@/lib/legal/governance-work-queue";

export const metadata = {
  title: "Tenant Legal Runtime",
  description: "Runtime-Übersicht für Tenant-Admins",
};

export default async function TenantLegalRuntimePage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(Routes.auth.login);

  await requireLegalAdmin(supabase);

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).single();
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    return (
      <TreePageMain>
        <TreePageSection>
          <p className="text-[var(--shell-text-muted)]">
            {t("common.noData")} — {t("errors.codes.NO_TENANT_CONTEXT")}
          </p>
        </TreePageSection>
      </TreePageMain>
    );
  }

  const [overview, reminderRuns, policy, runMetrics, effectiveness, trends, compliance, snapshots, governanceOps] =
    await Promise.all([
      getTenantLegalRuntimeOverviewAction(tenantId),
      getTenantLegalReminderRunsAction(tenantId, 15),
      getEffectiveTenantLegalRuntimePolicyAction(tenantId),
      getLegalRunReportingMetricsAction(tenantId),
      getEffectivenessMetricsAction(tenantId, 90),
      getTenantHealthTrendsAction(tenantId, 30),
      getComplianceReportAction(tenantId),
      getComplianceEvidenceSnapshotsAction(tenantId, 10),
      loadGovernanceOperationsDashboard(supabase, tenantId, user.id),
    ]);
  if (!overview) {
    return (
      <TreePageMain>
        <TreePageSection>
          <p className="text-[var(--shell-text-muted)]">{t("common.noData")}</p>
        </TreePageSection>
      </TreePageMain>
    );
  }

  return (
    <TreePageMain>
      <TreePageHeader
        title={t("legal.settings.tenantLegalRuntime")}
        description={t("legal.settings.activeRuntimeDetails")}
      />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <TenantLegalRuntimeOverviewCard overview={overview} />
        <LegalPolicyControlsCard tenantId={tenantId} initialPolicy={policy} />
        <LegalOperationalFollowUpCard
          overview={overview}
          reminderRuns={reminderRuns}
          tenantId={tenantId}
        />
        <LegalRunObservabilityCard
          metrics={runMetrics ?? null}
          reminderRuns={reminderRuns}
          overview={overview}
        />
        <LegalAnalyticsComplianceCard
          effectiveness={effectiveness ?? null}
          trends={trends ?? null}
          compliance={compliance ?? null}
          windowDays={30}
        />
        <LegalAuditDeliveryCard tenantId={tenantId} initialSnapshots={snapshots ?? []} />
        <LegalReviewExceptionCard tenantId={tenantId} />
        <LegalResolutionClosureCard tenantId={tenantId} />
        <LegalGovernanceOperationsPanel
          tenantId={tenantId}
          initialReporting={governanceOps.reporting}
          initialCapacity={governanceOps.capacity}
          initialOwnership={governanceOps.ownership}
          initialWorkloadBalancing={governanceOps.workloadBalancing}
          initialRoutingVisibility={governanceOps.routingVisibility}
          initialQueue={governanceOps.queue}
          initialSavedViews={governanceOps.savedViews}
          initialAssignableUsers={governanceOps.assignableUsers}
          initialSuggestionsByResolution={governanceOps.suggestionsByResolution}
          initialRoutingHintsByResolution={governanceOps.routingHintsByResolution}
          initialAssignmentAutomationPolicy={governanceOps.assignmentAutomationPolicy}
          initialRoutingPresets={governanceOps.routingPresets}
          initialTriagePlaybooks={governanceOps.triagePlaybooks}
          initialAutomationVisibility={governanceOps.automationVisibility}
        />
        <LegalSlaGovernanceCard tenantId={tenantId} />
      </TreePageSection>
    </TreePageMain>
  );
}
