import { describe, expect, it } from "vitest";

import { mergeMailCategories } from "../file-suggest-apply";

describe("mergeMailCategories", () => {
  it("vereinigt Tags ohne Duplikate, bestehende Reihenfolge zuerst", () => {
    expect(mergeMailCategories(["A"], ["A", "B"])).toEqual(["A", "B"]);
  });
});
