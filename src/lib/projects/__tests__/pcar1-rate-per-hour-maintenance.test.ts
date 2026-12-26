import { describe, expect, it, vi } from "vitest";
import { updatePcar1MappingRatePerHourMinor } from "../pcar1-rate-per-hour-maintenance";

function mockSupabase(opts: { rowExists: boolean; updateMessage?: string | null }) {
  const updatePayload = vi.fn();
  const from = vi.fn(() => ({
    select: () => ({
      eq: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: opts.rowExists ? { id: "m1" } : null,
              error: null as null,
            }),
          }),
        }),
      }),
    }),
    update: (payload: unknown) => {
      updatePayload(payload);
      return {
        eq: () => ({
          eq: () => ({
            eq: () =>
              Promise.resolve({
                error: opts.updateMessage ? { message: opts.updateMessage } : null,
              }),
          }),
        }),
      };
    },
  }));
  return { from, updatePayload };
}

describe("PLCA1 P7A — PCAR1 hourly maintenance", () => {
  it("updates only rate_per_hour_minor as string", async () => {
    const { from, updatePayload } = mockSupabase({ rowExists: true });
    const res = await updatePcar1MappingRatePerHourMinor({ from } as never, {
      tenantId: "t1",
      projectId: "p1",
      mappingId: "m1",
      ratePerHourMinor: BigInt(12345),
    });
    expect(res.ok).toBe(true);
    expect(updatePayload).toHaveBeenCalledWith({ rate_per_hour_minor: "12345" });
  });

  it("sets null when clearing rate", async () => {
    const { from, updatePayload } = mockSupabase({ rowExists: true });
    const res = await updatePcar1MappingRatePerHourMinor({ from } as never, {
      tenantId: "t1",
      projectId: "p1",
      mappingId: "m1",
      ratePerHourMinor: null,
    });
    expect(res.ok).toBe(true);
    expect(updatePayload).toHaveBeenCalledWith({ rate_per_hour_minor: null });
  });

  it("returns NOT_FOUND when row missing", async () => {
    const { from } = mockSupabase({ rowExists: false });
    const res = await updatePcar1MappingRatePerHourMinor({ from } as never, {
      tenantId: "t1",
      projectId: "p1",
      mappingId: "m1",
      ratePerHourMinor: BigInt(1),
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe("NOT_FOUND");
  });
});
