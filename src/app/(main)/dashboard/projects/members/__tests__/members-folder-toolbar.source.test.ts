import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const clientSource = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../ProjectsMembersClient.tsx"),
  "utf8",
);

describe("ProjectsMembersClient folder-row table tools", () => {
  it("legt Export/Filter/Spalten in die Projekt-Ordnerzeile statt in den Sticky-Header", () => {
    expect(clientSource).toMatch(/useProjectDetailFolderToolbarOptional/);
    expect(clientSource).toMatch(/inFolderRow \? \(/);
    expect(clientSource).toMatch(
      /<ProjectDetailFolderToolbar>\{memberTableTools\}<\/ProjectDetailFolderToolbar>/,
    );
    expect(clientSource).toMatch(/toolbarEnd=\{memberTableTools\}/);
  });

  it("blendet Filtern und das Projekt-Feld im Projekt-Detail aus — das Projekt ist schon der Kontext", () => {
    expect(clientSource).toMatch(/!inFolderRow \? \(/);
    expect(clientSource).toMatch(/ListBrowseFiltersPopover/);
    expect(clientSource).toMatch(/id === "project" && inFolderRow/);
  });

  it("öffnet Mitglieder per Namensklick statt den Papierkorb als Karten-Öffnen zu nehmen", () => {
    expect(clientSource).toContain("ListTablePrimaryLink");
    expect(clientSource).toContain('data-mobile-browse-actions=""');
    expect(clientSource).toMatch(/openPerson|selectPerson/);
    expect(clientSource).toMatch(/inFolderRow[\s\S]*showMobileDetail|showMobileDetail[\s\S]*inFolderRow/);
  });
});
