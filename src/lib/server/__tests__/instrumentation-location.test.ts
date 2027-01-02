import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Mit src/-Ordner lädt Next.js die Datei nur unter src/instrumentation.ts. Lag sie im Projekt-
// Stamm, liefen Sicherungen, Erinnerungen und Aufräum-Zeitgeber nie.
describe("instrumentation", () => {
  it("lives in src/ so Next.js runs it", () => {
    expect(existsSync(join(process.cwd(), "src", "instrumentation.ts"))).toBe(true);
    expect(existsSync(join(process.cwd(), "instrumentation.ts"))).toBe(false);
  });

  it("starts the background schedulers", () => {
    const source = readFileSync(join(process.cwd(), "src", "instrumentation.ts"), "utf8");
    for (const fn of ["startBackupScheduler", "startSiteReportReminderScheduler", "startTimeEntryReminderScheduler", "startLivekitRemovalScheduler"]) {
      expect(source).toContain(`${fn}()`);
    }
  });
});
