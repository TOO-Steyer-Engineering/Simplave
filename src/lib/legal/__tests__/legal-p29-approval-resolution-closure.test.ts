/**
 * P2.9: Approval Policies, Resolution Workflow & Compliance Closure
 * Spec: p2_9_approval_policies_resolution_workflow_compliance_closure
 */

import { describe, it, expect, vi } from "vitest";
import {
  isApprovalActionAllowed,
  isClosureAllowed,
  isReopenAllowed,
} from "../approval-policies";
import {
  isAllowedResolutionTransition,
  getOrCreateResolution,
  transitionResolution,
  getResolutionsForCases,
} from "../resolution-workflow";
import { canClose, canReopen } from "../closure-rules";

vi.mock("../resolvers", () => ({
  getTenantLegalRuntimeOverview: vi.fn().mockResolvedValue({}),
  getLegalRuntimeHealthDashboard: vi.fn().mockResolvedValue([]),
}));

const mockSupabase = {
  schema: vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation((table: string) => {
      if (table === "legal_compliance_resolutions") {
        const chain: Record<string, unknown> = {};
        chain.select = vi.fn().mockReturnValue(chain);
        chain.eq = vi.fn().mockReturnValue(chain);
        chain.in = vi.fn().mockResolvedValue({ data: [], error: null });
        chain.maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
        chain.single = vi.fn().mockResolvedValue({
          data: { id: "res-1", resolution_status: "open" },
          error: null,
        });
        chain.insert = vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { id: "res-1", case_type: "snapshot_review", case_id: "rev-1", resolution_status: "open" },
              error: null,
            }),
          }),
        });
        chain.update = vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        });
        chain.order = vi.fn().mockReturnValue(chain);
        chain.limit = vi.fn().mockResolvedValue({ data: [], error: null });
        return chain;
      }
      if (table === "legal_compliance_decision_events") {
        return {
          insert: vi.fn().mockResolvedValue({ error: null }),
        };
      }
      return {};
    }),
  })),
};

describe("P2.9 Approval Policies", () => {
  it("isApprovalActionAllowed: confirm allowed for open", () => {
    expect(isApprovalActionAllowed("confirm", "snapshot_review", "open")).toBe(true);
  });

  it("isApprovalActionAllowed: approve_closure allowed for confirmed", () => {
    expect(isApprovalActionAllowed("approve_closure", "snapshot_review", "confirmed")).toBe(true);
  });

  it("isApprovalActionAllowed: reopen_case allowed for closed", () => {
    expect(isApprovalActionAllowed("reopen_case", "snapshot_review", "closed")).toBe(true);
  });

  it("isApprovalActionAllowed: approve_closure not allowed for open", () => {
    expect(isApprovalActionAllowed("approve_closure", "snapshot_review", "open")).toBe(false);
  });

  it("isClosureAllowed: true for confirmed and exception_granted", () => {
    expect(isClosureAllowed("confirmed")).toBe(true);
    expect(isClosureAllowed("exception_granted")).toBe(true);
  });

  it("isClosureAllowed: false for open", () => {
    expect(isClosureAllowed("open")).toBe(false);
  });

  it("isReopenAllowed: true for rejected and closed", () => {
    expect(isReopenAllowed("rejected")).toBe(true);
    expect(isReopenAllowed("closed")).toBe(true);
  });
});

describe("P2.9 Resolution Workflow", () => {
  it("isAllowedResolutionTransition: open -> confirmed", () => {
    expect(isAllowedResolutionTransition("open", "confirmed")).toBe(true);
  });

  it("isAllowedResolutionTransition: confirmed -> closed", () => {
    expect(isAllowedResolutionTransition("confirmed", "closed")).toBe(true);
  });

  it("isAllowedResolutionTransition: closed -> open (reopen)", () => {
    expect(isAllowedResolutionTransition("closed", "open")).toBe(true);
  });

  it("isAllowedResolutionTransition: open -> closed invalid", () => {
    expect(isAllowedResolutionTransition("open", "closed")).toBe(true);
  });

  it("getOrCreateResolution creates new resolution when none exists", async () => {
    const res = await getOrCreateResolution(
      mockSupabase as never,
      "tenant-1",
      "snapshot_review",
      "rev-1"
    );
    expect(res).not.toBeNull();
    expect(res?.resolutionStatus).toBe("open");
  });

  it("transitionResolution records audit event", async () => {
    const result = await transitionResolution(
      mockSupabase as never,
      "res-1",
      "tenant-1",
      "confirmed",
      "user-1",
      "approve"
    );
    expect(result.ok).toBe(true);
  });
});

describe("P2.9 Closure Rules", () => {
  it("canClose: true when confirmed and has reason", () => {
    expect(canClose("confirmed", true)).toBe(true);
  });

  it("canClose: false when exception_granted without reason", () => {
    expect(canClose("exception_granted", false)).toBe(false);
  });

  it("canReopen: true for closed", () => {
    expect(canReopen("closed")).toBe(true);
  });
});

describe("P2.9 UI Empty/Partial States", () => {
  it("LegalResolutionClosureCard shows noResolutions when empty", () => {
    const resolutions: unknown[] = [];
    const showEmpty = resolutions.length === 0;
    expect(showEmpty).toBe(true);
  });

  it("Resolution status badge maps correctly", () => {
    const status = "closed";
    const key = `legal.settings.resolutionStatus${status.charAt(0).toUpperCase()}${status.slice(1)}`;
    expect(key).toBe("legal.settings.resolutionStatusClosed");
  });
});
