import { describe, expect, it } from "vitest";
import { assertDueOnOrAfterIssue, isDueBeforeIssue } from "../finance-due-date";

describe("assertDueOnOrAfterIssue", () => {
  it("allows missing dates", () => {
    expect(assertDueOnOrAfterIssue(null, "2026-01-01")).toEqual({ ok: true });
    expect(assertDueOnOrAfterIssue("2026-01-01", "")).toEqual({ ok: true });
  });

  it("allows due on or after issue", () => {
    expect(assertDueOnOrAfterIssue("2025-11-05", "2025-11-05")).toEqual({ ok: true });
    expect(assertDueOnOrAfterIssue("2025-11-05", "2026-02-12")).toEqual({ ok: true });
  });

  it("rejects due before issue", () => {
    expect(assertDueOnOrAfterIssue("2025-11-05", "2025-02-12")).toEqual({
      ok: false,
      error: "due_before_issue",
    });
    expect(isDueBeforeIssue("2025-11-05", "2025-02-12")).toBe(true);
  });
});
