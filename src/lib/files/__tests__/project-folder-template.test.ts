import { describe, expect, it } from "vitest";
import {
  DEFAULT_PROJECT_FOLDER_TEMPLATE,
  parseProjectFolderTemplate,
  templateChildPath,
} from "../project-folder-template";

describe("DEFAULT_PROJECT_FOLDER_TEMPLATE", () => {
  it("hat Mail als System und keine Finanzordner", () => {
    expect(DEFAULT_PROJECT_FOLDER_TEMPLATE[0]).toEqual({ key: "Mail", system: true });
    const keys = DEFAULT_PROJECT_FOLDER_TEMPLATE.map((e) => e.key);
    expect(keys).toEqual([
      "Mail",
      "Lieferanten",
      "Verträge",
      "Pläne",
      "Fotos",
      "Protokolle",
      "Aufmaß",
      "Abnahme",
      "Nachträge",
    ]);
    expect(keys.some((k) => /angebot|rechnung|auftrag/i.test(k))).toBe(false);
  });
});

describe("parseProjectFolderTemplate", () => {
  it("weist Leer und Duplikate ab", () => {
    expect(parseProjectFolderTemplate([{ key: "***", system: false }]).ok).toBe(false);
    expect(
      parseProjectFolderTemplate([
        { key: "Mail", system: true },
        { key: "Pläne", system: false },
        { key: "Pläne", system: false },
      ]).ok,
    ).toBe(false);
  });

  it("erganzt fehlendes Mail", () => {
    const result = parseProjectFolderTemplate([{ key: "Pläne", system: false }]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.entries[0]).toEqual({ key: "Mail", system: true });
      expect(result.entries.map((e) => e.key)).toContain("Pläne");
    }
  });
});

describe("templateChildPath", () => {
  it("haengt unter Projekte/{Name}", () => {
    expect(templateChildPath("Haus A", "Pläne")).toBe("Projekte/Haus-A/Pläne");
  });
});
