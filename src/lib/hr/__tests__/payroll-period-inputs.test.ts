import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  employeesMissingPayrollInput,
  isPayrollInputUniqueViolation,
  payrollInputCodeOptionLabel,
  payrollInputSeedRows,
  payrollMovementSeedLines,
} from "../payroll-period-inputs";

const payrollClientSrc = readFileSync(
  new URL("../../../app/(main)/dashboard/hr/hr-core-payroll/PayrollClient.tsx", import.meta.url),
  "utf8",
);

describe("employeesMissingPayrollInput", () => {
  it("skips employees who already have an input in the period", () => {
    const missing = employeesMissingPayrollInput(
      [
        { id: "a", is_active: true },
        { id: "b", is_active: true },
        { id: "c", is_active: true },
      ],
      [{ employee_id: "a" }, { employee_id: "c" }],
    );
    expect(missing.map((e) => e.id)).toEqual(["b"]);
  });

  it("returns all employees when the period has no inputs yet", () => {
    expect(
      employeesMissingPayrollInput([{ id: "a" }, { id: "b" }], []).map((e) => e.id),
    ).toEqual(["a", "b"]);
  });
});

describe("payrollInputSeedRows", () => {
  it("builds draft rows for the missing employees", () => {
    expect(payrollInputSeedRows("tenant-1", "period-1", [{ id: "b" }])).toEqual([
      {
        tenant_id: "tenant-1",
        pay_period_id: "period-1",
        employee_id: "b",
        state: "DRAFT",
      },
    ]);
  });
});

describe("isPayrollInputUniqueViolation", () => {
  it("treats PostgREST 409 / 23505 as already-initialized, not as a hard error", () => {
    expect(isPayrollInputUniqueViolation({ code: "23505", message: "duplicate key" })).toBe(true);
    expect(isPayrollInputUniqueViolation({ code: "23503", message: "fk" })).toBe(false);
    expect(isPayrollInputUniqueViolation(null)).toBe(false);
  });
});

describe("payrollInputCodeOptionLabel", () => {
  it("shows the German description, not the English code variable", () => {
    expect(payrollInputCodeOptionLabel("WORK", "Arbeitszeit normal")).toBe("Arbeitszeit normal");
    expect(payrollInputCodeOptionLabel("ADVANCE_REPAY", "Vorschuss-Rückzahlung")).toBe(
      "Vorschuss-Rückzahlung",
    );
  });

  it("falls back to a translated label when no description exists", () => {
    expect(
      payrollInputCodeOptionLabel("WORK", "", (key) =>
        key === "dashboard.personnel.hrCore.payroll.inputCodes.WORK" ? "Arbeitszeit" : key,
      ),
    ).toBe("Arbeitszeit");
    expect(payrollInputCodeOptionLabel("WORK", "")).toBe("WORK");
    expect(payrollInputCodeOptionLabel("WORK", null)).toBe("WORK");
  });
});

describe("payrollMovementSeedLines", () => {
  it("copies time and absence aggregates onto the employee input, skipping zeros and existing codes", () => {
    const lines = payrollMovementSeedLines({
      inputs: [{ id: "in-a", employee_id: "a" }],
      timeAggregates: [
        { employee_id: "a", code: "WORK", quantity: 40, unit: "hours" },
        { employee_id: "a", code: "OT_50", quantity: 0, unit: "hours" },
      ],
      absenceAggregates: [{ employee_id: "a", code: "VACATION", quantity: 2, unit: "days" }],
      existingLines: [{ payroll_input_id: "in-a", line_type: "time", code: "WORK" }],
      codes: [
        { code: "WORK", line_type: "time" },
        { code: "VACATION", line_type: "absence" },
      ],
    });
    expect(lines).toEqual([
      {
        payroll_input_id: "in-a",
        line_type: "absence",
        code: "VACATION",
        quantity: 2,
        unit: "days",
      },
    ]);
  });
});

describe("PayrollClient period initialize", () => {
  it("loads existing inputs from the database and upserts only the unique key", () => {
    expect(payrollClientSrc).toContain("employeesMissingPayrollInput");
    expect(payrollClientSrc).toContain("payrollInputSeedRows");
    expect(payrollClientSrc).toContain('onConflict: "pay_period_id,employee_id"');
    expect(payrollClientSrc).toContain("ignoreDuplicates: true");
    expect(payrollClientSrc).toContain("isPayrollInputUniqueViolation");
  });

  it("does not insert period inputs from stale client state", () => {
    const initFn = payrollClientSrc.slice(
      payrollClientSrc.indexOf("async function initializePeriodInputs"),
      payrollClientSrc.indexOf("async function addManualInputLine"),
    );
    expect(initFn).not.toContain("periodInputs.find");
    expect(initFn).not.toContain(".insert({");
  });

  it("seeds movement lines from monthly aggregates after initialize", () => {
    const initFn = payrollClientSrc.slice(
      payrollClientSrc.indexOf("async function initializePeriodInputs"),
      payrollClientSrc.indexOf("async function addManualInputLine"),
    );
    expect(initFn).toContain("payrollMovementSeedLines");
    expect(initFn).toContain("hr_core_time_aggregates_monthly");
    expect(initFn).toContain("hr_core_absence_aggregates_monthly");
  });

  it("labels codes and amount with tenant currency instead of English keys / €", () => {
    expect(payrollClientSrc).toContain("payrollInputCodeOptionLabel");
    expect(payrollClientSrc).toContain("amountWithCurrency");
    expect(payrollClientSrc).not.toContain("amountEur");
  });
});
