import { describe, it, expect } from "vitest";
import {
  computeOperationalRiskScore,
  summarizeRiskRegister,
  summarizeExceptionRegister,
  summarizeRemediationProgram,
  groupRegisterLinksBySource,
} from "../document-operations-risk-engine";
import { mapRiskToRegisterRow, mapExceptionToRegisterRow, mapToRemediationProgressCard } from "../document-operations-risk-view-model";
import type { OperationRiskRecord, OperationExceptionRecord, OperationRemediationProgram, OperationRemediationProgramItem, RegisterLinkRecord } from "../document-operations-risk-types";

function makeRisk(partial: Partial<OperationRiskRecord> = {}): OperationRiskRecord {
  return {
    id: "r1",
    tenantId: "t1",
    riskCode: "risk-1",
    title: "Risk 1",
    riskCategory: "operational",
    severity: "high",
    likelihood: "medium",
    status: "open",
    summary: null,
    ownerUserId: null,
    createdBy: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

function makeException(partial: Partial<OperationExceptionRecord> = {}): OperationExceptionRecord {
  return {
    id: "e1",
    tenantId: "t1",
    exceptionCode: "exc-1",
    title: "Exception 1",
    exceptionType: "policy",
    status: "approved",
    justification: null,
    approvedBy: null,
    approvedAt: null,
    expiresAt: null,
    createdBy: null,
    createdAt: "2026-01-01",
    ...partial,
  };
}

describe("document-operations-risk-engine", () => {
  describe("computeOperationalRiskScore", () => {
    it("computes score from severity and likelihood", () => {
      expect(computeOperationalRiskScore("high", "medium")).toBeGreaterThan(0);
    });
  });

  describe("summarizeRiskRegister", () => {
    it("summarizes by severity and open count", () => {
      const risks = [makeRisk(), makeRisk({ id: "r2", status: "closed" })];
      const out = summarizeRiskRegister(risks);
      expect(out.totalRisks).toBe(2);
      expect(out.openCount).toBe(1);
    });
  });

  describe("summarizeExceptionRegister", () => {
    it("counts approved", () => {
      const exceptions = [makeException(), makeException({ id: "e2", status: "open" })];
      const out = summarizeExceptionRegister(exceptions);
      expect(out.total).toBe(2);
      expect(out.approvedCount).toBe(1);
    });
  });

  describe("summarizeRemediationProgram", () => {
    it("computes progress", () => {
      const program = { id: "p1", tenantId: "t1", programCode: "p1", title: "P1", status: "active", summary: null, ownerUserId: null, dueAt: null, createdBy: null, createdAt: "", updatedAt: "" } as OperationRemediationProgram;
      const items = [
        { id: "i1", tenantId: "t1", programId: "p1", itemOrder: 1, sourceType: "risk", sourceReference: {}, itemStatus: "done" as const, ownerUserId: null, dueAt: null, note: null, createdAt: "" },
        { id: "i2", tenantId: "t1", programId: "p1", itemOrder: 2, sourceType: "risk", sourceReference: {}, itemStatus: "open" as const, ownerUserId: null, dueAt: null, note: null, createdAt: "" },
      ];
      const out = summarizeRemediationProgram(program, items);
      expect(out.progressPercent).toBe(50);
    });
  });

  describe("groupRegisterLinksBySource", () => {
    it("groups by risk/exception", () => {
      const links: RegisterLinkRecord[] = [
        { id: "l1", tenantId: "t1", linkType: "risk", riskId: "r1", exceptionId: null, documentId: null, operationId: null, caseGroupId: null, controlFindingId: null, serviceObligationId: null, governanceRequestId: null, createdAt: "" },
      ];
      const out = groupRegisterLinksBySource(links);
      expect(out.risk).toHaveLength(1);
    });
  });
});

describe("document-operations-risk-view-model", () => {
  it("maps risk to register row", () => {
    const out = mapRiskToRegisterRow(makeRisk());
    expect(out.riskCode).toBe("risk-1");
    expect(out.severity).toBe("high");
  });

  it("maps exception to register row", () => {
    const out = mapExceptionToRegisterRow(makeException());
    expect(out.exceptionCode).toBe("exc-1");
  });

  it("maps to remediation progress card", () => {
    const program = { id: "p1", tenantId: "t1", programCode: "p1", title: "P1", status: "active", summary: null, ownerUserId: null, dueAt: null, createdBy: null, createdAt: "", updatedAt: "" } as OperationRemediationProgram;
    const items: OperationRemediationProgramItem[] = [];
    const out = mapToRemediationProgressCard(program, items);
    expect(out.programCode).toBe("p1");
    expect(out.progressPercent).toBe(0);
  });
});
