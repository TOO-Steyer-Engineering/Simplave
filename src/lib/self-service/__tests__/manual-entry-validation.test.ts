import { describe, expect, it } from "vitest";
import {
  netWorkedHours,
  sessionEndIsoFromWorkLine,
  validateManualEntry,
} from "@/lib/self-service/manual-entry-validation";

describe("netWorkedHours", () => {
  it("zieht Pause ab", () => {
    expect(
      netWorkedHours(
        new Date("2026-08-10T07:00:00.000Z"),
        new Date("2026-08-10T17:45:00.000Z"),
        45,
      ),
    ).toBe(10);
  });
});

describe("sessionEndIsoFromWorkLine", () => {
  it("addiert Pausenminuten auf Arbeitsende", () => {
    expect(
      sessionEndIsoFromWorkLine("2026-08-10T16:00:00.000Z", 60),
    ).toBe("2026-08-10T17:00:00.000Z");
  });

  it("lässt Session-Ende unverändert bei 0 Pause", () => {
    expect(
      sessionEndIsoFromWorkLine("2026-08-10T16:00:00.000Z", 0),
    ).toBe("2026-08-10T16:00:00.000Z");
  });
});

describe("validateManualEntry", () => {
  const input = {
    startedAt: "2026-08-10T07:00:00.000Z",
    endedAt: "2026-08-10T16:00:00.000Z",
    breakMinutes: 45,
  };

  it("lehnt Ende vor Start ab", () => {
    expect(validateManualEntry({ ...input, endedAt: input.startedAt }, []).code).toBe(
      "END_BEFORE_START",
    );
  });

  it("lehnt zu lange Pause ab", () => {
    expect(validateManualEntry({ ...input, breakMinutes: 600 }, []).code).toBe("BREAK_TOO_LONG");
  });

  it("lehnt Überlappung ab", () => {
    expect(
      validateManualEntry(input, [
        { startedAt: "2026-08-10T15:00:00.000Z", endedAt: "2026-08-10T18:00:00.000Z" },
      ]).code,
    ).toBe("OVERLAP");
  });

  it("akzeptiert lückenlose Nachbarschaft", () => {
    expect(
      validateManualEntry(input, [
        { startedAt: "2026-08-10T16:00:00.000Z", endedAt: "2026-08-10T18:00:00.000Z" },
      ]).ok,
    ).toBe(true);
  });
});
