import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PAYROLL_ALLOWANCE_TYPES,
  buildPayrollAllowanceInsert,
} from "../payroll-allowance-create";

describe("buildPayrollAllowanceInsert", () => {
  it("builds a row for an active housing allowance", () => {
    expect(
      buildPayrollAllowanceInsert({
        tenantId: "tenant-1",
        employeeId: "emp-1",
        type: "HOUSING",
        name: "  Wohnungszuschuss  ",
        amount: "250,50",
        isTaxable: true,
        isSvRelevant: true,
        validFrom: "2026-09-01",
      }),
    ).toEqual({
      ok: true,
      row: {
        tenant_id: "tenant-1",
        employee_id: "emp-1",
        type: "HOUSING",
        name: "Wohnungszuschuss",
        amount: 250.5,
        is_taxable: true,
        is_sv_relevant: true,
        valid_from: "2026-09-01",
        valid_to: null,
        notes: null,
      },
    });
  });

  it("rejects missing employee, empty name, invalid type, and non-numeric amount", () => {
    expect(
      buildPayrollAllowanceInsert({
        tenantId: "t",
        employeeId: "",
        type: "HOUSING",
        name: "x",
        amount: "1",
      }).ok,
    ).toBe(false);
    expect(
      buildPayrollAllowanceInsert({
        tenantId: "t",
        employeeId: "e",
        type: "HOUSING",
        name: "  ",
        amount: "1",
      }).ok,
    ).toBe(false);
    expect(
      buildPayrollAllowanceInsert({
        tenantId: "t",
        employeeId: "e",
        type: "NIGHT",
        name: "x",
        amount: "1",
      }).ok,
    ).toBe(false);
    expect(
      buildPayrollAllowanceInsert({
        tenantId: "t",
        employeeId: "e",
        type: "HOUSING",
        name: "x",
        amount: "abc",
      }).ok,
    ).toBe(false);
  });

  it("lists the schema-checked allowance types", () => {
    expect(PAYROLL_ALLOWANCE_TYPES).toContain("HOUSING");
    expect(PAYROLL_ALLOWANCE_TYPES).toContain("OTHER");
  });
});

describe("PayrollAllowanceCreateDialog", () => {
  const src = readFileSync(
    new URL("../../../components/hr/payroll/PayrollAllowanceCreateDialog.tsx", import.meta.url),
    "utf8",
  );

  it("is a create form with employee, type, name and amount", () => {
    expect(src).toContain("payroll-allowance-employee");
    expect(src).toContain("PAYROLL_ALLOWANCE_TYPES");
    expect(src).toContain("payroll-allowance-amount");
  });
});

describe("PayrollClient allowance dialog mount", () => {
  const src = readFileSync(
    new URL("../../../app/(main)/dashboard/hr/hr-core-payroll/PayrollClient.tsx", import.meta.url),
    "utf8",
  );
  const shell = readFileSync(
    new URL("../../../components/shell/AreaCreateDialogsModules.tsx", import.meta.url),
    "utf8",
  );

  it("mounts the create dialog outside the periods-only tab block", () => {
    // Seit dem globalen "+ Neu" hängt der Dialog in der Shell und ist damit auf jedem Tab
    // erreichbar; im Perioden-Tab des PayrollClient darf er nicht (wieder) landen.
    expect(shell).toContain("<PayrollAllowanceCreateDialog");
    expect(shell).toContain("createPayrollAllowanceAction");
    const periodsStart = src.indexOf('{activeTab === "periods" && (');
    const nextTab = src.indexOf('{activeTab === "data" && (');
    expect(periodsStart).toBeGreaterThan(-1);
    expect(nextTab).toBeGreaterThan(periodsStart);
    expect(src.slice(periodsStart, nextTab)).not.toContain("<PayrollAllowanceCreateDialog");
  });
});
