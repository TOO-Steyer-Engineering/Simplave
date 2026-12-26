/** @vitest-environment node */

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const panel = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../ProjectTimeEntriesPanel.tsx"),
  "utf8",
);

describe("ProjectTimeEntriesPanel filters and week headers", () => {
  it("puts summary and a filter popover on one toolbar row", () => {
    expect(panel).toContain("data-time-entries-filter-row");
    expect(panel).toContain("BrowseScopePopoverTrigger");
    expect(panel).toContain("selectedEmployeeId");
    expect(panel).toContain("employeeFilter");
    expect(panel).not.toContain("flex-nowrap");
    expect(panel).not.toContain("w-[min(100%,16rem)]");
  });

  it("renders ISO week subheaders like the timesheet", () => {
    expect(panel).toContain("groupTimeEntriesByIsoWeek");
    expect(panel).toContain("weekHeader");
  });
});
