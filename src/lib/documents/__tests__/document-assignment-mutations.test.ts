import { describe, it, expect } from "vitest";
import { resolveAssignmentOverrideLegality, buildOverrideStateFromMutation } from "../document-assignment-overrides";
import { buildAssignmentHandoffState, summarizeAssignmentHandoff, isHandoffPending } from "../document-assignment-handoffs";
import { mergeRuleBasedResponsibilitiesWithOverrides, resolveEffectiveQueueAssignmentCell, resolveAssignmentVisibilityState } from "../document-assignment-merge";
import { createDocumentAssignmentHistoryEvent, buildDocumentAssignmentHistory, summarizeAssignmentHistory, mapAssignmentHistoryToTimelineEvents } from "../document-assignment-history";
import { mapAssignmentMutationToViewModel, mapAssignmentHistoryToViewModel, mapAssignmentSummaryToBadgeModel } from "../document-assignment-mutation-view-model";
import type { DocumentAssignmentOverrideState, DocumentAssignmentMutationInput, DocumentAssignmentHistoryEvent } from "../document-assignment-mutation-types";

function makeOverride(partial: Partial<DocumentAssignmentOverrideState> = {}): DocumentAssignmentOverrideState {
  return {
    id: "ov-1", tenantId: "t1", documentType: "receipt", documentId: "d1", workItemKey: null,
    manualOwner: null, manualAssignee: null, manualReviewer: null, manualEscalationOwner: null, manualFollowupOwner: null,
    overrideReasonCode: null, overrideMode: "none", handoffStatus: "none",
    handoffFromActor: null, handoffToActor: null, comment: null, ...partial,
  };
}

function makeMutationInput(partial: Partial<DocumentAssignmentMutationInput> = {}): DocumentAssignmentMutationInput {
  return {
    tenantId: "t1", documentType: "receipt", documentId: "d1", workItemKey: null,
    actionCode: "assign", targetRole: "owner", targetActorLabel: "Alice",
    reasonCode: "manual_assignment", actorId: "u1", actorLabel: "Bob", comment: null, ...partial,
  };
}

function makeHistoryEvent(partial: Partial<DocumentAssignmentHistoryEvent> = {}): DocumentAssignmentHistoryEvent {
  return {
    id: "h1", documentType: "receipt", documentId: "d1", workItemKey: null,
    actionCode: "assign", previousAssignment: null, nextAssignment: "Alice",
    actorId: "u1", actorLabel: "Bob", comment: null, createdAt: "2026-01-01T10:00:00Z", ...partial,
  };
}

describe("resolveAssignmentOverrideLegality", () => {
  it("allows assign when mode is none", () => {
    expect(resolveAssignmentOverrideLegality(null, "assign")).toBe(true);
  });
  it("allows assign when mode is cleared", () => {
    expect(resolveAssignmentOverrideLegality(makeOverride({ overrideMode: "cleared" }), "assign")).toBe(true);
  });
  it("rejects assign when mode is manual", () => {
    expect(resolveAssignmentOverrideLegality(makeOverride({ overrideMode: "manual" }), "assign")).toBe(false);
  });
  it("allows reassign when mode is manual", () => {
    expect(resolveAssignmentOverrideLegality(makeOverride({ overrideMode: "manual" }), "reassign")).toBe(true);
  });
  it("allows clear_override when mode is manual", () => {
    expect(resolveAssignmentOverrideLegality(makeOverride({ overrideMode: "manual" }), "clear_override")).toBe(true);
  });
  it("allows accept_handoff when mode is handoff", () => {
    expect(resolveAssignmentOverrideLegality(makeOverride({ overrideMode: "handoff" }), "accept_handoff")).toBe(true);
  });
});

describe("buildOverrideStateFromMutation", () => {
  it("sets manual mode for assign", () => {
    const result = buildOverrideStateFromMutation(makeMutationInput({ actionCode: "assign", targetRole: "owner", targetActorLabel: "Alice" }), null);
    expect(result.manualOwner).toBe("Alice");
    expect(result.overrideMode).toBe("manual");
  });
  it("sets handoff mode for handoff", () => {
    const ov = makeOverride({ manualOwner: "Charlie" });
    const result = buildOverrideStateFromMutation(makeMutationInput({ actionCode: "handoff", targetRole: "owner", targetActorLabel: "Alice" }), ov);
    expect(result.overrideMode).toBe("handoff");
    expect(result.handoffStatus).toBe("pending");
    expect(result.handoffFromActor).toBe("Charlie");
    expect(result.handoffToActor).toBe("Alice");
  });
  it("clears override for clear_override", () => {
    const result = buildOverrideStateFromMutation(makeMutationInput({ actionCode: "clear_override", targetRole: "owner" }), makeOverride({ overrideMode: "manual", manualOwner: "Alice" }));
    expect(result.manualOwner).toBeNull();
    expect(result.overrideMode).toBe("cleared");
  });
});

describe("buildAssignmentHandoffState", () => {
  it("returns null when no handoff", () => {
    expect(buildAssignmentHandoffState(makeOverride(), "owner")).toBeNull();
  });
  it("returns handoff state when pending", () => {
    const ov = makeOverride({ overrideMode: "handoff", handoffFromActor: "A", handoffToActor: "B", handoffStatus: "pending" });
    const hs = buildAssignmentHandoffState(ov, "owner");
    expect(hs).not.toBeNull();
    expect(hs!.fromActor).toBe("A");
    expect(hs!.status).toBe("pending");
  });
});

describe("summarizeAssignmentHandoff", () => {
  it("returns inactive for null", () => {
    const s = summarizeAssignmentHandoff(null);
    expect(s.hasActiveHandoff).toBe(false);
  });
});

describe("isHandoffPending", () => {
  it("returns true for pending handoff", () => {
    expect(isHandoffPending(makeOverride({ overrideMode: "handoff", handoffStatus: "pending" }))).toBe(true);
  });
  it("returns false for none", () => {
    expect(isHandoffPending(null)).toBe(false);
  });
});

describe("mergeRuleBasedResponsibilitiesWithOverrides", () => {
  it("uses rule-based when no override", () => {
    const s = mergeRuleBasedResponsibilitiesWithOverrides({ owner: "RuleOwner" }, null);
    expect(s.entries.find((e) => e.role === "owner")!.actor).toBe("RuleOwner");
    expect(s.entries.find((e) => e.role === "owner")!.resolutionMode).toBe("rule_based");
    expect(s.hasManualOverrides).toBe(false);
  });
  it("overrides only the manual role", () => {
    const ov = makeOverride({ overrideMode: "manual", manualOwner: "ManualOwner" });
    const s = mergeRuleBasedResponsibilitiesWithOverrides({ owner: "RuleOwner", reviewer: "RuleReviewer" }, ov);
    expect(s.entries.find((e) => e.role === "owner")!.actor).toBe("ManualOwner");
    expect(s.entries.find((e) => e.role === "owner")!.resolutionMode).toBe("manual_override");
    expect(s.entries.find((e) => e.role === "reviewer")!.actor).toBe("RuleReviewer");
    expect(s.hasManualOverrides).toBe(true);
    expect(s.overriddenRoles).toContain("owner");
  });
  it("falls back to rule-based when cleared", () => {
    const ov = makeOverride({ overrideMode: "cleared" });
    const s = mergeRuleBasedResponsibilitiesWithOverrides({ owner: "RuleOwner" }, ov);
    expect(s.entries.find((e) => e.role === "owner")!.actor).toBe("RuleOwner");
    expect(s.entries.find((e) => e.role === "owner")!.resolutionMode).toBe("cleared_fallback");
  });
});

describe("resolveEffectiveQueueAssignmentCell", () => {
  it("picks assignee if available", () => {
    const s = mergeRuleBasedResponsibilitiesWithOverrides({ owner: "O", assignee: "A" }, null);
    const cell = resolveEffectiveQueueAssignmentCell(s);
    expect(cell.primaryActor).toBe("A");
  });
});

describe("resolveAssignmentVisibilityState", () => {
  it("returns normal for rule-based", () => {
    const s = mergeRuleBasedResponsibilitiesWithOverrides({}, null);
    expect(resolveAssignmentVisibilityState(s)).toBe("normal");
  });
  it("returns overridden for manual", () => {
    const ov = makeOverride({ overrideMode: "manual", manualOwner: "X" });
    const s = mergeRuleBasedResponsibilitiesWithOverrides({}, ov);
    expect(resolveAssignmentVisibilityState(s)).toBe("overridden");
  });
  it("returns handoff_pending for handoff", () => {
    const ov = makeOverride({ overrideMode: "handoff", manualOwner: "X" });
    const s = mergeRuleBasedResponsibilitiesWithOverrides({}, ov);
    expect(resolveAssignmentVisibilityState(s)).toBe("handoff_pending");
  });
});

describe("createDocumentAssignmentHistoryEvent", () => {
  it("creates event from mutation input", () => {
    const ev = createDocumentAssignmentHistoryEvent(makeMutationInput(), "OldOwner");
    expect(ev.actionCode).toBe("assign");
    expect(ev.previousAssignment).toBe("OldOwner");
    expect(ev.nextAssignment).toBe("Alice");
  });
});

describe("buildDocumentAssignmentHistory", () => {
  it("sorts newest first", () => {
    const events = [
      makeHistoryEvent({ id: "h1", createdAt: "2026-01-01T10:00:00Z" }),
      makeHistoryEvent({ id: "h2", createdAt: "2026-01-02T10:00:00Z" }),
    ];
    const sorted = buildDocumentAssignmentHistory(events);
    expect(sorted[0].id).toBe("h2");
  });
});

describe("summarizeAssignmentHistory", () => {
  it("summarizes correctly", () => {
    const events = [makeHistoryEvent(), makeHistoryEvent({ id: "h2", actorLabel: "Carol" })];
    const s = summarizeAssignmentHistory(events);
    expect(s.totalChanges).toBe(2);
    expect(s.uniqueActors).toContain("Bob");
    expect(s.uniqueActors).toContain("Carol");
  });
});

describe("mapAssignmentHistoryToTimelineEvents", () => {
  it("produces valid timeline events", () => {
    const events = [makeHistoryEvent()];
    const tl = mapAssignmentHistoryToTimelineEvents(events);
    expect(tl).toHaveLength(1);
    expect(tl[0].eventKind).toBe("decision_made");
    expect(tl[0].source).toBe("user_action");
  });
});

describe("mapAssignmentMutationToViewModel", () => {
  it("maps correctly", () => {
    const s = mergeRuleBasedResponsibilitiesWithOverrides({ owner: "O" }, null);
    const vm = mapAssignmentMutationToViewModel(s, null);
    expect(vm.effectiveEntries.length).toBe(5);
    expect(vm.overrideMode).toBe("none");
    expect(vm.availableActions).toContain("assign");
  });
});

describe("mapAssignmentHistoryToViewModel", () => {
  it("maps events to view model", () => {
    const vm = mapAssignmentHistoryToViewModel([makeHistoryEvent()]);
    expect(vm.totalChanges).toBe(1);
  });
});

describe("mapAssignmentSummaryToBadgeModel", () => {
  it("returns ok for rule_based", () => {
    const s = mergeRuleBasedResponsibilitiesWithOverrides({}, null);
    const badge = mapAssignmentSummaryToBadgeModel(s);
    expect(badge.severity).toBe("ok");
  });
  it("returns warn for handoff", () => {
    const ov = makeOverride({ overrideMode: "handoff", manualOwner: "X" });
    const s = mergeRuleBasedResponsibilitiesWithOverrides({}, ov);
    const badge = mapAssignmentSummaryToBadgeModel(s);
    expect(badge.severity).toBe("warn");
  });
});

describe("integration: assign -> handoff -> clear_override", () => {
  it("flows through the full lifecycle", () => {
    const assign = buildOverrideStateFromMutation(makeMutationInput({ actionCode: "assign", targetRole: "owner", targetActorLabel: "Alice" }), null);
    expect(assign.overrideMode).toBe("manual");
    expect(assign.manualOwner).toBe("Alice");

    const ov1 = makeOverride({ ...assign, overrideMode: assign.overrideMode! });
    const handoff = buildOverrideStateFromMutation(makeMutationInput({ actionCode: "handoff", targetRole: "owner", targetActorLabel: "Bob" }), ov1);
    expect(handoff.overrideMode).toBe("handoff");
    expect(handoff.handoffStatus).toBe("pending");

    const ov2 = makeOverride({ ...ov1, ...handoff, overrideMode: handoff.overrideMode! });
    const clear = buildOverrideStateFromMutation(makeMutationInput({ actionCode: "clear_override", targetRole: "owner" }), ov2);
    expect(clear.overrideMode).toBe("cleared");
    expect(clear.manualOwner).toBeNull();

    const ov3 = makeOverride({ ...ov2, ...clear, overrideMode: clear.overrideMode! });
    const merged = mergeRuleBasedResponsibilitiesWithOverrides({ owner: "RuleOwner" }, ov3);
    expect(merged.entries.find((e) => e.role === "owner")!.actor).toBe("RuleOwner");
    expect(merged.entries.find((e) => e.role === "owner")!.resolutionMode).toBe("cleared_fallback");
  });
});
