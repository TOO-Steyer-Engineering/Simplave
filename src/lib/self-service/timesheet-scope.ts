import { INTERNAL_CUSTOMER_ID } from "@/lib/self-service/timesheet-types";

export type TimesheetScope = "customer" | "month";
export type TimesheetSigningMethod = "digital" | "paper";

export const MONTH_SCOPE_KEY = "__month__";

export function timesheetScopeKey(
  scope: TimesheetScope,
  customerId: string | null,
): string {
  if (scope === "month") return MONTH_SCOPE_KEY;
  if (!customerId) throw new Error("customer scope requires customerId");
  return customerId;
}

export function assertTimesheetScopeInput(
  scope: TimesheetScope,
  customerId: string | null,
):
  | { ok: true; scopeKey: string; customerId: string | null }
  | { ok: false; code: "NO_CUSTOMER" } {
  if (scope === "month") {
    return { ok: true, scopeKey: MONTH_SCOPE_KEY, customerId: null };
  }
  if (!customerId || customerId === INTERNAL_CUSTOMER_ID) {
    return { ok: false, code: "NO_CUSTOMER" };
  }
  return { ok: true, scopeKey: customerId, customerId };
}
