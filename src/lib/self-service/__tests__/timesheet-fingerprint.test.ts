import { describe, expect, it } from "vitest";
import {
  fingerprintCustomerMonth,
  isTimesheetDirty,
  type TimesheetFingerprintLine,
} from "@/lib/self-service/timesheet-fingerprint";

const line = (over: Partial<TimesheetFingerprintLine> = {}): TimesheetFingerprintLine => ({
  workDate: "2026-08-10",
  projectId: "p1",
  startedAt: "2026-08-10T07:00:00.000Z",
  endedAt: "2026-08-10T16:00:00.000Z",
  breakMinutes: 45,
  netHours: 8.25,
  note: "",
  ...over,
});

describe("fingerprintCustomerMonth", () => {
  it("ist unabhängig von der Eingabereihenfolge", async () => {
    const a = await fingerprintCustomerMonth([line(), line({ workDate: "2026-08-11" })]);
    const b = await fingerprintCustomerMonth([line({ workDate: "2026-08-11" }), line()]);
    expect(a).toBe(b);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });

  it("ändert sich bei anderer Pause", async () => {
    expect(await fingerprintCustomerMonth([line()])).not.toBe(
      await fingerprintCustomerMonth([line({ breakMinutes: 30, netHours: 8.5 })]),
    );
  });
});

describe("isTimesheetDirty", () => {
  it("ohne Signatur nicht dirty", async () => {
    expect(isTimesheetDirty(null, await fingerprintCustomerMonth([line()]))).toBe(false);
  });

  it("ist dirty wenn Live ≠ Snapshot", async () => {
    const signed = await fingerprintCustomerMonth([line()]);
    const live = await fingerprintCustomerMonth([line({ breakMinutes: 0, netHours: 9 })]);
    expect(isTimesheetDirty(signed, live)).toBe(true);
    expect(isTimesheetDirty(signed, signed)).toBe(false);
  });
});
