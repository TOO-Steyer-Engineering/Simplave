import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const headerSrc = readFileSync(
  new URL("../list-browse-page-header.tsx", import.meta.url),
  "utf8",
);
const toolbarSrc = readFileSync(
  new URL("../list-browse-toolbar.tsx", import.meta.url),
  "utf8",
);

describe("ListBrowsePageHeader status hint placement", () => {
  it("places the status hint immediately before toolbarEnd (left of columns)", () => {
    expect(headerSrc).toMatch(/isMobile \? null : statusHintNode/);
    expect(headerSrc).toMatch(/isMobile \? null : toolbarEnd/);
    expect(headerSrc).not.toMatch(/leading=\{\s*<>\s*\{statusHintNode\}/);
  });
});

describe("ListBrowse header table options stay in one row", () => {
  it("legt Desktop-Toolbar-Aktionen nebeneinander, nicht untereinander", () => {
    expect(headerSrc).not.toMatch(/flex-1 flex-wrap justify-end/);
    expect(headerSrc).toMatch(/shrink-0 flex-nowrap justify-end/);
    expect(toolbarSrc).not.toMatch(/: "flex-1 flex-wrap"/);
    expect(toolbarSrc).toMatch(/flex-1 flex-nowrap|shrink-0 flex-nowrap/);
  });
});
