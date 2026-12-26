import { describe, expect, it } from "vitest";
import {
  classifyVendorPaymentRunItemOutflow,
  classifyVendorPaymentRunOutflow,
  isExecutedOutflowConcept,
  isPlannedOutflowConcept,
  primaryConceptForSourceDomain,
} from "../ap-outflow-rules";

describe("ap-outflow-rules", () => {
  it("classifies finance_accounts_payable as ap_stock", () => {
    expect(primaryConceptForSourceDomain("finance_accounts_payable")).toBe("ap_stock");
  });

  it("classifies vendor payment tables as planned_payment at table level", () => {
    expect(primaryConceptForSourceDomain("vendor_payment_runs")).toBe("planned_payment");
    expect(primaryConceptForSourceDomain("vendor_payment_run_items")).toBe("planned_payment");
  });

  it("classifies expense_receipts as expense_evidence", () => {
    expect(primaryConceptForSourceDomain("expense_receipts")).toBe("expense_evidence");
  });

  it("classifies payment_confirmations as non_ap_payment_confirmation", () => {
    expect(primaryConceptForSourceDomain("payment_confirmations")).toBe("non_ap_payment_confirmation");
  });

  it("classifies finance_payments as excluded for vendor AP outflow scope", () => {
    expect(primaryConceptForSourceDomain("finance_payments")).toBe("excluded_or_unclassified");
  });

  it("classifies vendor payment run items by execution", () => {
    expect(classifyVendorPaymentRunItemOutflow("pending")).toBe("planned_payment");
    expect(classifyVendorPaymentRunItemOutflow("submitted")).toBe("planned_payment");
    expect(classifyVendorPaymentRunItemOutflow("executed")).toBe("executed_payment");
    expect(classifyVendorPaymentRunItemOutflow("failed")).toBe("excluded_or_unclassified");
    expect(classifyVendorPaymentRunItemOutflow("reversed")).toBe("excluded_or_unclassified");
  });

  it("classifies vendor payment runs by execution_status", () => {
    expect(classifyVendorPaymentRunOutflow("not_submitted")).toBe("planned_payment");
    expect(classifyVendorPaymentRunOutflow("submitted")).toBe("planned_payment");
    expect(classifyVendorPaymentRunOutflow("partially_executed")).toBe("planned_payment");
    expect(classifyVendorPaymentRunOutflow("executed")).toBe("executed_payment");
    expect(classifyVendorPaymentRunOutflow("failed")).toBe("excluded_or_unclassified");
  });

  it("helpers identify executed vs planned concepts", () => {
    expect(isExecutedOutflowConcept("executed_payment")).toBe(true);
    expect(isExecutedOutflowConcept("planned_payment")).toBe(false);
    expect(isPlannedOutflowConcept("planned_payment")).toBe(true);
  });
});
