import { describe, expect, it } from "vitest";
import { isOpaqueUserIdLabel } from "@/lib/tasks/assignee-display";
import {
  isTechnicalBrowseIdText,
  pickMobileBrowseMetaIndexes,
  pickMobileBrowseTitleIndex,
} from "@/lib/ui/mobile-browse-columns";

describe("isOpaqueUserIdLabel", () => {
  it("erkennt UUIDs und 8-Zeichen-Kürzel", () => {
    const id = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
    expect(isOpaqueUserIdLabel(id, id)).toBe(true);
    expect(isOpaqueUserIdLabel(id.slice(0, 8), id)).toBe(true);
    expect(isOpaqueUserIdLabel("Anna Müller", id)).toBe(false);
  });
});

describe("pickMobileBrowseTitleIndex", () => {
  it("überspringt technische IDs und nimmt den Namen", () => {
    expect(isTechnicalBrowseIdText("LD-A1B2C3D4")).toBe(true);
    expect(
      pickMobileBrowseTitleIndex([
        { text: "LD-A1B2C3D4" },
        { text: "Alpha GmbH" },
        { text: "Offen" },
      ]),
    ).toBe(1);
  });

  it("überspringt Platzhalter-Gedankenstriche in den Meta-Zellen", () => {
    expect(
      pickMobileBrowseMetaIndexes(
        [{ text: "Protokoll.pdf" }, { text: "—" }, { text: "25 Aug 2026" }, { text: "Umbenennen" }],
        0,
      ),
    ).toEqual([2, 3]);
  });
});
