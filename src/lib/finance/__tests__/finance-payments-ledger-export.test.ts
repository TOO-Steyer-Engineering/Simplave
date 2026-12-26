import { describe, expect, it } from "vitest";
import {
  FINANCE_PAYMENTS_LEDGER_CONTRACT_ID,
  FINANCE_PAYMENTS_LEDGER_HEADER,
  financePaymentsLedgerRowsFromDb,
  formatFinancePaymentsLedgerPreamble,
} from "@/lib/finance/finance-payments-ledger-export";

describe("finance-payments-ledger-export", () => {
  it("uses stable contract id and header row", () => {
    expect(FINANCE_PAYMENTS_LEDGER_CONTRACT_ID).toBe("finance_payments_ledger_v1");
    expect(FINANCE_PAYMENTS_LEDGER_HEADER[3]).toBe("currency_code");
  });

  it("preamble for comma route omits semicolon-specific boundary", () => {
    const s = formatFinancePaymentsLedgerPreamble(false);
    expect(s).toContain(`# contract: ${FINANCE_PAYMENTS_LEDGER_CONTRACT_ID}`);
    expect(s).not.toContain("Field delimiter is semicolon");
  });

  it("preamble for excel route documents semicolon delimiter", () => {
    const s = formatFinancePaymentsLedgerPreamble(true);
    expect(s).toContain("Field delimiter is semicolon");
    expect(s).toContain("payments/export.csv");
  });

  it("financePaymentsLedgerRowsFromDb matches header and rounds amount to minor units", () => {
    const grid = financePaymentsLedgerRowsFromDb([
      {
        id: "p1",
        invoice_id: null,
        amount: 12.345,
        currency_code: "EUR",
        status: "succeeded",
        paid_at: "2025-01-01T00:00:00.000Z",
        created_at: "2025-01-02T00:00:00.000Z",
        updated_at: "2025-01-03T00:00:00.000Z",
      },
    ]);
    expect(grid[0]).toEqual([...FINANCE_PAYMENTS_LEDGER_HEADER]);
    expect(grid[1]).toEqual([
      "p1",
      "",
      "1235",
      "EUR",
      "succeeded",
      "2025-01-01T00:00:00.000Z",
      "2025-01-02T00:00:00.000Z",
      "2025-01-03T00:00:00.000Z",
    ]);
  });
});
