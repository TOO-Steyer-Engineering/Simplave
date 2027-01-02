import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/server/request-context", () => ({ getCurrentUserRoles: vi.fn(async () => []) }));

import { createTimeEntry, deleteTimeEntry, hoursReport, localToUtcMs } from "../tools/time";
import type { McpToolContext } from "../tool-types";

describe("localToUtcMs", () => {
  it("converts Berlin local time in winter and summer", () => {
    expect(new Date(localToUtcMs("2027-01-15", "06:30", "Europe/Berlin")).toISOString()).toBe("2027-01-15T05:30:00.000Z");
    expect(new Date(localToUtcMs("2027-07-15", "06:30", "Europe/Berlin")).toISOString()).toBe("2027-07-15T04:30:00.000Z");
  });

  it("handles the day of the DST switch and other zones", () => {
    // 28.03.2027: Umstellung um 02:00 → 03:00 in Berlin
    expect(new Date(localToUtcMs("2027-03-28", "08:00", "Europe/Berlin")).toISOString()).toBe("2027-03-28T06:00:00.000Z");
    expect(new Date(localToUtcMs("2027-01-15", "10:30", "Asia/Almaty")).toISOString()).toBe("2027-01-15T05:30:00.000Z");
    expect(new Date(localToUtcMs("2027-01-15", "09:00", "UTC")).toISOString()).toBe("2027-01-15T09:00:00.000Z");
  });
});

function fakeCtx(rpc: ReturnType<typeof vi.fn> = vi.fn(async () => ({ error: null }))): McpToolContext {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  for (const m of ["select", "eq", "in", "gte", "lte", "order", "limit", "range"]) chain[m] = vi.fn(self);
  chain.upsert = vi.fn(async () => ({ error: null }));
  chain.maybeSingle = vi.fn(async () => ({ data: { id: "11111111-1111-4111-8111-111111111111", first_name: "Max", last_name: "Muster" } }));
  return {
    supabase: { from: vi.fn(() => chain), rpc } as unknown as McpToolContext["supabase"],
    user: { id: "u1" } as McpToolContext["user"],
    connectionId: "c1",
    tenantId: "t1",
  };
}

describe("time tools", () => {
  it("records the entry in the user's time zone via the app's manual entry function", async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    const out = (await createTimeEntry.run(
      { date: "2027-01-15", start: "06:30", end: "18:00", break_minutes: 30, time_zone: "Europe/Berlin" },
      fakeCtx(rpc),
    )) as { hours: number; start: string; end: string };
    expect(rpc).toHaveBeenCalledWith(
      "hr_punch_manual_entry",
      expect.objectContaining({
        p_work_date: "2027-01-15",
        p_started_at: "2027-01-15T05:30:00.000Z",
        p_ended_at: "2027-01-15T17:00:00.000Z",
        p_break_minutes: 30,
      }),
    );
    expect(out).toMatchObject({ start: "06:30", end: "18:00", hours: 11 });
  });

  it("notes that Claude checked in today, so Simplave's own reminder stays quiet", async () => {
    const ctx = fakeCtx();
    await createTimeEntry.run({ date: "2027-01-15", start: "06:30", end: "18:00", time_zone: "Europe/Berlin" }, ctx);
    const from = ctx.supabase.from as unknown as ReturnType<typeof vi.fn>;
    expect(from).toHaveBeenCalledWith("hr_time_entry_reminders");
    const chain = from.mock.results[0].value as { upsert: ReturnType<typeof vi.fn> };
    expect(chain.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "u1", tenant_id: "t1", last_claude_checkin_day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }),
      { onConflict: "user_id,tenant_id" },
    );
  });

  it("treats an end before the start as the next day", async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    await createTimeEntry.run({ date: "2027-01-15", start: "22:00", end: "06:00", time_zone: "Europe/Berlin" }, fakeCtx(rpc));
    expect(rpc).toHaveBeenCalledWith(
      "hr_punch_manual_entry",
      expect.objectContaining({ p_started_at: "2027-01-15T21:00:00.000Z", p_ended_at: "2027-01-16T05:00:00.000Z" }),
    );
  });

  it("requires a time zone and valid times", async () => {
    await expect(createTimeEntry.run({ date: "2027-01-15", start: "06:30", end: "18:00" }, fakeCtx())).rejects.toThrow(/time_zone/);
    await expect(
      createTimeEntry.run({ date: "2027-01-15", start: "6.30", end: "18:00", time_zone: "Europe/Berlin" }, fakeCtx()),
    ).rejects.toThrow(/HH:MM/);
    await expect(
      createTimeEntry.run({ date: "2027-01-15", start: "06:30", end: "18:00", time_zone: "Mars/Base" }, fakeCtx()),
    ).rejects.toThrow(/Unknown time zone/);
  });

  it("maps database errors to readable messages", async () => {
    const rpc = vi.fn(async () => ({ error: { message: "PUNCH_MANUAL_OVERLAP" } }));
    await expect(
      createTimeEntry.run({ date: "2027-01-15", start: "06:30", end: "18:00", time_zone: "Europe/Berlin" }, fakeCtx(rpc)),
    ).rejects.toThrow(/overlaps/);
  });

  it("does not delete without confirmation", async () => {
    await expect(deleteTimeEntry.run({ session_id: "22222222-2222-4222-8222-222222222222" }, fakeCtx())).rejects.toThrow(/confirm/i);
  });

  it("does not show other employees' hours without HR rights", async () => {
    await expect(
      hoursReport.run({ from: "2027-01-01", to: "2027-01-31", employee_id: "33333333-3333-4333-8333-333333333333" }, fakeCtx()),
    ).rejects.toThrow(/HR rights/);
  });
});
