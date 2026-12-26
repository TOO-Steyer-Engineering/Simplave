import { describe, it, expect } from "vitest";
import { isTransitionLegal, resolveNextState, resolveOperationalVisibility, summarizeDocumentOperationalState, mergeComputedAndPersistedOperationalState } from "../document-operational-state";
import { createOperationalHistoryEvent, buildDocumentOperationalHistory, summarizeOperationalHistory, mapOperationalHistoryToTimelineEvents } from "../document-operational-state-history";
import { mapOperationalStateToViewModel, mapOperationalHistoryToViewModel, mapOperationalSummaryToBadgeModel } from "../document-operational-state-view-model";
import type { DocumentOperationalState } from "../document-operational-state-types";
import type { DocumentWorkItem } from "../document-work-queue-types";

function makeState(overrides: Partial<DocumentOperationalState> = {}): DocumentOperationalState {
  return { id: "s1", tenantId: "t1", documentType: "receipt", documentId: "r1", workItemKey: null, exceptionKey: null, ackState: "none", snoozeUntil: null, dismissedAt: null, dismissedReasonCode: null, manuallyResolvedAt: null, reopenedAt: null, operatorNote: null, lastChangedBy: null, lastChangedAt: new Date().toISOString(), ...overrides };
}

function makeWorkItem(overrides: Partial<DocumentWorkItem> = {}): DocumentWorkItem {
  return { id: "wi1", documentType: "receipt", documentId: "r1", documentLabel: "R1", kind: "readiness_blocker", status: "open", priority: "high", severity: "high", sourceDomain: "readiness", exceptionCode: "blocking", exceptionCategory: "blocking", dueState: "no_due_date", titleKey: "test", reasons: [], link: { href: "/test", label: "Test" }, metadata: {}, createdAt: new Date().toISOString(), ...overrides };
}

describe("isTransitionLegal", () => {
  it("allows acknowledge from none", () => expect(isTransitionLegal("none", "acknowledge")).toBe(true));
  it("blocks acknowledge from dismissed", () => expect(isTransitionLegal("dismissed", "acknowledge")).toBe(false));
  it("allows reopen from dismissed", () => expect(isTransitionLegal("dismissed", "reopen")).toBe(true));
  it("allows reopen from manually_resolved", () => expect(isTransitionLegal("manually_resolved", "reopen")).toBe(true));
  it("allows add_note from any state", () => expect(isTransitionLegal("acknowledged", "add_note")).toBe(true));
});

describe("resolveNextState", () => {
  it("returns acknowledged", () => expect(resolveNextState("none", "acknowledge")).toBe("acknowledged"));
  it("returns snoozed", () => expect(resolveNextState("none", "snooze")).toBe("snoozed"));
  it("returns reopened", () => expect(resolveNextState("dismissed", "reopen")).toBe("reopened"));
});

describe("resolveOperationalVisibility", () => {
  it("returns visible for null", () => expect(resolveOperationalVisibility(null)).toBe("visible"));
  it("returns dismissed_hidden for dismissed state", () => expect(resolveOperationalVisibility(makeState({ ackState: "dismissed" }))).toBe("dismissed_hidden"));
  it("returns resolved_hidden for manually_resolved", () => expect(resolveOperationalVisibility(makeState({ ackState: "manually_resolved" }))).toBe("resolved_hidden"));
  it("returns visible for acknowledged", () => expect(resolveOperationalVisibility(makeState({ ackState: "acknowledged" }))).toBe("visible"));
});

describe("summarizeDocumentOperationalState", () => {
  it("returns all false for null", () => { const s = summarizeDocumentOperationalState(null); expect(s.isAcknowledged).toBe(false); });
  it("returns acknowledged", () => { const s = summarizeDocumentOperationalState(makeState({ ackState: "acknowledged" })); expect(s.isAcknowledged).toBe(true); });
});

describe("mergeComputedAndPersistedOperationalState", () => {
  it("merges work item with null state", () => {
    const merged = mergeComputedAndPersistedOperationalState(makeWorkItem(), null);
    expect(merged.operationalVisibility).toBe("visible");
  });
});

describe("createOperationalHistoryEvent", () => {
  it("creates event", () => {
    const event = createOperationalHistoryEvent("receipt", "r1", null, "acknowledge", "none", "acknowledged", "u1", "User", null);
    expect(event.actionCode).toBe("acknowledge");
  });
});

describe("buildDocumentOperationalHistory", () => {
  it("sorts by createdAt descending", () => {
    const e1 = createOperationalHistoryEvent("receipt", "r1", null, "acknowledge", null, null, null, null, null);
    const e2 = createOperationalHistoryEvent("receipt", "r1", null, "snooze", null, null, null, null, null);
    const sorted = buildDocumentOperationalHistory([e1, e2]);
    expect(sorted[0].createdAt >= sorted[1].createdAt).toBe(true);
  });
});

describe("summarizeOperationalHistory", () => {
  it("counts by action", () => {
    const e1 = createOperationalHistoryEvent("receipt", "r1", null, "acknowledge", null, null, null, null, null);
    const summary = summarizeOperationalHistory([e1]);
    expect(summary.byAction.acknowledge).toBe(1);
  });
});

describe("mapOperationalHistoryToTimelineEvents", () => {
  it("maps to timeline events", () => {
    const e1 = createOperationalHistoryEvent("receipt", "r1", null, "acknowledge", null, null, null, null, null);
    const timeline = mapOperationalHistoryToTimelineEvents([e1]);
    expect(timeline[0].kind).toBe("operational_acknowledge");
  });
});

describe("mapOperationalStateToViewModel", () => {
  it("maps null to default", () => { const vm = mapOperationalStateToViewModel(null); expect(vm.ackState).toBe("none"); });
  it("maps dismissed state", () => { const vm = mapOperationalStateToViewModel(makeState({ ackState: "dismissed" })); expect(vm.isActionable).toBe(false); });
});

describe("mapOperationalSummaryToBadgeModel", () => {
  it("returns correct badge for acknowledged", () => { const b = mapOperationalSummaryToBadgeModel("acknowledged"); expect(b.variant).toBe("default"); });
  it("returns correct badge for dismissed", () => { const b = mapOperationalSummaryToBadgeModel("dismissed"); expect(b.variant).toBe("muted"); });
});
