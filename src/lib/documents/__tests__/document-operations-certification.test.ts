import { describe, it, expect } from "vitest";
import {
  evaluateOperationalReadinessGates,
  computeCertificationResult,
  summarizeCertificationRun,
  isCertificationExpired,
  computeCertificationBadge,
} from "../document-operations-certification-engine";
import {
  buildCertificationReasoningSummary,
  summarizeGateFailures,
  formatReadinessNarrative,
} from "../document-operations-certification-explain";
import {
  mapGateToRowViewModel,
  mapToCertificationCard,
  mapToReadinessBanner,
  mapToAdminCertificationSummary,
} from "../document-operations-certification-view-model";
import type {
  OperationReadinessGate,
  OperationCertificationRun,
  GateOutcomeDto,
} from "../document-operations-certification-types";

function makeGate(partial: Partial<OperationReadinessGate> = {}): OperationReadinessGate {
  return {
    id: "g1",
    tenantId: "t1",
    profileId: "p1",
    gateOrder: 1,
    gateCode: "GATE-1",
    gateType: "control_posture",
    requirementConfig: { maxFindings: 5 },
    severityIfFailed: "warning",
    blocking: true,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

function makeRun(partial: Partial<OperationCertificationRun> = {}): OperationCertificationRun {
  return {
    id: "r1",
    tenantId: "t1",
    profileId: "p1",
    runScope: {},
    resultStatus: "pass",
    resultPayload: {},
    validUntil: null,
    createdBy: null,
    createdAt: "2026-01-01",
    ...partial,
  };
}

describe("document-operations-certification-engine", () => {
  describe("evaluateOperationalReadinessGates", () => {
    it("evaluates control_posture gate", () => {
      const gates = [makeGate({ gateType: "control_posture", requirementConfig: { maxFindings: 5 } })];
      const out = evaluateOperationalReadinessGates(gates, { controlFindingCount: 3 });
      expect(out[0]?.result).toBe("pass");
    });

    it("fails when control findings exceed threshold", () => {
      const gates = [makeGate({ gateType: "control_posture", requirementConfig: { maxFindings: 2 }, blocking: true })];
      const out = evaluateOperationalReadinessGates(gates, { controlFindingCount: 5 });
      expect(out[0]?.result).toBe("fail");
    });

    it("evaluates benchmark_score gate", () => {
      const gates = [makeGate({ gateType: "benchmark_score", requirementConfig: { minScore: 60 } })];
      const out = evaluateOperationalReadinessGates(gates, { benchmarkScore: 80 });
      expect(out[0]?.result).toBe("pass");
    });
  });

  describe("computeCertificationResult", () => {
    it("returns pass when all pass", () => {
      const outcomes: GateOutcomeDto[] = [{ gateId: "g1", gateCode: "G1", gateType: "x", result: "pass", rationale: "" }];
      expect(computeCertificationResult(outcomes)).toBe("pass");
    });

    it("returns fail when any fail", () => {
      const outcomes: GateOutcomeDto[] = [{ gateId: "g1", gateCode: "G1", gateType: "x", result: "fail", rationale: "" }];
      expect(computeCertificationResult(outcomes)).toBe("fail");
    });

    it("returns conditional_pass when warns only", () => {
      const outcomes: GateOutcomeDto[] = [{ gateId: "g1", gateCode: "G1", gateType: "x", result: "warn", rationale: "" }];
      expect(computeCertificationResult(outcomes)).toBe("conditional_pass");
    });
  });

  describe("summarizeCertificationRun", () => {
    it("summarizes run with gate results", () => {
      const run = makeRun();
      const gateResults: GateOutcomeDto[] = [{ gateId: "g1", gateCode: "G1", gateType: "x", result: "pass", rationale: "ok" }];
      const out = summarizeCertificationRun(run, gateResults);
      expect(out.gateResults).toHaveLength(1);
      expect(out.resultStatus).toBe("pass");
    });
  });

  describe("isCertificationExpired", () => {
    it("returns true when validUntil is past", () => {
      const run = makeRun({ validUntil: "2020-01-01T00:00:00Z" });
      expect(isCertificationExpired(run)).toBe(true);
    });

    it("returns false when validUntil is future", () => {
      const run = makeRun({ validUntil: "2030-01-01T00:00:00Z" });
      expect(isCertificationExpired(run)).toBe(false);
    });

    it("returns false when validUntil is null", () => {
      const run = makeRun({ validUntil: null });
      expect(isCertificationExpired(run)).toBe(false);
    });
  });

  describe("computeCertificationBadge", () => {
    it("returns expired when run is expired", () => {
      expect(computeCertificationBadge(makeRun({ validUntil: "2020-01-01", resultStatus: "pass" }))).toBe("expired");
    });
    it("returns result status otherwise", () => {
      expect(computeCertificationBadge(makeRun({ resultStatus: "pass" }))).toBe("pass");
    });
  });
});

describe("document-operations-certification-explain", () => {
  it("builds reasoning summary", () => {
    const summary = {
      resultStatus: "fail" as const,
      gateResults: [{ gateCode: "G1", result: "fail" as const, gateId: "", gateType: "", rationale: "" }],
      validUntil: null,
      expired: false,
    };
    const out = buildCertificationReasoningSummary(summary);
    expect(out.length).toBeGreaterThan(0);
  });

  it("summarizes gate failures", () => {
    const results: GateOutcomeDto[] = [{ gateId: "g1", gateCode: "G1", gateType: "x", result: "fail", rationale: "r1" }];
    const out = summarizeGateFailures(results);
    expect(out[0]).toContain("G1");
  });

  it("formats readiness narrative", () => {
    const results: GateOutcomeDto[] = [{ gateId: "g1", gateCode: "G1", gateType: "x", result: "pass", rationale: "ok" }];
    const out = formatReadinessNarrative(results);
    expect(out[0]).toContain("✓");
  });
});

describe("document-operations-certification-view-model", () => {
  it("maps gate to row view model", () => {
    const outcome: GateOutcomeDto = { gateId: "g1", gateCode: "G1", gateType: "x", result: "pass", rationale: "ok" };
    const out = mapGateToRowViewModel(outcome);
    expect(out.gateCode).toBe("G1");
  });

  it("maps to certification card", () => {
    const run = makeRun();
    const summary = { resultStatus: "pass" as const, gateResults: [], validUntil: null, expired: false };
    const out = mapToCertificationCard(run, summary);
    expect(out.resultStatus).toBe("pass");
  });

  it("maps to readiness banner", () => {
    const summary = { resultStatus: "pass" as const, gateResults: [], validUntil: null, expired: false };
    const out = mapToReadinessBanner(summary);
    expect(out.badge).toBe("pass");
  });

  it("maps to admin certification summary", () => {
    const runs = [makeRun({ resultStatus: "pass" })];
    const out = mapToAdminCertificationSummary(runs, null);
    expect(out.passCount).toBe(1);
  });
});

describe("regression: pass does not auto-activate", () => {
  it("certification pass is advisory only", () => {
    const run = makeRun({ resultStatus: "pass" });
    const summary = { resultStatus: "pass" as const, gateResults: [], validUntil: null, expired: false };
    const card = mapToCertificationCard(run, summary);
    expect(card.resultStatus).toBe("pass");
    expect(card.badge).toBe("pass");
  });
});
