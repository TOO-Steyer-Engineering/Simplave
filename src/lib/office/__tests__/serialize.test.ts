import { describe, expect, it } from "vitest";
import {
  createCsvFromRows,
  createPptxFromSlides,
  createSheetFromRows,
  createWordFromParagraphs,
  ensureOfficeFileName,
  extractDocxParagraphs,
  extractPptxSlides,
  extractSheetData,
  htmlToParagraphs,
  paragraphsToHtml,
} from "../serialize";

describe("htmlToParagraphs", () => {
  it("liest Überschriften und Absätze", () => {
    expect(htmlToParagraphs("<h1>Titel</h1><p>Text</p>")).toEqual([
      { text: "Titel", style: "h1" },
      { text: "Text", style: "p" },
    ]);
  });

  it("fällt auf Rohtext zurück", () => {
    expect(htmlToParagraphs("Nur Text")).toEqual([{ text: "Nur Text", style: "p" }]);
  });
});

describe("paragraphsToHtml", () => {
  it("rundet HTML und Paragraphen", () => {
    const html = paragraphsToHtml([
      { text: "A", style: "h1" },
      { text: "B", style: "p" },
    ]);
    expect(htmlToParagraphs(html)).toEqual([
      { text: "A", style: "h1" },
      { text: "B", style: "p" },
    ]);
  });
});

describe("createWordFromParagraphs + extractDocxParagraphs", () => {
  it("schreibt und liest Absätze", async () => {
    const bytes = await createWordFromParagraphs([
      { text: "Hallo", style: "h1" },
      { text: "Welt", style: "p" },
    ]);
    const parsed = await extractDocxParagraphs(bytes);
    expect(parsed.map((p) => p.text)).toEqual(["Hallo", "Welt"]);
  });
});

describe("ensureOfficeFileName", () => {
  it("hängt die Endung an, ohne sie zu verdoppeln", () => {
    expect(ensureOfficeFileName("Angebot", "docx")).toBe("Angebot.docx");
    expect(ensureOfficeFileName("Angebot.DOCX", "docx")).toBe("Angebot.DOCX");
    expect(ensureOfficeFileName("Vertrag.doc", "docx")).toBe("Vertrag.docx");
  });
});

describe("createCsvFromRows", () => {
  it("schreibt CSV-Bytes", async () => {
    const bytes = await createCsvFromRows([["A", "B"], ["1", "2"]]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("A");
    expect(text).toContain("1");
  });
});

describe("createSheetFromRows + extractSheetData", () => {
  it("bewahrt Formeln", async () => {
    const bytes = await createSheetFromRows([
      { name: "Tabelle1", rows: [["10"], ["20"], ["=SUMME(A1:A2)"]] },
    ]);
    const sheets = await extractSheetData(bytes);
    expect(sheets[0]?.rows[2]?.[0]).toMatch(/^=(SUM|SUMME)\(A1:A2\)$/i);
  });
});

describe("createPptxFromSlides + extractPptxSlides", () => {
  it("schreibt und liest Folientitel", async () => {
    const bytes = await createPptxFromSlides([{ title: "Kickoff", body: "Agenda" }]);
    const slides = await extractPptxSlides(bytes);
    expect(slides[0]?.title).toBe("Kickoff");
    expect(slides[0]?.body).toContain("Agenda");
  });
});
