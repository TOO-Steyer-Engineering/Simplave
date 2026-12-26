import { describe, expect, it } from "vitest";
import {
  dedupeArniSidebarFavorites,
  formatArniSidebarProjectLabel,
} from "../load-arni-sidebar-projects";

describe("load-arni-sidebar-projects helpers", () => {
  it("formatiert Label als Projekttitel (name), ohne Code-Prefix", () => {
    expect(formatArniSidebarProjectLabel({ name: "Alpha" })).toBe("Alpha");
    expect(formatArniSidebarProjectLabel({ name: "Beta" })).toBe("Beta");
  });

  it("entfernt openProject aus Favoriten (Dedupe)", () => {
    const open = { id: "p1", label: "Open" };
    const favs = [
      { id: "p1", label: "Open" },
      { id: "p2", label: "Fav" },
    ];
    expect(dedupeArniSidebarFavorites(open, favs)).toEqual([{ id: "p2", label: "Fav" }]);
    expect(dedupeArniSidebarFavorites(null, favs)).toEqual(favs);
  });
});
