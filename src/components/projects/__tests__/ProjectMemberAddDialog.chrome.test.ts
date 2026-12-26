import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("../ProjectMemberAddDialog.tsx", import.meta.url), "utf8");

describe("ProjectMemberAddDialog chrome", () => {
  it("öffnet Mitglieder hinzufügen als rechte Leiste wie Aufgaben", () => {
    expect(src).toContain("CreateSideSheet");
    expect(src).toContain("SheetHeader");
    expect(src).toContain("SheetFooter");
    expect(src).toContain('inset="sheet"');
    expect(src).not.toContain("formDialogContentClass");
    expect(src).not.toContain("DialogContent");
  });
});
