import { describe, expect, it } from "vitest";

import { FilesPathError } from "../ocis-paths";
import {
  PROJECT_FILES_ROOT,
  explorerAbsolutePath,
  projectFilesRootPath,
  relativizeExplorerEntries,
} from "../project-files-path";

describe("projectFilesRootPath", () => {
  it("haengt den bereinigten Namen unter Projekte", () => {
    expect(PROJECT_FILES_ROOT).toBe("Projekte");
    expect(projectFilesRootPath("Haus A/B")).toBe("Projekte/Haus-A-B");
  });

  it("leerer Name wird zu vorgang", () => {
    expect(projectFilesRootPath("")).toBe("Projekte/vorgang");
  });
});

describe("explorerAbsolutePath", () => {
  it("Join unter der Wurzel, leer bleibt die Wurzel", () => {
    expect(explorerAbsolutePath("Projekte/Haus-A", "")).toBe("Projekte/Haus-A");
    expect(explorerAbsolutePath("Projekte/Haus-A", "Mail")).toBe("Projekte/Haus-A/Mail");
    expect(explorerAbsolutePath("Projekte/Haus-A", "Mail/scan.pdf")).toBe(
      "Projekte/Haus-A/Mail/scan.pdf",
    );
  });

  it("leere Wurzel ist der Space-Pfad selbst", () => {
    expect(explorerAbsolutePath("", "")).toBe("");
    expect(explorerAbsolutePath("", "Projekte")).toBe("Projekte");
  });

  it("weist .. ab", () => {
    expect(() => explorerAbsolutePath("Projekte/Haus-A", "..")).toThrow(FilesPathError);
  });
});

describe("relativizeExplorerEntries", () => {
  it("schneidet gegen die Explorer-Wurzel, nicht den Unterordner", () => {
    const entries = [
      { name: "x.pdf", path: "Projekte/Haus-A/Mail/x.pdf" },
      { name: "Vertrag", path: "Projekte/Haus-A/Vertrag" },
    ];
    expect(relativizeExplorerEntries("Projekte/Haus-A", entries).map((e) => e.path)).toEqual([
      "Mail/x.pdf",
      "Vertrag",
    ]);
  });

  it("leere Wurzel laesst Pfade unveraendert", () => {
    const entries = [{ name: "Projekte", path: "Projekte" }];
    expect(relativizeExplorerEntries("", entries)).toEqual(entries);
  });
});
