import { describe, expect, it, vi } from "vitest";

const download = vi.fn(async () => ({ ok: true as const, filename: "s.pdf", base64: "JVBERg==" }));
vi.mock("@/app/(main)/dashboard/self-service/timetracking/actions", () => ({
  downloadTimesheetPdfAction: download,
}));

describe("Stundenzettel als Mailanhang", () => {
  it("rendert mit der Zeitzone des Browsers wie der Download", async () => {
    const { timesheetMailFiles } = await import("@/lib/self-service/timesheet-mail-files.server");
    const ref = {
      employeeId: "2b5f0c1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b",
      scope: "customer",
      customerId: "c1",
      periodYear: 2026,
      periodMonth: 12,
      timeZone: "Europe/Berlin",
    };
    const files = await timesheetMailFiles([ref]);
    expect(Array.isArray(files)).toBe(true);
    expect(download).toHaveBeenCalledWith(expect.objectContaining({ timeZone: "Europe/Berlin" }));
  });

  it("lehnt eine unsinnige Zeitzone im Request ab", async () => {
    const { timesheetMailFiles } = await import("@/lib/self-service/timesheet-mail-files.server");
    const res = await timesheetMailFiles([
      { employeeId: "2b5f0c1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b", scope: "month", customerId: null, periodYear: 2026, periodMonth: 12, timeZone: 5 },
    ]);
    expect(res).toBeInstanceOf(Response);
  });
});
