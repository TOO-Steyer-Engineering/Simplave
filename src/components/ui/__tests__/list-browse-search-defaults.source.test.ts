/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const toolbarPath = join(process.cwd(), "src/components/ui/list-browse-toolbar.tsx");
const headerPath = join(process.cwd(), "src/components/ui/list-browse-page-header.tsx");

describe("ListBrowse search defaults", () => {
  it("ListBrowseToolbar: showSearch default false", () => {
    const src = readFileSync(toolbarPath, "utf8");
    expect(src).toMatch(/showSearch\s*=\s*false/);
    expect(src).not.toMatch(/showSearch\s*=\s*true/);
  });

  it("ListBrowsePageHeader: showSearch default false", () => {
    const src = readFileSync(headerPath, "utf8");
    expect(src).toMatch(/showSearch\s*=\s*false/);
    expect(src).not.toMatch(/showSearch\s*=\s*true/);
  });
});
