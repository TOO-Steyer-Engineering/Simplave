import { describe, expect, it } from "vitest";
import { mergeProjectHub } from "@/lib/work-collections/project-work-hub";

describe("mergeProjectHub", () => {
  it("vereinigt native Aufgaben mit leeren Sammlungen", () => {
    const result = mergeProjectHub({
      nativeNotes: [],
      nativeTasks: [{ id: "t", itemType: "task", itemId: "1", label: "X", href: "/t" }],
      nativeDocs: [],
      collections: [],
    });
    expect(result.items.tasks).toHaveLength(1);
    expect(result.collections).toEqual([]);
  });

  it("gruppiert native Notizen und Dokumente", () => {
    const result = mergeProjectHub({
      nativeNotes: [
        { id: "n1", itemType: "note", itemId: "n", label: "Note", href: "/n" },
        { id: "f1", itemType: "note_folder", itemId: "f", label: "Folder", href: "/f" },
      ],
      nativeTasks: [],
      nativeDocs: [
        { id: "d1", itemType: "project_document", itemId: "d", label: "Doc", href: "/d" },
      ],
      collections: [],
    });
    expect(result.items.notes).toHaveLength(2);
    expect(result.items.files).toHaveLength(1);
    expect(result.items.tasks).toHaveLength(0);
    expect(result.items.projects).toHaveLength(0);
  });

  it("listet Sammlungen separat, nicht in items.projects", () => {
    const collections = [{ id: "c1", name: "Team", href: "/dashboard/collections/c1" }];
    const result = mergeProjectHub({
      nativeNotes: [],
      nativeTasks: [],
      nativeDocs: [],
      collections,
    });
    expect(result.collections).toEqual(collections);
    expect(result.items.projects).toEqual([]);
  });
});
