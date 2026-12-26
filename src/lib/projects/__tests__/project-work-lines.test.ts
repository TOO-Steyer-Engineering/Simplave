import { describe, expect, it } from "vitest";
import {
  assertWorkLineBookable,
  formatWorkLineLabel,
  offerItemToWorkLineDraft,
  visibleWorkLinesForCrew,
  workLineLabelsByEmployeeDate,
  workLinesSelectableForMilestone,
} from "../project-work-lines";

describe("offerItemToWorkLineDraft", () => {
  it("kopiert Menge und Titel ohne Preis", () => {
    const draft = offerItemToWorkLineDraft({
      id: "oi-1",
      position: 2,
      title: "Montage",
      description: "Vor Ort",
      quantity: 12,
      unit: "h",
    });
    expect(draft).toEqual({
      source_offer_item_id: "oi-1",
      position: 2,
      title: "Montage",
      description: "Vor Ort",
      quantity: 12,
      unit: "h",
    });
    expect(JSON.stringify(draft)).not.toMatch(/price|minor/i);
  });

  it("fällt auf Beschreibung bzw. Positionsnummer zurück", () => {
    expect(
      offerItemToWorkLineDraft({
        id: "a",
        position: 3,
        title: "  ",
        description: "Langtext der Leistung",
        quantity: 1,
        unit: null,
      }).title,
    ).toBe("Langtext der Leistung");
    expect(
      offerItemToWorkLineDraft({
        id: "b",
        position: 4,
        title: "",
        description: "   ",
        quantity: 1,
        unit: null,
      }).title,
    ).toBe("Position 4");
  });
});

describe("formatWorkLineLabel", () => {
  it("setzt Positionsnummer vor den Titel", () => {
    expect(formatWorkLineLabel({ position: 2, title: "Montage" })).toBe("2. Montage");
  });
});

describe("visibleWorkLinesForCrew", () => {
  const rows = [
    { id: "1", is_visible_to_crew: true },
    { id: "2", is_visible_to_crew: false },
  ];
  it("blendet für Crew aus", () => {
    expect(visibleWorkLinesForCrew(rows, false).map((r) => r.id)).toEqual(["1"]);
  });
  it("zeigt Manage alles", () => {
    expect(visibleWorkLinesForCrew(rows, true).map((r) => r.id)).toEqual(["1", "2"]);
  });
});

describe("workLinesSelectableForMilestone", () => {
  it("nur ohne milestone_id", () => {
    const lines = [
      { id: "a", milestone_id: null, is_visible_to_crew: true },
      { id: "b", milestone_id: "m1", is_visible_to_crew: true },
      { id: "c", milestone_id: null, is_visible_to_crew: false },
    ];
    expect(workLinesSelectableForMilestone(lines, { canManage: false }).map((l) => l.id)).toEqual(["a"]);
    expect(workLinesSelectableForMilestone(lines, { canManage: true }).map((l) => l.id)).toEqual(["a", "c"]);
  });
});

describe("assertWorkLineBookable", () => {
  const line = { id: "l1", project_id: "p1", is_visible_to_crew: true };
  it("erlaubt passende sichtbare Zeile", () => {
    expect(assertWorkLineBookable({ projectId: "p1", workLineId: "l1", line })).toBeNull();
  });
  it("leere Line ist ok", () => {
    expect(assertWorkLineBookable({ projectId: "p1", workLineId: null, line: null })).toBeNull();
  });
  it("ohne Projekt ablehnen", () => {
    expect(assertWorkLineBookable({ projectId: null, workLineId: "l1", line })).toBe(
      "PUNCH_WORK_LINE_PROJECT_REQUIRED",
    );
  });
  it("falsches Projekt", () => {
    expect(assertWorkLineBookable({ projectId: "p2", workLineId: "l1", line })).toBe("PUNCH_WORK_LINE_INVALID");
  });
  it("versteckt", () => {
    expect(
      assertWorkLineBookable({
        projectId: "p1",
        workLineId: "l1",
        line: { ...line, is_visible_to_crew: false },
      }),
    ).toBe("PUNCH_WORK_LINE_HIDDEN");
  });
});

describe("workLineLabelsByEmployeeDate", () => {
  it("verbindet Titel pro Tag", () => {
    const map = workLineLabelsByEmployeeDate([
      { employeeId: "e1", workDate: "2026-09-01", title: "1. A" },
      { employeeId: "e1", workDate: "2026-09-01", title: "2. B" },
      { employeeId: "e1", workDate: "2026-09-02", title: "1. A" },
    ]);
    expect(map.get("e1|2026-09-01")).toBe("1. A, 2. B");
    expect(map.get("e1|2026-09-02")).toBe("1. A");
  });
});
