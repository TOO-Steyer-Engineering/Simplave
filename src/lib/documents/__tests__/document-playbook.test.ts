import { describe, it, expect } from "vitest";
import { resolveEligiblePlaybooks, computePlaybookProgress, getNextActionableStep, canStartStep, canCompleteStep, canSkipStep, isExecutionFinishable, computeExecutionBadge } from "../document-playbook-engine";
import { mapPlaybookToLibraryViewModel, mapPlaybookExecutionToViewModel } from "../document-playbook-view-model";
import { mapPlaybookExecutionToTimelineEvents } from "../document-playbook-timeline";
import { evaluateBulkPlaybookEligibility, executeBulkPlaybookLaunch } from "../document-playbook-bulk";
import type { OperationPlaybook, OperationPlaybookStep, PlaybookExecution, PlaybookExecutionStep, PlaybookEligibilityContext } from "../document-playbook-types";

function makePlaybook(partial: Partial<OperationPlaybook> = {}): OperationPlaybook {
  return {
    id: "pb1", tenantId: "t1", code: "fix_missing", title: "Fix Missing Attachment",
    description: null, playbookStatus: "active", documentType: null, operationType: null,
    currentStage: null, currentStatus: null, complianceFlag: null, priorityBand: null,
    steps: [], ...partial,
  };
}

function makeStepDef(partial: Partial<OperationPlaybookStep> = {}): OperationPlaybookStep {
  return {
    id: "sd1", playbookId: "pb1", stepOrder: 1, title: "Step 1",
    description: null, actionType: "manual", requirementType: "mandatory",
    skippable: false, estimatedMinutes: null, ...partial,
  };
}

function makeExecution(partial: Partial<PlaybookExecution> = {}): PlaybookExecution {
  return {
    id: "ex1", tenantId: "t1", playbookId: "pb1", documentType: "receipt",
    documentId: "d1", workItemKey: null, executionStatus: "active",
    launchedFrom: "single", launchedBy: "u1", launchedByLabel: "Alice",
    startedAt: "2026-01-01T10:00:00Z", completedAt: null, cancelledAt: null, dueAt: null,
    ...partial,
  };
}

function makeExecStep(partial: Partial<PlaybookExecutionStep> = {}): PlaybookExecutionStep {
  return {
    id: "es1", executionId: "ex1", stepDefinitionId: "sd1", stepOrder: 1,
    stepStatus: "pending", assigneeId: null, assigneeLabel: null,
    evidenceText: null, evidenceAttachmentId: null,
    startedAt: null, completedAt: null, skippedAt: null, notes: null, ...partial,
  };
}

function makeCtx(partial: Partial<PlaybookEligibilityContext> = {}): PlaybookEligibilityContext {
  return { documentType: "receipt", currentStage: null, currentStatus: null, complianceFlag: null, priorityBand: null, ...partial };
}

describe("resolveEligiblePlaybooks", () => {
  it("returns all active playbooks when no scoping", () => {
    const pbs = [makePlaybook(), makePlaybook({ id: "pb2", code: "pb2" })];
    expect(resolveEligiblePlaybooks(pbs, makeCtx())).toHaveLength(2);
  });
  it("filters by documentType", () => {
    const pbs = [makePlaybook({ documentType: "receipt" }), makePlaybook({ id: "pb2", code: "pb2", documentType: "dunning" })];
    expect(resolveEligiblePlaybooks(pbs, makeCtx({ documentType: "receipt" }))).toHaveLength(1);
  });
  it("excludes archived", () => {
    const pbs = [makePlaybook({ playbookStatus: "archived" })];
    expect(resolveEligiblePlaybooks(pbs, makeCtx())).toHaveLength(0);
  });
});

describe("computePlaybookProgress", () => {
  it("computes 0% for no completed steps", () => {
    const p = computePlaybookProgress(makeExecution(), [makeExecStep(), makeExecStep({ id: "es2", stepOrder: 2 })], "Test");
    expect(p.percentComplete).toBe(0);
    expect(p.totalSteps).toBe(2);
  });
  it("computes 50% for one of two completed", () => {
    const steps = [makeExecStep({ stepStatus: "completed", completedAt: "2026-01-01T11:00:00Z" }), makeExecStep({ id: "es2", stepOrder: 2 })];
    const p = computePlaybookProgress(makeExecution(), steps, "Test");
    expect(p.percentComplete).toBe(50);
  });
  it("counts skipped in progress", () => {
    const steps = [makeExecStep({ stepStatus: "skipped", skippedAt: "2026-01-01T11:00:00Z" }), makeExecStep({ id: "es2", stepOrder: 2, stepStatus: "completed", completedAt: "2026-01-01T12:00:00Z" })];
    const p = computePlaybookProgress(makeExecution(), steps, "Test");
    expect(p.percentComplete).toBe(100);
  });
  it("detects overdue", () => {
    const p = computePlaybookProgress(makeExecution({ dueAt: "2020-01-01T00:00:00Z" }), [makeExecStep()], "Test");
    expect(p.isOverdue).toBe(true);
  });
});

describe("getNextActionableStep", () => {
  it("returns first pending", () => {
    const steps = [makeExecStep({ stepStatus: "completed" }), makeExecStep({ id: "es2", stepOrder: 2 })];
    expect(getNextActionableStep(steps)?.stepOrder).toBe(2);
  });
  it("returns null when all done", () => {
    expect(getNextActionableStep([makeExecStep({ stepStatus: "completed" })])).toBeNull();
  });
});

describe("canStartStep", () => {
  it("allows start when prior steps completed", () => {
    const s1 = makeExecStep({ stepStatus: "completed" });
    const s2 = makeExecStep({ id: "es2", stepOrder: 2, stepStatus: "pending" });
    expect(canStartStep(s2, [s1, s2])).toBe(true);
  });
  it("blocks start when prior steps pending", () => {
    const s1 = makeExecStep();
    const s2 = makeExecStep({ id: "es2", stepOrder: 2 });
    expect(canStartStep(s2, [s1, s2])).toBe(false);
  });
});

describe("canCompleteStep", () => {
  it("requires note for note_required", () => {
    const step = makeExecStep({ stepStatus: "in_progress" });
    const def = makeStepDef({ actionType: "note_required" });
    expect(canCompleteStep(step, def).canComplete).toBe(false);
    expect(canCompleteStep(step, def).missingEvidence).toBe("note_required");
  });
  it("allows completion with evidence", () => {
    const step = makeExecStep({ stepStatus: "in_progress", evidenceText: "Done" });
    const def = makeStepDef({ actionType: "note_required" });
    expect(canCompleteStep(step, def).canComplete).toBe(true);
  });
  it("requires attachment for attachment_required", () => {
    const step = makeExecStep({ stepStatus: "in_progress" });
    const def = makeStepDef({ actionType: "attachment_required" });
    expect(canCompleteStep(step, def).missingEvidence).toBe("attachment_required");
  });
});

describe("canSkipStep", () => {
  it("allows skip when skippable", () => {
    expect(canSkipStep(makeExecStep(), makeStepDef({ skippable: true }))).toBe(true);
  });
  it("blocks skip when not skippable", () => {
    expect(canSkipStep(makeExecStep(), makeStepDef({ skippable: false }))).toBe(false);
  });
});

describe("isExecutionFinishable", () => {
  it("finishable when all mandatory completed", () => {
    const steps = [makeExecStep({ stepStatus: "completed" })];
    const defs = [makeStepDef()];
    expect(isExecutionFinishable(steps, defs)).toBe(true);
  });
  it("not finishable when mandatory pending", () => {
    const steps = [makeExecStep()];
    const defs = [makeStepDef()];
    expect(isExecutionFinishable(steps, defs)).toBe(false);
  });
});

describe("computeExecutionBadge", () => {
  it("returns ok for completed", () => {
    const p = computePlaybookProgress(makeExecution({ executionStatus: "completed" }), [], "T");
    expect(computeExecutionBadge(p).severity).toBe("ok");
  });
  it("returns error for overdue", () => {
    const p = computePlaybookProgress(makeExecution({ dueAt: "2020-01-01T00:00:00Z" }), [makeExecStep()], "T");
    expect(computeExecutionBadge(p).severity).toBe("error");
  });
});

describe("mapPlaybookToLibraryViewModel", () => {
  it("maps correctly", () => {
    const vm = mapPlaybookToLibraryViewModel(makePlaybook({ steps: [makeStepDef()] }));
    expect(vm.stepCount).toBe(1);
    expect(vm.code).toBe("fix_missing");
  });
});

describe("mapPlaybookExecutionToTimelineEvents", () => {
  it("creates launch event", () => {
    const events = mapPlaybookExecutionToTimelineEvents(makeExecution(), [], "Test");
    expect(events).toHaveLength(1);
    expect(events[0].titleKey).toBe("operationPlaybooks.launched");
  });
  it("creates step completed events", () => {
    const events = mapPlaybookExecutionToTimelineEvents(makeExecution(), [makeExecStep({ completedAt: "2026-01-01T11:00:00Z" })], "Test");
    expect(events.some((e) => e.titleKey === "operationPlaybooks.stepCompleted")).toBe(true);
  });
  it("creates cancelled event", () => {
    const events = mapPlaybookExecutionToTimelineEvents(makeExecution({ cancelledAt: "2026-01-01T12:00:00Z" }), [], "Test");
    expect(events.some((e) => e.titleKey === "operationPlaybooks.executionCancelled")).toBe(true);
  });
});

describe("evaluateBulkPlaybookEligibility", () => {
  it("marks eligible items", () => {
    const pbs = [makePlaybook({ documentType: "receipt" })];
    const items = [{ documentType: "receipt", documentId: "d1", workItemKey: null }];
    const ctxMap = new Map([["receipt:d1", makeCtx({ documentType: "receipt" })]]);
    const result = evaluateBulkPlaybookEligibility("pb1", pbs, items, ctxMap);
    expect(result[0].isEligible).toBe(true);
  });
  it("rejects ineligible items", () => {
    const pbs = [makePlaybook({ documentType: "dunning" })];
    const items = [{ documentType: "receipt", documentId: "d1", workItemKey: null }];
    const ctxMap = new Map([["receipt:d1", makeCtx({ documentType: "receipt" })]]);
    const result = evaluateBulkPlaybookEligibility("pb1", pbs, items, ctxMap);
    expect(result[0].isEligible).toBe(false);
  });
});

describe("executeBulkPlaybookLaunch", () => {
  it("succeeds for eligible, rejects for ineligible", () => {
    const items = [
      { documentType: "receipt", documentId: "d1", workItemKey: null },
      { documentType: "dunning", documentId: "d2", workItemKey: null },
    ];
    const eligibilities = [
      { itemRef: items[0], isEligible: true, reason: null },
      { itemRef: items[1], isEligible: false, reason: "not_eligible" },
    ];
    const results = executeBulkPlaybookLaunch("pb1", items, eligibilities);
    expect(results[0].resultCode).toBe("success");
    expect(results[1].resultCode).toBe("rejected");
  });
});
