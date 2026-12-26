import { describe, expect, it } from "vitest";
import { filterFilesEntriesByQuery } from "../filter-files-entries-by-query";

describe("filterFilesEntriesByQuery", () => {
  it("filtert nach Name, leeres q lässt alles", () => {
    const entries = [{ name: "Plan.pdf" }, { name: "Foto.jpg" }];
    expect(filterFilesEntriesByQuery(entries, "plan")).toEqual([{ name: "Plan.pdf" }]);
    expect(filterFilesEntriesByQuery(entries, "xyz")).toEqual([]);
    expect(filterFilesEntriesByQuery(entries, "")).toEqual(entries);
  });
});
