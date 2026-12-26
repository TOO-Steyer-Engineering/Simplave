import { describe, expect, it } from "vitest";
import { FILES_CREATE_OFFICE_KINDS, uniqueBlankFileName } from "../create-office-in-folder";

describe("create-office-in-folder", () => {
  it("kennt die vier Anlege-Arten", () => {
    expect([...FILES_CREATE_OFFICE_KINDS]).toEqual(["word", "sheet", "slides", "markdown"]);
  });

  it("uniqueBlankFileName belässt freien Namen", () => {
    expect(uniqueBlankFileName("Dokument.docx", ["Tabelle.xlsx"])).toBe("Dokument.docx");
  });

  it("uniqueBlankFileName hängt Stempel an bei Kollision", () => {
    const next = uniqueBlankFileName("Dokument.docx", ["dokument.docx"]);
    expect(next.startsWith("Dokument-")).toBe(true);
    expect(next.endsWith(".docx")).toBe(true);
    expect(next).not.toBe("Dokument.docx");
  });
});
