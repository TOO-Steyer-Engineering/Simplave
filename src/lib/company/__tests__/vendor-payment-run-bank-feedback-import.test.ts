/**
 * VPBI-10: Tests für Parser, Validator, Referenz-Guards, Dubletten, Statusgrenzen.
 */

import { describe, it, expect } from "vitest";
import {
  parseVendorPaymentRunBankFeedbackImportPayload,
  BANK_FEEDBACK_IMPORT_EVENT_TYPES,
  BANK_FEEDBACK_IMPORT_SOURCE_TYPES,
  isBankFeedbackImportItemEvent,
  isBankFeedbackImportRunEvent,
  VPBI_ERROR_CODES,
} from "../vendor-payment-run-bank-feedback-import-types";

describe("VPBI: Bank Feedback Import Parser", () => {
  const validRunId = "550e8400-e29b-41d4-a716-446655440000";

  it("parses valid payload", () => {
    const json = JSON.stringify({
      run_id: validRunId,
      export_artifact_id: null,
      source_label: "Test",
      events: [
        {
          item_id: null,
          event_type: "submission_confirmed",
          source_type: "bank_feedback_import",
          amount: 100.5,
          currency_code: "EUR",
          booking_date: "2026-04-05",
          value_date: null,
          bank_reference: "ref1",
          external_reference: null,
          note: null,
          raw_status: null,
          outcome_code: null,
        },
      ],
    });
    const result = parseVendorPaymentRunBankFeedbackImportPayload(json);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.run_id).toBe(validRunId);
      expect(result.payload.events).toHaveLength(1);
      expect(result.payload.events[0]!.event_type).toBe("submission_confirmed");
      expect(result.payload.events[0]!.source_type).toBe("bank_feedback_import");
    }
  });

  it("rejects invalid JSON", () => {
    const result = parseVendorPaymentRunBankFeedbackImportPayload("{ invalid }");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === VPBI_ERROR_CODES.INVALID_JSON)).toBe(true);
    }
  });

  it("rejects invalid event_type", () => {
    const json = JSON.stringify({
      run_id: validRunId,
      events: [
        {
          item_id: null,
          event_type: "invalid_type",
          source_type: "bank_feedback_import",
        },
      ],
    });
    const result = parseVendorPaymentRunBankFeedbackImportPayload(json);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === VPBI_ERROR_CODES.INVALID_EVENT_TYPE)).toBe(true);
    }
  });

  it("rejects invalid source_type", () => {
    const json = JSON.stringify({
      run_id: validRunId,
      events: [
        {
          item_id: null,
          event_type: "submission_confirmed",
          source_type: "manual",
        },
      ],
    });
    const result = parseVendorPaymentRunBankFeedbackImportPayload(json);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === VPBI_ERROR_CODES.INVALID_SOURCE_TYPE)).toBe(true);
    }
  });

  it("rejects invalid run_id", () => {
    const json = JSON.stringify({
      run_id: "not-a-uuid",
      events: [
        {
          item_id: null,
          event_type: "submission_confirmed",
          source_type: "bank_feedback_import",
        },
      ],
    });
    const result = parseVendorPaymentRunBankFeedbackImportPayload(json);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === VPBI_ERROR_CODES.INVALID_RUN_ID)).toBe(true);
    }
  });

  it("rejects empty events", () => {
    const json = JSON.stringify({
      run_id: validRunId,
      events: [],
    });
    const result = parseVendorPaymentRunBankFeedbackImportPayload(json);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === VPBI_ERROR_CODES.EVENTS_EMPTY)).toBe(true);
    }
  });

  it("item_executed requires item_id (validated in preview)", () => {
    expect(isBankFeedbackImportItemEvent("item_executed")).toBe(true);
    expect(isBankFeedbackImportItemEvent("submission_confirmed")).toBe(false);
  });

  it("run-level events do not require item_id", () => {
    expect(isBankFeedbackImportRunEvent("submission_confirmed")).toBe(true);
    expect(isBankFeedbackImportRunEvent("run_executed")).toBe(true);
    expect(isBankFeedbackImportRunEvent("item_executed")).toBe(false);
  });

  it("rejects invalid item_id format", () => {
    const json = JSON.stringify({
      run_id: validRunId,
      events: [
        {
          item_id: "bad-uuid",
          event_type: "item_executed",
          source_type: "bank_feedback_import",
        },
      ],
    });
    const result = parseVendorPaymentRunBankFeedbackImportPayload(json);
    expect(result.ok).toBe(false);
  });

  it("rejects invalid date format", () => {
    const json = JSON.stringify({
      run_id: validRunId,
      events: [
        {
          item_id: null,
          event_type: "submission_confirmed",
          source_type: "bank_feedback_import",
          booking_date: "2026-13-45",
        },
      ],
    });
    const result = parseVendorPaymentRunBankFeedbackImportPayload(json);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === VPBI_ERROR_CODES.INVALID_DATE)).toBe(true);
    }
  });

  it("allowed event types match spec", () => {
    expect(BANK_FEEDBACK_IMPORT_EVENT_TYPES).toContain("submission_confirmed");
    expect(BANK_FEEDBACK_IMPORT_EVENT_TYPES).toContain("item_executed");
    expect(BANK_FEEDBACK_IMPORT_EVENT_TYPES).toContain("item_failed");
    expect(BANK_FEEDBACK_IMPORT_EVENT_TYPES).toContain("item_returned");
    expect(BANK_FEEDBACK_IMPORT_EVENT_TYPES).toContain("run_partially_executed");
    expect(BANK_FEEDBACK_IMPORT_EVENT_TYPES).toContain("run_executed");
    expect(BANK_FEEDBACK_IMPORT_EVENT_TYPES).toContain("run_failed");
    expect(BANK_FEEDBACK_IMPORT_EVENT_TYPES).toContain("run_reversed");
  });

  it("allowed source type is bank_feedback_import only", () => {
    expect(BANK_FEEDBACK_IMPORT_SOURCE_TYPES).toEqual(["bank_feedback_import"]);
  });
});
