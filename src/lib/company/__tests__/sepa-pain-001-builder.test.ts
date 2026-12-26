/**
 * VPSR-10: Vitest tests for SEPA pain.001 builder.
 */

import { describe, it, expect } from "vitest";
import { createHash } from "crypto";
import {
  buildPain001Xml,
  type BuildPain001Input,
  type SepaDebtor,
  type SepaCreditor,
} from "../sepa-pain-001-builder";

function sha256(s: string): string {
  return createHash("sha256").update(s, "utf8").digest("hex");
}

describe("buildPain001Xml", () => {
  const debtor: SepaDebtor = {
    name: "Test GmbH",
    iban: "DE89370400440532013000",
    bic: "COBADEFFXXX",
  };

  const creditor1: SepaCreditor = {
    name: "Vendor A",
    iban: "DE91100000000123456789",
    bic: "BELADEBEXXX",
  };

  const creditor2: SepaCreditor = {
    name: "Vendor B",
    iban: "AT611904300234573201",
    bic: null,
  };

  it("produces valid XML with Document and CstmrCdtTrfInitn", () => {
    const input: BuildPain001Input = {
      messageId: "MSG-001",
      creationDateTime: "2024-01-15T10:00:00.000Z",
      debtor,
      executionDate: "2024-01-20",
      paymentInstructions: [
        { id: "1", amount: 100.5, currency: "EUR", creditor: creditor1, remittanceInfo: "Invoice 123", endToEndId: "E2E-1" },
      ],
    };
    const xml = buildPain001Xml(input);
    expect(xml).toContain('xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.03"');
    expect(xml).toContain("<Document");
    expect(xml).toContain("<CstmrCdtTrfInitn>");
    expect(xml).toContain("<GrpHdr>");
    expect(xml).toContain("<PmtInf>");
  });

  it("includes debtor name, IBAN, BIC", () => {
    const input: BuildPain001Input = {
      messageId: "MSG-002",
      creationDateTime: "2024-01-15T10:00:00.000Z",
      debtor,
      executionDate: "2024-01-20",
      paymentInstructions: [{ id: "1", amount: 50, currency: "EUR", creditor: creditor1 }],
    };
    const xml = buildPain001Xml(input);
    expect(xml).toContain("Test GmbH");
    expect(xml).toContain("DE89370400440532013000");
    expect(xml).toContain("COBADEFFXXX");
  });

  it("includes creditor IBAN and uses NOTPROVIDED when BIC is null", () => {
    const input: BuildPain001Input = {
      messageId: "MSG-003",
      creationDateTime: "2024-01-15T10:00:00.000Z",
      debtor,
      executionDate: "2024-01-20",
      paymentInstructions: [{ id: "1", amount: 25, currency: "EUR", creditor: creditor2 }],
    };
    const xml = buildPain001Xml(input);
    expect(xml).toContain("AT611904300234573201");
    expect(xml).toContain("NOTPROVIDED");
  });

  it("is deterministic – same input produces same output and SHA256", () => {
    const input: BuildPain001Input = {
      messageId: "VPR-001-abc12345",
      creationDateTime: "2024-01-15T10:00:00.000Z",
      debtor,
      executionDate: "2024-01-20",
      paymentInstructions: [
        { id: "1", amount: 100, currency: "EUR", creditor: creditor1, remittanceInfo: "Inv-1", endToEndId: "E2E-1" },
        { id: "2", amount: 200, currency: "EUR", creditor: creditor2, endToEndId: "E2E-2" },
      ],
    };
    const xml1 = buildPain001Xml(input);
    const xml2 = buildPain001Xml(input);
    expect(xml1).toBe(xml2);
    expect(sha256(xml1)).toBe(sha256(xml2));
  });

  it(" NbOfTxs and CtrlSum are correct", () => {
    const input: BuildPain001Input = {
      messageId: "MSG-004",
      creationDateTime: "2024-01-15T10:00:00.000Z",
      debtor,
      executionDate: "2024-01-20",
      paymentInstructions: [
        { id: "1", amount: 10.11, currency: "EUR", creditor: creditor1 },
        { id: "2", amount: 20.22, currency: "EUR", creditor: creditor2 },
      ],
    };
    const xml = buildPain001Xml(input);
    expect(xml).toContain("<NbOfTxs>2</NbOfTxs>");
    expect(xml).toContain("<CtrlSum>30.33</CtrlSum>");
  });

  it("escapes XML special characters in names", () => {
    const input: BuildPain001Input = {
      messageId: "MSG-005",
      creationDateTime: "2024-01-15T10:00:00.000Z",
      debtor: { ...debtor, name: "Test & Co <script>" },
      executionDate: "2024-01-20",
      paymentInstructions: [{ id: "1", amount: 1, currency: "EUR", creditor: { ...creditor1, name: 'Vendor "A"' } }],
    };
    const xml = buildPain001Xml(input);
    expect(xml).not.toContain("<script>");
    expect(xml).toContain("&amp;");
    expect(xml).toContain("&lt;");
    expect(xml).toContain("&quot;");
  });
});
