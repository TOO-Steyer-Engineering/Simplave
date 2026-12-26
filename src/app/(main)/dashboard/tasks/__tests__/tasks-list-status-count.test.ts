import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const clientSource = readFileSync(join(dir, "../TasksListClient.tsx"), "utf8");
const peekSource = readFileSync(
  join(dir, "../../../../../components/tasks/TaskPeekSheet.tsx"),
  "utf8",
);
const tableSource = readFileSync(
  join(dir, "../../../../../components/tasks/TasksBrowseTable.tsx"),
  "utf8",
);
const filtersSource = readFileSync(
  join(dir, "../../../../../components/ui/list-browse-filters-popover.tsx"),
  "utf8",
);

describe("Aufgaben-Statusdropdown mit Zähler", () => {
  it("zählt die geladenen Aufgaben je Status und reicht die Zahlen weiter", () => {
    expect(clientSource).toContain("countTasksByStatus");
    expect(clientSource).toContain("withFilterCounts");
    expect(clientSource).toContain("statusCounts={statusCounts}");
    expect(peekSource).toContain("statusCounts");
    expect(peekSource).toContain("TaskStatusSelectItems");
    expect(tableSource).toContain("statusCounts");
    expect(tableSource).toContain("TaskStatusSelectItems");
  });

  it("hängt die Zahl im nativen Filter-Select an das Label", () => {
    expect(filtersSource).toContain("opt.count != null");
    expect(filtersSource).toContain("(${opt.count})");
  });
});
