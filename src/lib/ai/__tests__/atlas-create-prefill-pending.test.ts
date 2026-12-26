import { afterEach, describe, expect, it } from "vitest";

import {
  clearAtlasCreatePrefill,
  clearAtlasScanOpen,
  peekAtlasCreatePrefill,
  peekAtlasScanOpen,
  stashAtlasCreatePrefill,
  stashAtlasScanOpen,
} from "../atlas-create-prefill-pending";

describe("atlas-create-prefill-pending", () => {
  afterEach(() => {
    clearAtlasCreatePrefill();
    clearAtlasScanOpen();
  });

  it("überlebt ein zweites Lesen im Remount-Fenster", () => {
    stashAtlasCreatePrefill({ company: "AtlasQA" }, 1_000);
    expect(peekAtlasCreatePrefill(1_100)).toEqual({ company: "AtlasQA" });
    expect(peekAtlasCreatePrefill(1_200)).toEqual({ company: "AtlasQA" });
  });

  it("läuft nach dem Fenster ab", () => {
    stashAtlasCreatePrefill({ company: "AtlasQA" }, 1_000, 2_500);
    expect(peekAtlasCreatePrefill(3_600)).toBeNull();
  });

  it("hält Belegscan über den Remount offen", () => {
    stashAtlasScanOpen(1_000);
    expect(peekAtlasScanOpen(1_100)).toBe(true);
    expect(peekAtlasScanOpen(3_600)).toBe(false);
  });
});
