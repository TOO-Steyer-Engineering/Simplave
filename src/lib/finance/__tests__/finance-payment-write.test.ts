import { describe, expect, it } from "vitest";
import {
  FINANCE_PAYMENT_VALIDATION,
  canRecordPaymentAgainstInvoiceStatus,
  invoiceTotalCents,
  parseFinancePaymentRow,
  validatePaymentAmountCents,
} from "../finance-payment-write";

describe("finance-payment-write", () => {
  it("parses valid payment rows", () => {
    const row = {
      id: "p1",
      invoice_id: "i1",
      amount: 10.5,
      currency_code: "EUR",
      status: "succeeded",
      paid_at: "2026-01-01T00:00:00.000Z",
      reference: "x",
      created_at: "2026-01-01T00:00:00.000Z",
    };
    expect(parseFinancePaymentRow(row)).toMatchObject({ id: "p1", amount: 10.5, status: "succeeded" });
    expect(parseFinancePaymentRow(null)).toBeNull();
  });

  it("invoiceTotalCents prefers total_cents", () => {
    expect(invoiceTotalCents({ total_cents: 1234, total: 1 })).toBe(1234);
    expect(invoiceTotalCents({ total_cents: null, total: 12.34 })).toBe(1234);
  });

  it("validates payment amounts against open balance", () => {
    expect(
      validatePaymentAmountCents({
        amountCents: 500,
        invoiceTotalCents: 1000,
        alreadyPaidCents: 400,
      })
    ).toEqual({ ok: true });
    expect(
      validatePaymentAmountCents({
        amountCents: 700,
        invoiceTotalCents: 1000,
        alreadyPaidCents: 400,
      }).ok
    ).toBe(false);
    expect(
      validatePaymentAmountCents({
        amountCents: 0,
        invoiceTotalCents: 1000,
        alreadyPaidCents: 0,
      })
    ).toEqual({ ok: false, code: FINANCE_PAYMENT_VALIDATION.AMOUNT_POSITIVE });
  });

  it("canRecordPaymentAgainstInvoiceStatus only sent or overdue", () => {
    expect(canRecordPaymentAgainstInvoiceStatus("sent")).toBe(true);
    expect(canRecordPaymentAgainstInvoiceStatus("overdue")).toBe(true);
    expect(canRecordPaymentAgainstInvoiceStatus("draft")).toBe(false);
  });
});
