import { describe, expect, it } from "vitest";
import { buildNotesTree, notesFolderTrail } from "@/lib/notes/folder-tree";
import type { NoteFolderRow } from "@/lib/notes/types";

function folder(overrides: Partial<NoteFolderRow> & { id: string }): NoteFolderRow {
  return {
    parent_id: null,
    scope: "personal",
    owner_id: "u1",
    name: overrides.id,
    ancestor_ids: [],
    sort_order: 100,
    deleted_at: null,
    ...overrides,
  };
}

describe("buildNotesTree", () => {
  it("trennt persoenliche und Unternehmensordner", () => {
    const tree = buildNotesTree([
      folder({ id: "a", scope: "personal" }),
      folder({ id: "b", scope: "company", owner_id: null }),
    ]);
    expect(tree.personal.map((n) => n.id)).toEqual(["a"]);
    expect(tree.company.map((n) => n.id)).toEqual(["b"]);
  });

  it("haengt Kinder unter ihren Elternordner", () => {
    const tree = buildNotesTree([
      folder({ id: "parent" }),
      folder({ id: "child", parent_id: "parent", ancestor_ids: ["parent"] }),
    ]);
    expect(tree.personal).toHaveLength(1);
    expect(tree.personal[0].children.map((n) => n.id)).toEqual(["child"]);
    expect(tree.personal[0].children[0].depth).toBe(1);
  });

  it("sortiert nach sort_order, dann nach Name", () => {
    const tree = buildNotesTree([
      folder({ id: "z", name: "Zebra", sort_order: 100 }),
      folder({ id: "a", name: "Anker", sort_order: 100 }),
      folder({ id: "first", name: "Zuletzt im Alphabet", sort_order: 10 }),
    ]);
    expect(tree.personal.map((n) => n.id)).toEqual(["first", "a", "z"]);
  });

  it("legt geloeschte Ordner in den Papierkorb statt in den Baum", () => {
    const tree = buildNotesTree([
      folder({ id: "live" }),
      folder({ id: "gone", deleted_at: "2026-08-01T10:00:00Z" }),
    ]);
    expect(tree.personal.map((n) => n.id)).toEqual(["live"]);
    expect(tree.trash.map((r) => r.id)).toEqual(["gone"]);
  });

  it("haengt verwaiste Ordner an die Wurzel ihres Bereichs", () => {
    // Der Elternordner ist nicht sichtbar (RLS) — das Kind darf nicht verschwinden.
    const tree = buildNotesTree([
      folder({ id: "orphan", parent_id: "unsichtbar", ancestor_ids: ["unsichtbar"] }),
    ]);
    expect(tree.personal.map((n) => n.id)).toEqual(["orphan"]);
    expect(tree.personal[0].depth).toBe(0);
  });

  // Finding 4 (Ganzheits-Review): der Papierkorb-Zaehler muss geloeschte
  // Ordner UND geloeschte Notizen zusammenzaehlen, weil NotesClient.tsx
  // beide in derselben Papierkorb-Liste anzeigt -- nicht nur die Ordner.
  it("zaehlt geloeschte Ordner ohne Notizen korrekt", () => {
    const tree = buildNotesTree([
      folder({ id: "live" }),
      folder({ id: "gone", deleted_at: "2026-08-01T10:00:00Z" }),
    ]);
    expect(tree.trashCount).toBe(1);
  });

  it("zaehlt geloeschte Notizen zum Papierkorb-Zaehler dazu, auch ohne geloeschte Ordner", () => {
    const tree = buildNotesTree(
      [folder({ id: "live" })],
      [{ deleted_at: "2026-08-02T10:00:00Z" }, { deleted_at: null }],
    );
    expect(tree.trash).toHaveLength(0);
    expect(tree.trashCount).toBe(1);
  });

  it("summiert geloeschte Ordner und geloeschte Notizen im Papierkorb-Zaehler", () => {
    const tree = buildNotesTree(
      [folder({ id: "live" }), folder({ id: "gone", deleted_at: "2026-08-01T10:00:00Z" })],
      [
        { deleted_at: "2026-08-02T10:00:00Z" },
        { deleted_at: "2026-08-03T10:00:00Z" },
        { deleted_at: null },
      ],
    );
    expect(tree.trashCount).toBe(3);
  });

  it("faellt ohne uebergebene Notizen auf die reine Ordnerzahl zurueck", () => {
    const tree = buildNotesTree([
      folder({ id: "gone", deleted_at: "2026-08-01T10:00:00Z" }),
    ]);
    expect(tree.trashCount).toBe(1);
  });
});

describe("notesFolderTrail", () => {
  it("liefert Wurzel plus Vorfahren plus aktuellen Ordner", () => {
    const trail = notesFolderTrail(
      [
        folder({ id: "parent", name: "Projekte" }),
        folder({
          id: "child",
          name: "Haus A",
          parent_id: "parent",
          ancestor_ids: ["parent"],
        }),
      ],
      "child",
      (scope) => (scope === "company" ? "Unternehmen" : "Meine Notizen"),
    );
    expect(trail.map((item) => item.label)).toEqual(["Meine Notizen", "Projekte", "Haus A"]);
    expect(trail.map((item) => item.folderId)).toEqual([null, "parent", "child"]);
  });

  it("ist leer ohne Ordner", () => {
    expect(notesFolderTrail([], null, () => "Meine Notizen")).toEqual([]);
  });
});
