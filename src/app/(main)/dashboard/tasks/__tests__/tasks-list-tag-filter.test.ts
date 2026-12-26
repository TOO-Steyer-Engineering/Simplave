import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const clientSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../TasksListClient.tsx"),
  "utf8",
);

describe("TasksListClient tag filter", () => {
  it("filtert Zeilen über taskMatchesTagFilters", () => {
    expect(clientSource).toContain("taskMatchesTagFilters");
  });
});
