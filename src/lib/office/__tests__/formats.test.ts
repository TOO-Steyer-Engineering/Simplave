import { describe, expect, it } from "vitest";
import {
  extensionFromFileName,
  isOfficeEditable,
  isOfficeOpenable,
  mimeForOfficeKind,
  resolveOfficeKind,
} from "../formats";

describe("resolveOfficeKind", () => {
  it("erkennt MIME vor der Extension", () => {
    expect(
      resolveOfficeKind({
        mimeType: "application/pdf",
        fileName: "vertrag.docx",
      }),
    ).toBe("pdf");
  });

  it("fällt auf die Extension zurück", () => {
    expect(resolveOfficeKind({ fileName: "Angebot.DOCX" })).toBe("docx");
    expect(resolveOfficeKind({ fileName: "liste.xlsx" })).toBe("xlsx");
    expect(resolveOfficeKind({ fileName: "deck.pptx" })).toBe("pptx");
    expect(resolveOfficeKind({ fileName: "scan.PDF" })).toBe("pdf");
  });

  it("erkennt Bilder und Text", () => {
    expect(resolveOfficeKind({ mimeType: "image/png" })).toBe("image");
    expect(resolveOfficeKind({ fileName: "notiz.md" })).toBe("markdown");
    expect(resolveOfficeKind({ mimeType: "text/csv" })).toBe("csv");
  });

  it("liefert unknown ohne Hinweis", () => {
    expect(resolveOfficeKind({})).toBe("unknown");
  });
});

describe("extensionFromFileName", () => {
  it("schneidet Query-Strings ab", () => {
    expect(extensionFromFileName("https://files/a.docx?token=1")).toBe("docx");
  });
});

describe("isOfficeOpenable", () => {
  it("ist für Office-Dateien wahr", () => {
    expect(isOfficeOpenable({ fileName: "a.docx" })).toBe(true);
    expect(isOfficeOpenable({ mimeType: "application/pdf" })).toBe(true);
  });
});

describe("isOfficeEditable", () => {
  it("erlaubt Word, Excel und Folien", () => {
    expect(isOfficeEditable("docx")).toBe(true);
    expect(isOfficeEditable("xlsx")).toBe(true);
    expect(isOfficeEditable("pptx")).toBe(true);
    expect(isOfficeEditable("pdf")).toBe(false);
    expect(isOfficeEditable("image")).toBe(false);
  });
});

describe("mimeForOfficeKind", () => {
  it("liefert speicherbare MIME-Typen", () => {
    expect(mimeForOfficeKind("docx")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(mimeForOfficeKind("text")).toBe("text/markdown");
    expect(mimeForOfficeKind("image", "image/jpeg")).toBe("image/jpeg");
  });
});
