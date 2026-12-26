import { describe, expect, it } from "vitest";
import { groupLinkedNotesForEntity } from "@/lib/notes/entity-link-grouping";

describe("groupLinkedNotesForEntity", () => {
  it("laesst Notizen im verknuepften Ordner aus Einzelnotizen", () => {
    const result = groupLinkedNotesForEntity(
      [{ id: "f1", name: "testo" }],
      [
        { id: "n1", title: "im Ordner", folderId: "f1" },
        { id: "n2", title: "einzeln", folderId: "f2" },
      ],
    );
    expect(result.folders.map((f) => f.id)).toEqual(["f1"]);
    expect(result.einzelnotizen.map((n) => n.id)).toEqual(["n2"]);
  });

  it("zeigt alle Notizen als Einzelnotizen wenn kein Ordner haengt", () => {
    const result = groupLinkedNotesForEntity(
      [],
      [{ id: "n1", title: "a", folderId: "f1" }],
    );
    expect(result.folders).toEqual([]);
    expect(result.einzelnotizen.map((n) => n.id)).toEqual(["n1"]);
  });
});
