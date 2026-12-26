import { describe, expect, it } from "vitest";
import { legacyProjectPathToCanonical } from "../project-legacy-redirect";

describe("legacyProjectPathToCanonical", () => {
  it("redirectet aufgaben", () => {
    expect(
      legacyProjectPathToCanonical("/dashboard/projects/p1/work/aufgaben", "p1"),
    ).toBe("/dashboard/projects/p1?tab=aufgaben");
  });
  it("kill routes → overview", () => {
    expect(
      legacyProjectPathToCanonical("/dashboard/projects/p1/plus/reporting", "p1"),
    ).toBe("/dashboard/projects/p1?tab=overview");
  });
});
