import { describe, expect, it } from "vitest";
import { taskMatchesTagFilters } from "@/lib/tasks/task-matches-tag-filters";

describe("taskMatchesTagFilters", () => {
  it("lässt alle durch, wenn der Filter leer ist", () => {
    expect(taskMatchesTagFilters(["a"], [])).toBe(true);
  });

  it("ist ODER: ein Treffer reicht", () => {
    expect(taskMatchesTagFilters(["a", "b"], ["b", "c"])).toBe(true);
    expect(taskMatchesTagFilters(["a"], ["b", "c"])).toBe(false);
  });
});
