import { describe, expect, it } from "vitest";
import type { ProjectBrowseRow } from "../load-project-browse-data";
import { resolveProjectBrowseStatus } from "../projects-browse-client-query";

const row = (over: Partial<ProjectBrowseRow>) => ({ id: "p1", is_active: true, status: "ACTIVE", ...over }) as ProjectBrowseRow;

describe("resolveProjectBrowseStatus", () => {
  it("zeigt archivierte Projekte als archiviert, auch mit Status Aktiv", () => {
    expect(resolveProjectBrowseStatus(row({ is_active: false, status: "ACTIVE" }))).toBe("ARCHIVED");
  });
  it("übernimmt den Status aktiver Projekte", () => {
    expect(resolveProjectBrowseStatus(row({ status: "ON_HOLD" }))).toBe("ON_HOLD");
    expect(resolveProjectBrowseStatus(row({ status: null }))).toBe("ACTIVE");
  });
});
