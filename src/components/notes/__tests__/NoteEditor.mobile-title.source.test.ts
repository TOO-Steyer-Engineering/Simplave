import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("NoteEditor mobile title chrome", () => {
  it("legt Verknüpfen in die Editor-Zeile statt ins Phone-Dock", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/notes/NoteEditor.tsx"),
      "utf8",
    );

    expect(src).toMatch(/NotesLinkToolbarButton/);
    expect(src).not.toContain("NotesHeaderLinkAction");
    expect(src).not.toContain("ShellHeaderInset");
  });

  it("nutzt auf dem Handy Outline-Icons für Versionen und Papierkorb", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/notes/NoteEditor.tsx"),
      "utf8",
    );

    expect(src).toMatch(/onOpenVersions[\s\S]*isMobile \? <History \/>/);
    expect(src).toMatch(/onMoveToTrash[\s\S]*variant="outline"/);
  });

  it("gleicht Titel-Input auf dem Handy an 32px-Outline-Buttons an", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/notes/NoteEditor.tsx"),
      "utf8",
    );

    expect(src).toMatch(/isMobile[\s\S]*MOBILE_TAP_SECONDARY_CONTROL_CLASS/);
    expect(src).toMatch(/rounded-\[5px\][\s\S]*bg-transparent/);
  });
});
