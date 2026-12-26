import { describe, expect, it } from "vitest";
import {
  allowedNextEmployeePaymentRunStatuses,
  canEditEmployeePaymentRunItems,
  isEmployeePaymentRunTransitionAllowed,
  parseMajorAmountToMinorUnits,
} from "@/lib/finance/employee-payment-run-workflow";

describe("employee-payment-run-workflow (FEPR3)", () => {
  it("defines allowed linear transitions from draft", () => {
    expect(allowedNextEmployeePaymentRunStatuses("draft")).toEqual(["prepared", "voided"]);
  });

  it("defines allowed transitions from prepared", () => {
    expect(allowedNextEmployeePaymentRunStatuses("prepared")).toEqual(["posted_exported", "voided"]);
  });

  it("allows only completion from posted_exported", () => {
    expect(allowedNextEmployeePaymentRunStatuses("posted_exported")).toEqual(["completed"]);
  });

  it("terminates completed and voided", () => {
    expect(allowedNextEmployeePaymentRunStatuses("completed")).toEqual([]);
    expect(allowedNextEmployeePaymentRunStatuses("voided")).toEqual([]);
  });

  it("rejects invalid transitions", () => {
    expect(isEmployeePaymentRunTransitionAllowed("draft", "posted_exported")).toBe(false);
    expect(isEmployeePaymentRunTransitionAllowed("posted_exported", "voided")).toBe(false);
    expect(isEmployeePaymentRunTransitionAllowed("posted_exported", "completed")).toBe(true);
  });

  it("allows item edits only in draft and prepared", () => {
    expect(canEditEmployeePaymentRunItems("draft")).toBe(true);
    expect(canEditEmployeePaymentRunItems("prepared")).toBe(true);
    expect(canEditEmployeePaymentRunItems("posted_exported")).toBe(false);
    expect(canEditEmployeePaymentRunItems("completed")).toBe(false);
  });

  it("parses major amounts to minor units", () => {
    expect(parseMajorAmountToMinorUnits("10.50")).toEqual({ ok: true, minor: BigInt(1050) });
    expect(parseMajorAmountToMinorUnits("")).toEqual({ ok: false, code: "amount_required" });
    expect(parseMajorAmountToMinorUnits("-1")).toEqual({ ok: false, code: "amount_invalid" });
  });
});
