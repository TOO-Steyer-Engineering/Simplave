import { describe, expect, it } from "vitest";

import {
  isBrowseStatusHeader,
  isEmptyBrowseTitleText,
  pickBrowseStatusColumnIndex,
  pickMobileBrowseMetaIndexes,
  pickMobileBrowseTitleIndex,
} from "@/lib/ui/mobile-browse-columns";

describe("pickMobileBrowseTitleIndex", () => {
  it("nimmt nicht den Größen-Platzhalter als Titel", () => {
    expect(isEmptyBrowseTitleText("—")).toBe(true);
    expect(
      pickMobileBrowseTitleIndex([{ text: "" }, { text: "—" }, { text: "15.09.2026, 12:00" }]),
    ).toBe(2);
  });
});

describe("browse status badge columns", () => {
  it("erkennt Status-Spalten an der Überschrift", () => {
    expect(isBrowseStatusHeader("Status")).toBe(true);
    expect(isBrowseStatusHeader("Zustand")).toBe(true);
    expect(isBrowseStatusHeader("Kunde")).toBe(false);
  });

  it("schließt die Status-Spalte aus den Meta-Feldern aus", () => {
    const cells = [
      { text: "LS-2026-0045" },
      { text: "Logistikzentrum Nord" },
      { text: "20 Aug 2026" },
      { text: "Finalisiert" },
    ];
    const statusIndex = pickBrowseStatusColumnIndex(cells, (index) =>
      ["Name", "Kunde", "Datum", "Status"][index] ?? "",
    );
    expect(statusIndex).toBe(3);
    expect(pickMobileBrowseMetaIndexes(cells, 0, [statusIndex])).toEqual([1, 2]);
  });
});
