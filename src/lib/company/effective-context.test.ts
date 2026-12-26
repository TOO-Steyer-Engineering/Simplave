/**
 * D10: Unit tests for Effective Company Context
 * Tests pure functions: isSnapshotRequiredForConsumer, getAllowedCompanyOverrideFields.
 */

import { describe, it, expect } from "vitest";
import {
  isSnapshotRequiredForConsumer,
  getAllowedCompanyOverrideFields,
  type EffectiveCompanyContextConsumer,
} from "./effective-context";

describe("isSnapshotRequiredForConsumer", () => {
  const snapshotRequired: EffectiveCompanyContextConsumer[] = [
    "invoice_pdf",
    "credit_note_pdf",
    "quote_pdf",
    "template_render",
  ];

  it("returns true for invoice_pdf", () => {
    expect(isSnapshotRequiredForConsumer("invoice_pdf")).toBe(true);
  });

  it("returns true for credit_note_pdf", () => {
    expect(isSnapshotRequiredForConsumer("credit_note_pdf")).toBe(true);
  });

  it("returns true for quote_pdf", () => {
    expect(isSnapshotRequiredForConsumer("quote_pdf")).toBe(true);
  });

  it("returns true for template_render", () => {
    expect(isSnapshotRequiredForConsumer("template_render")).toBe(true);
  });

  it("returns false for template_preview", () => {
    expect(isSnapshotRequiredForConsumer("template_preview")).toBe(false);
  });

  it("returns false for mail_signature", () => {
    expect(isSnapshotRequiredForConsumer("mail_signature")).toBe(false);
  });

  it("returns false for quote_preview", () => {
    expect(isSnapshotRequiredForConsumer("quote_preview")).toBe(false);
  });

  it("returns false for project_document", () => {
    expect(isSnapshotRequiredForConsumer("project_document")).toBe(false);
  });

  it("returns false for csv_export", () => {
    expect(isSnapshotRequiredForConsumer("csv_export")).toBe(false);
  });
});

describe("getAllowedCompanyOverrideFields", () => {
  it("invoice_pdf allows legal_entity_id, sender_block_name, sender_block_address, bank_account_id", () => {
    const fields = getAllowedCompanyOverrideFields("invoice_pdf");
    expect(fields).toContain("legal_entity_id");
    expect(fields).toContain("sender_block_name");
    expect(fields).toContain("sender_block_address");
    expect(fields).toContain("bank_account_id");
  });

  it("csv_export allows no overrides", () => {
    const fields = getAllowedCompanyOverrideFields("csv_export");
    expect(fields).toEqual([]);
  });

  it("mail_signature allows legal_entity_id, display_name, email, phone", () => {
    const fields = getAllowedCompanyOverrideFields("mail_signature");
    expect(fields).toContain("legal_entity_id");
    expect(fields).toContain("display_name");
    expect(fields).toContain("email");
    expect(fields).toContain("phone");
  });

  it("project_document allows legal_entity_id, sender_block_name, sender_block_address", () => {
    const fields = getAllowedCompanyOverrideFields("project_document");
    expect(fields).toContain("legal_entity_id");
    expect(fields).toContain("sender_block_name");
    expect(fields).toContain("sender_block_address");
  });
});
