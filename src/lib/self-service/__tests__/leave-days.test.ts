import { describe, expect, it } from "vitest";
import { countInclusiveLeaveDays } from "../leave-days";

describe("countInclusiveLeaveDays", () => {
  it("counts inclusive calendar days", () => {
    expect(countInclusiveLeaveDays("2026-08-31", "2026-08-31")).toBe(1);
    expect(countInclusiveLeaveDays("2026-08-31", "2026-09-02")).toBe(3);
  });

  it("returns 0 for inverted ranges", () => {
    expect(countInclusiveLeaveDays("2026-09-02", "2026-08-31")).toBe(0);
  });
});
