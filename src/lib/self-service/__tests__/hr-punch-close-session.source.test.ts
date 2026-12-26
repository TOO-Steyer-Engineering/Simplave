/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(
  join(process.cwd(), "database/migrations/20260919100000_hr_punch_close_session.sql"),
  "utf8",
);

describe("hr_punch_close_session migration", () => {
  it("schließt nur die eigene offene Session mit explizitem Ende", () => {
    expect(sql).toContain("CREATE FUNCTION public.hr_punch_close_session");
    expect(sql).toContain("p_session_id uuid");
    expect(sql).toContain("p_ended_at timestamp with time zone");
    expect(sql).toContain("AND ended_at IS NULL");
    expect(sql).toContain("e.user_id = auth.uid()");
    expect(sql).toContain("PUNCH_FORBIDDEN");
    expect(sql).toContain("PUNCH_CLOSE_NOT_OPEN");
    expect(sql).toContain("PUNCH_MANUAL_INVALID_RANGE");
    expect(sql).toContain("PUNCH_MANUAL_OVERLAP");
    expect(sql).toContain("status = 'CLOSED'");
    expect(sql).toContain("hr_punch_book_day");
    expect(sql).toContain("PUNCH_SESSION_STILL_OPEN");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.hr_punch_close_session");
  });
});
