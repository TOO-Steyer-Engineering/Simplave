import { describe, expect, it } from "vitest";
import { mapProjectsRowToAbnahmenPageContext } from "../project-abnahmen-read-model";

describe("project-abnahmen-read-model", () => {
  it("maps a projects row to page context", () => {
    const ctx = mapProjectsRowToAbnahmenPageContext({
      id: "p1",
      code: "PRJ-01",
      name: "Demo",
      is_active: true,
    });
    expect(ctx).toEqual({
      projectId: "p1",
      code: "PRJ-01",
      name: "Demo",
      isActive: true,
    });
  });

  it("preserves null code and inactive flag", () => {
    const ctx = mapProjectsRowToAbnahmenPageContext({
      id: "p2",
      code: null,
      name: "X",
      is_active: false,
    });
    expect(ctx.code).toBeNull();
    expect(ctx.isActive).toBe(false);
  });
});
