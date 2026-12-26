/**
 * PG-10: Sicherstellen, dass Tree-Page-Bausteine exportiert und importierbar sind.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import {
  TreePageMain,
  TreePageHeader,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";

describe("tree-page layout (PG-02)", () => {
  it("exports layout primitives", () => {
    expect(typeof TreePageMain).toBe("function");
    expect(typeof TreePageHeader).toBe("function");
    expect(typeof TreePageSection).toBe("function");
    expect(typeof treePageSectionStackClass).toBe("string");
    expect(treePageSectionStackClass.length).toBeGreaterThan(0);
  });

  it("uses flex gap instead of space-y so flex-1 children do not overflow the shell", () => {
    const main = readFileSync(join(process.cwd(), "src/components/layout/tree-page/TreePageMain.tsx"), "utf8");
    const section = readFileSync(
      join(process.cwd(), "src/components/layout/tree-page/TreePageSection.tsx"),
      "utf8",
    );
    expect(main).toMatch(/gap-4/);
    expect(main).not.toMatch(/space-y-4/);
    expect(section).toMatch(/gap-3/);
    expect(section).not.toMatch(/space-y-3/);
    expect(treePageSectionStackClass).toMatch(/gap-4/);
    expect(treePageSectionStackClass).not.toMatch(/space-y-4/);
  });
});
