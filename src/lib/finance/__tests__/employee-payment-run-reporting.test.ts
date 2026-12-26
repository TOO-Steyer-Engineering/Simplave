import { describe, expect, it } from "vitest";
import { buildEmployeePaymentRunListSummary } from "@/lib/finance/employee-payment-run-reporting";
import { validateEmployeePaymentRunListFilters } from "@/lib/finance/employee-payment-run-list-filters";
import type { EmployeePaymentRunWithItems } from "@/lib/finance/employee-payment-run-read-model";

function runStub(partial: Partial<EmployeePaymentRunWithItems>): EmployeePaymentRunWithItems {
  return {
    id: "r1",
    tenant_id: "t1",
    legal_entity_id: "le1",
    legal_entity_name: "LE",
    run_number: "RUN-1",
    status: "draft",
    covered_period_start: "2026-01-01",
    covered_period_end: "2026-01-31",
    payment_date: null,
    currency_code: "EUR",
    notes: null,
    created_at: "",
    updated_at: "",
    items: [],
    ...partial,
  };
}

describe("employee-payment-run-reporting (FEPR4)", () => {
  it("aggregates runs by status and line counts", () => {
    const runs: EmployeePaymentRunWithItems[] = [
      runStub({
        id: "a",
        status: "draft",
        items: [
          {
            id: "i1",
            tenant_id: "t1",
            run_id: "a",
            employee_id: "e1",
            employee_label: "A",
            amount_minor: BigInt(1000),
            currency_code: "EUR",
            line_status: "included",
            hr_source_reference: null,
            project_id: null,
            project_label: null,
            created_at: "",
          },
        ],
      }),
      runStub({
        id: "b",
        status: "completed",
        items: [
          {
            id: "i2",
            tenant_id: "t1",
            run_id: "b",
            employee_id: "e2",
            employee_label: "B",
            amount_minor: BigInt(500),
            currency_code: "EUR",
            line_status: "voided",
            hr_source_reference: null,
            project_id: null,
            project_label: null,
            created_at: "",
          },
        ],
      }),
    ];
    const s = buildEmployeePaymentRunListSummary(runs);
    expect(s.runCount).toBe(2);
    expect(s.runsByStatus.draft).toBe(1);
    expect(s.runsByStatus.completed).toBe(1);
    expect(s.totalItemLines).toBe(2);
    expect(s.itemLinesIncluded).toBe(1);
    expect(s.itemLinesVoided).toBe(1);
    expect(s.includedTotalsMinorByCurrency.get("EUR")).toBe(BigInt(1000));
    expect(s.voidedTotalsMinorByCurrency.get("EUR")).toBe(BigInt(500));
  });

  it("keeps totals separated by currency", () => {
    const runs: EmployeePaymentRunWithItems[] = [
      runStub({
        items: [
          {
            id: "i1",
            tenant_id: "t1",
            run_id: "r1",
            employee_id: "e1",
            employee_label: "A",
            amount_minor: BigInt(100),
            currency_code: "EUR",
            line_status: "included",
            hr_source_reference: null,
            project_id: null,
            project_label: null,
            created_at: "",
          },
          {
            id: "i2",
            tenant_id: "t1",
            run_id: "r1",
            employee_id: "e2",
            employee_label: "B",
            amount_minor: BigInt(200),
            currency_code: "USD",
            line_status: "included",
            hr_source_reference: null,
            project_id: null,
            project_label: null,
            created_at: "",
          },
        ],
      }),
    ];
    const s = buildEmployeePaymentRunListSummary(runs);
    expect(s.includedTotalsMinorByCurrency.get("EUR")).toBe(BigInt(100));
    expect(s.includedTotalsMinorByCurrency.get("USD")).toBe(BigInt(200));
  });

  it("validates filter date ranges", () => {
    expect(validateEmployeePaymentRunListFilters({ covered_from: "2026-02-01", covered_to: "2026-01-01" }).ok).toBe(
      false
    );
    expect(validateEmployeePaymentRunListFilters({ payment_from: "2026-02-01", payment_to: "2026-01-01" }).ok).toBe(
      false
    );
    expect(validateEmployeePaymentRunListFilters({ covered_from: "2026-01-01", covered_to: "2026-01-31" }).ok).toBe(
      true
    );
  });
});
