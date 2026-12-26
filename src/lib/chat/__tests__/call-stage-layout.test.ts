/** @vitest-environment node */
import { describe, expect, it } from "vitest";

import { gridLayoutForCount, sortTilesForDisplay } from "../call-stage-layout";

describe("gridLayoutForCount", () => {
  it("mappt typische Teilnehmerzahlen auf Raster", () => {
    expect(gridLayoutForCount(1)).toEqual({ columns: 1, rows: 1 });
    expect(gridLayoutForCount(2)).toEqual({ columns: 2, rows: 1 });
    expect(gridLayoutForCount(4)).toEqual({ columns: 2, rows: 2 });
    expect(gridLayoutForCount(9)).toEqual({ columns: 3, rows: 3 });
    expect(gridLayoutForCount(16)).toEqual({ columns: 4, rows: 4 });
  });

  it("lehnt ungültige Teilnehmerzahlen ab", () => {
    expect(() => gridLayoutForCount(0)).toThrow();
    expect(() => gridLayoutForCount(17)).toThrow();
    expect(() => gridLayoutForCount(2.5)).toThrow();
  });
});

describe("sortTilesForDisplay", () => {
  type Tile = {
    userId: string;
    isLocal: boolean;
    isScreenShare: boolean;
    isSpeaking: boolean;
  };

  it("sortiert Screen-Share zuerst", () => {
    const tiles: Tile[] = [
      { userId: "a", isLocal: false, isScreenShare: false, isSpeaking: true },
      { userId: "b", isLocal: false, isScreenShare: true, isSpeaking: false },
      { userId: "c", isLocal: true, isScreenShare: false, isSpeaking: false },
    ];
    const sorted = sortTilesForDisplay(tiles);
    expect(sorted.map((tile) => tile.userId)).toEqual(["b", "a", "c"]);
  });

  it("sortiert aktive Sprecher vor stillen und lokalen Tile zuletzt ohne Share", () => {
    const tiles: Tile[] = [
      { userId: "local", isLocal: true, isScreenShare: false, isSpeaking: true },
      { userId: "silent", isLocal: false, isScreenShare: false, isSpeaking: false },
      { userId: "speaker", isLocal: false, isScreenShare: false, isSpeaking: true },
    ];
    const sorted = sortTilesForDisplay(tiles);
    expect(sorted.map((tile) => tile.userId)).toEqual(["speaker", "silent", "local"]);
  });

  it("mutiert das Eingabe-Array nicht", () => {
    const tiles = [
      { userId: "b", isLocal: false, isScreenShare: false, isSpeaking: false },
      { userId: "a", isLocal: false, isScreenShare: true, isSpeaking: false },
    ];
    const copy = [...tiles];
    sortTilesForDisplay(tiles);
    expect(tiles).toEqual(copy);
  });

  it("nutzt userId als stabilen Tie-Break", () => {
    const tiles = [
      { userId: "b", isLocal: false, isScreenShare: false, isSpeaking: false },
      { userId: "a", isLocal: false, isScreenShare: false, isSpeaking: false },
    ];
    const sorted = sortTilesForDisplay(tiles);
    expect(sorted.map((tile) => tile.userId)).toEqual(["a", "b"]);
  });

  it("behält Extra-Properties auf Tiles", () => {
    const tiles = [
      { userId: "b", isLocal: false, isScreenShare: false, isSpeaking: false, label: "B" },
      { userId: "a", isLocal: false, isScreenShare: true, isSpeaking: false, label: "A" },
    ];
    const sorted = sortTilesForDisplay(tiles);
    expect(sorted[0]).toMatchObject({ userId: "a", label: "A" });
    expect(sorted[1]).toMatchObject({ userId: "b", label: "B" });
  });
});
