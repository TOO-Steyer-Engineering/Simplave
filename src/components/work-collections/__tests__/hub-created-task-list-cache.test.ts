import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const hubSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../WorkCollectionHub.tsx"),
  "utf8",
);

describe("WorkCollectionHub created-task list cache", () => {
  it("invalidiert die Sammlungs-Aufgabenliste nach dem Verknüpfen ohne RSC-queryFn-Refetch", () => {
    const start = hubSource.indexOf("const linkCreatedTask");
    const end = hubSource.indexOf("const unlinkItem");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const linkFn = hubSource.slice(start, end);
    expect(linkFn).toContain('refetchType: "none"');
    expect(linkFn).toContain("exact: true");
  });

  it("lässt die Hub-Seite im Shell scrollen statt die Aufgabenliste abzuschneiden", () => {
    const marker = hubSource.indexOf('data-testid="collection-hub"');
    expect(marker).toBeGreaterThan(-1);
    const hubJsx = hubSource.slice(marker, marker + 280);
    expect(hubJsx).toMatch(/overflow-y-auto/);
    expect(hubJsx).toMatch(/min-h-0/);
    expect(hubJsx).toMatch(/flex-1/);
  });
});
