import { describe, expect, it } from "vitest";
import {
  MONTH_SCOPE_KEY,
  assertTimesheetScopeInput,
  timesheetScopeKey,
} from "@/lib/self-service/timesheet-scope";

describe("timesheetScopeKey", () => {
  it("nutzt customer_id für customer-scope", () => {
    expect(timesheetScopeKey("customer", "c1")).toBe("c1");
  });

  it("nutzt __month__ für month-scope", () => {
    expect(timesheetScopeKey("month", null)).toBe(MONTH_SCOPE_KEY);
  });
});

describe("assertTimesheetScopeInput", () => {
  it("lehnt customer ohne id ab", () => {
    expect(assertTimesheetScopeInput("customer", null)).toEqual({
      ok: false,
      code: "NO_CUSTOMER",
    });
  });

  it("akzeptiert month ohne customer", () => {
    expect(assertTimesheetScopeInput("month", null)).toEqual({
      ok: true,
      scopeKey: MONTH_SCOPE_KEY,
      customerId: null,
    });
  });
});
