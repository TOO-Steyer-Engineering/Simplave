import { describe, expect, it } from "vitest";
import { canMutateHub, groupHubItems, isStage1ItemType } from "@/lib/work-collections/hub-grouping";

describe("groupHubItems", () => {
  it("ordnet note und note_folder nach notes", () => {
    const grouped = groupHubItems([
      { id: "1", itemType: "note", itemId: "n", label: "A", href: "/n" },
      { id: "2", itemType: "note_folder", itemId: "f", label: "F", href: "/f" },
      { id: "3", itemType: "task", itemId: "t", label: "T", href: "/t" },
      { id: "4", itemType: "project_document", itemId: "d", label: "D", href: "/d" },
      { id: "5", itemType: "file_folder", itemId: "x", label: "X", href: "/x" },
      { id: "6", itemType: "file", itemId: "f1", label: "Plan.pdf", href: "/files" },
      { id: "7", itemType: "mail_message", itemId: "m", label: "Post", href: "/mail" },
      { id: "8", itemType: "calendar_event", itemId: "e", label: "Termin", href: "/cal" },
    ]);
    expect(grouped.notes.map((i) => i.id)).toEqual(["1", "2"]);
    expect(grouped.tasks.map((i) => i.id)).toEqual(["3"]);
    expect(grouped.files.map((i) => i.id)).toEqual(["4", "6"]);
    expect(grouped.mail.map((i) => i.id)).toEqual(["7"]);
    expect(grouped.events.map((i) => i.id)).toEqual(["8"]);
    expect(grouped.projects).toEqual([]);
  });
});

describe("isStage1ItemType", () => {
  it("erkennt Stufe-1-Typen und lehnt andere ab", () => {
    expect(isStage1ItemType("note")).toBe(true);
    expect(isStage1ItemType("file")).toBe(true);
    expect(isStage1ItemType("mail_message")).toBe(true);
    expect(isStage1ItemType("calendar_event")).toBe(true);
    expect(isStage1ItemType("file_folder")).toBe(false);
    expect(isStage1ItemType("unknown")).toBe(false);
  });
});

describe("canMutateHub", () => {
  it("erlaubt Mutationen nur bei write", () => {
    expect(canMutateHub("write")).toBe(true);
    expect(canMutateHub("read")).toBe(false);
    expect(canMutateHub("none")).toBe(false);
  });
});
