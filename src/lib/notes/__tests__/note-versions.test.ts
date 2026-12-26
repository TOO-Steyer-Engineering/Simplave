import { describe, expect, it } from "vitest";
import { selectVersionsToPrune } from "@/lib/notes/note-versions";
import { NOTES_AUTO_VERSION_LIMIT } from "@/lib/notes/types";

function auto(index: number) {
  return {
    id: `auto-${index}`,
    is_manual: false,
    created_at: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
  };
}

describe("selectVersionsToPrune", () => {
  it("loescht nichts unterhalb der Grenze", () => {
    const versions = Array.from({ length: NOTES_AUTO_VERSION_LIMIT }, (_, i) => auto(i));
    expect(selectVersionsToPrune(versions)).toEqual([]);
  });

  it("loescht die aeltesten automatischen Staende oberhalb der Grenze", () => {
    const versions = Array.from({ length: NOTES_AUTO_VERSION_LIMIT + 3 }, (_, i) => auto(i));
    expect(selectVersionsToPrune(versions)).toEqual(["auto-0", "auto-1", "auto-2"]);
  });

  it("ruehrt handgesicherte Staende nie an", () => {
    const versions = [
      { id: "manuell", is_manual: true, created_at: new Date(Date.UTC(2020, 0, 1)).toISOString() },
      ...Array.from({ length: NOTES_AUTO_VERSION_LIMIT + 1 }, (_, i) => auto(i)),
    ];
    expect(selectVersionsToPrune(versions)).toEqual(["auto-0"]);
  });
});
