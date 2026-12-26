import { describe, expect, it } from "vitest";
import {
  FBAS1_INVOICE_REVENUE_STATUSES,
  FBCP1_CASH_PAYMENT_INCLUDED_STATUS,
  FBEP1_EMPLOYEE_PAYMENT_RUN_INCLUDED_STATUSES,
  FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES,
  financePaymentAmountToMinorUnits,
  mergeBudgetVsActualRows,
  mergeSeparatedActualFamiliesRows,
  periodEndExclusive,
  type BudgetVsActualFilters,
} from "../budget-vs-actual-service";

describe("periodEndExclusive", () => {
  it("liefert ersten Tag des Folgemonats", () => {
    expect(periodEndExclusive("2026-01-01")).toBe("2026-02-01");
    expect(periodEndExclusive("2026-12-01")).toBe("2027-01-01");
  });
});

describe("FBAX2 / FBAS1 actual semantic (invoice-issued only in BvA)", () => {
  it("verwendet nur die FBAS1-Rechnungsstatus für kanonisches Ist — keine erweiterte Multi-Quellen-Mischung", () => {
    expect(FBAS1_INVOICE_REVENUE_STATUSES).toEqual(["sent", "paid", "overdue"]);
  });
});

describe("FBEP1 employee payment run actual mode", () => {
  it("definiert nur posted_exported und completed als kanonisches Lauf-Ist", () => {
    expect(FBEP1_EMPLOYEE_PAYMENT_RUN_INCLUDED_STATUSES).toEqual(["posted_exported", "completed"]);
  });
});

describe("FBVC1 vendor AP cost actual mode", () => {
  it("definiert nur gebuchte AP-Status ohne Entwurf/Storno", () => {
    expect(FBVC1_VENDOR_AP_COST_INCLUDED_STATUSES).toEqual([
      "open",
      "partially_paid",
      "paid",
    ]);
  });
});

describe("FBCP1 cash payment actual mode", () => {
  it("mappt finance_payments.amount (Haupteinheiten) konsistent auf Minoreinheiten", () => {
    expect(financePaymentAmountToMinorUnits(10.505)).toBe(1051);
    expect(financePaymentAmountToMinorUnits("3.01")).toBe(301);
    expect(financePaymentAmountToMinorUnits(null)).toBe(0);
  });
  it("definiert genau einen eingeschlossenen Zahlungsstatus für Cash-Ist", () => {
    expect(FBCP1_CASH_PAYMENT_INCLUDED_STATUS).toBe("succeeded");
  });
});

describe("mergeBudgetVsActualRows", () => {
  it("berechnet Varianz und Prozent", () => {
    const plan = new Map([["EUR", BigInt(10000)]]);
    const actual = new Map([["EUR", BigInt(8000)]]);
    const rows = mergeBudgetVsActualRows(plan, actual);
    expect(rows).toHaveLength(1);
    expect(rows[0].variance_minor).toBe(BigInt(-2000));
    expect(rows[0].variance_pct).toBeCloseTo(-20, 5);
  });
  it("setzt Prozent null wenn Plan 0", () => {
    const plan = new Map([["EUR", BigInt(0)]]);
    const actual = new Map([["EUR", BigInt(5000)]]);
    const rows = mergeBudgetVsActualRows(plan, actual);
    expect(rows[0].variance_pct).toBeNull();
  });
});

describe("FBDP1 optional vendor/employee dimensions on filters", () => {
  it("BudgetVsActualFilters akzeptiert optionale vendorId und employeeId", () => {
    const filters: BudgetVsActualFilters = {
      tenantId: "00000000-0000-0000-0000-000000000001",
      yearMonth: "2026-01",
      legalEntityId: "00000000-0000-0000-0000-000000000002",
      scenarioId: "00000000-0000-0000-0000-000000000003",
      vendorId: "00000000-0000-0000-0000-000000000004",
      employeeId: "00000000-0000-0000-0000-000000000005",
    };
    expect(filters.vendorId).toHaveLength(36);
    expect(filters.employeeId).toHaveLength(36);
  });
});

describe("mergeSeparatedActualFamiliesRows (FCMB1)", () => {
  it("liefert je Währung eine Zeile ohne Quersumme über Familien", () => {
    const plan = new Map([["EUR", BigInt(1000)]]);
    const inv = new Map([["EUR", BigInt(100)]]);
    const cash = new Map([["EUR", BigInt(200)]]);
    const ap = new Map([["EUR", BigInt(300)]]);
    const fepr = new Map([["EUR", BigInt(400)]]);
    const rows = mergeSeparatedActualFamiliesRows(plan, inv, cash, ap, fepr);
    expect(rows).toHaveLength(1);
    expect(rows[0].plan_minor).toBe(BigInt(1000));
    expect(rows[0].invoice_issued_actual_minor).toBe(BigInt(100));
    expect(rows[0].cash_payment_actual_minor).toBe(BigInt(200));
    expect(rows[0].vendor_ap_cost_actual_minor).toBe(BigInt(300));
    expect(rows[0].employee_payment_run_actual_minor).toBe(BigInt(400));
  });
});
