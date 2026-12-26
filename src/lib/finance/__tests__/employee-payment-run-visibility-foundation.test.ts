import { describe, it, expect } from "vitest";
import { buildEmployeePaymentRunVisibilityFoundation } from "@/lib/finance/employee-payment-run-visibility-foundation";

describe("FEPR1 — employee payment run visibility foundation", () => {
  it("returns stable foundation with FEPR2 canonical readiness and seven candidate rows", () => {
    const f = buildEmployeePaymentRunVisibilityFoundation();
    expect(f.foundation_id).toBe("FEPR1");
    expect(f.readiness).toBe("canonical_foundation_fepr2_active");
    expect(f.canonical_employee_payment_run_tables).toEqual(["employee_payment_runs", "employee_payment_run_items"]);
    expect(f.candidate_sources).toHaveLength(7);
    const ids = f.candidate_sources.map((r) => r.id);
    expect(new Set(ids).size).toBe(7);
  });

  it("marks vendor and finance_payments as excluded_wrong_domain", () => {
    const f = buildEmployeePaymentRunVisibilityFoundation();
    const v = f.candidate_sources.find((r) => r.id === "vendor_payment_runs");
    const fp = f.candidate_sources.find((r) => r.id === "finance_payments");
    expect(v?.verdict).toBe("excluded_wrong_domain");
    expect(fp?.verdict).toBe("excluded_wrong_domain");
  });

  it("marks employee_payment_run_batch as canonical after FEPR2", () => {
    const f = buildEmployeePaymentRunVisibilityFoundation();
    const b = f.candidate_sources.find((r) => r.id === "employee_payment_run_batch");
    expect(b?.verdict).toBe("canonical");
  });
});
