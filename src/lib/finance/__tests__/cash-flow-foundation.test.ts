import { describe, expect, it } from "vitest";
import {
  expenseEvidenceIsNotExecutedVendorCashOut,
  isForbiddenConceptPairing,
  paymentConfirmationIsNotExpenseEvidenceDomain,
} from "../cash-flow-foundation";

describe("cash-flow-foundation", () => {
  it("expense domain is never executed vendor cash-out concept", () => {
    expect(expenseEvidenceIsNotExecutedVendorCashOut()).toBe(true);
  });

  it("forbids equating expense_evidence with executed_payment", () => {
    expect(isForbiddenConceptPairing("expense_evidence", "executed_payment")).toBe(true);
    expect(isForbiddenConceptPairing("executed_payment", "expense_evidence")).toBe(true);
    expect(isForbiddenConceptPairing("planned_payment", "executed_payment")).toBe(false);
  });

  it("payment confirmations and expense receipts map to distinct concepts", () => {
    expect(paymentConfirmationIsNotExpenseEvidenceDomain()).toBe(true);
  });
});
