import { describe, it, expect } from "vitest";
import {
  resolveApplicableAssistFlows,
  buildAssistActionBundle,
  computeAssistBlockedReason,
  canApplyAssistFlow,
  computeAssistSummary,
} from "../document-operations-assist-engine";
import { buildNoteDraft, buildEvidenceRequestPayload } from "../document-operations-assist-prefill";
import { mapSummaryToCardViewModel } from "../document-operations-assist-view-model";
import type { AssistFlowTemplate } from "../document-operations-assist-types";

function makeTemplate(partial: Partial<AssistFlowTemplate> = {}): AssistFlowTemplate {
  return {
    id: "t1",
    tenantId: "tenant1",
    code: "INC-001",
    name: "Incident Response",
    status: "active",
    triggerContext: {},
    recommendedActions: ["add_note", "request_evidence"],
    prefillPayload: {},
    bulkAllowed: false,
    governanceSensitive: false,
    createdBy: null,
    updatedAt: "2026-01-01",
    ...partial,
  };
}

describe("document-operations-assist-engine", () => {
  describe("resolveApplicableAssistFlows", () => {
    it("filters by status active", () => {
      const templates = [makeTemplate({ status: "active" }), makeTemplate({ id: "t2", status: "draft" })];
      const out = resolveApplicableAssistFlows(templates, { documentType: "invoice", documentId: "d1" });
      expect(out).toHaveLength(1);
      expect(out[0]!.status).toBe("active");
    });
    it("filters by trigger context documentType", () => {
      const templates = [makeTemplate({ triggerContext: { documentType: "invoice" } })];
      const out = resolveApplicableAssistFlows(templates, { documentType: "invoice", documentId: "d1" });
      expect(out).toHaveLength(1);
    });
    it("excludes when documentType mismatch", () => {
      const templates = [makeTemplate({ triggerContext: { documentType: "order" } })];
      const out = resolveApplicableAssistFlows(templates, { documentType: "invoice", documentId: "d1" });
      expect(out).toHaveLength(0);
    });
  });

  describe("buildAssistActionBundle", () => {
    it("builds bundle with actions", () => {
      const template = makeTemplate();
      const bundle = buildAssistActionBundle(template);
      expect(bundle.actions).toHaveLength(2);
      expect(bundle.canApply).toBe(true);
    });
  });

  describe("computeAssistBlockedReason", () => {
    it("returns null when not governance sensitive", () => {
      expect(computeAssistBlockedReason(makeTemplate(), {})).toBeNull();
    });
    it("returns key when governance sensitive and pending approval", () => {
      const t = makeTemplate({ governanceSensitive: true });
      expect(computeAssistBlockedReason(t, { hasPendingApproval: true })).toContain("pendingApproval");
    });
  });

  describe("canApplyAssistFlow", () => {
    it("returns true when not blocked", () => expect(canApplyAssistFlow(makeTemplate(), {})).toBe(true));
    it("returns false when blocked", () => expect(canApplyAssistFlow(makeTemplate({ governanceSensitive: true }), { hasPendingApproval: true })).toBe(false));
  });

  describe("computeAssistSummary", () => {
    it("produces summary with action count", () => {
      const s = computeAssistSummary(makeTemplate(), {});
      expect(s.actionCount).toBe(2);
      expect(s.canApply).toBe(true);
    });
  });
});

describe("document-operations-assist-prefill", () => {
  it("buildNoteDraft includes document ref", () => {
    const draft = buildNoteDraft({ documentType: "invoice", documentId: "inv-1" });
    expect(draft).toContain("invoice/inv-1");
  });
  it("buildEvidenceRequestPayload has documentId", () => {
    const payload = buildEvidenceRequestPayload({ documentType: "invoice", documentId: "inv-1" });
    expect(payload.documentId).toBe("inv-1");
  });
});

describe("document-operations-assist-view-model", () => {
  it("mapSummaryToCardViewModel maps correctly", () => {
    const summary = computeAssistSummary(makeTemplate(), {});
    const vm = mapSummaryToCardViewModel(summary);
    expect(vm.templateCode).toBe("INC-001");
    expect(vm.actionCount).toBe(2);
  });
});
