import { describe, it, expect } from "vitest";
import {
  evaluateCommunicationRules,
  buildOperationMessageDraft,
  computeMessageLifecycleState,
  isReminderDue,
  computeResponseTrackingState,
  computeCommunicationBadge,
} from "../document-operations-communication-engine";
import { mapMessageEventToTimelineEntry, mapMessageToTimelineEntry } from "../document-operations-communication-timeline";
import {
  mapMessageToHistoryRowViewModel,
  mapMessageToPendingResponseCard,
  buildCommunicationWorkspaceSummary,
} from "../document-operations-communication-view-model";
import type { CommunicationRule, OperationMessage, OperationMessageEvent } from "../document-operations-communication-types";

function makeRule(partial: Partial<CommunicationRule> = {}): CommunicationRule {
  return {
    id: "r1",
    tenantId: "t1",
    code: "follow_up",
    name: "Follow Up",
    status: "active",
    triggerSource: "manual",
    targetScope: "internal_user",
    channelType: "in_app",
    filters: {},
    reminderPolicy: { enabled: true, delayHours: 24 },
    responseRequired: true,
    createdBy: null,
    updatedAt: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

function makeMessage(partial: Partial<OperationMessage> = {}): OperationMessage {
  return {
    id: "m1",
    tenantId: "t1",
    documentId: "doc-1",
    operationId: null,
    sessionId: null,
    ruleId: "r1",
    messageType: "follow_up",
    channelType: "in_app",
    targetKind: "internal_user",
    targetReference: null,
    subject: "Please respond",
    bodyPayload: {},
    messageStatus: "queued",
    responseRequired: true,
    dueAt: new Date(Date.now() + 86400000).toISOString(),
    createdBy: null,
    createdAt: "2026-01-01T00:00:00Z",
    sentAt: null,
    respondedAt: null,
    ...partial,
  };
}

describe("document-operations-communication-engine", () => {
  describe("evaluateCommunicationRules", () => {
    it("filters to active rules only", () => {
      const rules = [makeRule({ status: "active" }), makeRule({ id: "r2", status: "draft" })];
      const out = evaluateCommunicationRules(rules, { targetKind: "internal_user" });
      expect(out).toHaveLength(1);
      expect(out[0]!.status).toBe("active");
    });
    it("matches target scope", () => {
      const rules = [makeRule({ targetScope: "internal_user" })];
      const out = evaluateCommunicationRules(rules, { targetKind: "internal_user" });
      expect(out).toHaveLength(1);
    });
  });

  describe("buildOperationMessageDraft", () => {
    it("builds draft with due_at when response required", () => {
      const rule = makeRule({ responseRequired: true, reminderPolicy: { enabled: true, delayHours: 24 } });
      const draft = buildOperationMessageDraft(rule, { documentId: "doc-1", subject: "Test" });
      expect(draft.documentId).toBe("doc-1");
      expect(draft.subject).toBe("Test");
      expect(draft.responseRequired).toBe(true);
      expect(draft.dueAt).toBeTruthy();
    });
  });

  describe("computeMessageLifecycleState", () => {
    it("returns responded for responded status", () =>
      expect(computeMessageLifecycleState(makeMessage({ messageStatus: "responded" }))).toBe("responded"));
    it("returns expired when due past and response required", () => {
      const msg = makeMessage({ messageStatus: "sent", dueAt: new Date(Date.now() - 1000).toISOString(), responseRequired: true });
      expect(computeMessageLifecycleState(msg)).toBe("expired");
    });
  });

  describe("isReminderDue", () => {
    it("returns false when policy disabled", () => {
      const msg = makeMessage({ dueAt: new Date(Date.now() - 1000).toISOString() });
      expect(isReminderDue(msg, { enabled: false })).toBe(false);
    });
    it("returns false when already responded", () => {
      const msg = makeMessage({ messageStatus: "responded" });
      expect(isReminderDue(msg, { enabled: true, delayHours: 24 })).toBe(false);
    });
  });

  describe("computeResponseTrackingState", () => {
    it("returns responded for responded status", () =>
      expect(computeResponseTrackingState(makeMessage({ messageStatus: "responded" }))).toBe("responded"));
    it("returns overdue when due past", () => {
      const msg = makeMessage({ messageStatus: "sent", dueAt: new Date(Date.now() - 1000).toISOString(), responseRequired: true });
      expect(computeResponseTrackingState(msg)).toBe("overdue");
    });
  });

  describe("computeCommunicationBadge", () => {
    it("returns responded for responded", () =>
      expect(computeCommunicationBadge(makeMessage({ messageStatus: "responded" }))).toBe("responded"));
    it("returns overdue when due past and response required", () => {
      const msg = makeMessage({ messageStatus: "sent", dueAt: new Date(Date.now() - 1000).toISOString(), responseRequired: true });
      expect(computeCommunicationBadge(msg)).toBe("overdue");
    });
  });
});

describe("document-operations-communication-timeline", () => {
  it("maps message event to timeline entry", () => {
    const event: OperationMessageEvent = {
      id: "e1",
      messageId: "m1",
      eventType: "sent",
      payload: {},
      actorType: "system",
      actorLabel: "System",
      createdAt: "2026-01-01T00:00:00Z",
    };
    const out = mapMessageEventToTimelineEntry(event);
    expect(out.occurredAt).toBe("2026-01-01T00:00:00Z");
    expect(out.eventKind).toBe("audit_trace_entry");
    expect(out.outcome).toBe("executed");
  });

  it("maps message to timeline entry", () => {
    const msg = makeMessage();
    const out = mapMessageToTimelineEntry(msg);
    expect(out.occurredAt).toBe(msg.createdAt);
    expect(out.eventKind).toBe("audit_trace_entry");
  });
});

describe("document-operations-communication-view-model", () => {
  it("maps message to history row", () => {
    const msg = makeMessage();
    const out = mapMessageToHistoryRowViewModel(msg);
    expect(out.id).toBe("m1");
    expect(out.messageType).toBe("follow_up");
    expect(out.badge).toBe("queued");
  });

  it("maps message to pending card when pending", () => {
    const msg = makeMessage({ messageStatus: "sent", responseRequired: true });
    const out = mapMessageToPendingResponseCard(msg);
    expect(out).not.toBeNull();
    expect(out!.id).toBe("m1");
  });

  it("returns null for pending card when responded", () => {
    const msg = makeMessage({ messageStatus: "responded" });
    expect(mapMessageToPendingResponseCard(msg)).toBeNull();
  });

  it("builds workspace summary", () => {
    const messages = [makeMessage({ messageStatus: "sent", responseRequired: true })];
    const out = buildCommunicationWorkspaceSummary(messages, "2026-01-01T00:00:00Z");
    expect(out.totalMessages).toBe(1);
    expect(out.pendingResponses).toBe(1);
    expect(out.lastContactAt).toBe("2026-01-01T00:00:00Z");
  });
});
