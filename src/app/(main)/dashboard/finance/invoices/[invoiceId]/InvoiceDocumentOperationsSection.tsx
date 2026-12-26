"use client";

import { DocumentOperationsWorkspacePanel } from "@/components/documents/DocumentOperationsWorkspacePanel";
import { DocumentOperationsKnowledgePanel } from "@/components/documents/DocumentOperationsKnowledgePanel";
import { DocumentOperationsExternalPanel } from "@/components/documents/DocumentOperationsExternalPanel";
import { DocumentOperationsAssistPanel } from "@/components/documents/DocumentOperationsAssistPanel";
import { DocumentOperationsPredictivePanel } from "@/components/documents/DocumentOperationsPredictivePanel";
import { DocumentOperationsCommunicationPanel } from "@/components/documents/DocumentOperationsCommunicationPanel";
import { DocumentOperationsPortalPanel } from "@/components/documents/DocumentOperationsPortalPanel";
import { DocumentOperationsScenarioPanel } from "@/components/documents/DocumentOperationsScenarioPanel";
import { DocumentOperationsCaseGraphPanel } from "@/components/documents/DocumentOperationsCaseGraphPanel";

export type InvoiceDocumentOperationsSectionProps = {
  invoiceId: string;
  workspace: React.ComponentProps<typeof DocumentOperationsWorkspacePanel>["viewModel"];
  recommendations: React.ComponentProps<typeof DocumentOperationsKnowledgePanel>["recommendations"];
  externalSessions: React.ComponentProps<typeof DocumentOperationsExternalPanel>["sessions"];
  assistFlows: React.ComponentProps<typeof DocumentOperationsAssistPanel>["flows"];
  predictiveSignals: React.ComponentProps<typeof DocumentOperationsPredictivePanel>["signals"];
  commSummary: {
    summary: React.ComponentProps<typeof DocumentOperationsCommunicationPanel>["summary"];
    historyRows: React.ComponentProps<typeof DocumentOperationsCommunicationPanel>["historyRows"];
    pendingCards: React.ComponentProps<typeof DocumentOperationsCommunicationPanel>["pendingCards"];
  };
  portalTouchpoints: React.ComponentProps<typeof DocumentOperationsPortalPanel>["touchpoints"];
  caseGraph: {
    groups: React.ComponentProps<typeof DocumentOperationsCaseGraphPanel>["groups"];
    blockers: React.ComponentProps<typeof DocumentOperationsCaseGraphPanel>["blockers"];
    dependencies: React.ComponentProps<typeof DocumentOperationsCaseGraphPanel>["dependencies"];
  };
  workspaceLabels: React.ComponentProps<typeof DocumentOperationsWorkspacePanel>["labels"];
  knowledgeLabels: React.ComponentProps<typeof DocumentOperationsKnowledgePanel>["labels"];
  externalLabels: React.ComponentProps<typeof DocumentOperationsExternalPanel>["labels"];
  assistLabels: React.ComponentProps<typeof DocumentOperationsAssistPanel>["labels"];
  predictiveLabels: React.ComponentProps<typeof DocumentOperationsPredictivePanel>["labels"];
  communicationLabels: React.ComponentProps<typeof DocumentOperationsCommunicationPanel>["labels"];
  portalLabels: React.ComponentProps<typeof DocumentOperationsPortalPanel>["labels"];
  caseGraphLabels: React.ComponentProps<typeof DocumentOperationsCaseGraphPanel>["labels"];
  scenarioLabels: React.ComponentProps<typeof DocumentOperationsScenarioPanel>["labels"];
};

export function InvoiceDocumentOperationsSection({
  invoiceId,
  workspace,
  recommendations,
  externalSessions,
  assistFlows,
  predictiveSignals,
  commSummary,
  portalTouchpoints,
  caseGraph,
  workspaceLabels,
  knowledgeLabels,
  externalLabels,
  assistLabels,
  predictiveLabels,
  communicationLabels,
  portalLabels,
  caseGraphLabels,
  scenarioLabels,
}: InvoiceDocumentOperationsSectionProps) {
  return (
    <DocumentOperationsWorkspacePanel viewModel={workspace} labels={workspaceLabels}>
      <DocumentOperationsKnowledgePanel
        recommendations={recommendations}
        labels={knowledgeLabels}
      />
      <DocumentOperationsExternalPanel
        sessions={externalSessions}
        documentId={invoiceId}
        labels={externalLabels}
      />
      <DocumentOperationsAssistPanel
        flows={assistFlows}
        documentId={invoiceId}
        labels={assistLabels}
      />
      <DocumentOperationsPredictivePanel
        signals={predictiveSignals}
        labels={predictiveLabels}
      />
      <DocumentOperationsCommunicationPanel
        summary={commSummary.summary}
        historyRows={commSummary.historyRows}
        pendingCards={commSummary.pendingCards}
        documentId={invoiceId}
        labels={communicationLabels}
      />
      <DocumentOperationsPortalPanel
        touchpoints={portalTouchpoints}
        documentId={invoiceId}
        labels={portalLabels}
      />
      <DocumentOperationsCaseGraphPanel
        groups={caseGraph.groups}
        blockers={caseGraph.blockers}
        dependencies={caseGraph.dependencies}
        labels={caseGraphLabels}
      />
      <DocumentOperationsScenarioPanel
        scenarioCards={[]}
        comparisonRows={[]}
        labels={scenarioLabels}
      />
    </DocumentOperationsWorkspacePanel>
  );
}
