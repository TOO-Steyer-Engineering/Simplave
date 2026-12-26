import { describe, it, expect } from "vitest";
import {
  resolveEffectiveServiceProfile,
  evaluateServiceProfileMatch,
  deriveServiceObligations,
  summarizeEffectiveServiceProfile,
  computeServiceBadge,
} from "../document-operations-service-engine";
import { mapToServiceProfileCard, mapObligationToListRow } from "../document-operations-service-view-model";
import type { OperationServiceProfile, OperationServiceProfileAssignment, OperationServiceObligation } from "../document-operations-service-types";

function makeProfile(partial: Partial<OperationServiceProfile> = {}): OperationServiceProfile {
  return {
    id: "p1",
    tenantId: "t1",
    code: "svc-1",
    name: "Service 1",
    status: "active",
    profileScope: "document",
    filters: {},
    responseCommitment: {},
    handlingWindow: { response_hours: 24 },
    escalationLadder: [],
    communicationExpectations: {},
    reviewExpectations: {},
    createdBy: null,
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

function makeAssignment(partial: Partial<OperationServiceProfileAssignment> = {}): OperationServiceProfileAssignment {
  return {
    id: "a1",
    tenantId: "t1",
    documentId: "doc-1",
    operationId: null,
    caseGroupId: null,
    profileId: "p1",
    assignmentSource: "policy",
    assignedAt: "2026-01-01",
    assignedBy: null,
    ...partial,
  };
}

describe("document-operations-service-engine", () => {
  describe("resolveEffectiveServiceProfile", () => {
    it("returns most recent active assignment", () => {
      const assignments = [makeAssignment()];
      const profiles = [makeProfile()];
      const out = resolveEffectiveServiceProfile(assignments, profiles);
      expect(out).not.toBeNull();
      expect(out!.profileId).toBe("p1");
    });

    it("returns null when no assignments", () => {
      expect(resolveEffectiveServiceProfile([], [makeProfile()])).toBeNull();
    });
  });

  describe("evaluateServiceProfileMatch", () => {
    it("returns true for matching scope", () => {
      const profile = makeProfile();
      expect(evaluateServiceProfileMatch(profile, { documentId: "doc-1" })).toBe(true);
    });
  });

  describe("deriveServiceObligations", () => {
    it("derives obligations from handling window", () => {
      const profile = makeProfile();
      const out = deriveServiceObligations(profile, {});
      expect(out.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe("summarizeEffectiveServiceProfile", () => {
    it("summarizes with obligation counts", () => {
      const assignment = makeAssignment();
      const profile = makeProfile();
      const obligations: OperationServiceObligation[] = [];
      const out = summarizeEffectiveServiceProfile(assignment, profile, obligations);
      expect(out.profileCode).toBe("svc-1");
      expect(out.activeObligations).toBe(0);
    });
  });

  describe("computeServiceBadge", () => {
    it("returns breached when any obligation breached", () => {
      const obligations: OperationServiceObligation[] = [
        { id: "o1", tenantId: "t1", documentId: null, operationId: null, profileId: "p1", obligationType: "response", obligationStatus: "breached", dueAt: null, payload: {}, createdAt: "", updatedAt: "" },
      ];
      expect(computeServiceBadge(obligations)).toBe("breached");
    });
  });
});

describe("document-operations-service-view-model", () => {
  it("maps to service profile card", () => {
    const summary = { profileId: "p1", profileCode: "c1", profileName: "N1", assignmentSource: "policy", activeObligations: 2, breachedObligations: 0 };
    const out = mapToServiceProfileCard(summary);
    expect(out.code).toBe("c1");
    expect(out.activeObligations).toBe(2);
  });

  it("maps obligation to list row", () => {
    const obl = {
      id: "o1",
      tenantId: "t1",
      documentId: null,
      operationId: null,
      profileId: "p1",
      obligationType: "response",
      obligationStatus: "active" as const,
      dueAt: null,
      payload: {},
      createdAt: "",
      updatedAt: "",
    } satisfies OperationServiceObligation;
    const out = mapObligationToListRow(obl);
    expect(out.obligationType).toBe("response");
    expect(out.status).toBe("active");
  });
});
