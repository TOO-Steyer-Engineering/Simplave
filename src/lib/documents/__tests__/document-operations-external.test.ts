import { describe, it, expect } from "vitest";
import {
  canAccessExternalSession,
  resolveAllowedExternalActions,
  computeExternalSessionState,
  isExternalSessionExpired,
  canSubmitExternalEvidence,
  computeExternalBadge,
  isInternalOnlyAction,
  computeExternalVisibilityRule,
} from "../document-operations-external-engine";
import { mapExternalEventToTimelineEntry } from "../document-operations-external-timeline";
import { mapSessionToCardViewModel } from "../document-operations-external-view-model";
import type { ExternalSession, ExternalSessionEvent, ExternalEvidencePayload } from "../document-operations-external-types";

function makeSession(partial: Partial<ExternalSession> = {}): ExternalSession {
  return {
    id: "s1",
    tenantId: "t1",
    documentId: "doc-1",
    operationId: null,
    sessionCode: "ext-abc123",
    status: "active",
    externalPartyName: "Acme Corp",
    externalPartyEmail: "contact@acme.com",
    scopeType: "evidence",
    allowedActions: ["provide_note", "upload_evidence"],
    expiresAt: new Date(Date.now() + 86400000).toISOString(),
    createdBy: null,
    createdAt: "2026-01-01T00:00:00Z",
    lastAccessedAt: null,
    ...partial,
  };
}

describe("document-operations-external-engine", () => {
  describe("canAccessExternalSession", () => {
    it("returns false for null", () => expect(canAccessExternalSession(null)).toBe(false));
    it("returns false for draft", () => expect(canAccessExternalSession(makeSession({ status: "draft" }))).toBe(false));
    it("returns false for revoked", () => expect(canAccessExternalSession(makeSession({ status: "revoked" }))).toBe(false));
    it("returns false for expired session", () => {
      const session = makeSession({ expiresAt: new Date(Date.now() - 1000).toISOString() });
      expect(canAccessExternalSession(session)).toBe(false);
    });
    it("returns true for active non-expired", () => expect(canAccessExternalSession(makeSession())).toBe(true));
  });

  describe("resolveAllowedExternalActions", () => {
    it("filters to valid actions only", () => {
      const session = makeSession({ allowedActions: ["provide_note", "upload_evidence", "invalid" as "provide_note"] });
      const out = resolveAllowedExternalActions(session);
      expect(out).toHaveLength(2);
      expect(out).toContain("provide_note");
      expect(out).toContain("upload_evidence");
    });
  });

  describe("computeExternalSessionState", () => {
    it("returns revoked for revoked status", () => expect(computeExternalSessionState(makeSession({ status: "revoked" }))).toBe("revoked"));
    it("returns closed for closed status", () => expect(computeExternalSessionState(makeSession({ status: "closed" }))).toBe("closed"));
    it("returns expired when past expiresAt", () => {
      const session = makeSession({ expiresAt: new Date(Date.now() - 1000).toISOString() });
      expect(computeExternalSessionState(session)).toBe("expired");
    });
    it("returns accessible for active", () => expect(computeExternalSessionState(makeSession())).toBe("accessible"));
  });

  describe("isExternalSessionExpired", () => {
    it("returns true when past expiresAt", () => {
      const session = makeSession({ expiresAt: new Date(Date.now() - 1000).toISOString() });
      expect(isExternalSessionExpired(session)).toBe(true);
    });
    it("returns false when future expiresAt", () => expect(isExternalSessionExpired(makeSession())).toBe(false));
  });

  describe("canSubmitExternalEvidence", () => {
    it("returns false when session not accessible", () => {
      const session = makeSession({ status: "revoked" });
      expect(canSubmitExternalEvidence(session, { attachmentReference: "ref1" })).toBe(false);
    });
    it("returns false when upload_evidence not allowed", () => {
      const session = makeSession({ allowedActions: ["provide_note"] });
      expect(canSubmitExternalEvidence(session, { attachmentReference: "ref1" })).toBe(false);
    });
    it("returns false when attachmentReference empty", () => {
      const session = makeSession();
      expect(canSubmitExternalEvidence(session, { attachmentReference: "" })).toBe(false);
    });
    it("returns true when all conditions met", () => {
      const session = makeSession();
      expect(canSubmitExternalEvidence(session, { attachmentReference: "ref1" })).toBe(true);
    });
  });

  describe("computeExternalBadge", () => {
    it("returns active for active session", () => expect(computeExternalBadge(makeSession())).toBe("active"));
    it("returns responded for responded status", () => expect(computeExternalBadge(makeSession({ status: "responded" }))).toBe("responded"));
    it("returns expired when past expiresAt", () => {
      const session = makeSession({ expiresAt: new Date(Date.now() - 1000).toISOString() });
      expect(computeExternalBadge(session)).toBe("expired");
    });
  });

  describe("isInternalOnlyAction", () => {
    it("returns true for governance_approve", () => expect(isInternalOnlyAction("governance_approve")).toBe(true));
    it("returns false for provide_note", () => expect(isInternalOnlyAction("provide_note")).toBe(false));
  });

  describe("computeExternalVisibilityRule", () => {
    it("returns notFound for null", () => {
      const r = computeExternalVisibilityRule(null);
      expect(r.canView).toBe(false);
      expect(r.canSubmit).toBe(false);
      expect(r.reasonKey).toContain("notFound");
    });
    it("returns canSubmit for active session", () => {
      const r = computeExternalVisibilityRule(makeSession());
      expect(r.canView).toBe(true);
      expect(r.canSubmit).toBe(true);
      expect(r.allowedActions.length).toBeGreaterThan(0);
    });
  });
});

describe("document-operations-external-timeline", () => {
  describe("mapExternalEventToTimelineEntry", () => {
    it("maps event to timeline entry", () => {
      const event: ExternalSessionEvent = {
        id: "e1",
        sessionId: "s1",
        eventType: "responded",
        payload: {},
        actorType: "external",
        actorLabel: "Acme",
        createdAt: "2026-01-01T12:00:00Z",
      };
      const entry = mapExternalEventToTimelineEntry(event);
      expect(entry.eventKind).toBe("audit_trace_entry");
      expect(entry.titleKey).toContain("responded");
      expect(entry.actorLabel).toBe("Acme");
    });
  });
});

describe("document-operations-external-view-model", () => {
  describe("mapSessionToCardViewModel", () => {
    it("maps session to card view model", () => {
      const session = makeSession();
      const vm = mapSessionToCardViewModel(session, 3, true);
      expect(vm.sessionCode).toBe("ext-abc123");
      expect(vm.evidenceCount).toBe(3);
      expect(vm.hasResponse).toBe(true);
      expect(vm.badge).toBe("active");
    });
  });
});
