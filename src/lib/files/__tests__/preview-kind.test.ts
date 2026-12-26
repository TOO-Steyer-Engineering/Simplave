import { describe, expect, it } from "vitest";

import { FILES_INLINE_CONTENT_TYPES, filesPreviewKind, shouldOpenFilePreview } from "../preview-kind";

describe("filesPreviewKind", () => {
  it("erkennt Bilder, PDF und einfachen Text", () => {
    expect(filesPreviewKind("SharePoint_Banner.png")).toBe("image");
    expect(filesPreviewKind("Foto.JPEG")).toBe("image");
    expect(filesPreviewKind("Angebot #1.pdf")).toBe("pdf");
    expect(filesPreviewKind("Notiz.txt")).toBe("text");
    expect(filesPreviewKind("Liste.csv")).toBe("text");
    expect(filesPreviewKind("Protokoll.md")).toBe("text");
  });

  it("liefert Markdown inline -- sonst haengt die Vorschau am Dateidownload", () => {
    expect(FILES_INLINE_CONTENT_TYPES.has("text/markdown")).toBe(true);
    expect(FILES_INLINE_CONTENT_TYPES.has("text/x-markdown")).toBe(true);
    expect(shouldOpenFilePreview("Protokoll.md")).toBe(true);
  });

  it("erkennt Office-Dateien fuer die Inline-Vorschau", () => {
    expect(filesPreviewKind("Brief.docx")).toBe("office");
    expect(filesPreviewKind("Alt.doc")).toBe("office");
    expect(filesPreviewKind("Tabelle.xlsx")).toBe("office");
    expect(filesPreviewKind("Folien.PPTX")).toBe("office");
  });

  it("laesst Archive und unbekanntes bei none", () => {
    expect(filesPreviewKind("archiv.zip")).toBe("none");
    expect(filesPreviewKind("ohneendung")).toBe("none");
  });

  it("nimmt HTML nicht als Vorschau -- auch nicht unter .html", () => {
    expect(filesPreviewKind("seite.html")).toBe("none");
    expect(filesPreviewKind("seite.htm")).toBe("none");
  });
});

it("oeffnet Vorschau nur fuer bekannte Typen", () => {
  expect(shouldOpenFilePreview("Foto.png")).toBe(true);
  expect(shouldOpenFilePreview("Angebot.pdf")).toBe(true);
  expect(shouldOpenFilePreview("Notiz.txt")).toBe(true);
  expect(shouldOpenFilePreview("Tabelle.xlsx")).toBe(true);
  expect(shouldOpenFilePreview("archiv.zip")).toBe(false);
  expect(shouldOpenFilePreview("seite.html")).toBe(false);
  expect(shouldOpenFilePreview("ohneendung")).toBe(false);
});
