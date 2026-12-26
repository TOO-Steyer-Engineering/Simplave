import { describe, expect, it } from "vitest";
import { attachCalendarListParents, pickCalendarListParent } from "@/lib/mail/calendar-list-parent";

describe("pickCalendarListParent", () => {
  it("nimmt das erste Projekt vor einem früheren Kunden", () => {
    const parent = pickCalendarListParent([
      { entity_type: "customer", entity_id: "c1", entity_label: "Kunde A", created_at: "2026-01-01T00:00:00.000Z" },
      { entity_type: "project", entity_id: "p1", entity_label: "Bau Hof", created_at: "2026-01-02T00:00:00.000Z" },
    ]);
    expect(parent).toEqual({ entity_type: "project", entity_id: "p1", label: "Bau Hof" });
  });

  it("nimmt ohne Projekt den ersten Link", () => {
    const parent = pickCalendarListParent([
      { entity_type: "customer", entity_id: "c1", entity_label: "Kunde A", created_at: "2026-01-01T00:00:00.000Z" },
      { entity_type: "task", entity_id: "t1", entity_label: "Aufgabe", created_at: "2026-01-02T00:00:00.000Z" },
    ]);
    expect(parent).toEqual({ entity_type: "customer", entity_id: "c1", label: "Kunde A" });
  });

  it("liefert null ohne Links", () => {
    expect(pickCalendarListParent([])).toBeNull();
  });

  it("nutzt die kurzen acht Zeichen der Id ohne Label", () => {
    const parent = pickCalendarListParent([
      { entity_type: "project", entity_id: "abcdefgh-xxxx" },
    ]);
    expect(parent?.label).toBe("abcdefgh");
  });
});

describe("attachCalendarListParents", () => {
  it("hängt listParent je Event", () => {
    const [row] = attachCalendarListParents(
      [{ id: "e1" }],
      [{ event_id: "e1", entity_type: "project", entity_id: "p1", entity_label: "Hof" }],
    );
    expect(row.listParent).toEqual({ entity_type: "project", entity_id: "p1", label: "Hof" });
  });
});
