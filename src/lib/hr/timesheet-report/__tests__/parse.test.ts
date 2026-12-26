import { describe, expect, it } from "vitest";

import {
  completeRow,
  heuristicTimesheetRows,
  normalizeTimesheetReport,
  parseTimesheetModelOutput,
} from "@/lib/hr/timesheet-report/parse";

describe("normalizeTimesheetReport", () => {
  it("normalisiert Datum, Zeiten und rechnet fehlende Stunden", () => {
    const report = normalizeTimesheetReport(
      {
        personName: " Max Muster ",
        rows: [
          { date: "15.12.", start: "7.00", end: "16:30", breakMinutes: "30", hours: null },
          { date: "2026-12-14", start: null, end: null, breakMinutes: 0, hours: "8,5", note: "Schalung" },
          { date: "kaputt", hours: 3 },
        ],
      },
      2026,
    );
    expect(report.personName).toBe("Max Muster");
    expect(report.rows).toEqual([
      { date: "2026-12-14", start: null, end: null, breakMinutes: 0, hours: 8.5, note: "Schalung" },
      { date: "2026-12-15", start: "07:00", end: "16:30", breakMinutes: 30, hours: 9, note: null },
    ]);
  });

  it("liest JSON aus einer Modellantwort mit Text drumherum", () => {
    const report = parseTimesheetModelOutput('Hier: {"personName":null,"rows":[{"date":"01.12.2026","hours":4}]} fertig');
    expect(report.rows).toHaveLength(1);
    expect(() => parseTimesheetModelOutput("keine Daten")).toThrow();
  });
});

describe("completeRow", () => {
  it("rechnet über Mitternacht", () => {
    expect(completeRow({ date: "2026-12-01", start: "22:00", end: "06:00", breakMinutes: 0, hours: 0, note: null }).hours).toBe(8);
  });
});

describe("heuristicTimesheetRows", () => {
  it("findet Zeilen mit Datum und Von–Bis", () => {
    const text = [
      "Stundenbericht Dezember",
      "Mo 14.12.2026   07:00 - 16:30   30   9,0",
      "Di 15.12.2026   07:30 - 12:00",
      "Summe 13,5",
    ].join("\n");
    const report = heuristicTimesheetRows(text, 2026);
    expect(report.rows.map((r) => [r.date, r.hours])).toEqual([
      ["2026-12-14", 9],
      ["2026-12-15", 4.5],
    ]);
  });
});
