import { describe, expect, it } from "vitest";

import {
  projectExternalTogglePath,
  projectExternalVisibility,
} from "@/lib/files/project-external-visibility";

describe("projectExternalVisibility", () => {
  it("Einträge im Projektordner sind für Externe sichtbar", () => {
    expect(projectExternalVisibility("Projekte/Cashcommit/Fotos")).toBe("shown");
    expect(projectExternalVisibility("Projekte/Cashcommit/Fotos/a.jpg")).toBe("shown");
  });

  it("Einträge im Intern-Bereich sind ausgeblendet", () => {
    expect(projectExternalVisibility("Projekte/Cashcommit-Intern/Verträge")).toBe("hidden");
  });

  it("kein Umschalter für Projektordner selbst und außerhalb von Projekte", () => {
    expect(projectExternalVisibility("Projekte/Cashcommit")).toBeNull();
    expect(projectExternalVisibility("Projekte")).toBeNull();
    expect(projectExternalVisibility("Vorlagen/Cashcommit/a.pdf")).toBeNull();
    expect(projectExternalVisibility("Projekte/-Intern/a.pdf")).toBe("shown");
  });

  it("wechselt zwischen Projektordner und Intern", () => {
    expect(projectExternalTogglePath("Projekte/Haus-A/Fotos/a.jpg")).toBe("Projekte/Haus-A-Intern/Fotos/a.jpg");
    expect(projectExternalTogglePath("Projekte/Haus-A-Intern/Verträge")).toBe("Projekte/Haus-A/Verträge");
    expect(projectExternalTogglePath("Projekte/Haus-A")).toBeNull();
  });
});
