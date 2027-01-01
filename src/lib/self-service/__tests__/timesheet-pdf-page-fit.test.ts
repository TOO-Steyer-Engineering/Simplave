import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { renderTimesheetPdf } from "@/lib/self-service/timesheet-pdf";
import type { TimesheetPdfModel } from "@/lib/self-service/timesheet-pdf-model";

function model(count: number): TimesheetPdfModel {
  const lines = Array.from({ length: count }, (_, i) => ({
    workDate: `2026-12-${String((i % 31) + 1).padStart(2, "0")}`,
    weekdayLabel: "",
    projectLabel: "PRJ-001: Musterprojekt",
    startLabel: "05:30",
    endLabel: "17:00",
    pauseLabel: "00:30",
    hoursLabel: "11,00",
    comment: "",
    // Dezember 2026: KW 49 bis 53
    isoWeek: 49 + Math.floor(((i % 31) + 1) / 7),
  }));
  const weeks = [...new Set(lines.map((l) => l.isoWeek))];
  return {
    title: "Stundennachweis",
    employeeName: "Erika Beispiel",
    customerName: "Muster GmbH",
    periodLabel: "Dezember 2026",
    versionLabel: "",
    lines,
    weekTotals: weeks.map((w) => ({ isoWeek: w, hours: 11 })),
    grandTotalHours: 11 * count,
    footerDate: "31.12.2026",
    customerBlockLetters: "",
    employeeBlockLetters: "",
  };
}

async function pages(count: number): Promise<number> {
  const bytes = await renderTimesheetPdf(model(count));
  return (await PDFDocument.load(bytes)).getPageCount();
}

describe("Stundennachweis-PDF passt auf eine Seite", () => {
  it("ein voller Monat (31 Einträge) samt Unterschriften bleibt auf einer Seite", async () => {
    expect(await pages(31)).toBe(1);
  });

  it("wenige Einträge: eine Seite", async () => {
    expect(await pages(3)).toBe(1);
  });

  it("sehr viele Einträge brechen auf eine zweite Seite um", async () => {
    expect(await pages(60)).toBeGreaterThan(1);
  });
});
