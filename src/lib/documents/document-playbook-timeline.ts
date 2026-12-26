/**
 * P42u: Timeline integration for playbook events.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";
import type { PlaybookExecution, PlaybookExecutionStep } from "./document-playbook-types";

export function mapPlaybookExecutionToTimelineEvents(execution: PlaybookExecution, steps: PlaybookExecutionStep[], playbookTitle: string): DocumentTimelineEvent[] {
  const events: DocumentTimelineEvent[] = [];

  events.push({
    id: `pb-launch-${execution.id}`,
    occurredAt: execution.startedAt,
    eventKind: "decision_made",
    source: "user_action",
    titleKey: "operationPlaybooks.launched",
    descriptionKey: null,
    severity: "info",
    outcome: "executed",
    actorLabel: execution.launchedByLabel ?? null,
    actorKind: "user",
    reasonCodes: ["playbook_launched"],
    metadata: { playbookTitle, executionId: execution.id },
    sortKey: execution.startedAt,
  });

  for (const step of steps) {
    if (step.completedAt) {
      events.push({
        id: `pb-step-done-${step.id}`,
        occurredAt: step.completedAt,
        eventKind: "decision_made",
        source: "user_action",
        titleKey: "operationPlaybooks.stepCompleted",
        descriptionKey: null,
        severity: "success",
        outcome: "executed",
        actorLabel: step.assigneeLabel ?? null,
        actorKind: "user",
        reasonCodes: ["playbook_step_completed"],
        metadata: { stepOrder: String(step.stepOrder), executionId: execution.id },
        sortKey: step.completedAt,
      });
    }
    if (step.skippedAt) {
      events.push({
        id: `pb-step-skip-${step.id}`,
        occurredAt: step.skippedAt,
        eventKind: "decision_made",
        source: "user_action",
        titleKey: "operationPlaybooks.stepSkipped",
        descriptionKey: null,
        severity: "info",
        outcome: "skip",
        actorLabel: step.assigneeLabel ?? null,
        actorKind: "user",
        reasonCodes: ["playbook_step_skipped"],
        metadata: { stepOrder: String(step.stepOrder), executionId: execution.id },
        sortKey: step.skippedAt,
      });
    }
  }

  if (execution.completedAt) {
    events.push({
      id: `pb-finished-${execution.id}`,
      occurredAt: execution.completedAt,
      eventKind: "decision_made",
      source: "system",
      titleKey: "operationPlaybooks.executionCompleted",
      descriptionKey: null,
      severity: "success",
      outcome: "executed",
      actorLabel: null,
      actorKind: "system",
      reasonCodes: ["playbook_execution_completed"],
      metadata: { playbookTitle, executionId: execution.id },
      sortKey: execution.completedAt,
    });
  }

  if (execution.cancelledAt) {
    events.push({
      id: `pb-cancelled-${execution.id}`,
      occurredAt: execution.cancelledAt,
      eventKind: "decision_made",
      source: "user_action",
      titleKey: "operationPlaybooks.executionCancelled",
      descriptionKey: null,
      severity: "warning",
      outcome: "blocked",
      actorLabel: execution.launchedByLabel ?? null,
      actorKind: "user",
      reasonCodes: ["playbook_execution_cancelled"],
      metadata: { playbookTitle, executionId: execution.id },
      sortKey: execution.cancelledAt,
    });
  }

  return events;
}
