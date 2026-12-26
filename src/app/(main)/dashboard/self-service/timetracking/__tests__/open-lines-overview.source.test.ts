/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "src/app/(main)/dashboard/self-service/timetracking");

describe("timesheet open-lines overview", () => {
  it("zeigt Blocker-Übersicht statt nur noLines und prüft Export clientseitig", () => {
    const month = readFileSync(join(dir, "TimeTrackingMonthClient.tsx"), "utf8");
    expect(month).toContain("collectTimesheetExportBlockers");
    expect(month).toContain("hasClosedExportLines");
    expect(month).toContain("openLines.title");
    expect(month).toContain("openLines.hint");
    expect(month).toContain("openLines.reasonRunning");
    expect(month).toContain("openLines.reasonInternal");
    expect(month).toContain("guardExportable");
    expect(month).toContain("openEditDialog(blocker.workDate, blocker.line)");
  });

  it("speichert Punch-Blocker über close_session oder reassign, nicht über manual_update", () => {
    const dialog = readFileSync(join(dir, "ManualTimeEntryDialog.tsx"), "utf8");
    expect(dialog).toContain("hr_punch_close_session");
    expect(dialog).toContain("hr_punch_reassign_segment");
    expect(dialog).toContain('state.line.endedAt ? toTimeInput(state.line.endedAt) : "17:00"');
    expect(dialog).toContain("PUNCH_CLOSE_NOT_OPEN");
    expect(dialog).toContain('editLine.origin === "punch"');
  });
});
