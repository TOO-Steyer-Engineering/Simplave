/**
 * OPS_OPTIONAL_UX_01: Tests for attention-tier ordering, quick-path visibility,
 * blocked guidance generation, and compact ordering behavior.
 */

import {
  prioritizeOperatorActions,
  buildOperatorQuickPaths,
  computeOperatorAttentionTiers,
  buildBlockedStateGuidance,
  resolveCompactPanelOrdering,
} from "../document-operations-ui-priority";
import type { PriorityAwareItem } from "../document-operations-ui-priority";
import type { CompactCardConfig } from "../document-operations-ui-priority-types";

function makeItem(partial: Partial<PriorityAwareItem> = {}): PriorityAwareItem {
  return {
    id: "a",
    severity: "medium",
    slaState: "ok",
    hasOpenEscalation: false,
    hasPendingApproval: false,
    ...partial,
  };
}

describe("document-operations-ui-priority", () => {
  describe("prioritizeOperatorActions", () => {
    it("orders urgent (breach/critical) first", () => {
      const items = [
        makeItem({ id: "a", severity: "low" }),
        makeItem({ id: "b", slaState: "breach", severity: "critical" }),
        makeItem({ id: "c", severity: "medium" }),
      ];
      const out = prioritizeOperatorActions(items);
      expect(out[0]!.id).toBe("b");
    });

    it("orders pending_approval before informational", () => {
      const items = [
        makeItem({ id: "a", hasPendingApproval: false }),
        makeItem({ id: "b", hasPendingApproval: true }),
      ];
      const out = prioritizeOperatorActions(items);
      expect(out[0]!.id).toBe("b");
    });

    it("orders blocked (escalation) before recommended", () => {
      const items = [
        makeItem({ id: "a", hasOpenEscalation: false, attentionBucket: "unassigned" }),
        makeItem({ id: "b", hasOpenEscalation: true }),
      ];
      const out = prioritizeOperatorActions(items);
      expect(out[0]!.id).toBe("b");
    });

    it("uses attentionBucket unassigned for recommended tier", () => {
      const items = [
        makeItem({ id: "a", attentionBucket: "normal" }),
        makeItem({ id: "b", attentionBucket: "unassigned" }),
      ];
      const out = prioritizeOperatorActions(items);
      expect(out[0]!.id).toBe("b");
    });
  });

  describe("buildOperatorQuickPaths", () => {
    it("returns triage and bulk when hasQueueAccess", () => {
      const paths = buildOperatorQuickPaths({ hasQueueAccess: true, hasApprovalAccess: false, hasEscalationAccess: false });
      expect(paths.some((p) => p.actionType === "triage")).toBe(true);
      expect(paths.some((p) => p.actionType === "bulk_assign")).toBe(true);
    });

    it("returns approval path when hasApprovalAccess", () => {
      const paths = buildOperatorQuickPaths({ hasQueueAccess: false, hasApprovalAccess: true, hasEscalationAccess: false });
      expect(paths.some((p) => p.actionType === "approval_pending")).toBe(true);
    });

    it("returns escalation path when hasEscalationAccess", () => {
      const paths = buildOperatorQuickPaths({ hasQueueAccess: false, hasApprovalAccess: false, hasEscalationAccess: true });
      expect(paths.some((p) => p.actionType === "escalation_review")).toBe(true);
    });

    it("filters out historical tier from quick paths", () => {
      const paths = buildOperatorQuickPaths({ hasQueueAccess: true, hasApprovalAccess: true, hasEscalationAccess: true });
      expect(paths.every((p) => p.tier !== "historical")).toBe(true);
    });
  });

  describe("computeOperatorAttentionTiers", () => {
    it("counts urgent for breach and critical", () => {
      const items = [
        makeItem({ slaState: "breach" }),
        makeItem({ severity: "critical" }),
      ];
      const tiers = computeOperatorAttentionTiers(items);
      expect(tiers.urgent).toBe(2);
    });

    it("counts pending_approval", () => {
      const items = [makeItem({ hasPendingApproval: true }), makeItem({ hasPendingApproval: true })];
      const tiers = computeOperatorAttentionTiers(items);
      expect(tiers.pending_approval).toBe(2);
    });

    it("counts blocked for escalation", () => {
      const items = [makeItem({ hasOpenEscalation: true })];
      const tiers = computeOperatorAttentionTiers(items);
      expect(tiers.blocked).toBe(1);
    });

    it("counts recommended for unassigned", () => {
      const items = [makeItem({ attentionBucket: "unassigned" })];
      const tiers = computeOperatorAttentionTiers(items);
      expect(tiers.recommended).toBe(1);
    });
  });

  describe("buildBlockedStateGuidance", () => {
    it("returns null when no blocked reason", () => {
      expect(buildBlockedStateGuidance(null)).toBeNull();
    });

    it("returns guidance with reason when blocked", () => {
      const g = buildBlockedStateGuidance("approval_required");
      expect(g).not.toBeNull();
      expect(g!.type).toBe("blocked");
      expect(g!.reasonKey).toBe("approval_required");
    });

    it("adds suggestedAction when hasApproval", () => {
      const g = buildBlockedStateGuidance("blocked", { hasApproval: true });
      expect(g!.suggestedActionKey).toBeDefined();
    });
  });

  describe("resolveCompactPanelOrdering", () => {
    it("filters visible panels and sorts by order", () => {
      const panels: CompactCardConfig[] = [
        { id: "a", panelKey: "x", visible: false, order: 1, density: "normal" },
        { id: "b", panelKey: "y", visible: true, order: 3, density: "normal" },
        { id: "c", panelKey: "z", visible: true, order: 2, density: "normal" },
      ];
      const out = resolveCompactPanelOrdering(panels, false);
      expect(out).toHaveLength(2);
      expect(out[0]!.id).toBe("c");
      expect(out[1]!.id).toBe("b");
    });

    it("sets density to compact when compactMode true", () => {
      const panels: CompactCardConfig[] = [
        { id: "a", panelKey: "x", visible: true, order: 1, density: "normal" },
      ];
      const out = resolveCompactPanelOrdering(panels, true);
      expect(out[0]!.density).toBe("compact");
    });
  });
});
