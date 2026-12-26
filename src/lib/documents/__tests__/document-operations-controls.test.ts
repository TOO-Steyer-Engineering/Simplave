import { describe, it, expect } from "vitest";
import {
  rankControlFindings,
  summarizeControlSurveillance,
} from "../document-operations-controls-engine";
import { mapFindingToRow, mapToSurveillanceCard } from "../document-operations-controls-view-model";
import type { OperationControlFinding } from "../document-operations-controls-types";

function makeFinding(partial: Partial<OperationControlFinding> = {}): OperationControlFinding {
  return {
    id: "f1",
    tenantId: "t1",
    runId: "r1",
    findingType: "policy_drift",
    findingStatus: "open",
    severity: "warning",
    sourceReference: {},
    findingPayload: {},
    remediationHint: {},
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

describe("document-operations-controls-engine", () => {
  describe("rankControlFindings", () => {
    it("ranks critical before warning before info", () => {
      const findings = [
        makeFinding({ id: "f1", severity: "info" }),
        makeFinding({ id: "f2", severity: "critical" }),
        makeFinding({ id: "f3", severity: "warning" }),
      ];
      const out = rankControlFindings(findings);
      expect(out[0]!.severity).toBe("critical");
      expect(out[1]!.severity).toBe("warning");
      expect(out[2]!.severity).toBe("info");
    });
  });

  describe("summarizeControlSurveillance", () => {
    it("returns surveillance summary", () => {
      const run = { id: "r1", profileId: "p1", issueCount: 5, status: "completed", executedAt: "2026-01-01" };
      const out = summarizeControlSurveillance(run);
      expect(out.runId).toBe("r1");
      expect(out.issueCount).toBe(5);
    });
  });
});

describe("document-operations-controls-view-model", () => {
  it("maps finding to row", () => {
    const finding = makeFinding({ remediationHint: { message: "Fix it" } });
    const out = mapFindingToRow(finding);
    expect(out.findingType).toBe("policy_drift");
    expect(out.severity).toBe("warning");
  });

  it("maps to surveillance card", () => {
    const summary = { runId: "r1", profileId: "p1", issueCount: 3, status: "completed", executedAt: "2026-01-01" };
    const out = mapToSurveillanceCard(summary);
    expect(out.issueCount).toBe(3);
  });
});
