import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const FILES_CLIENT = join(process.cwd(), "src/app/(main)/dashboard/files/FilesClient.tsx");

describe("FilesClient mobile space chrome", () => {
  const src = readFileSync(FILES_CLIENT, "utf8");

  it("startet ohne Deep-Link im persoenlichen Bereich (auch am Handy)", () => {
    expect(src).toMatch(/kind === "personal"/);
    expect(src).not.toMatch(/if \(isMobile\) \{\s*\n\s*setLoading\(false\);\s*\n\s*return;\s*\n\s*\}/);
  });

  it("rendert keine mobile Bereichsliste und keinen Zurueck-Button", () => {
    expect(src).not.toMatch(/<FilesSpaceList\b/);
    expect(src).not.toContain("BackButton");
    expect(src).not.toContain("clearSpace");
    expect(src).not.toMatch(/const spaceList\s*=/);
    expect(src).not.toMatch(/isMobile \? \(showContent \? contentPane : spaceList\)/);
  });

  it("zeigt Shell-Tabs sobald Bereiche geladen sind", () => {
    expect(src).toMatch(/const spaceTabs =\s*\n\s*spaces\.length > 0 \?/);
    expect(src).not.toMatch(/\(!isMobile \|\| space !== null\)/);
  });
});
