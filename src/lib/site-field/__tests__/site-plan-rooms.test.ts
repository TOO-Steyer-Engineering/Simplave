import { describe, expect, it } from "vitest";

import {
  dedupePlanItems,
  focusTrade,
  preferredTemplateOrder,
  groupPlanRooms,
  nextPhaseStatus,
  parsePin,
  planTrades,
  progressPercent,
  roomCenter,
  roomProgress,
  roomTone,
  type PlanPhaseRow,
  type PlanSectionRow,
} from "../site-plan-rooms";

const g = { x: 10, y: 20, w: 30, h: 40 };

function section(id: string, room: string | null, trade: string | null, extra: Partial<PlanSectionRow> = {}): PlanSectionRow {
  return { id, plan_id: "p1", page: 1, geometry: g, trade, room, label: null, contractor_name: null, ...extra };
}

function phase(id: string, sectionId: string, status: PlanPhaseRow["status"], sort = 0): PlanPhaseRow {
  return { id, section_id: sectionId, name: id, sort_order: sort, status, completed_at: null };
}

describe("groupPlanRooms", () => {
  it("fasst Abschnitte mit gleicher Raumbezeichnung je Plan und Seite zusammen", () => {
    const rooms = groupPlanRooms(
      [
        section("a", "1.04 Großraum", "Trockenbau", { contractor_name: " Kern Bau " }),
        section("b", "1.04  großraum", "Elektro"),
        section("c", "1.04 Großraum", "Trockenbau", { page: 2 }),
        section("d", null, "Maler"),
      ],
      [phase("a2", "a", "open", 2), phase("a1", "a", "done", 1), phase("b1", "b", "done")],
    );
    expect(rooms).toHaveLength(3);
    const big = rooms[0];
    expect(big.name).toBe("1.04 Großraum");
    expect(big.sectionIds).toEqual(["a", "b"]);
    expect(big.trades[0].contractor).toBe("Kern Bau");
    expect(big.trades[0].phases.map((p) => p.id)).toEqual(["a1", "a2"]);
    expect(big.done).toBe(2);
    expect(big.total).toBe(3);
    expect(rooms[2].name).toBe("Maler");
  });
});

describe("Fortschritt und Färbung", () => {
  const [room] = groupPlanRooms(
    [section("a", "WC", "Trockenbau"), section("b", "WC", "Elektro")],
    [phase("a1", "a", "done"), phase("a2", "a", "done"), phase("b1", "b", "in_progress"), phase("b2", "b", "open")],
  );

  it("rechnet je Gewerk und über alle", () => {
    expect(roomProgress(room, null)).toEqual({ done: 2, total: 4, inProgress: true });
    expect(roomProgress(room, "trockenbau")).toEqual({ done: 2, total: 2, inProgress: false });
    expect(roomProgress(room, "Maler")).toBeNull();
    expect(progressPercent(roomProgress(room, null))).toBe(50);
  });

  it("färbt offen, läuft, fertig", () => {
    expect(roomTone(roomProgress(room, "Trockenbau"))).toBe("done");
    expect(roomTone(roomProgress(room, "Elektro"))).toBe("progress");
    expect(roomTone({ done: 0, total: 3, inProgress: false })).toBe("open");
    expect(roomTone(null)).toBe("none");
  });

  it("zeigt das gefilterte Gewerk zuerst", () => {
    expect(focusTrade(room, "Elektro")?.sectionId).toBe("b");
    expect(focusTrade(room, null)?.sectionId).toBe("a");
    expect(planTrades([room])).toEqual(["Trockenbau", "Elektro"]);
  });
});

describe("Phasen und Stellen", () => {
  it("schaltet per Tipp weiter", () => {
    expect(nextPhaseStatus("open")).toBe("in_progress");
    expect(nextPhaseStatus("in_progress")).toBe("done");
    expect(nextPhaseStatus("done")).toBe("open");
  });

  it("liest Stellen robust", () => {
    expect(parsePin({ x: 120, y: -3, page: 2 })).toEqual({ x: 100, y: 0, page: 2 });
    expect(parsePin({ x: "1" })).toBeNull();
    expect(roomCenter({ geometry: g, page: 1 })).toEqual({ x: 25, y: 40, page: 1 });
  });
});

describe("Einträge und Vorlagen", () => {
  it("zeigt Eintrag und Aufgabe aus derselben Erfassung nur einmal", () => {
    const pin = { x: 10, y: 20, page: 1 };
    const items = dedupePlanItems([
      { kind: "entry" as const, sectionId: "a", pin, text: "Revisionsöffnung fehlt" },
      { kind: "task" as const, sectionId: "a", pin, text: "Revisionsöffnung fehlt " },
      { kind: "entry" as const, sectionId: "a", pin, text: "Ständerwerk gesetzt" },
    ]);
    expect(items.map((i) => `${i.kind}:${i.text.trim()}`)).toEqual(["task:Revisionsöffnung fehlt", "entry:Ständerwerk gesetzt"]);
  });

  it("schlägt eigene und Standard-Vorlagen zuerst vor", () => {
    const order = preferredTemplateOrder([
      { name: "Elektro – Sanierung", isSystem: true },
      { name: "Elektro – Standard", isSystem: true },
      { name: "Elektro Haus Meier", isSystem: false },
    ]);
    expect(order.map((t) => t.name)).toEqual(["Elektro Haus Meier", "Elektro – Standard", "Elektro – Sanierung"]);
  });
});
