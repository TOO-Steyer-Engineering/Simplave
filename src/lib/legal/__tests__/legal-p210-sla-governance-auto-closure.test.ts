/**
 * P2.10: SLA, Escalation Governance & Auto-Closure Controls
 * Spec: p2_10_sla_escalation_governance_auto_closure_controls
 */

import { describe, it, expect } from "vitest";
import {
  computeTargetDates,
  isApproachingDue,
  isOverdue,
} from "../sla-model";
import {
  isEligibleForAutoClosure,
  isCooldownElapsed,
  AUTO_CLOSURE_FORBIDDEN_STATUSES,
} from "../auto-closure-policy";

describe("P2.10 SLA Model – Due-Date Logic", () => {
  it("computeTargetDates: target_review_at = created_at + 7 days", () => {
    const createdAt = new Date("2025-01-01T12:00:00Z");
    const { targetReviewAt, targetResolutionAt } = computeTargetDates(createdAt);
    expect(targetReviewAt.getTime()).toBe(
      new Date("2025-01-08T12:00:00Z").getTime()
    );
    expect(targetResolutionAt.getTime()).toBe(
      new Date("2025-01-15T12:00:00Z").getTime()
    );
  });

  it("computeTargetDates: target_resolution_at = created_at + 14 days", () => {
    const createdAt = new Date("2025-03-01T00:00:00Z");
    const { targetResolutionAt } = computeTargetDates(createdAt);
    expect(targetResolutionAt.getDate()).toBe(15);
    expect(targetResolutionAt.getMonth()).toBe(2);
  });

  it("isOverdue: true when now > target", () => {
    const target = new Date("2025-01-10T00:00:00Z");
    const now = new Date("2025-01-11T00:00:00Z");
    expect(isOverdue(target, now)).toBe(true);
  });

  it("isOverdue: false when now < target", () => {
    const target = new Date("2025-01-10T00:00:00Z");
    const now = new Date("2025-01-09T00:00:00Z");
    expect(isOverdue(target, now)).toBe(false);
  });

  it("isOverdue: false when target is null", () => {
    expect(isOverdue(null, new Date())).toBe(false);
  });

  it("isApproachingDue: true when within APPROACHING_DUE_DAYS", () => {
    const now = new Date("2025-01-10T00:00:00Z");
    const target = new Date("2025-01-12T00:00:00Z"); // 2 days ahead
    expect(isApproachingDue(target, now)).toBe(true);
  });

  it("isApproachingDue: false when past due", () => {
    const now = new Date("2025-01-15T00:00:00Z");
    const target = new Date("2025-01-10T00:00:00Z");
    expect(isApproachingDue(target, now)).toBe(false);
  });

  it("isApproachingDue: false when target is null", () => {
    expect(isApproachingDue(null, new Date())).toBe(false);
  });
});

describe("P2.10 Auto-Closure Policy", () => {
  const baseSla = {
    id: "sla-1",
    resolutionId: "res-1",
    tenantId: "t1",
    targetReviewAt: null,
    targetResolutionAt: null,
    overdueSince: null,
    slaStatus: "overdue" as const,
    governanceEscalatedAt: null,
    governanceEscalationLevel: 0,
    eligibleForAutoClosure: false,
    autoClosedAt: null,
    autoClosureReason: null,
    autoClosureDisabledAt: null,
    createdAt: "",
    updatedAt: "",
  };

  it("isEligibleForAutoClosure: false for open status", () => {
    expect(
      isEligibleForAutoClosure("open", baseSla, true)
    ).toBe(false);
  });

  it("isEligibleForAutoClosure: false for in_review status", () => {
    expect(
      isEligibleForAutoClosure("in_review", baseSla, true)
    ).toBe(false);
  });

  it("isEligibleForAutoClosure: false when autoClosureDisabledAt set", () => {
    const sla = { ...baseSla, autoClosureDisabledAt: "2025-01-01T00:00:00Z" };
    expect(
      isEligibleForAutoClosure("confirmed", sla, true)
    ).toBe(false);
  });

  it("isEligibleForAutoClosure: false when governanceEscalatedAt set", () => {
    const sla = { ...baseSla, governanceEscalatedAt: "2025-01-01T00:00:00Z" };
    expect(
      isEligibleForAutoClosure("confirmed", sla, true)
    ).toBe(false);
  });

  it("isEligibleForAutoClosure: false when autoClosedAt set", () => {
    const sla = { ...baseSla, autoClosedAt: "2025-01-01T00:00:00Z" };
    expect(
      isEligibleForAutoClosure("confirmed", sla, true)
    ).toBe(false);
  });

  it("isEligibleForAutoClosure: true for confirmed with complete metadata", () => {
    expect(
      isEligibleForAutoClosure("confirmed", baseSla, true)
    ).toBe(true);
  });

  it("isEligibleForAutoClosure: false for exception_granted without complete metadata", () => {
    expect(
      isEligibleForAutoClosure("exception_granted", baseSla, false)
    ).toBe(false);
  });

  it("isEligibleForAutoClosure: true for exception_granted with complete metadata", () => {
    expect(
      isEligibleForAutoClosure("exception_granted", baseSla, true)
    ).toBe(true);
  });

  it("isCooldownElapsed: true when lastActivityAt is null", () => {
    expect(isCooldownElapsed(null, new Date())).toBe(true);
  });

  it("isCooldownElapsed: true when days since lastActivity >= COOLDOWN", () => {
    const now = new Date("2025-01-15T00:00:00Z");
    const lastActivity = new Date("2025-01-01T00:00:00Z");
    expect(isCooldownElapsed(lastActivity, now)).toBe(true);
  });

  it("isCooldownElapsed: false when days since lastActivity < COOLDOWN", () => {
    const now = new Date("2025-01-10T00:00:00Z");
    const lastActivity = new Date("2025-01-08T00:00:00Z");
    expect(isCooldownElapsed(lastActivity, now)).toBe(false);
  });

  it("AUTO_CLOSURE_FORBIDDEN_STATUSES includes open, in_review, rejected", () => {
    expect(AUTO_CLOSURE_FORBIDDEN_STATUSES).toContain("open");
    expect(AUTO_CLOSURE_FORBIDDEN_STATUSES).toContain("in_review");
    expect(AUTO_CLOSURE_FORBIDDEN_STATUSES).toContain("rejected");
  });
});
