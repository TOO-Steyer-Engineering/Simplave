/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("Notes collapse toolbar row", () => {
  it("legt Meine Notizen und Verknüpft-mit in die Collapse-Zeilen", () => {
    const client = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/notes/NotesClient.tsx"),
      "utf8",
    );
    expect(client).toMatch(/mb-2 flex min-w-0 shrink-0 items-center gap-1\.5[\s\S]*notes\.tree\.personalRoot/);
    expect(client).toMatch(/hidePersonalHeading=\{!isMobile\}/);
    expect(client).toMatch(
      /mb-2 flex min-w-0 shrink-0 items-center gap-1\.5[\s\S]*FolderLinksBar[\s\S]*notes\.layout\.collapseList/,
    );
  });

  it("nutzt NotesLinkToolbarButton statt ShellHeaderInset im Phone-Dock", () => {
    const bar = readFileSync(
      join(process.cwd(), "src/components/notes/FolderLinksBar.tsx"),
      "utf8",
    );
    expect(bar).toContain("NotesLinkToolbarButton");
    expect(bar).not.toContain("NotesHeaderLinkAction");
    expect(bar).not.toContain("ShellHeaderInset");
  });
});
