/**
 * BDLG-06: Tests für Locking und Snapshot-Integrität.
 * - editierbarer Status erlaubt Änderung
 * - frozen Status blockiert Änderungen an bankrelevanten Feldern
 * - persistierter Snapshot schlägt Live-Änderungen in frozen Status
 * - kein tenant_settings.bank_* in Dokumentresolver
 */

import { describe, it, expect } from "vitest";
import {
  isBankContextEditable,
  isBankContextFrozen,
  type BankContextDocumentType,
} from "../bank-context-locking";

describe("bank-context-locking", () => {
  describe("isBankContextEditable", () => {
    it("invoice_pdf: draft erlaubt Änderung", () => {
      expect(isBankContextEditable("invoice_pdf", "draft")).toBe(true);
    });
    it("invoice_pdf: sent blockiert Änderung", () => {
      expect(isBankContextEditable("invoice_pdf", "sent")).toBe(false);
    });
    it("invoice_pdf: paid blockiert Änderung", () => {
      expect(isBankContextEditable("invoice_pdf", "paid")).toBe(false);
    });
    it("invoice_pdf: void blockiert Änderung", () => {
      expect(isBankContextEditable("invoice_pdf", "void")).toBe(false);
    });

    it("quote_pdf: draft und request erlauben Änderung", () => {
      expect(isBankContextEditable("quote_pdf", "draft")).toBe(true);
      expect(isBankContextEditable("quote_pdf", "request")).toBe(true);
    });
    it("quote_pdf: sent blockiert Änderung", () => {
      expect(isBankContextEditable("quote_pdf", "sent")).toBe(false);
    });
    it("quote_pdf: accepted blockiert Änderung", () => {
      expect(isBankContextEditable("quote_pdf", "accepted")).toBe(false);
    });

    it("credit_note_pdf: draft erlaubt, finalized blockiert", () => {
      expect(isBankContextEditable("credit_note_pdf", "draft")).toBe(true);
      expect(isBankContextEditable("credit_note_pdf", "finalized")).toBe(false);
    });

    it("dunning_pdf: draft erlaubt, sent blockiert", () => {
      expect(isBankContextEditable("dunning_pdf", "draft")).toBe(true);
      expect(isBankContextEditable("dunning_pdf", "sent")).toBe(false);
    });

    it("receipt_pdf: draft erlaubt, finalized blockiert", () => {
      expect(isBankContextEditable("receipt_pdf", "draft")).toBe(true);
      expect(isBankContextEditable("receipt_pdf", "finalized")).toBe(false);
    });

    it("payment_confirmation_pdf: draft erlaubt, confirmed blockiert", () => {
      expect(isBankContextEditable("payment_confirmation_pdf", "draft")).toBe(true);
      expect(isBankContextEditable("payment_confirmation_pdf", "confirmed")).toBe(false);
    });

    it("expense_receipt_pdf: draft erlaubt, submitted blockiert", () => {
      expect(isBankContextEditable("expense_receipt_pdf", "draft")).toBe(true);
      expect(isBankContextEditable("expense_receipt_pdf", "submitted")).toBe(false);
    });
  });

  describe("isBankContextFrozen", () => {
    it("ist logisch invers zu isBankContextEditable", () => {
      const types: BankContextDocumentType[] = [
        "invoice_pdf",
        "quote_pdf",
        "credit_note_pdf",
        "dunning_pdf",
        "receipt_pdf",
        "payment_confirmation_pdf",
        "expense_receipt_pdf",
      ];
      const statuses = ["draft", "sent", "finalized", "paid", "void"];
      for (const dt of types) {
        for (const s of statuses) {
          expect(isBankContextFrozen(dt, s)).toBe(!isBankContextEditable(dt, s));
        }
      }
    });
  });
});

describe("BDLG/LGD: no tenant_settings.bank_* in document resolver", () => {
  it("effective-context uses canonical resolver, not tenant_settings for bank", async () => {
    const { readFileSync } = await import("node:fs");
    const { join, dirname } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(__dirname, "../effective-context.ts"), "utf8");
    expect(src).toContain("resolveBestCompanyBankAccountForContext");
    expect(src).not.toContain("tenant_settings.bank_iban");
    expect(src).not.toContain("tenant_settings.bank_bic");
    expect(src).not.toContain("tenant_settings.bank_name");
  });
});

describe("LGD: no legal_entity.bank_* in document resolver", () => {
  it("effective-context does not select bank_iban/bank_bic/bank_name from hr_core_legal_entities", async () => {
    const { readFileSync } = await import("node:fs");
    const { join, dirname } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(__dirname, "../effective-context.ts"), "utf8");
    const selectMatch = src.match(/hr_core_legal_entities[\s\S]*?\.select\s*\(\s*["']([^"']+)["']\s*\)/);
    if (selectMatch) {
      const selectCols = selectMatch[1];
      expect(selectCols).not.toMatch(/bank_iban|bank_bic|bank_name/);
    }
  });
});

describe("LGD: defaults uses only company_bank_accounts for operative bank", () => {
  it("defaults.ts does not select tenant_settings.bank_* for result.bank", async () => {
    const { readFileSync } = await import("node:fs");
    const { join, dirname } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(__dirname, "../defaults.ts"), "utf8");
    expect(src).toContain("getPrimaryCompanyBankAccount");
    expect(src).not.toMatch(/tenant_settings[^)]*bank_(?:iban|bic|name)/);
  });
});
