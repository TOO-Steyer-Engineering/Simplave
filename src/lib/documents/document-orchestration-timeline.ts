/**
 * P42x: Timeline integration for orchestration run events. Produces P42i-compatible events.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";
import type { OrchestrationRun, OrchestrationRunAction } from "./document-orchestration-types";

export function mapOrchestrationRunToTimelineEvents(run: OrchestrationRun, policyName: string, runActions: OrchestrationRunAction[]): DocumentTimelineEvent[] {
  const events: DocumentTimelineEvent[] = [];

  events.push({
    id: `orch-run-${run.id}`,
    occurredAt: run.createdAt,
    eventKind: "decision_made",
    source: "system",
    titleKey: run.runStatus === "matched" ? "operationOrchestration.runMatched" :
      run.runStatus === "applied" ? "operationOrchestration.runApplied" :
      run.runStatus === "skipped" ? "operationOrchestration.runSkipped" :
      run.runStatus === "blocked" ? "operationOrchestration.runBlocked" : "operationOrchestration.runError",
    descriptionKey: run.blockedReason ? "operationOrchestration.blockedReason" : null,
    severity: run.runStatus === "error" ? "error" : run.runStatus === "blocked" ? "warning" : "info",
    outcome: run.runStatus === "applied" ? "executed" : run.runStatus === "blocked" ? "blocked" : "skip",
    actorLabel: null,
    actorKind: "system",
    reasonCodes: ["orchestration_run"],
    metadata: { policyName, runStatus: run.runStatus, blockedReason: run.blockedReason ?? "" },
    sortKey: run.createdAt,
  });

  for (const ra of runActions) {
    if (ra.actionStatus === "applied" && ra.executedAt) {
      events.push({
        id: `orch-action-${ra.id}`,
        occurredAt: ra.executedAt,
        eventKind: "decision_made",
        source: "system",
        titleKey: "operationOrchestration.actionApplied",
        descriptionKey: ra.executionNote ? "operationOrchestration.actionNote" : null,
        severity: "success",
        outcome: "executed",
        actorLabel: null,
        actorKind: "system",
        reasonCodes: [ra.actionType],
        metadata: { actionType: ra.actionType, targetReference: ra.targetReference ?? "" },
        sortKey: ra.executedAt,
      });
    }
    if (ra.actionStatus === "blocked") {
      events.push({
        id: `orch-action-blocked-${ra.id}`,
        occurredAt: run.createdAt,
        eventKind: "decision_made",
        source: "system",
        titleKey: "operationOrchestration.actionBlocked",
        descriptionKey: ra.executionNote ? "operationOrchestration.actionNote" : null,
        severity: "warning",
        outcome: "blocked",
        actorLabel: null,
        actorKind: "system",
        reasonCodes: [ra.actionType],
        metadata: { actionType: ra.actionType },
        sortKey: run.createdAt,
      });
    }
  }

  return events;
}
