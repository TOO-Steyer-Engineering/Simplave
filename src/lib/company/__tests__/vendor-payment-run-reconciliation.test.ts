/**
 * VPBR-10: Tests for reconciliation types, priority rules, and validation.
 */

import { describe, it, expect } from "vitest";
import {
  RECONCILIATION_OUTCOME_PRIORITY,
  RECONCILIATION_SOURCE_TYPES,
  RECONCILIATION_EVENT_TYPES,
  ITEM_OUTCOME_EVENT_TYPES,
  RUN_LEVEL_EVENT_TYPES,
  isItemOutcomeEventType,
  isRunLevelEventType,
  VPBR_REASON_CODES,
} from "../vendor-payment-run-reconciliation-types";

describe("VPBR: Reconciliation types and priority", () => {
  it("returned has highest priority", () => {
    expect(RECONCILIATION_OUTCOME_PRIORITY.booking_returned).toBe(4);
    expect(RECONCILIATION_OUTCOME_PRIORITY.booking_returned).toBeGreaterThan(
      RECONCILIATION_OUTCOME_PRIORITY.booking_confirmed
    );
  });

  it("returned > rejected/failed > confirmed > unreconciled", () => {
    expect(RECONCILIATION_OUTCOME_PRIORITY.booking_returned).toBe(4);
    expect(RECONCILIATION_OUTCOME_PRIORITY.booking_rejected).toBe(3);
    expect(RECONCILIATION_OUTCOME_PRIORITY.booking_failed).toBe(3);
    expect(RECONCILIATION_OUTCOME_PRIORITY.booking_confirmed).toBe(2);
    expect(RECONCILIATION_OUTCOME_PRIORITY.unreconciled).toBe(1);
  });

  it("submitted_confirmation is NOT in outcome priority (not an executed substitute)", () => {
    expect(RECONCILIATION_OUTCOME_PRIORITY.submitted_confirmation).toBeUndefined();
  });

  it("item outcome event types require run_item_id", () => {
    expect(ITEM_OUTCOME_EVENT_TYPES).toContain("booking_confirmed");
    expect(ITEM_OUTCOME_EVENT_TYPES).toContain("booking_failed");
    expect(ITEM_OUTCOME_EVENT_TYPES).toContain("booking_rejected");
    expect(ITEM_OUTCOME_EVENT_TYPES).toContain("booking_returned");
    expect(ITEM_OUTCOME_EVENT_TYPES).not.toContain("submitted_confirmation");
    expect(ITEM_OUTCOME_EVENT_TYPES).not.toContain("reconciliation_note");
  });

  it("run-level event types do not require run_item_id", () => {
    expect(RUN_LEVEL_EVENT_TYPES).toContain("submitted_confirmation");
    expect(RUN_LEVEL_EVENT_TYPES).toContain("reconciliation_note");
    expect(RUN_LEVEL_EVENT_TYPES).not.toContain("booking_confirmed");
  });

  it("isItemOutcomeEventType identifies item outcomes", () => {
    expect(isItemOutcomeEventType("booking_confirmed")).toBe(true);
    expect(isItemOutcomeEventType("booking_returned")).toBe(true);
    expect(isItemOutcomeEventType("submitted_confirmation")).toBe(false);
    expect(isItemOutcomeEventType("reconciliation_note")).toBe(false);
  });

  it("isRunLevelEventType identifies run-level events", () => {
    expect(isRunLevelEventType("submitted_confirmation")).toBe(true);
    expect(isRunLevelEventType("reconciliation_note")).toBe(true);
    expect(isRunLevelEventType("booking_confirmed")).toBe(false);
  });

  it("source types are strictly typed", () => {
    expect(RECONCILIATION_SOURCE_TYPES).toEqual([
      "manual",
      "bank_file_import",
      "internal_correction",
      "bank_feedback_import",
    ]);
  });

  it("event types include all spec types", () => {
    expect(RECONCILIATION_EVENT_TYPES).toContain("submitted_confirmation");
    expect(RECONCILIATION_EVENT_TYPES).toContain("booking_confirmed");
    expect(RECONCILIATION_EVENT_TYPES).toContain("booking_failed");
    expect(RECONCILIATION_EVENT_TYPES).toContain("booking_rejected");
    expect(RECONCILIATION_EVENT_TYPES).toContain("booking_returned");
    expect(RECONCILIATION_EVENT_TYPES).toContain("reconciliation_note");
  });

  it("VPBR reason codes exist for validation", () => {
    expect(VPBR_REASON_CODES.invalidReconciliationEventType).toBe("invalidReconciliationEventType");
    expect(VPBR_REASON_CODES.reconciliationRunMismatch).toBe("reconciliationRunMismatch");
    expect(VPBR_REASON_CODES.reconciliationItemRequired).toBe("reconciliationItemRequired");
    expect(VPBR_REASON_CODES.reconciliationImportInvalid).toBe("reconciliationImportInvalid");
  });
});
