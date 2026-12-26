/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");

describe("Access-Matrix im Mitarbeiter-Detail", () => {
  it("lässt das Desktop-Mausrad am Panel-Scroller, nicht in einem inneren Browse-Slot", () => {
    const tab = src("src/app/(main)/settings/access/AccessUserRolesTab.tsx");
    expect(tab).not.toContain("ListBrowseTableSlot");
    expect(tab).not.toMatch(/flex min-h-0 flex-1 flex-col gap-6 overflow-hidden/);
    expect(tab).not.toMatch(/flex min-h-0 flex-1 flex-col gap-3 overflow-hidden/);

    const table = src("src/app/(main)/settings/access/AccessBrowseTable.tsx");
    expect(table).toContain("scrollable={false}");
  });
});
