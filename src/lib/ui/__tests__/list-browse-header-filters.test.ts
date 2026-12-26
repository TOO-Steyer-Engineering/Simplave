import { describe, expect, it } from "vitest";
import {
  MAX_LIST_BROWSE_HEADER_FILTERS,
  takeListBrowseHeaderFilters,
} from "../list-browse-header-filters";

describe("takeListBrowseHeaderFilters", () => {
  it("begrenzt auf drei relevante Filter", () => {
    expect(MAX_LIST_BROWSE_HEADER_FILTERS).toBe(3);
    expect(takeListBrowseHeaderFilters(["a", "b", "c", "d", "e"])).toEqual(["a", "b", "c"]);
  });

  it("lässt kürzere Listen unverändert", () => {
    expect(takeListBrowseHeaderFilters(["status", "name"])).toEqual(["status", "name"]);
  });
});
