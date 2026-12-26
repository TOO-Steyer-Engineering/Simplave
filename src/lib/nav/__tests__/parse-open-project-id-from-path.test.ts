/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { parseOpenProjectIdFromPath } from "../parse-open-project-id-from-path";

const PROJECT_ID = "11fe8066-f977-4ae0-8cb0-beb55b56540c";

describe("parseOpenProjectIdFromPath", () => {
  it("liest Projekt-UUID aus Detail-URL", () => {
    expect(parseOpenProjectIdFromPath(`/dashboard/projects/${PROJECT_ID}`)).toBe(PROJECT_ID);
    expect(parseOpenProjectIdFromPath(`/dashboard/projects/${PROJECT_ID}/work/aufgaben`)).toBe(
      PROJECT_ID,
    );
  });

  it("ignoriert Query-String", () => {
    expect(parseOpenProjectIdFromPath(`/dashboard/projects/${PROJECT_ID}?tab=aufgaben`)).toBe(
      PROJECT_ID,
    );
  });

  it("ignoriert Hub-Routen", () => {
    expect(parseOpenProjectIdFromPath("/dashboard/projects/list")).toBeNull();
    expect(parseOpenProjectIdFromPath("/dashboard/projects/reports/status")).toBeNull();
  });
});
