import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";
import { getServerTranslator } from "@/i18n/server";
import { mapOperationsCockpitToViewModel } from "@/lib/documents/document-operations-cockpit-view-model";
import type { DocumentOperationsBuildContext } from "@/lib/documents/document-operations-cockpit-types";
import { loadOperationsQueue, loadOperationSavedViews, loadOperationTriagePresets, loadOperationCapacitySummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-queue";
import { loadOperationsRulesConsole, loadOperationsRuleIntegrityHistory, loadOperationsRuleChangeLog } from "@/app/(main)/dashboard/finance/_actions/document-operations-rules-console";
import { loadOperationPortfolioSnapshots } from "@/app/(main)/dashboard/finance/_actions/document-operations-executive";
import { loadOperationalLifecycleSummary, loadOperationalArchiveView, loadRetentionPolicySummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-lifecycle";
import { loadEffectiveOperationServiceProfile, loadOperationServiceProfiles } from "@/app/(main)/dashboard/finance/_actions/document-operations-service";
import { loadOperationControlSummary, loadOperationControlFindings, loadOperationControlProfiles } from "@/app/(main)/dashboard/finance/_actions/document-operations-controls";
import { loadPlaybookDraftSummary, runPlaybookDraftValidation, runPlaybookDraftSimulation } from "@/app/(main)/dashboard/finance/_actions/document-operations-playbook-authoring";
import { loadOperationalRiskSummary, loadOperationalExceptionSummary, loadRemediationProgramSummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-risk";
import { loadOperationOptimizationSummary, loadOperationOptimizationRecommendations, loadOperationOptimizationProfiles } from "@/app/(main)/dashboard/finance/_actions/document-operations-optimization";
import { loadOperationChangePackageSummary, loadOperationChangeReleaseHistory } from "@/app/(main)/dashboard/finance/_actions/document-operations-change";
import { loadOperationBenchmarkSummary, loadOperationMaturityAssessments } from "@/app/(main)/dashboard/finance/_actions/document-operations-benchmark";
import { loadOperationalBaselineLibrary, loadOperationalBaselineImports } from "@/app/(main)/dashboard/finance/_actions/document-operations-baselines";
import { loadOperationCertificationSummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-certification";
import { loadOperationOnboardingSummary } from "@/app/(main)/dashboard/finance/_actions/document-operations-adoption";
import { loadOperationCrossModuleSummary, loadOperationCrossModuleLinks } from "@/app/(main)/dashboard/finance/_actions/document-operations-cross-module";
import { DocumentOperationsClient } from "./DocumentOperationsClient";
import { OperationsQueueSection } from "./OperationsQueueSection";
import { DocumentOperationsCapacityPanel } from "@/components/documents/DocumentOperationsCapacityPanel";
import { DocumentOperationsRulesConsolePanel } from "@/components/documents/DocumentOperationsRulesConsolePanel";
import { RuleIntegrityFindingsPanel } from "@/components/documents/RuleIntegrityFindingsPanel";
import { DocumentOperationsExecutivePanel } from "@/components/documents/DocumentOperationsExecutivePanel";
import { DocumentOperationsLifecyclePanel } from "@/components/documents/DocumentOperationsLifecyclePanel";
import { OperationalArchiveListPanel } from "@/components/documents/OperationalArchiveListPanel";
import { DocumentOperationsServicePanel } from "@/components/documents/DocumentOperationsServicePanel";
import { OperationServiceProfileLibraryPanel } from "@/components/documents/OperationServiceProfileLibraryPanel";
import { DocumentOperationsControlsPanel } from "@/components/documents/DocumentOperationsControlsPanel";
import { OperationControlFindingsPanel } from "@/components/documents/OperationControlFindingsPanel";
import { DocumentOperationsPlaybookAuthoringPanel } from "@/components/documents/DocumentOperationsPlaybookAuthoringPanel";
import { PlaybookSimulationPanel } from "@/components/documents/PlaybookSimulationPanel";
import { DocumentOperationsRiskRegisterPanel } from "@/components/documents/DocumentOperationsRiskRegisterPanel";
import { OperationalRemediationProgramPanel } from "@/components/documents/OperationalRemediationProgramPanel";
import { DocumentOperationsOptimizationPanel } from "@/components/documents/DocumentOperationsOptimizationPanel";
import { OptimizationRecommendationListPanel } from "@/components/documents/OptimizationRecommendationListPanel";
import { DocumentOperationsChangeManagementPanel } from "@/components/documents/DocumentOperationsChangeManagementPanel";
import { OperationChangeReleaseHistoryPanel } from "@/components/documents/OperationChangeReleaseHistoryPanel";
import { DocumentOperationsBenchmarkPanel } from "@/components/documents/DocumentOperationsBenchmarkPanel";
import { OperationMaturityAssessmentPanel } from "@/components/documents/OperationMaturityAssessmentPanel";
import { DocumentOperationsBaselinesPanel } from "@/components/documents/DocumentOperationsBaselinesPanel";
import { OperationalBaselineImportsPanel } from "@/components/documents/OperationalBaselineImportsPanel";
import { DocumentOperationsCertificationPanel } from "@/components/documents/DocumentOperationsCertificationPanel";
import { OperationReadinessGatesPanel } from "@/components/documents/OperationReadinessGatesPanel";
import { DocumentOperationsAdoptionPanel } from "@/components/documents/DocumentOperationsAdoptionPanel";
import { OperationOnboardingMilestonePanel } from "@/components/documents/OperationOnboardingMilestonePanel";
import { DocumentOperationsCrossModulePanel } from "@/components/documents/DocumentOperationsCrossModulePanel";
import { OperationCrossModuleLinkListPanel } from "@/components/documents/OperationCrossModuleLinkListPanel";
import { OperatorQuickPathStrip } from "@/components/documents/OperatorQuickPathStrip";
import { OperationScorecardWidget } from "@/components/documents/OperationScorecardWidget";
import { OperationRiskProgressWidget } from "@/components/documents/OperationRiskProgressWidget";
import { DocumentOperationsGuidedSetupPanel } from "@/components/documents/DocumentOperationsGuidedSetupPanel";
import { OperationStarterPackagesPanel } from "@/components/documents/OperationStarterPackagesPanel";
import { buildOperatorQuickPaths } from "@/lib/documents/document-operations-ui-priority";
import { mapToQuickPathStripViewModel } from "@/lib/documents/document-operations-ui-polish-view-model";
import { mapToScorecardWidget, mapToRiskProgress } from "@/lib/documents/document-operations-visualization-view-model";
import {
  buildTenantSetupSteps,
  recommendOperationalStarterPackages,
  checkPackageCompatibility,
} from "@/lib/documents/document-operations-setup-engine";
import { mapToSetupCard, mapToPackageSummary } from "@/lib/documents/document-operations-setup-view-model";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

export default async function DocumentOperationsCockpitPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const { t } = await getServerTranslator();

  const ctx: DocumentOperationsBuildContext = { workItems: [], slaBreachCount: 0, escalatedCount: 0, resolvedCount: 0, reopenedCount: 0, acknowledgedCount: 0, snoozedCount: 0 };
  const data = mapOperationsCockpitToViewModel(ctx);

  const [
    { items: queueItems, buckets: queueBuckets },
    savedViews,
    triagePresets,
    capacityCards,
    rulesConsole,
    ruleChangeLog,
    executiveReport,
    lifecycleSummary,
    archiveView,
    retentionSummary,
    serviceProfile,
    serviceProfiles,
    controlSummary,
    controlFindings,
    controlProfiles,
    playbookDraftSummary,
    riskSummary,
    exceptionSummary,
    remediationSummary,
    optimizationSummary,
    optimizationRecommendations,
    optimizationProfiles,
    changePackageSummary,
    changeReleaseHistory,
    benchmarkSummary,
    maturityAssessments,
    baselineLibrary,
    baselineImports,
    certificationSummary,
    adoptionSummary,
    crossModuleSummary,
    crossModuleLinks,
  ] = await Promise.all([
    loadOperationsQueue({}),
    loadOperationSavedViews(),
    loadOperationTriagePresets(),
    loadOperationCapacitySummary(),
    loadOperationsRulesConsole(),
    loadOperationsRuleChangeLog(undefined, 10),
    loadOperationPortfolioSnapshots("operations", 1).then((s) => {
      const p = s[0]?.payload as { metrics?: Record<string, number> } | undefined;
      if (!p?.metrics) return { healthSlices: [] as Array<{ dimension: string; value: number; severity: string }>, riskDrivers: [] as string[] };
      return {
        healthSlices: Object.entries(p.metrics).map(([dim, val]) => ({ dimension: dim, value: val, severity: "ok" })),
        riskDrivers: [] as string[],
      };
    }).catch(() => ({ healthSlices: [], riskDrivers: [] })),
    loadOperationalLifecycleSummary(),
    loadOperationalArchiveView(),
    loadRetentionPolicySummary(),
    loadEffectiveOperationServiceProfile({}).catch(() => null),
    loadOperationServiceProfiles(),
    loadOperationControlSummary(),
    loadOperationControlFindings(),
    loadOperationControlProfiles(),
    loadPlaybookDraftSummary().then(async (s) => {
      const draftId = s.selected?.id;
      if (!draftId) return { ...s, validation: null, readiness: null };
      const v = await runPlaybookDraftValidation(draftId);
      return { ...s, validation: v.validation, readiness: v.readiness };
    }),
    loadOperationalRiskSummary(),
    loadOperationalExceptionSummary(),
    loadRemediationProgramSummary(),
    loadOperationOptimizationSummary(),
    loadOperationOptimizationRecommendations(),
    loadOperationOptimizationProfiles(),
    loadOperationChangePackageSummary(),
    loadOperationChangeReleaseHistory(undefined, 20),
    loadOperationBenchmarkSummary(),
    loadOperationMaturityAssessments(),
    loadOperationalBaselineLibrary(),
    loadOperationalBaselineImports(),
    loadOperationCertificationSummary(),
    loadOperationOnboardingSummary(),
    loadOperationCrossModuleSummary(),
    loadOperationCrossModuleLinks(),
  ]);

  const queueLabels = {
    title: t("operationQueue.title"),
    savedViews: t("operationQueue.savedViews"),
    triagePresets: t("operationQueue.triagePresets"),
    empty: t("operationQueue.empty"),
    buckets: {
      breached: t("operationQueue.buckets.breached"),
      approval_blocked: t("operationQueue.buckets.approval_blocked"),
      escalated: t("operationQueue.buckets.escalated"),
      unassigned: t("operationQueue.buckets.unassigned"),
      normal: t("operationQueue.buckets.normal"),
    },
  };

  const capacityLabels = {
    title: t("operationQueue.capacity.title"),
    openCount: t("operationQueue.capacity.openCount"),
    breachedCount: t("operationQueue.capacity.breachedCount"),
    pressure: t("operationQueue.capacity.pressure"),
    empty: t("operationQueue.capacity.empty"),
  };

  const quickPathStrip = mapToQuickPathStripViewModel(
    buildOperatorQuickPaths({ hasQueueAccess: true, hasApprovalAccess: true, hasEscalationAccess: true }),
    true
  );

  return (
    <div className="space-y-4">
      <ShellPageTitle title={t("documentOperationsCockpit.title")} />
      <OperatorQuickPathStrip
        viewModel={quickPathStrip}
        labels={{
          title: t("operationUiPolish.quickPathTitle"),
          triage: t("operationUiPolish.quickPaths.triage"),
          bulkAssign: t("operationUiPolish.quickPaths.bulkAssign"),
          approvalPending: t("operationUiPolish.quickPaths.approvalPending"),
          escalationReview: t("operationUiPolish.quickPaths.escalationReview"),
        }}
      />
      <DocumentOperationsClient
        data={data}
        kpiLabels={{ open_work_items: t("operationsMetricCodes.open_work_items"), open_blockers: t("operationsMetricCodes.open_blockers"), acknowledged_items: t("operationsMetricCodes.acknowledged_items"), snoozed_items: t("operationsMetricCodes.snoozed_items"), breached_slas: t("operationsMetricCodes.breached_slas"), escalated_items: t("operationsMetricCodes.escalated_items"), unresolved_high_severity: t("operationsMetricCodes.unresolved_high_severity"), resolved_items: t("operationsMetricCodes.resolved_items"), reopened_items: t("operationsMetricCodes.reopened_items"), compliance_risk: t("operationsMetricCodes.compliance_risk") }}
        trendLabels={{ title: t("operationsTrendBuckets.title"), seriesLabels: { open_items: t("operationsTrendBuckets.open_items"), exception_distribution: t("operationsTrendBuckets.exception_distribution"), document_type_distribution: t("operationsTrendBuckets.document_type_distribution") } }}
        workloadLabels={{ title: t("operationsWorkload.title"), dimensionLabels: { document_type: t("operationsWorkload.document_type"), severity: t("operationsWorkload.severity"), responsibility: t("operationsWorkload.responsibility") }, columns: { label: t("operationsWorkload.columns.label"), count: t("operationsWorkload.columns.count"), highSeverity: t("operationsWorkload.columns.highSeverity") } }}
        filterLabels={{ timeWindow: t("operationsFilters.timeWindow"), documentType: t("operationsFilters.documentType"), severity: t("operationsFilters.severity"), reset: t("operationsFilters.reset"), timeWindowOptions: { today: t("operationsTimeWindows.today"), last_7_days: t("operationsTimeWindows.last_7_days"), last_30_days: t("operationsTimeWindows.last_30_days"), last_90_days: t("operationsTimeWindows.last_90_days"), all_time: t("operationsTimeWindows.all_time") } }}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <OperationsQueueSection
          initialItems={queueItems}
          initialBuckets={queueBuckets}
          savedViews={savedViews}
          triagePresets={triagePresets}
          labels={queueLabels}
        />
        <DocumentOperationsCapacityPanel cards={capacityCards} labels={capacityLabels} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsRulesConsolePanel
          rules={rulesConsole.rules}
          summary={rulesConsole.summary}
          changeLog={ruleChangeLog}
          labels={{
            title: t("operationRulesConsole.title"),
            domain: t("operationRulesConsole.domain"),
            code: t("operationRulesConsole.code"),
            status: t("operationRulesConsole.status"),
            runIntegrityCheck: t("operationRulesConsole.runIntegrityCheck"),
            recentChanges: t("operationRulesConsole.recentChanges"),
            empty: t("operationRulesConsole.empty"),
            domainLabels: {
              orchestration: t("operationRulesConsole.domainLabels.orchestration"),
              governance: t("operationRulesConsole.domainLabels.governance"),
              communication: t("operationRulesConsole.domainLabels.communication"),
              predictive: t("operationRulesConsole.domainLabels.predictive"),
              assist: t("operationRulesConsole.domainLabels.assist"),
              scenarios: t("operationRulesConsole.domainLabels.scenarios"),
            },
          }}
        />
        <RuleIntegrityFindingsPanel
          findings={rulesConsole.findings}
          labels={{
            title: t("operationRulesConsole.integrityTitle"),
            empty: t("operationRulesConsole.integrityEmpty"),
            conflictClass: t("operationRulesConsole.conflictClass"),
            message: t("operationRulesConsole.message"),
            remediation: t("operationRulesConsole.remediation"),
            conflictLabels: {
              duplicate_scope: t("operationRulesConsole.conflictLabels.duplicate_scope"),
              mutually_exclusive_priority: t("operationRulesConsole.conflictLabels.mutually_exclusive_priority"),
              disabled_dependency: t("operationRulesConsole.conflictLabels.disabled_dependency"),
              unreachable_template: t("operationRulesConsole.conflictLabels.unreachable_template"),
              shadowed_rule: t("operationRulesConsole.conflictLabels.shadowed_rule"),
            },
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsExecutivePanel
          healthSlices={executiveReport?.healthSlices ?? []}
          riskDrivers={executiveReport?.riskDrivers ?? []}
          labels={{
            title: t("operationExecutive.title"),
            empty: t("operationExecutive.empty"),
            portfolioHealth: t("operationExecutive.portfolioHealth"),
            riskDrivers: t("operationExecutive.riskDrivers"),
            severityLabels: { ok: t("operationExecutive.severityOk"), warning: t("operationExecutive.severityWarning"), critical: t("operationExecutive.severityCritical") },
          }}
        />
        <OperationScorecardWidget
          viewModel={mapToScorecardWidget(executiveReport?.healthSlices ?? [])}
          labels={{
            title: t("operationVisualization.scorecard"),
            fallbackTitle: t("operationVisualization.fallbackSummary"),
            empty: t("operationVisualization.empty"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsLifecyclePanel
          card={null}
          labels={{
            title: t("operationLifecycle.title"),
            lifecycleState: t("operationLifecycle.lifecycleState"),
            retentionPolicy: t("operationLifecycle.retentionPolicy"),
            archiveEligibility: t("operationLifecycle.archiveEligibility"),
            restoreAvailability: t("operationLifecycle.restoreAvailability"),
            archiveSummary: t("operationLifecycle.archiveSummary"),
            empty: t("operationLifecycle.empty"),
            stateLabels: {
              active: t("operationLifecycle.stateLabels.active"),
              closing: t("operationLifecycle.stateLabels.closing"),
              archived: t("operationLifecycle.stateLabels.archived"),
              retained: t("operationLifecycle.stateLabels.retained"),
              restorable: t("operationLifecycle.stateLabels.restorable"),
              purge_pending: t("operationLifecycle.stateLabels.purge_pending"),
            },
          }}
        />
        <OperationalArchiveListPanel
          items={archiveView}
          labels={{
            title: t("operationLifecycle.title"),
            lifecycleState: t("operationLifecycle.lifecycleState"),
            archivedAt: t("operationLifecycle.archiveSummary"),
            restoreUntil: t("operationLifecycle.restoreWindow"),
            restore: t("operationLifecycle.restore"),
            empty: t("operationLifecycle.empty"),
            filterByState: t("operationLifecycle.filterByState"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsServicePanel
          profile={serviceProfile?.profile ?? null}
          obligations={serviceProfile?.obligations ?? []}
          breachBanners={serviceProfile?.breachBanners ?? []}
          labels={{
            title: t("operationService.title"),
            effectiveProfile: t("operationService.effectiveProfile"),
            activeCommitments: t("operationService.activeCommitments"),
            obligationDue: t("operationService.obligationDue"),
            breachObligations: t("operationService.breachObligations"),
            profileApplicability: t("operationService.profileApplicability"),
            empty: t("operationService.empty"),
            obligationStatusLabels: {
              active: t("operationService.obligationStatusLabels.active"),
              met: t("operationService.obligationStatusLabels.met"),
              breached: t("operationService.obligationStatusLabels.breached"),
              waived: t("operationService.obligationStatusLabels.waived"),
              expired: t("operationService.obligationStatusLabels.expired"),
            },
          }}
        />
        <OperationServiceProfileLibraryPanel
          profiles={serviceProfiles}
          labels={{
            title: t("operationService.profileLibrary"),
            code: t("operationService.code"),
            name: t("operationService.name"),
            status: t("operationService.status"),
            empty: t("operationService.empty"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsControlsPanel
          surveillanceCards={controlSummary.surveillanceCards}
          findings={controlFindings}
          labels={{
            title: t("operationControls.title"),
            surveillanceSummary: t("operationControls.surveillanceSummary"),
            topFindings: t("operationControls.topFindings"),
            driftClasses: t("operationControls.driftClasses"),
            remediationHints: t("operationControls.remediationHints"),
            runSurveillance: t("operationControls.runSurveillance"),
            empty: t("operationControls.empty"),
          }}
          profileId={controlProfiles[0]?.id ?? controlSummary.runs[0]?.profile_id}
        />
        <OperationControlFindingsPanel
          findings={controlFindings}
          labels={{
            title: t("operationControls.findings"),
            status: t("operationControls.status"),
            severity: t("operationControls.severity"),
            remediation: t("operationControls.remediation"),
            acknowledge: t("operationControls.acknowledge"),
            dismiss: t("operationControls.dismiss"),
            empty: t("operationControls.empty"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsPlaybookAuthoringPanel
          draft={playbookDraftSummary.selected}
          validation={playbookDraftSummary.validation}
          readiness={playbookDraftSummary.readiness}
          labels={{
            title: t("operationPlaybookAuthoring.title"),
            draftMetadata: t("operationPlaybookAuthoring.draftMetadata"),
            scope: t("operationPlaybookAuthoring.scope"),
            stepBuilder: t("operationPlaybookAuthoring.stepBuilder"),
            validationSummary: t("operationPlaybookAuthoring.validationSummary"),
            publishReadiness: t("operationPlaybookAuthoring.publishReadiness"),
            validate: t("operationPlaybookAuthoring.validate"),
            empty: t("operationPlaybookAuthoring.empty"),
            statusLabels: {
              draft: t("operationPlaybookAuthoring.statusLabels.draft"),
              in_review: t("operationPlaybookAuthoring.statusLabels.in_review"),
              validated: t("operationPlaybookAuthoring.statusLabels.validated"),
              archived: t("operationPlaybookAuthoring.statusLabels.archived"),
              published: t("operationPlaybookAuthoring.statusLabels.published"),
            },
          }}
          draftId={playbookDraftSummary.selected?.id}
        />
        <PlaybookSimulationPanel
          trace={[]}
          summary={null}
          eligibility={null}
          labels={{
            title: t("operationPlaybookAuthoring.title"),
            simulationTrace: t("operationPlaybookAuthoring.simulationTrace"),
            branchDecisions: t("operationPlaybookAuthoring.branchDecisions"),
            evidenceRequirements: t("operationPlaybookAuthoring.evidenceRequirements"),
            eligibilityPreview: t("operationPlaybookAuthoring.eligibilityPreview"),
            runSimulation: t("operationPlaybookAuthoring.runSimulation"),
            empty: t("operationPlaybookAuthoring.empty"),
          }}
          draftId={playbookDraftSummary.selected?.id}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsRiskRegisterPanel
          risks={riskSummary.risks}
          exceptions={exceptionSummary.exceptions}
          remediationCards={remediationSummary.programs}
          labels={{
            title: t("operationRisk.title"),
            risks: t("operationRisk.risks"),
            exceptions: t("operationRisk.exceptions"),
            linkedContext: t("operationRisk.linkedContext"),
            remediationPrograms: t("operationRisk.remediationPrograms"),
            empty: t("operationRisk.empty"),
            severityLabels: {
              low: t("operationRisk.severityLabels.low"),
              medium: t("operationRisk.severityLabels.medium"),
              high: t("operationRisk.severityLabels.high"),
              critical: t("operationRisk.severityLabels.critical"),
            },
          }}
        />
        <OperationalRemediationProgramPanel
          programs={remediationSummary.programs}
          labels={{
            title: t("operationRemediation.title"),
            progress: t("operationRemediation.progress"),
            dueState: t("operationRemediation.dueState"),
            empty: t("operationRemediation.empty"),
          }}
        />
        <OperationRiskProgressWidget
          viewModel={mapToRiskProgress(
            remediationSummary.programs.map((p) => ({
              id: p.programId,
              label: p.title,
              totalCount: p.itemCount,
              completedCount: p.doneCount,
            }))
          )}
          labels={{
            title: t("operationVisualization.riskProgress"),
            progress: t("operationRemediation.progress"),
            fallbackTitle: t("operationVisualization.fallbackSummary"),
            empty: t("operationVisualization.empty"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsOptimizationPanel
          recommendations={optimizationRecommendations}
          labels={{
            title: t("operationOptimization.title"),
            rankedRecommendations: t("operationOptimization.rankedRecommendations"),
            rationale: t("operationOptimization.rationale"),
            expectedImpact: t("operationOptimization.expectedImpact"),
            runOptimization: t("operationOptimization.runOptimization"),
            empty: t("operationOptimization.empty"),
            recommendationTypeLabels: {
              capacity_rebalancing: t("operationOptimization.recommendationTypeLabels.capacity_rebalancing"),
              remediation_sequencing: t("operationOptimization.recommendationTypeLabels.remediation_sequencing"),
            },
          }}
          profileId={optimizationProfiles[0]?.id}
        />
        <OptimizationRecommendationListPanel
          recommendations={optimizationRecommendations}
          labels={{
            title: t("operationOptimization.rankedRecommendations"),
            type: t("operationOptimization.type"),
            priority: t("operationOptimization.priority"),
            status: t("operationOptimization.status"),
            rationale: t("operationOptimization.rationale"),
            expectedImpact: t("operationOptimization.expectedImpact"),
            review: t("operationOptimization.review"),
            dismiss: t("operationOptimization.dismiss"),
            empty: t("operationOptimization.empty"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsChangeManagementPanel
          releaseCards={changePackageSummary.releaseCards}
          rollbackRefs={changePackageSummary.rollbackRefs}
          labels={{
            title: t("operationChange.title"),
            packageStatus: t("operationChange.packageStatus"),
            affectedDomains: t("operationChange.affectedDomains"),
            rolloutReadiness: t("operationChange.rolloutReadiness"),
            activationWindow: t("operationChange.activationWindow"),
            rollbackReferences: t("operationChange.rollbackReferences"),
            empty: t("operationChange.empty"),
            statusLabels: {
              draft: t("operationChange.statusLabels.draft"),
              review: t("operationChange.statusLabels.review"),
              approved: t("operationChange.statusLabels.approved"),
              scheduled: t("operationChange.statusLabels.scheduled"),
              active: t("operationChange.statusLabels.active"),
              rolled_back: t("operationChange.statusLabels.rolled_back"),
              archived: t("operationChange.statusLabels.archived"),
            },
            readinessLabels: {
              ready: t("operationChange.readinessLabels.ready"),
              not_ready: t("operationChange.readinessLabels.not_ready"),
            },
          }}
        />
        <OperationChangeReleaseHistoryPanel
          timeline={changeReleaseHistory.timeline}
          labels={{
            title: t("operationChange.releaseHistory.title"),
            eventType: t("operationChange.releaseHistory.eventType"),
            actor: t("operationChange.releaseHistory.actor"),
            date: t("operationChange.releaseHistory.date"),
            empty: t("operationChange.releaseHistory.empty"),
            eventTypeLabels: {
              created: t("operationChange.releaseHistory.eventTypeLabels.created"),
              approved: t("operationChange.releaseHistory.eventTypeLabels.approved"),
              scheduled: t("operationChange.releaseHistory.eventTypeLabels.scheduled"),
              activated: t("operationChange.releaseHistory.eventTypeLabels.activated"),
              rolled_back: t("operationChange.releaseHistory.eventTypeLabels.rolled_back"),
              archived: t("operationChange.releaseHistory.eventTypeLabels.archived"),
            },
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsBenchmarkPanel
          scorecard={benchmarkSummary.scorecard}
          trendWidget={benchmarkSummary.trendWidget}
          labels={{
            title: t("operationBenchmark.title"),
            healthIndices: t("operationBenchmark.healthIndices"),
            maturityDomains: t("operationBenchmark.maturityDomains"),
            totalScore: t("operationBenchmark.totalScore"),
            trendComparison: t("operationBenchmark.trendComparison"),
            empty: t("operationBenchmark.empty"),
            badgeLabels: {
              healthy: t("operationBenchmark.badgeLabels.healthy"),
              improving: t("operationBenchmark.badgeLabels.improving"),
              attention: t("operationBenchmark.badgeLabels.attention"),
              critical: t("operationBenchmark.badgeLabels.critical"),
            },
          }}
        />
        <OperationMaturityAssessmentPanel
          maturityCards={maturityAssessments.maturityCards}
          labels={{
            title: t("operationBenchmark.maturityDomains"),
            domain: t("operationBenchmark.healthIndices"),
            score: t("operationBenchmark.totalScore"),
            empty: t("operationBenchmark.empty"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsBaselinesPanel
          libraryRows={baselineLibrary.libraryRows}
          labels={{
            title: t("operationBaselines.title"),
            domain: t("operationBaselines.domain"),
            version: t("operationBaselines.version"),
            importAction: t("operationBaselines.importAction"),
            empty: t("operationBaselines.empty"),
            statusLabels: {
              draft: t("operationBaselines.statusLabels.draft"),
              published: t("operationBaselines.statusLabels.published"),
              imported: t("operationBaselines.statusLabels.imported"),
              diverged: t("operationBaselines.statusLabels.diverged"),
              incompatible: t("operationBaselines.statusLabels.incompatible"),
            },
          }}
        />
        <OperationalBaselineImportsPanel
          importCards={baselineImports.importCards}
          divergenceBanner={baselineImports.divergenceBanner}
          labels={{
            title: t("operationBaselines.imports.title"),
            sourceVersion: t("operationBaselines.imports.sourceVersion"),
            localVersion: t("operationBaselines.imports.localVersion"),
            status: t("operationBaselines.imports.status"),
            compatibility: t("operationBaselines.imports.compatibility"),
            empty: t("operationBaselines.imports.empty"),
            divergenceBanner: t("operationBaselines.imports.divergenceBanner"),
            statusLabels: {
              draft: t("operationBaselines.statusLabels.draft"),
              published: t("operationBaselines.statusLabels.published"),
              imported: t("operationBaselines.statusLabels.imported"),
              diverged: t("operationBaselines.statusLabels.diverged"),
              incompatible: t("operationBaselines.statusLabels.incompatible"),
            },
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsGuidedSetupPanel
          setupCard={mapToSetupCard(
            buildTenantSetupSteps([
              { id: "s1", stepKey: "import_baselines", state: baselineLibrary.libraryRows.length > 0 ? "completed" : "not_started", order: 1, dependsOn: [] },
              { id: "s2", stepKey: "configure_adoption", state: adoptionSummary.programs.length > 0 ? "completed" : "not_started", order: 2, dependsOn: ["s1"] },
              { id: "s3", stepKey: "run_certification", state: certificationSummary.profiles.length > 0 ? "completed" : "not_started", order: 3, dependsOn: ["s2"] },
            ])
          )}
          labels={{
            title: t("operationSetup.title"),
            progress: t("operationSetup.progress"),
            blockers: t("operationSetup.blockers"),
            nextActions: t("operationSetup.nextActions"),
            empty: t("operationSetup.empty"),
            badgeLabels: {
              not_started: t("operationSetup.badgeLabels.not_started"),
              in_progress: t("operationSetup.badgeLabels.in_progress"),
              ready: t("operationSetup.badgeLabels.ready"),
            },
          }}
        />
        <OperationStarterPackagesPanel
          packages={(() => {
            const pkgs = [
              { id: "p1", code: "min", name: "Minimal", track: "minimal" as const, baselineIds: [] as string[], benchmarkProfileIds: [] as string[], certificationGoalIds: [] as string[] },
              { id: "p2", code: "rec", name: "Recommended", track: "recommended" as const, baselineIds: [] as string[], benchmarkProfileIds: [] as string[], certificationGoalIds: [] as string[] },
            ];
            const existingIds = baselineLibrary.libraryRows.map((r) => r.id);
            return recommendOperationalStarterPackages(pkgs, {
              adoptionProgress: adoptionSummary.progressWidget?.progressPercent,
              certificationPassed: certificationSummary.certificationCard?.resultStatus === "pass",
              baselineCount: baselineLibrary.libraryRows.length,
            }).map((rec) => {
              const pkg = pkgs.find((p) => p.id === rec.packageId)!;
              return mapToPackageSummary(rec, checkPackageCompatibility(pkg, existingIds));
            });
          })()}
          labels={{
            title: t("operationSetup.starterPackages.title"),
            packageName: t("operationSetup.starterPackages.packageName"),
            matchScore: t("operationSetup.starterPackages.matchScore"),
            compatibility: t("operationSetup.starterPackages.compatibility"),
            empty: t("operationSetup.starterPackages.empty"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsCertificationPanel
          certificationCard={certificationSummary.certificationCard}
          readinessBanner={certificationSummary.readinessBanner}
          gateResults={certificationSummary.gateResults}
          profileId={certificationSummary.profiles[0]?.id ?? null}
          labels={{
            title: t("operationCertification.title"),
            certificationStatus: t("operationCertification.certificationStatus"),
            gateOutcomes: t("operationCertification.gateOutcomes"),
            validityWindow: t("operationCertification.validityWindow"),
            failedRationale: t("operationCertification.failedRationale"),
            runCertification: t("operationCertification.runCertification"),
            empty: t("operationCertification.empty"),
            resultLabels: {
              pass: t("operationCertification.resultLabels.pass"),
              conditional_pass: t("operationCertification.resultLabels.conditional_pass"),
              fail: t("operationCertification.resultLabels.fail"),
              expired: t("operationCertification.resultLabels.expired"),
            },
          }}
        />
        <OperationReadinessGatesPanel
          gateRows={certificationSummary.gateResults}
          labels={{
            title: t("operationCertification.readinessGates.title"),
            gateCode: t("operationCertification.readinessGates.gateCode"),
            gateType: t("operationCertification.readinessGates.gateType"),
            result: t("operationCertification.readinessGates.result"),
            rationale: t("operationCertification.readinessGates.rationale"),
            requirementView: t("operationCertification.readinessGates.requirementView"),
            empty: t("operationCertification.readinessGates.empty"),
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsAdoptionPanel
          progressWidget={adoptionSummary.progressWidget}
          labels={{
            title: t("operationAdoption.title"),
            onboardingProgress: t("operationAdoption.onboardingProgress"),
            adoptionCheckpoints: t("operationAdoption.adoptionCheckpoints"),
            blockers: t("operationAdoption.blockers"),
            recommendedNextSteps: t("operationAdoption.recommendedNextSteps"),
            empty: t("operationAdoption.empty"),
          }}
        />
        <OperationOnboardingMilestonePanel
          timeline={adoptionSummary.timeline}
          labels={{
            title: t("operationAdoption.milestones.title"),
            milestoneCode: t("operationAdoption.milestones.milestoneCode"),
            status: t("operationAdoption.milestones.status"),
            completedAt: t("operationAdoption.milestones.completedAt"),
            empty: t("operationAdoption.milestones.empty"),
            statusLabels: {
              pending: t("operationAdoption.milestones.statusLabels.pending"),
              in_progress: t("operationAdoption.milestones.statusLabels.in_progress"),
              completed: t("operationAdoption.milestones.statusLabels.completed"),
              blocked: t("operationAdoption.milestones.statusLabels.blocked"),
              skipped: t("operationAdoption.milestones.statusLabels.skipped"),
            },
          }}
        />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DocumentOperationsCrossModulePanel
          contextCard={crossModuleSummary.contextCard}
          fallbackBanner={crossModuleSummary.fallbackBanner}
          labels={{
            title: t("operationCrossModule.title"),
            projectContext: t("operationCrossModule.projectContext"),
            hrContext: t("operationCrossModule.hrContext"),
            financeContext: t("operationCrossModule.financeContext"),
            gapIndicator: t("operationCrossModule.gapIndicator"),
            empty: t("operationCrossModule.empty"),
          }}
        />
        <OperationCrossModuleLinkListPanel
          linkRows={crossModuleLinks.linkRows}
          labels={{
            title: t("operationCrossModule.linkList.title"),
            linkType: t("operationCrossModule.linkList.linkType"),
            externalReference: t("operationCrossModule.linkList.externalReference"),
            status: t("operationCrossModule.linkList.status"),
            empty: t("operationCrossModule.linkList.empty"),
            linkTypeLabels: {
              project: t("operationCrossModule.linkList.linkTypeLabels.project"),
              hr: t("operationCrossModule.linkList.linkTypeLabels.hr"),
              finance_master: t("operationCrossModule.linkList.linkTypeLabels.finance_master"),
              customer: t("operationCrossModule.linkList.linkTypeLabels.customer"),
              workflow: t("operationCrossModule.linkList.linkTypeLabels.workflow"),
              other: t("operationCrossModule.linkList.linkTypeLabels.other"),
            },
          }}
        />
      </div>
    </div>
  );
}
